const express = require('express');
const router = express.Router();
const { authenticate } = require('../middlewares/auth.middleware');
const { validate } = require('../middlewares/validate.middleware');
const { idParamsSchema } = require('../validators/common.validator');
const {
  updateTaskBodySchema,
  assignBodySchema,
  statusBodySchema,
  priorityBodySchema,
  taskListQuerySchema,
} = require('../validators/task.validator');
const taskController = require('../controllers/task.controller');

// Toutes les routes tâches nécessitent une authentification.
// Le contrôle d'accès (propriétaire / employé assigné) est appliqué dans le service.
router.use(authenticate);

// Liste paginée/filtrée/triée (sprint 3).
router.get('/', validate(taskListQuerySchema, 'query'), taskController.listAll);

// IMPORTANT : /mine doit être déclaré AVANT /:id pour ne pas être capturé.
router.get('/mine', validate(taskListQuerySchema, 'query'), taskController.listMine);

router.get('/:id', validate(idParamsSchema, 'params'), taskController.getTask);
router.put(
  '/:id',
  validate(idParamsSchema, 'params'),
  validate(updateTaskBodySchema, 'body'),
  taskController.updateTask
);
router.delete('/:id', validate(idParamsSchema, 'params'), taskController.deleteTask);
router.patch(
  '/:id/assign',
  validate(idParamsSchema, 'params'),
  validate(assignBodySchema, 'body'),
  taskController.assignTask
);
router.patch(
  '/:id/status',
  validate(idParamsSchema, 'params'),
  validate(statusBodySchema, 'body'),
  taskController.updateStatus
);
router.patch(
  '/:id/priority',
  validate(idParamsSchema, 'params'),
  validate(priorityBodySchema, 'body'),
  taskController.updatePriority
);

module.exports = router;
