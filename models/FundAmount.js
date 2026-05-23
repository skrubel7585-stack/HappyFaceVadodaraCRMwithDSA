// const mongoose = require("mongoose");

// const fundAmountSchema = new mongoose.Schema({
//   donationid: { type: String, required: true }, // you can also make ObjectId if needed
//   donorid: { type: String, required: true },    // link to donor
//   fundname: { type: String, required: true },   // redundant name for convenience
//   fundid: { type: mongoose.Schema.Types.ObjectId, ref: "Fund", required: true }, // link to Fund
//   amount: { type: Number, required: true },
//   method: { type: String, required: true },    // Cash / Online / Bank
//   status: { type: Number, default: 1 }         // 1 = active, 2 = inactive
// }, {
//   timestamps: true // automatically adds createdAt & updatedAt
// });

// module.exports = mongoose.model("FundAmount", fundAmountSchema);

// models/FundAmount.js
const { pool } = require('../config/db');

class FundAmount {
    // নতুন ডোনেশন তৈরি
    static async create(donationData) {
        try {
            const { donationid, donorid, fundname, fundid, amount, method, status = 1 } = donationData;
            const [result] = await pool.query(
                `INSERT INTO fundamount (donationid, donorid, fundname, fundid, amount, method, status) 
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [donationid, donorid, fundname, fundid, amount, method, status]
            );
            return { id: result.insertId, ...donationData };
        } catch (error) {
            console.error('Create fund amount error:', error);
            throw error;
        }
    }
    
    // ডোনেশন আইডি দ্বারা খোঁজা
    static async findByDonationId(donationid) {
        try {
            const [rows] = await pool.query(
                'SELECT * FROM fundamount WHERE donationid = ?',
                [donationid]
            );
            return rows[0] || null;
        } catch (error) {
            console.error('Find by donation id error:', error);
            throw error;
        }
    }
    
    // আইডি দ্বারা খোঁজা
    static async findById(id) {
        try {
            const [rows] = await pool.query(
                'SELECT * FROM fundamount WHERE id = ?',
                [id]
            );
            return rows[0] || null;
        } catch (error) {
            console.error('Find by id error:', error);
            throw error;
        }
    }
    
    // ডোনেশন ডিঅ্যাক্টিভেট (status = 2)
    static async deactivate(id) {
        try {
            const [result] = await pool.query(
                'UPDATE fundamount SET status = 2, updated_at = NOW() WHERE id = ?',
                [id]
            );
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Deactivate donation error:', error);
            throw error;
        }
    }
    
    // ফান্ড আইডি দ্বারা সব ডোনেশন
    static async findByFundId(fundid) {
        try {
            const [rows] = await pool.query(
                'SELECT * FROM fundamount WHERE fundid = ? AND status = 1 ORDER BY date DESC',
                [fundid]
            );
            return rows;
        } catch (error) {
            console.error('Find by fund id error:', error);
            throw error;
        }
    }
    
    // ডোনার আইডি দ্বারা সব ডোনেশন
    static async findByDonorId(donorid) {
        try {
            const [rows] = await pool.query(
                'SELECT * FROM fundamount WHERE donorid = ? AND status = 1 ORDER BY date DESC',
                [donorid]
            );
            return rows;
        } catch (error) {
            console.error('Find by donor id error:', error);
            throw error;
        }
    }
}

module.exports = FundAmount;