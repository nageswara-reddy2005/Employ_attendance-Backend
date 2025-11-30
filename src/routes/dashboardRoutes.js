const express = require('express');
const { getEmployeeDashboard, getManagerDashboard } = require('../controllers/dashboardController');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// Employee dashboard
router.get('/employee', getEmployeeDashboard);

// Manager dashboard
router.get('/manager', roleMiddleware('manager'), getManagerDashboard);

module.exports = router;
