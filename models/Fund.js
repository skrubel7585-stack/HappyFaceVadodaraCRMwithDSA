// const mongoose = require("mongoose");

// const fundSchema = new mongoose.Schema({
//   fundname: { type: String, required: true }, // Name of the fund
// }, {
//   timestamps: true // automatically adds createdAt and updatedAt
// });

// module.exports = mongoose.model("Fund", fundSchema);

// models/Fund.js
// models/Fund.js
const { pool } = require('../config/db');

class Fund {
    // নতুন ফান্ড তৈরি
    static async create(fundData) {
        try {
            const { fundsname, status = "Verified" } = fundData;
            const [result] = await pool.query(
                'INSERT INTO funds (fundsname, status, date) VALUES (?, ?, NOW())',
                [fundsname, status]
            );
            return { id: result.insertId, fundsname, status };
        } catch (error) {
            console.error('Create fund error:', error);
            throw error;
        }
    }
    
    // সব ফান্ড পাওয়া
    static async findAll() {
        try {
            const [rows] = await pool.query(
                'SELECT id, fundsname, date, status FROM funds WHERE status = "Verified" ORDER BY date DESC'
            );
            return rows;
        } catch (error) {
            console.error('Find all funds error:', error);
            throw error;
        }
    }
    
    // সব ফান্ড পাওয়া (এডমিনের জন্য - সব স্ট্যাটাস)
    static async findAllForAdmin() {
        try {
            const [rows] = await pool.query(
                'SELECT id, fundsname, date, status FROM funds ORDER BY date DESC'
            );
            return rows;
        } catch (error) {
            console.error('Find all funds for admin error:', error);
            throw error;
        }
    }
    
    // আইডি দ্বারা ফান্ড খোঁজা
    static async findById(id) {
        try {
            const [rows] = await pool.query(
                'SELECT id, fundsname, date, status FROM funds WHERE id = ?',
                [id]
            );
            return rows[0] || null;
        } catch (error) {
            console.error('Find fund by id error:', error);
            throw error;
        }
    }
    
    // ফান্ডের মোট ডোনেশন সহ ডাটা
    static async findAllWithTotal() {
        try {
            // প্রথমে সব ফান্ড দেখি
            const [allFunds] = await pool.query('SELECT * FROM funds WHERE status = "Verified"');
            console.log("All funds:", allFunds);
            
            // যদি ফান্ড না থাকে
            if (allFunds.length === 0) {
                console.log("No funds found in database");
                return [];
            }
            
            // কুয়েরি - fundamount টেবিলের status "Verified" চেক করুন
            const query = `
                SELECT 
                    f.id,
                    f.fundsname,
                    f.date,
                    f.status as fund_status,
                    COALESCE(SUM(fa.amount), 0) as totalAmount,
                    COUNT(fa.id) as totalDonations
                FROM funds f
                LEFT JOIN fundamount fa ON f.id = fa.fundid AND fa.status = "Verified"
                WHERE f.status = "Verified"
                GROUP BY f.id, f.fundsname, f.date, f.status
                ORDER BY f.date DESC
            `;
            
            const [rows] = await pool.query(query);
            console.log("Funds with totals:", rows);
            
            return rows;
        } catch (error) {
            console.error('Get funds with total error:', error);
            throw error;
        }
    }
    
    // ফান্ড ডিটেইলস সহ ডোনেশন
    static async findDetailsWithDonations(fundid) {
        try {
            // ফান্ডের তথ্য
            const [fundRows] = await pool.query(
                'SELECT id, fundsname, date, status FROM funds WHERE id = ? AND status = "Verified"',
                [fundid]
            );
            
            if (fundRows.length === 0) return null;
            
            const fund = fundRows[0];
            
            // ডোনেশন গুলো
            const [donations] = await pool.query(
                `SELECT id, donationid, donorid, fundname, fundid, amount, method, status, date 
                 FROM fundamount 
                 WHERE fundid = ? AND status = "Verified" 
                 ORDER BY date DESC`,
                [fundid]
            );
            
            // মোট_amount
            const [totalResult] = await pool.query(
                'SELECT COALESCE(SUM(amount), 0) as total FROM fundamount WHERE fundid = ? AND status = "Verified"',
                [fundid]
            );
            
            return {
                fund,
                donations,
                totalAmount: totalResult[0].total,
                totalDonations: donations.length
            };
        } catch (error) {
            console.error('Get fund details error:', error);
            throw error;
        }
    }
    
    // ফান্ড আপডেট
    static async update(id, updateData) {
        try {
            const { fundsname, status } = updateData;
            let query = 'UPDATE funds SET ';
            const values = [];
            
            if (fundsname) {
                query += 'fundsname = ?, ';
                values.push(fundsname);
            }
            if (status) {
                query += 'status = ?, ';
                values.push(status);
            }
            
            query = query.slice(0, -2); // Remove last comma
            query += ' WHERE id = ?';
            values.push(id);
            
            const [result] = await pool.query(query, values);
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Update fund error:', error);
            throw error;
        }
    }
    
    // ফান্ড ডিলিট (সফট ডিলিট)
    static async delete(id) {
        try {
            const [result] = await pool.query(
                'UPDATE funds SET status = "Inactive" WHERE id = ?',
                [id]
            );
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Delete fund error:', error);
            throw error;
        }
    }
    
    // ফান্ড হার্ড ডিলিট
    static async hardDelete(id) {
        try {
            const [result] = await pool.query('DELETE FROM funds WHERE id = ?', [id]);
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Hard delete fund error:', error);
            throw error;
        }
    }
}

module.exports = Fund;