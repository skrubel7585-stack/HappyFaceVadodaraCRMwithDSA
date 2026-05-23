// routes/userRoutes.js
const express = require('express');
const router = express.Router();
const donorController = require('../controllers/donarController');
const authMiddleware = require('../middleware/authMiddleware');

// Get all donors (protected)
router.get('/all', authMiddleware, donorController.getAllDonors);

// Get donor by ID
router.get('/:id', authMiddleware, donorController.getDonorById);

// Update donor
router.put('/update/:id', authMiddleware, donorController.updateDonor);

// Delete donor
router.delete('/delete/:id', authMiddleware, donorController.deleteDonor);

module.exports = router;