const Task = require('../models/task.model');
const { toObjectId } = require('../utils/mongo');

// Statuts considérés comme « actifs » (non terminés) pour la règle de
// suppression d'un employé (EMPLOYEE_HAS_ACTIVE_TASKS).
const ACTIVE_STATUSES = ['NON_COMMENCEE', 'EN_COURS'];

const taskRepository = {
  findAll(filter = {}, sort = { createdAt: -1 }) {
    return Task.find(filter).sort(sort);
  },

  findById(id) {
    return Task.findById(id);
  },

  create(data) {
    return Task.create(data);
  },

  findByIdAndUpdate(id, data) {
    return Task.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  },

  findByIdAndDelete(id) {
    return Task.findByIdAndDelete(id);
  },

  findByProject(projectId, extraFilter = {}) {
    return Task.find({ projet: projectId, ...extraFilter }).sort({ createdAt: -1 });
  },

  findByEmployee(employeId) {
    return Task.find({ employe: employeId }).sort({ createdAt: -1 });
  },

  countByProject(projectId) {
    return Task.countDocuments({ projet: projectId });
  },

  countActiveByEmployee(employeId) {
    return Task.countDocuments({ employe: employeId, statut: { $in: ACTIVE_STATUSES } });
  },

  findProjectIdsByEmployee(employeId) {
    return Task.distinct('projet', { employe: employeId }).exec();
  },

  async hasTaskInProject(employeId, projectId) {
    const doc = await Task.findOne({ employe: employeId, projet: projectId }).lean().exec();
    return !!doc;
  },

  /**
   * Liste paginée via un pipeline d'agrégation (sprint 3).
   * L'agrégation permet le tri par poids de priorité/statut (ordre sémantique)
   * et renvoie le total pour la pagination.
   *
   * @param {object} filter - filtre déjà casté en ObjectId si nécessaire
   * @param {string} sortField - 'titre' | 'dateLimite' | 'priorite' | 'statut' | 'createdAt'
   * @param {1|-1} sortOrder - 1 asc, -1 desc
   * @param {number} page - page courante (à partir de 1)
   * @param {number} limit - taille de page
   * @returns {Promise<{ data: object[], total: number }>}
   */
  async aggregatePaginated(filter, sortField, sortOrder, page, limit) {
    const priorityWeight = {
      $switch: {
        branches: [
          { case: { $eq: ['$priorite', 'FAIBLE'] }, then: 1 },
          { case: { $eq: ['$priorite', 'MOYENNE'] }, then: 2 },
          { case: { $eq: ['$priorite', 'HAUTE'] }, then: 3 },
        ],
        default: 2,
      },
    };
    const statusWeight = {
      $switch: {
        branches: [
          { case: { $eq: ['$statut', 'NON_COMMENCEE'] }, then: 1 },
          { case: { $eq: ['$statut', 'EN_COURS'] }, then: 2 },
          { case: { $eq: ['$statut', 'TERMINEE'] }, then: 3 },
        ],
        default: 1,
      },
    };

    const sortKeyMap = {
      titre: 'titre',
      dateLimite: 'dateLimite',
      priorite: '__priorityWeight',
      statut: '__statusWeight',
      createdAt: 'createdAt',
    };
    const sortKey = sortKeyMap[sortField] || 'createdAt';
    const skip = (page - 1) * limit;

    const pipeline = [
      { $match: filter },
      { $addFields: { __priorityWeight: priorityWeight, __statusWeight: statusWeight } },
      { $sort: { [sortKey]: sortOrder } },
      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limit }],
          total: [{ $count: 'count' }],
        },
      },
    ];

    const result = await Task.aggregate(pipeline).exec();
    const data = result[0].data;
    const total = result[0].total.length > 0 ? result[0].total[0].count : 0;
    return { data, total };
  },

  /**
   * Répartition des tâches d'un projet par statut (sprint 3).
   * @returns {Promise<{total:number, nonCommencee:number, enCours:number, terminee:number}>}
   */
  async countByStatut(projectId) {
    const rows = await Task.aggregate([
      { $match: { projet: toObjectId(projectId) } },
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
   * Répartition des tâches groupée par projet (avancement résumé de la liste
   * des projets). Retourne un tableau de { _id, total, nonCommencee, enCours, terminee }.
   */
  async progressByProjectIds(projectIds) {
    const ids = projectIds.map(toObjectId);
    return Task.aggregate([
      { $match: { projet: { $in: ids } } },
      {
        $group: {
          _id: '$projet',
          total: { $sum: 1 },
          nonCommencee: { $sum: { $cond: [{ $eq: ['$statut', 'NON_COMMENCEE'] }, 1, 0] } },
          enCours: { $sum: { $cond: [{ $eq: ['$statut', 'EN_COURS'] }, 1, 0] } },
          terminee: { $sum: { $cond: [{ $eq: ['$statut', 'TERMINEE'] }, 1, 0] } },
        },
      },
    ]).exec();
  },
};

module.exports = taskRepository;
module.exports.ACTIVE_STATUSES = ACTIVE_STATUSES;
