const express = require("express");
const router = express.Router();
const fundController = require("../controllers/fundController");
const authMiddleware = require("../middleware/authMiddleware");

// ==========================
// Fund Routes
// ==========================

// Create a new fund
router.post("/funds/add", fundController.createFund);

// Get all funds with total donations
router.get("/funds/all", fundController.getFundsWithTotal);

// Get a single fund details with donations
router.get("/funds/:fundid", fundController.getFundDetails);

// Update fund
router.put("/funds/update/:id", authMiddleware, fundController.updateFund);

// Delete fund (soft delete)
router.delete("/funds/delete/:id", authMiddleware, fundController.deleteFund);

// Hard delete fund (permanently)
// router.delete("/funds/hard-delete/:id", authMiddleware, fundController.hardDeleteFund);

// ==========================
// FundAmount / Donations Routes
// ==========================

// Add a donation to a fund
router.post("/funds/donation/add", authMiddleware, fundController.createFundAmount);

// Deactivate a donation
router.patch("/funds/donation/deactivate/:donationid", authMiddleware, fundController.deactivateDonation);

module.exports = router;