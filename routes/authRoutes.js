// routes/authRoutes.js
const express = require('express');
const router = express.Router();
const donorController = require('../controllers/donarController');
const donorControlleradmin = require('../controllers/authController');

// Register donor
router.post('/registerdonor', donorController.createDonor);

// Admin login
router.post('/login', donorControlleradmin.adminLogin);

// Get all users
router.get('/user', donorController.getAllDonors);

module.exports = router;