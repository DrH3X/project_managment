const projectRepository = require('../repositories/project.repository');
const taskRepository = require('../repositories/task.repository');
const ApiError = require('../utils/ApiError');

function serializeProject(p) {
  if (!p) return null;
  return {
    id: p._id.toString(),
    nom: p.nom,
    description: p.description ?? '',
    dateDebut: p.dateDebut ? p.dateDebut.toISOString() : null,
    dateFin: p.dateFin ? p.dateFin.toISOString() : null,
    statut: p.statut,
    chefProjet: p.chefProjet ? p.chefProjet.toString() : null,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

function toValidDate(value) {
  const d = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

const projectService = {
  async createProject(user, data) {
    if (user.role !== 'CHEF_PROJET') {
      throw new ApiError(403, 'FORBIDDEN', 'Seul un chef de projet peut créer un projet', []);
    }

    const debut = toValidDate(data.dateDebut);
    const fin = toValidDate(data.dateFin);
    if (!debut || !fin) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Dates invalides', []);
    }
    if (fin < debut) {
      throw new ApiError(
        422,
        'DATE_RANGE_INVALID',
        'La date de fin doit être postérieure ou égale à la date de début',
        []
      );
    }

    const exists = await projectRepository.nameExists(data.nom);
    if (exists) {
      throw new ApiError(409, 'PROJECT_NAME_TAKEN', 'Ce nom de projet est déjà utilisé', []);
    }

    const project = await projectRepository.create({
      nom: data.nom,
      description: data.description ?? '',
      dateDebut: debut,
      dateFin: fin,
      statut: 'NON_COMMENCE', // Statut initial forcé, recalculé automatiquement (sprint 3).
      chefProjet: user.id,
    });
    return serializeProject(project);
  },

  /**
   * Liste les projets selon la visibilité par rôle, avec filtre optionnel
   * par statut (sprint 3) et avancement résumé de chaque projet.
   */
  async listProjects(user, query = {}) {
    let projects;
    if (user.role === 'ADMIN') {
      projects = await projectRepository.findAll(query.statut ? { statut: query.statut } : {});
    } else if (user.role === 'CHEF_PROJET') {
      const f = { chefProjet: user.id };
      if (query.statut) f.statut = query.statut;
      projects = await projectRepository.findAll(f);
    } else {
      // EMPLOYE : projets auxquels il participe (via les tâches qui lui sont assignées).
      const projectIds = await taskRepository.findProjectIdsByEmployee(user.id);
      if (projectIds.length === 0) return [];
      const f = { _id: { $in: projectIds } };
      if (query.statut) f.statut = query.statut;
      projects = await projectRepository.findAll(f);
    }

    // Avancement résumé de chaque projet (batch pour éviter N+1).
    const ids = projects.map((p) => p._id);
    const progressRows = ids.length ? await taskRepository.progressByProjectIds(ids) : [];
    const progressMap = {};
    progressRows.forEach((r) => {
      progressMap[String(r._id)] = r;
    });

    return projects.map((p) => {
      const serialized = serializeProject(p);
      serialized.avancement = this._summarizeProgress(progressMap[String(p._id)]);
      return serialized;
    });
  },

  async getProject(user, id) {
    const project = await projectRepository.findById(id);
    if (!project) {
      throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Projet introuvable', []);
    }
    await this._checkVisibility(user, project);
    return serializeProject(project);
  },

  /**
   * GET /api/projects/:id/progress (sprint 3) : nombre total de tâches,
   * répartition par statut, pourcentage de tâches terminées.
   */
  async getProjectProgress(user, id) {
    const project = await projectRepository.findById(id);
    if (!project) {
      throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Projet introuvable', []);
    }
    await this._checkVisibility(user, project);
    const counts = await taskRepository.countByStatut(project._id);
    const total = counts.total;
    const pourcentage = total > 0 ? Math.round((counts.terminee / total) * 100) : 0;
    return {
      total,
      parStatut: {
        NON_COMMENCEE: counts.nonCommencee,
        EN_COURS: counts.enCours,
        TERMINEE: counts.terminee,
      },
      pourcentageTerminees: pourcentage,
    };
  },

  async updateProject(user, id, data) {
    const project = await projectRepository.findById(id);
    if (!project) {
      throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Projet introuvable', []);
    }
    this._checkOwner(user, project);

    const update = {};

    if (data.nom !== undefined && data.nom !== project.nom) {
      const exists = await projectRepository.nameExists(data.nom, id);
      if (exists) {
        throw new ApiError(409, 'PROJECT_NAME_TAKEN', 'Ce nom de projet est déjà utilisé', []);
      }
      update.nom = data.nom;
    }

    if (data.description !== undefined) {
      update.description = data.description;
    }

    const debut = data.dateDebut !== undefined ? toValidDate(data.dateDebut) : project.dateDebut;
    const fin = data.dateFin !== undefined ? toValidDate(data.dateFin) : project.dateFin;
    if (!debut || !fin) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Dates invalides', []);
    }
    if (fin < debut) {
      throw new ApiError(
        422,
        'DATE_RANGE_INVALID',
        'La date de fin doit être postérieure ou égale à la date de début',
        []
      );
    }
    if (data.dateDebut !== undefined) update.dateDebut = debut;
    if (data.dateFin !== undefined) update.dateFin = fin;

    // Le statut n'est jamais modifié par cette route (calculé automatiquement).
    const updated = await projectRepository.findByIdAndUpdate(id, update);
    return serializeProject(updated);
  },

  async deleteProject(user, id) {
    const project = await projectRepository.findById(id);
    if (!project) {
      throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Projet introuvable', []);
    }
    this._checkOwner(user, project);

    // Règle métier (sprint 2) : un projet ne peut pas être supprimé s'il possède
    // encore des tâches (409 PROJECT_HAS_TASKS).
    const taskCount = await taskRepository.countByProject(project._id);
    if (taskCount > 0) {
      throw new ApiError(
        409,
        'PROJECT_HAS_TASKS',
        'Impossible de supprimer un projet possédant des tâches',
        []
      );
    }

    await projectRepository.findByIdAndDelete(id);
  },

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------

  /**
   * Avancement résumé d'un projet à partir d'une ligne d'agrégation.
   */
  _summarizeProgress(row) {
    if (!row) {
      return {
        total: 0,
        nonCommencee: 0,
        enCours: 0,
        terminee: 0,
        pourcentageTerminees: 0,
      };
    }
    const total = row.total || 0;
    const terminee = row.terminee || 0;
    return {
      total,
      nonCommencee: row.nonCommencee || 0,
      enCours: row.enCours || 0,
      terminee,
      pourcentageTerminees: total > 0 ? Math.round((terminee / total) * 100) : 0,
    };
  },

  async _checkVisibility(user, project) {
    if (user.role === 'ADMIN') return;
    if (user.role === 'CHEF_PROJET') {
      if (String(project.chefProjet) !== String(user.id)) {
        throw new ApiError(403, 'FORBIDDEN', 'Accès non autorisé à ce projet', []);
      }
      return;
    }
    // EMPLOYE : participe s'il a au moins une tâche dans ce projet.
    const has = await taskRepository.hasTaskInProject(user.id, project._id);
    if (!has) {
      throw new ApiError(403, 'FORBIDDEN', 'Accès non autorisé à ce projet', []);
    }
  },

  _checkOwner(user, project) {
    if (user.role !== 'CHEF_PROJET' || String(project.chefProjet) !== String(user.id)) {
      throw new ApiError(
        403,
        'FORBIDDEN',
        'Seul le chef de projet propriétaire peut modifier ou supprimer ce projet',
        []
      );
    }
  },
};

module.exports = projectService;
module.exports.serializeProject = serializeProject;
