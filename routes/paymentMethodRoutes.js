// routes/paymentMethodRoutes.js
const express = require("express");
const router = express.Router();
const paymentMethodController = require("../controllers/paymentMethodController");
const authMiddleware = require("../middleware/authMiddleware");

// Create payment method
router.post("/payment-methods/add", authMiddleware, paymentMethodController.createPaymentMethod);

// Get all payment methods
router.get("/payment-methods/all", paymentMethodController.getAllPaymentMethods);

// Get payment method by ID
router.get("/payment-methods/:id", paymentMethodController.getPaymentMethodById);

// Update payment method
router.put("/payment-methods/update/:id", authMiddleware, paymentMethodController.updatePaymentMethod);

// Delete payment method (soft delete)
router.delete("/payment-methods/delete/:id", authMiddleware, paymentMethodController.deletePaymentMethod);

// Hard delete payment method
// router.delete("/payment-methods/hard-delete/:id", authMiddleware, paymentMethodController.hardDeletePaymentMethod);

// Get active payment methods
router.get("/payment-methods/active/all", paymentMethodController.getActivePaymentMethods);

// Get inactive payment methods
router.get("/payment-methods/inactive/all", paymentMethodController.getInactivePaymentMethods);

// Get payment method statistics
router.get("/payment-methods/stats/all", authMiddleware, paymentMethodController.getPaymentMethodStats);

module.exports = router;