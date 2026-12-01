const express = require('express');
const router = express.Router();
const { authenticate } = require('../middlewares/auth.middleware');
const { validate } = require('../middlewares/validate.middleware');
const {
  createProjectBodySchema,
  updateProjectBodySchema,
} = require('../validators/project.validator');
const { idParamsSchema } = require('../validators/common.validator');
const {
  createTaskBodySchema,
  projectIdParamsSchema,
} = require('../validators/task.validator');
const projectController = require('../controllers/project.controller');
const taskController = require('../controllers/task.controller');

// Toutes les routes projets nécessitent une authentification.
// Le contrôle d'accès par rôle (création CHEF_PROJET, visibilité, propriétaire)
// est appliqué dans le service.
router.use(authenticate);

// CRUD projet.
router.post('/', validate(createProjectBodySchema, 'body'), projectController.createProject);
router.get('/', projectController.listProjects);
router.get('/:id', validate(idParamsSchema, 'params'), projectController.getProject);
router.put(
  '/:id',
  validate(idParamsSchema, 'params'),
  validate(updateProjectBodySchema, 'body'),
  projectController.updateProject
);
router.delete('/:id', validate(idParamsSchema, 'params'), projectController.deleteProject);

// Tâches imbriquées sous un projet (sprint 2).
router.post(
  '/:projectId/tasks',
  validate(projectIdParamsSchema, 'params'),
  validate(createTaskBodySchema, 'body'),
  taskController.createTaskInProject
);
router.get(
  '/:projectId/tasks',
  validate(projectIdParamsSchema, 'params'),
  taskController.listTasksInProject
);

module.exports = router;
