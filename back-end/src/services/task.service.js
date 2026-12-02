const taskRepository = require('../repositories/task.repository');
const projectRepository = require('../repositories/project.repository');
const userRepository = require('../repositories/user.repository');
const ApiError = require('../utils/ApiError');
const { toObjectId } = require('../utils/mongo');

function serializeTask(t) {
  if (!t) return null;
  return {
    id: t._id.toString(),
    titre: t.titre,
    description: t.description ?? '',
    statut: t.statut,
    priorite: t.priorite,
    dateLimite: t.dateLimite ? new Date(t.dateLimite).toISOString() : null,
    projet: t.projet ? t.projet.toString() : null,
    employe: t.employe ? t.employe.toString() : null,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

function toValidDate(value) {
  const d = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

const taskService = {
  // ------------------------------------------------------------------
  // Routes imbriquées sous /api/projects/:projectId/tasks
  // ------------------------------------------------------------------

  async createTaskInProject(user, projectId, data) {
    const project = await projectRepository.findById(projectId);
    if (!project) {
      throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Projet introuvable', []);
    }
    this._checkProjectOwner(user, project);

    const dateLimite = toValidDate(data.dateLimite);
    if (!dateLimite) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Date limite invalide', []);
    }
    // Règle métier : date limite comprise dans les dates du projet (bornes incluses).
    this._checkDeadline(dateLimite, project);

    const task = await taskRepository.create({
      titre: data.titre,
      description: data.description ?? '',
      statut: 'NON_COMMENCEE', // Statut initial forcé.
      priorite: data.priorite ?? 'MOYENNE',
      dateLimite,
      projet: project._id,
      employe: null,
    });
    // Recalcul du statut du projet après création d'une tâche.
    await this._recomputeProjectStatus(project._id);
    return serializeTask(task);
  },

  async listTasksInProject(user, projectId) {
    const project = await projectRepository.findById(projectId);
    if (!project) {
      throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Projet introuvable', []);
    }

    let tasks;
    if (user.role === 'ADMIN') {
      tasks = await taskRepository.findByProject(project._id);
    } else if (user.role === 'CHEF_PROJET') {
      this._checkProjectOwner(user, project);
      tasks = await taskRepository.findByProject(project._id);
    } else {
      // EMPLOYE : voit seulement ses tâches dans ce projet.
      const mine = await taskRepository.findByProject(project._id, { employe: user.id });
      if (mine.length === 0) {
        throw new ApiError(403, 'FORBIDDEN', 'Accès non autorisé à ce projet', []);
      }
      tasks = mine;
    }
    return tasks.map(serializeTask);
  },

  // ------------------------------------------------------------------
  // Routes /api/tasks/*
  // ------------------------------------------------------------------

  /**
   * GET /api/tasks : liste paginée, filtrable, triable (sprint 3).
   * La visibilité par rôle s'applique :
   * - ADMIN : toutes les tâches.
   * - CHEF_PROJET : tâches de ses projets.
   * - EMPLOYE : ses tâches assignées.
   */
  async listAll(user, query) {
    const filter = this._buildFilter(query);
    const sortField = query.sort || 'createdAt';
    const sortOrder = query.order === 'asc' ? 1 : -1;
    const page = query.page;
    const limit = query.limit;

    if (user.role === 'ADMIN') {
      // Aucune restriction supplémentaire.
    } else if (user.role === 'CHEF_PROJET') {
      const mine = await projectRepository.findAll({ chefProjet: user.id });
      const myIds = mine.map((p) => p._id);
      if (myIds.length === 0) return this._emptyPage(page, limit);
      if (filter.projet) {
        // Filtre projectId explicite : on vérifie qu'il appartient au chef.
        const asked = String(filter.projet);
        if (!myIds.some((id) => String(id) === asked)) {
          return this._emptyPage(page, limit);
        }
      } else {
        filter.projet = { $in: myIds };
      }
    } else {
      // EMPLOYE : uniquement ses tâches.
      filter.employe = toObjectId(user.id);
    }

    const { data, total } = await taskRepository.aggregatePaginated(
      filter,
      sortField,
      sortOrder,
      page,
      limit
    );
    return { data: data.map(serializeTask), page, limit, total };
  },

  /**
   * GET /api/tasks/mine : tâches de l'employé connecté, avec le même moteur
   * de filtres/tri/pagination que GET /api/tasks (sprint 3).
   */
  async listMine(user, query) {
    if (user.role !== 'EMPLOYE') {
      return this._emptyPage(query.page, query.limit);
    }
    const filter = this._buildFilter(query);
    filter.employe = toObjectId(user.id);
    const sortField = query.sort || 'createdAt';
    const sortOrder = query.order === 'asc' ? 1 : -1;
    const { data, total } = await taskRepository.aggregatePaginated(
      filter,
      sortField,
      sortOrder,
      query.page,
      query.limit
    );
    return { data: data.map(serializeTask), page: query.page, limit: query.limit, total };
  },

  async getTask(user, id) {
    const task = await taskRepository.findById(id);
    if (!task) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Tâche introuvable', []);
    }
    await this._checkTaskVisibility(user, task);
    return serializeTask(task);
  },

  async updateTask(user, id, data) {
    const task = await taskRepository.findById(id);
    if (!task) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Tâche introuvable', []);
    }
    const project = await this._loadProjectAndCheckOwner(user, task);

    const update = {};
    if (data.titre !== undefined) update.titre = data.titre;
    if (data.description !== undefined) update.description = data.description;
    if (data.priorite !== undefined) update.priorite = data.priorite;
    if (data.dateLimite !== undefined) {
      const dateLimite = toValidDate(data.dateLimite);
      if (!dateLimite) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Date limite invalide', []);
      }
      this._checkDeadline(dateLimite, project);
      update.dateLimite = dateLimite;
    }
    const updated = await taskRepository.findByIdAndUpdate(id, update);
    // La modification du titre/description/priorité/date limite ne change pas
    // le statut des tâches : pas de recalcul nécessaire.
    return serializeTask(updated);
  },

  async deleteTask(user, id) {
    const task = await taskRepository.findById(id);
    if (!task) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Tâche introuvable', []);
    }
    const projectId = task.projet;
    await this._loadProjectAndCheckOwner(user, task);
    await taskRepository.findByIdAndDelete(id);
    // Recalcul du statut du projet après suppression d'une tâche.
    await this._recomputeProjectStatus(projectId);
  },

  async assignTask(user, id, employeId) {
    const task = await taskRepository.findById(id);
    if (!task) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Tâche introuvable', []);
    }
    const project = await this._loadProjectAndCheckOwner(user, task);

    if (employeId === null) {
      const updated = await taskRepository.findByIdAndUpdate(id, { employe: null });
      await this._recomputeProjectStatus(project._id);
      return serializeTask(updated);
    }

    const employee = await userRepository.findById(employeId);
    if (!employee) {
      throw new ApiError(422, 'EMPLOYEE_NOT_FOUND', 'Employé introuvable', []);
    }
    if (employee.role !== 'EMPLOYE') {
      throw new ApiError(422, 'USER_NOT_EMPLOYEE', "L'utilisateur n'est pas un employé", []);
    }
    const updated = await taskRepository.findByIdAndUpdate(id, { employe: employee._id });
    // Recalcul du statut du projet après affectation (conformément au prompt).
    await this._recomputeProjectStatus(project._id);
    return serializeTask(updated);
  },

  async updateStatus(user, id, statut) {
    const task = await taskRepository.findById(id);
    if (!task) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Tâche introuvable', []);
    }
    const project = await projectRepository.findById(task.projet);
    const isOwner =
      user.role === 'CHEF_PROJET' && project && String(project.chefProjet) === String(user.id);
    const isAssigned = task.employe && String(task.employe) === String(user.id);
    if (!isOwner && !isAssigned) {
      throw new ApiError(
        403,
        'FORBIDDEN',
        "Seul le chef de projet propriétaire ou l'employé assigné peut modifier le statut",
        []
      );
    }
    const updated = await taskRepository.findByIdAndUpdate(id, { statut });
    // Recalcul du statut du projet après changement de statut d'une tâche.
    await this._recomputeProjectStatus(task.projet);
    return serializeTask(updated);
  },

  async updatePriority(user, id, priorite) {
    const task = await taskRepository.findById(id);
    if (!task) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Tâche introuvable', []);
    }
    await this._loadProjectAndCheckOwner(user, task);
    const updated = await taskRepository.findByIdAndUpdate(id, { priorite });
    return serializeTask(updated);
  },

  // ------------------------------------------------------------------
  // Moteur de filtres / tri (sprint 3)
  // ------------------------------------------------------------------

  /**
   * Construit le filtre MongoDB à partir des paramètres de requête validés.
   * Les identifiants sont castés en ObjectId (pipeline d'agrégation).
   */
  _buildFilter(query) {
    const filter = {};
    if (query.search) {
      // Recherche partielle, insensible à la casse, sur le titre.
      filter.titre = { $regex: query.search, $options: 'i' };
    }
    if (query.projectId) {
      filter.projet = toObjectId(query.projectId);
    }
    if (query.employeId) {
      filter.employe = toObjectId(query.employeId);
    }
    if (query.statut) {
      filter.statut = query.statut;
    }
    if (query.priorite) {
      filter.priorite = query.priorite;
    }
    if (query.dateLimiteAvant || query.dateLimiteApres) {
      filter.dateLimite = {};
      if (query.dateLimiteAvant) filter.dateLimite.$lte = query.dateLimiteAvant;
      if (query.dateLimiteApres) filter.dateLimite.$gte = query.dateLimiteApres;
    }
    return filter;
  },

  _emptyPage(page, limit) {
    return { data: [], page, limit, total: 0 };
  },

  /**
   * Recalcule et enregistre le statut d'un projet à partir de ses tâches
   * (règle métier sprint 3) :
   * - aucune tâche (ou toutes NON_COMMENCEE) -> NON_COMMENCE
   * - au moins une EN_COURS -> EN_COURS
   * - toutes TERMINEE -> TERMINE
   * - mélange TERMINEE + NON_COMMENCEE sans EN_COURS -> EN_COURS (hypothèse)
   */
  async _recomputeProjectStatus(projectId) {
    const counts = await taskRepository.countByStatut(projectId);
    let statut;
    if (counts.total === 0) {
      statut = 'NON_COMMENCE';
    } else if (counts.terminee === counts.total) {
      statut = 'TERMINE';
    } else if (counts.enCours > 0) {
      statut = 'EN_COURS';
    } else if (counts.terminee > 0) {
      // Tâches terminées + non commencées, aucune en cours -> EN_COURS (hypothèse).
      statut = 'EN_COURS';
    } else {
      statut = 'NON_COMMENCE';
    }
    await projectRepository.findByIdAndUpdate(projectId, { statut });
  },

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------

  _checkDeadline(dateLimite, project) {
    const debut = project.dateDebut;
    const fin = project.dateFin;
    if (dateLimite < debut || dateLimite > fin) {
      throw new ApiError(
        422,
        'DEADLINE_OUT_OF_PROJECT',
        'La date limite doit être comprise entre la date de début et la date de fin du projet',
        []
      );
    }
  },

  _checkProjectOwner(user, project) {
    if (user.role !== 'CHEF_PROJET' || String(project.chefProjet) !== String(user.id)) {
      throw new ApiError(
        403,
        'FORBIDDEN',
        'Seul le chef de projet propriétaire peut effectuer cette action',
        []
      );
    }
  },

  async _loadProjectAndCheckOwner(user, task) {
    const project = await projectRepository.findById(task.projet);
    if (!project) {
      throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Projet introuvable', []);
    }
    this._checkProjectOwner(user, project);
    return project;
  },

  async _checkTaskVisibility(user, task) {
    if (user.role === 'ADMIN') return;
    const project = await projectRepository.findById(task.projet);
    if (!project) {
      throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Projet introuvable', []);
    }
    if (user.role === 'CHEF_PROJET') {
      if (String(project.chefProjet) !== String(user.id)) {
        throw new ApiError(403, 'FORBIDDEN', 'Accès non autorisé à cette tâche', []);
      }
      return;
    }
    // EMPLOYE : voit seulement ses tâches assignées.
    if (!task.employe || String(task.employe) !== String(user.id)) {
      throw new ApiError(403, 'FORBIDDEN', 'Accès non autorisé à cette tâche', []);
    }
  },
};

module.exports = taskService;
module.exports.serializeTask = serializeTask;
