// const mongoose = require("mongoose");
// const { v4: uuidv4 } = require("uuid");

// const donationSchema = new mongoose.Schema({
//   donationid: {
//     type: String,
//     default: uuidv4,
//     unique: true,
//   },
//   donor: {
//     type: mongoose.Schema.Types.ObjectId, // reference to donor collection
//     ref: "Donor",
//     required: true,
//   },
//   date: {
//     type: Date,
//     required: true,
//     default: Date.now,
//   },
//   amount: {
//     type: Number,
//     required: true,
//   },
//   fund: {
//     type: mongoose.Schema.Types.ObjectId, // reference to fund collection
//     ref: "Fund",
//     required: true,
//   },
//   paymentMethod: {
//     type: mongoose.Schema.Types.ObjectId,
//     ref: "PaymentMethod",
//     required: true,
//   },
// }, { timestamps: true }); // adds createdAt and updatedAt

// module.exports = mongoose.model("Donation", donationSchema);


// models/Donation.js
const { pool } = require('../config/db');

class Donation {
    // সব ডোনেশন পাওয়া
    static async findAll(filters = {}) {
        try {
            let query = 'SELECT * FROM donations WHERE 1=1';
            const params = [];
            
            if (filters.status) {
                query += ' AND status = ?';
                params.push(filters.status);
            }
            
            if (filters.fund) {
                query += ' AND fund = ?';
                params.push(filters.fund);
            }
            
            query += ' ORDER BY createdate DESC';
            
            const [rows] = await pool.query(query, params);
            return rows;
        } catch (error) {
            console.error('Find all donations error:', error);
            throw error;
        }
    }
    
    // ডোনেশন আইডি দ্বারা খোঁজা
    static async findByDonationId(donationid) {
        try {
            const [rows] = await pool.query(
                'SELECT * FROM donations WHERE donationid = ?',
                [donationid]
            );
            return rows[0] || null;
        } catch (error) {
            console.error('Find by donation id error:', error);
            throw error;
        }
    }
    
    // নতুন ডোনেশন তৈরি
    static async create(donationData) {
        try {
            const { donationid, nameid, date, amount, fund, paymentmethod, status = 1 } = donationData;
            const [result] = await pool.query(
                `INSERT INTO donations (donationid, nameid, date, amount, fund, paymentmethod, status, createdate) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
                [donationid, nameid, date, amount, fund, paymentmethod, status]
            );
            return { id: result.insertId, ...donationData };
        } catch (error) {
            console.error('Create donation error:', error);
            throw error;
        }
    }
    
    // ডোনেশন আপডেট
    static async update(donationid, updateData) {
        try {
            const fields = [];
            const values = [];
            
            const allowedFields = ['nameid', 'date', 'amount', 'fund', 'paymentmethod', 'status'];
            
            for (const [key, value] of Object.entries(updateData)) {
                if (allowedFields.includes(key) && value !== undefined) {
                    fields.push(`${key} = ?`);
                    values.push(value);
                }
            }
            
            if (fields.length === 0) return false;
            
            values.push(donationid);
            const [result] = await pool.query(
                `UPDATE donations SET ${fields.join(', ')} WHERE donationid = ?`,
                values
            );
            
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Update donation error:', error);
            throw error;
        }
    }
    
    // ডোনেশন ডিলিট (সফট ডিলিট - status 0)
    static async delete(donationid) {
        try {
            const [result] = await pool.query(
                'UPDATE donations SET status = 0 WHERE donationid = ?',
                [donationid]
            );
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Delete donation error:', error);
            throw error;
        }
    }
}

module.exports = Donation;