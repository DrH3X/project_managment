const express = require('express');
const router = express.Router();
const { authenticate } = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');
const dashboardController = require('../controllers/dashboard.controller');

// Le tableau de bord est réservé à l'administrateur.
router.use(authenticate, authorize('ADMIN'));
router.get('/stats', dashboardController.getStats);

module.exports = router;
