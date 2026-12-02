const Task = require('../models/task.model');
const Project = require('../models/project.model');

/**
 * Accès aux données pour les statistiques du tableau de bord (sprint 4).
 * Toutes les requêtes sont globales (réservées à l'administrateur).
 */
const dashboardRepository = {
  countProjects() {
    return Project.countDocuments({});
  },

  countProjectsByStatut(statut) {
    return Project.countDocuments({ statut });
  },

  countTasks() {
    return Task.countDocuments({});
  },

  /**
   * Répartition des tâches par statut + total, en une seule agrégation.
   * @returns {Promise<{total, nonCommencee, enCours, terminee}>}
   */
  async taskStatutBreakdown() {
    const rows = await Task.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          nonCommencee: { $sum: { $cond: [{ $eq: ['$statut', 'NON_COMMENCEE'] }, 1, 0] } },
          enCours: { $sum: { $cond: [{ $eq: ['$statut', 'EN_COURS'] }, 1, 0] } },
          terminee: { $sum: { $cond: [{ $eq: ['$statut', 'TERMINEE'] }, 1, 0] } },
        },
      },
    ]).exec();
    if (rows.length === 0) {
      return { total: 0, nonCommencee: 0, enCours: 0, terminee: 0 };
    }
    const r = rows[0];
    return {
      total: r.total,
      nonCommencee: r.nonCommencee,
      enCours: r.enCours,
      terminee: r.terminee,
    };
  },

  /**
   * Répartition des tâches par priorité.
   * @returns {Promise<{faible, moyenne, haute}>}
   */
  async taskPrioriteBreakdown() {
    const rows = await Task.aggregate([
      {
        $group: {
          _id: null,
          faible: { $sum: { $cond: [{ $eq: ['$priorite', 'FAIBLE'] }, 1, 0] } },
          moyenne: { $sum: { $cond: [{ $eq: ['$priorite', 'MOYENNE'] }, 1, 0] } },
          haute: { $sum: { $cond: [{ $eq: ['$priorite', 'HAUTE'] }, 1, 0] } },
        },
      },
    ]).exec();
    if (rows.length === 0) {
      return { faible: 0, moyenne: 0, haute: 0 };
    }
    const r = rows[0];
    return { faible: r.faible, moyenne: r.moyenne, haute: r.haute };
  },

  /**
   * Nombre de tâches en retard : date limite dépassée et non terminée.
   */
  countLateTasks(now) {
    return Task.countDocuments({
      dateLimite: { $lt: now },
      statut: { $ne: 'TERMINEE' },
    });
  },
};

module.exports = dashboardRepository;
