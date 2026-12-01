const taskRepository = require('../repositories/task.repository');
const projectRepository = require('../repositories/project.repository');
const userRepository = require('../repositories/user.repository');
const ApiError = require('../utils/ApiError');

function serializeTask(t) {
  if (!t) return null;
  return {
    id: t._id.toString(),
    titre: t.titre,
    description: t.description ?? '',
    statut: t.statut,
    priorite: t.priorite,
    dateLimite: t.dateLimite ? t.dateLimite.toISOString() : null,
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
      // L'accès au projet suppose qu'il y participe (au moins une tâche).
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
   * GET /api/tasks/mine : tâches de l'employé connecté.
   * Un chef de projet ou un admin n'a pas de tâche assignée -> liste vide.
   */
  async listMine(user) {
    if (user.role !== 'EMPLOYE') {
      return [];
    }
    const tasks = await taskRepository.findByEmployee(user.id);
    return tasks.map(serializeTask);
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
    // Le statut et l'employé ne se modifient pas ici (PATCH /status, /assign).
    const updated = await taskRepository.findByIdAndUpdate(id, update);
    return serializeTask(updated);
  },

  async deleteTask(user, id) {
    const task = await taskRepository.findById(id);
    if (!task) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Tâche introuvable', []);
    }
    await this._loadProjectAndCheckOwner(user, task);
    await taskRepository.findByIdAndDelete(id);
  },

  async assignTask(user, id, employeId) {
    const task = await taskRepository.findById(id);
    if (!task) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Tâche introuvable', []);
    }
    await this._loadProjectAndCheckOwner(user, task);

    if (employeId === null) {
      const updated = await taskRepository.findByIdAndUpdate(id, { employe: null });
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
    return serializeTask(updated);
  },

  async updateStatus(user, id, statut) {
    const task = await taskRepository.findById(id);
    if (!task) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Tâche introuvable', []);
    }
    // Chef de projet propriétaire OU employé assigné. (ADMIN : consultation seule.)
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
  // Helpers
  // ------------------------------------------------------------------

  /**
   * La date limite doit être comprise entre dateDebut et dateFin du projet
   * (bornes incluses). Comparaison sur les horodatages complets.
   */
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
