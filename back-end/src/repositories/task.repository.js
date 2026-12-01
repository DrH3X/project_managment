const Task = require('../models/task.model');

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
};

module.exports = taskRepository;
module.exports.ACTIVE_STATUSES = ACTIVE_STATUSES;
