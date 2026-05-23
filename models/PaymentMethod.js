// models/PaymentMethod.js
const { pool } = require('../config/db');

class PaymentMethod {
    // Create a new payment method
    static async create(paymentMethodData) {
        try {
            const { name, status = 0 } = paymentMethodData;
            const [result] = await pool.query(
                'INSERT INTO payment_methods (name, status, date) VALUES (?, ?, NOW())',
                [name.trim(), status]
            );
            return { id: result.insertId, name, status };
        } catch (error) {
            console.error('Create payment method error:', error);
            throw error;
        }
    }

    // Find payment method by name
    static async findByName(name) {
        try {
            const [rows] = await pool.query(
                'SELECT * FROM payment_methods WHERE name = ?',
                [name.trim()]
            );
            return rows[0] || null;
        } catch (error) {
            console.error('Find by name error:', error);
            throw error;
        }
    }

    // Find payment method by ID
    static async findById(id) {
        try {
            const [rows] = await pool.query(
                'SELECT * FROM payment_methods WHERE id = ?',
                [id]
            );
            return rows[0] || null;
        } catch (error) {
            console.error('Find by id error:', error);
            throw error;
        }
    }

    // Get all payment methods
    static async findAll() {
        try {
            const [rows] = await pool.query(
                'SELECT id, name, status, date, created_at FROM payment_methods WHERE status = 1 ORDER BY created_at DESC'
            );
            return rows;
        } catch (error) {
            console.error('Find all payment methods error:', error);
            throw error;
        }
    }

    // Get all payment methods (including inactive - for admin)
    static async findAllForAdmin() {
        try {
            const [rows] = await pool.query(
                'SELECT id, name, status, date, created_at FROM payment_methods ORDER BY created_at DESC'
            );
            return rows;
        } catch (error) {
            console.error('Find all for admin error:', error);
            throw error;
        }
    }

    // Update payment method
    static async update(id, updateData) {
        try {
            const { name, status } = updateData;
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

            if (updates.length === 0) return false;

            values.push(id);
            const [result] = await pool.query(
                `UPDATE payment_methods SET ${updates.join(', ')} WHERE id = ?`,
                values
            );
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Update payment method error:', error);
            throw error;
        }
    }

    // Delete payment method (soft delete - set status 0)
    static async delete(id) {
        try {
            const [result] = await pool.query(
                'UPDATE payment_methods SET status = 0 WHERE id = ?',
                [id]
            );
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Delete payment method error:', error);
            throw error;
        }
    }

    // Hard delete payment method
    static async hardDelete(id) {
        try {
            const [result] = await pool.query(
                'DELETE FROM payment_methods WHERE id = ?',
                [id]
            );
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Hard delete payment method error:', error);
            throw error;
        }
    }

    // Get payment method count
    static async getCount() {
        try {
            const [rows] = await pool.query(
                'SELECT COUNT(*) as count FROM payment_methods WHERE status = 1'
            );
            return rows[0].count;
        } catch (error) {
            console.error('Get count error:', error);
            throw error;
        }
    }
}

module.exports = PaymentMethod;