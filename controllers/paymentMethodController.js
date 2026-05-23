// controllers/paymentMethodController.js
const { pool } = require('../config/db');

// Create a new payment method
exports.createPaymentMethod = async (req, res) => {
    try {
        const { name } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({ 
                success: false,
                msg: "Payment method name is required" 
            });
        }

        // Check if payment method already exists
        const [existing] = await pool.query(
            'SELECT * FROM paymentmetod WHERE name = ?',
            [name.trim()]
        );
        
        if (existing.length > 0) {
            return res.status(400).json({ 
                success: false,
                msg: "Payment method already exists" 
            });
        }

        // Create new payment method
        const [result] = await pool.query(
            'INSERT INTO paymentmetod (name, status, date) VALUES (?, 1, NOW())',
            [name.trim()]
        );

        const [newMethod] = await pool.query(
            'SELECT id, name, status, date FROM paymentmetod WHERE id = ?',
            [result.insertId]
        );

        res.status(201).json({ 
            success: true,
            msg: "Payment method created successfully", 
            paymentMethod: newMethod[0]
        });
    } catch (err) {
        console.error("PaymentMethod creation error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server error", 
            error: err.message 
        });
    }
};

// Get all payment methods
exports.getAllPaymentMethods = async (req, res) => {
    try {
        const [methods] = await pool.query(
            'SELECT id, name, status, date FROM paymentmetod ORDER BY date DESC'
        );
        
        res.json({ 
            success: true,
            msg: "Payment methods fetched successfully", 
            paymentMethods: methods 
        });
    } catch (err) {
        console.error("Fetch payment methods error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server error", 
            error: err.message 
        });
    }
};

// Get payment method by ID
exports.getPaymentMethodById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const [methods] = await pool.query(
            'SELECT id, name, status, date FROM paymentmetod WHERE id = ?',
            [id]
        );
        
        if (methods.length === 0) {
            return res.status(404).json({ 
                success: false,
                msg: "Payment method not found" 
            });
        }
        
        res.json({ 
            success: true,
            msg: "Payment method fetched successfully", 
            paymentMethod: methods[0] 
        });
    } catch (err) {
        console.error("Fetch payment method error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server error", 
            error: err.message 
        });
    }
};

// Update payment method
exports.updatePaymentMethod = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, status } = req.body;
        
        // Check if payment method exists
        const [existing] = await pool.query(
            'SELECT * FROM paymentmetod WHERE id = ?',
            [id]
        );
        
        if (existing.length === 0) {
            return res.status(404).json({ 
                success: false,
                msg: "Payment method not found" 
            });
        }
        
        // If name is being changed, check for duplicates
        if (name && name.trim() !== existing[0].name) {
            const [duplicate] = await pool.query(
                'SELECT * FROM paymentmetod WHERE name = ? AND id != ?',
                [name.trim(), id]
            );
            if (duplicate.length > 0) {
                return res.status(400).json({ 
                    success: false,
                    msg: "Payment method name already exists" 
                });
            }
        }
        
        // Build update query
        const updates = [];
        const values = [];
        
        if (name) {
            updates.push('name = ?');
            values.push(name.trim());
        }
        if (status !== undefined) {
            updates.push('status = ?');
            values.push(status);
        }
        
        if (updates.length === 0) {
            return res.status(400).json({ 
                success: false,
                msg: "No fields to update" 
            });
        }
        
        values.push(id);
        await pool.query(
            `UPDATE paymentmetod SET ${updates.join(', ')} WHERE id = ?`,
            values
        );
        
        const [updated] = await pool.query(
            'SELECT id, name, status, date FROM paymentmetod WHERE id = ?',
            [id]
        );
        
        res.json({ 
            success: true,
            msg: "Payment method updated successfully", 
            paymentMethod: updated[0]
        });
    } catch (err) {
        console.error("Update payment method error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server error", 
            error: err.message 
        });
    }
};

// Delete payment method (soft delete - status 0)
// exports.deletePaymentMethod = async (req, res) => {
//     try {
//         const { id } = req.params;
        
//         // Check if payment method exists
//         const [existing] = await pool.query(
//             'SELECT * FROM paymentmetod WHERE id = ?',
//             [id]
//         );
        
//         if (existing.length === 0) {
//             return res.status(404).json({ 
//                 success: false,
//                 msg: "Payment method not found" 
//             });
//         }
        
//         // Soft delete - set status to 0
//         await pool.query(
//             'UPDATE paymentmetod SET status = 0 WHERE id = ?',
//             [id]
//         );
        
//         res.json({ 
//             success: true,
//             msg: "Payment method deleted successfully" 
//         });
//     } catch (err) {
//         console.error("Delete payment method error:", err);
//         res.status(500).json({ 
//             success: false,
//             msg: "Server error", 
//             error: err.message 
//         });
//     }
// };

// Hard delete payment method (permanently remove)
exports.deletePaymentMethod = async (req, res) => {
    try {
        const { id } = req.params;
        
        const [existing] = await pool.query(
            'SELECT * FROM paymentmetod WHERE id = ?',
            [id]
        );
        
        if (existing.length === 0) {
            return res.status(404).json({ 
                success: false,
                msg: "Payment method not found" 
            });
        }
        
        await pool.query('DELETE FROM paymentmetod WHERE id = ?', [id]);
        
        res.json({ 
            success: true,
            msg: "Payment method permanently deleted" 
        });
    } catch (err) {
        console.error("Hard delete payment method error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server error", 
            error: err.message 
        });
    }
};

// Get active payment methods only (status = 1)
exports.getActivePaymentMethods = async (req, res) => {
    try {
        const [methods] = await pool.query(
            'SELECT id, name, status, date FROM paymentmetod WHERE status = 1 ORDER BY name ASC'
        );
        
        res.json({ 
            success: true,
            msg: "Active payment methods fetched successfully", 
            paymentMethods: methods 
        });
    } catch (err) {
        console.error("Fetch active payment methods error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server error", 
            error: err.message 
        });
    }
};

// Get inactive payment methods only (status = 0)
exports.getInactivePaymentMethods = async (req, res) => {
    try {
        const [methods] = await pool.query(
            'SELECT id, name, status, date FROM paymentmetod WHERE status = 0 ORDER BY name ASC'
        );
        
        res.json({ 
            success: true,
            msg: "Inactive payment methods fetched successfully", 
            paymentMethods: methods 
        });
    } catch (err) {
        console.error("Fetch inactive payment methods error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server error", 
            error: err.message 
        });
    }
};

// Get payment method statistics
exports.getPaymentMethodStats = async (req, res) => {
    try {
        const [total] = await pool.query(
            'SELECT COUNT(*) as total FROM paymentmetod'
        );
        
        const [active] = await pool.query(
            'SELECT COUNT(*) as active FROM paymentmetod WHERE status = 1'
        );
        
        const [inactive] = await pool.query(
            'SELECT COUNT(*) as inactive FROM paymentmetod WHERE status = 0'
        );
        
        const [allMethods] = await pool.query(
            'SELECT id, name, status, date FROM paymentmetod ORDER BY date DESC'
        );
        
        res.json({ 
            success: true,
            msg: "Statistics fetched successfully",
            stats: {
                total: total[0].total,
                active: active[0].active,
                inactive: inactive[0].inactive,
                allMethods: allMethods
            }
        });
    } catch (err) {
        console.error("Get stats error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server error", 
            error: err.message 
        });
    }
};