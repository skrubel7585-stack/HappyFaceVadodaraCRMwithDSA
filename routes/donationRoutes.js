const express = require("express");
const router = express.Router();
const donationController = require("../controllers/donationController");

// Create donation
router.post("/create", donationController.createDonation);

// Fetch all donations (newest first)
router.get("/all", donationController.getAllDonations);

// Fetch donations by donor
router.get("/donor/:donorId", donationController.getDonationsByDonor);

// Fetch donations by fund
router.get("/fund/:fundId", donationController.getDonationsByFund);

// Update donation
router.put("/update/:id", donationController.updateDonation);

// Delete donation
router.delete("/delete/:id", donationController.deleteDonation);

// 🔥 নতুন API - শুধু active donations দেখাবে
router.get("/active", donationController.getActiveDonations);

module.exports = router;