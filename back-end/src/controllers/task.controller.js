const asyncHandler = require('../utils/asyncHandler');
const taskService = require('../services/task.service');

const createTaskInProject = asyncHandler(async (req, res) => {
  const task = await taskService.createTaskInProject(req.user, req.params.projectId, req.body);
  res.status(201).json({ task });
});

const listTasksInProject = asyncHandler(async (req, res) => {
  const tasks = await taskService.listTasksInProject(req.user, req.params.projectId);
  res.status(200).json({ data: tasks });
});

const listAll = asyncHandler(async (req, res) => {
  const result = await taskService.listAll(req.user, req.query);
  res.status(200).json(result);
});

const listMine = asyncHandler(async (req, res) => {
  const result = await taskService.listMine(req.user, req.query);
  res.status(200).json(result);
});

const getTask = asyncHandler(async (req, res) => {
  const task = await taskService.getTask(req.user, req.params.id);
  res.status(200).json({ task });
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(req.user, req.params.id, req.body);
  res.status(200).json({ task });
});

const deleteTask = asyncHandler(async (req, res) => {
  await taskService.deleteTask(req.user, req.params.id);
  res.status(204).send();
});

const assignTask = asyncHandler(async (req, res) => {
  const task = await taskService.assignTask(req.user, req.params.id, req.body.employeId);
  res.status(200).json({ task });
});

const updateStatus = asyncHandler(async (req, res) => {
  const task = await taskService.updateStatus(req.user, req.params.id, req.body.statut);
  res.status(200).json({ task });
});

const updatePriority = asyncHandler(async (req, res) => {
  const task = await taskService.updatePriority(req.user, req.params.id, req.body.priorite);
  res.status(200).json({ task });
});

module.exports = {
  createTaskInProject,
  listTasksInProject,
  listAll,
  listMine,
  getTask,
  updateTask,
  deleteTask,
  assignTask,
  updateStatus,
  updatePriority,
};
