// const Donation = require("../models/Donation");

// // Create a donation
// exports.createDonation = async (req, res) => {
//   try {
//     const { donor, date, amount, fund, paymentMethod } = req.body;
//     if (!donor || !date || !amount || !fund || !paymentMethod) {
//       return res.status(400).json({ msg: "All fields are required" });
//     }

//     const donation = new Donation({ donor, date, amount, fund, paymentMethod });
//     await donation.save();

//     res.status(201).json({ msg: "Donation created successfully", donation });
//   } catch (err) {
//     console.error("Create Donation Error:", err);
//     res.status(500).json({ msg: "Server Error", error: err.message });
//   }
// };

// // Fetch all donations, newest first
// exports.getAllDonations = async (req, res) => {
//   try {
//     const donations = await Donation.find()
//       .populate("donor", "firstname lastname emailid")
//       .populate("fund", "fundsname")
//       .sort({ createdAt: -1 }); // newest first

//     res.json({ msg: "Donations fetched successfully", donations });
//   } catch (err) {
//     console.error("Fetch Donations Error:", err);
//     res.status(500).json({ msg: "Server Error", error: err.message });
//   }
// };

// // Fetch donations by donor ID, newest first
// exports.getDonationsByDonor = async (req, res) => {
//   try {
//     const donations = await Donation.find({ donor: req.params.donorId })
//       .populate("fund", "fundsname")
//       .sort({ createdAt: -1 });

//     res.json({ msg: "Donations fetched successfully", donations });
//   } catch (err) {
//     console.error("Fetch Donations by Donor Error:", err);
//     res.status(500).json({ msg: "Server Error", error: err.message });
//   }
// };

// // Fetch donations by fund ID, newest first
// exports.getDonationsByFund = async (req, res) => {
//   try {
//     const donations = await Donation.find({ fund: req.params.fundId })
//       .populate("donor", "firstname lastname")
//       .sort({ createdAt: -1 });

//     res.json({ msg: "Donations fetched successfully", donations });
//   } catch (err) {
//     console.error("Fetch Donations by Fund Error:", err);
//     res.status(500).json({ msg: "Server Error", error: err.message });
//   }
// };

// // Update a donation by donationid
// exports.updateDonation = async (req, res) => {
//   try {
//     const donationId = req.params.id;
//     const updateData = { ...req.body };

//     const updatedDonation = await Donation.findOneAndUpdate(
//       { donationid: donationId },
//       { $set: updateData },
//       { new: true, runValidators: true }
//     )
//       .populate("donor", "firstname lastname emailid")
//       .populate("fund", "fundsname");

//     if (!updatedDonation) return res.status(404).json({ msg: "Donation not found" });

//     res.json({ msg: "Donation updated successfully", donation: updatedDonation });
//   } catch (err) {
//     console.error("Update Donation Error:", err);
//     res.status(500).json({ msg: "Server Error", error: err.message });
//   }
// };

// // Delete a donation by donationid
// exports.deleteDonation = async (req, res) => {
//   try {
//     const donationId = req.params.id;

//     const donation = await Donation.findOne({ donationid: donationId });
//     if (!donation) return res.status(404).json({ msg: "Donation not found" });

//     await Donation.deleteOne({ donationid: donationId });
//     res.json({ msg: "Donation deleted successfully" });
//   } catch (err) {
//     console.error("Delete Donation Error:", err);
//     res.status(500).json({ msg: "Server Error", error: err.message });
//   }
// };

// controllers/donationController.js
const { pool } = require('../config/db');

const NodeCache = require('node-cache');
const donationCache = new NodeCache({ stdTTL: 300, checkperiod: 60 }); // 5 minutes cache

// Create donation
exports.createDonation = async (req, res) => {
    try {
        const { donationid, nameid, date, amount, fund, paymentmethod } = req.body;
        
        // donationid না থাকলে জেনারেট করুন
        let finalDonationId = donationid;
        if (!finalDonationId) {
            finalDonationId = 'DON' + Date.now() + Math.floor(Math.random() * 1000);
        }
        
        if (!nameid || !amount || !fund) {
            return res.status(400).json({
                success: false,
                msg: "Required fields: nameid, amount, fund"
            });
        }
        
        const [existing] = await pool.query(
            'SELECT donationid FROM donations WHERE donationid = ?',
            [finalDonationId]
        );
        
        if (existing.length > 0) {
            return res.status(400).json({
                success: false,
                msg: "Donation ID already exists"
            });
        }
        
        const [result] = await pool.query(
            `INSERT INTO donations (donationid, nameid, date, amount, fund, paymentmethod, status, createdate) 
             VALUES (?, ?, ?, ?, ?, ?, 0, NOW())`,
            [finalDonationId, nameid, date || new Date(), amount, fund, paymentmethod || null]
        );
        
        const [newDonation] = await pool.query(
            'SELECT * FROM donations WHERE id = ?',
            [result.insertId]
        );
        
        // Clear relevant caches
        donationCache.del(['active_donations', 'recent_donations']);
        donationCache.del(`donor_${nameid}_donations`);
        donationCache.del(`fund_${fund}_donations`);
        
        // Clear pagination caches
        const keys = donationCache.keys();
        keys.forEach(key => {
            if (key.startsWith('donations_page_')) {
                donationCache.del(key);
            }
        });
        
        res.status(201).json({
            success: true,
            msg: "Donation created successfully",
            donation: newDonation[0]
        });
    } catch (err) {
        console.error("Create Donation Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};

// Fetch all active donations with pagination
exports.getAllDonations = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;
        const offset = (page - 1) * limit;
        
        const cacheKey = `donations_page_${page}_limit_${limit}`;
        let cachedData = donationCache.get(cacheKey);
        
        if (cachedData) {
            console.log("Serving from cache");
            return res.json(cachedData);
        }
        
        // Get total count with index
        const [countResult] = await pool.query(
            'SELECT COUNT(*) as total FROM donations WHERE status = 0'
        );
        console.log('Total active donations in DB:', countResult[0].total);
        
        const query = `
            SELECT 
                d.id,
                d.donationid,
                d.nameid,
                d.date,
                d.amount,
                d.fund,
                d.paymentmethod,
                d.status,
                d.createdate,
                CONCAT(COALESCE(don.firstname, ''), ' ', COALESCE(don.lastname, '')) as donor_name,
                don.emailid as donor_email,
                don.phone as donor_phone,
                COALESCE(f.fundsname, CONCAT('Fund ', d.fund)) as fund_name
            FROM donations d
            LEFT JOIN donors don ON d.nameid = don.id AND don.status = 0
            LEFT JOIN funds f ON d.fund = f.id AND f.status = 0
            WHERE d.status = 0
            ORDER BY d.createdate DESC
            LIMIT ? OFFSET ?
        `;
        
        const [donations] = await pool.query(query, [limit, offset]);
        
        console.log('Donations fetched from DB:', donations.length);
        
        const processedDonations = donations.map(donation => ({
            id: donation.id,
            donationid: donation.donationid,
            nameid: donation.nameid,
            date: donation.date,
            amount: parseFloat(donation.amount) || 0,
            fund: donation.fund,
            fund_name: donation.fund_name || 'Unknown Fund',
            paymentmethod: donation.paymentmethod || 'Cash',
            status: donation.status,
            createdate: donation.createdate,
            donor_name: donation.donor_name || `Donor ${donation.nameid}`,
            donor_email: donation.donor_email,
            donor_phone: donation.donor_phone
        }));
        
        const response = {
            success: true,
            msg: "Donations fetched successfully",
            donations: processedDonations,
            pagination: {
                currentPage: page,
                totalPages: Math.ceil(countResult[0].total / limit),
                totalItems: countResult[0].total,
                itemsPerPage: limit,
                hasNext: page < Math.ceil(countResult[0].total / limit),
                hasPrev: page > 1
            },
            count: processedDonations.length
        };
        
        // Store in cache
        donationCache.set(cacheKey, response);
        
        res.json(response);
    } catch (err) {
        console.error("Fetch All Donations Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};

// Fetch only active donations with caching
exports.getActiveDonations = async (req, res) => {
    try {
        const cacheKey = 'active_donations';
        let cachedData = donationCache.get(cacheKey);
        
        if (cachedData) {
            console.log("Serving active donations from cache");
            return res.json(cachedData);
        }
        
        const query = `
            SELECT 
                d.id,
                d.donationid,
                d.nameid,
                d.date,
                d.amount,
                d.fund,
                d.paymentmethod,
                d.status,
                d.createdate,
                CONCAT(COALESCE(don.firstname, ''), ' ', COALESCE(don.lastname, '')) as donor_name,
                don.emailid as donor_email,
                don.phone as donor_phone,
                COALESCE(f.fundsname, CONCAT('Fund ', d.fund)) as fund_name
            FROM donations d
            LEFT JOIN donors don ON d.nameid = don.id AND don.status = 0
            LEFT JOIN funds f ON d.fund = f.id AND f.status = 0
            WHERE d.status = 0
            ORDER BY d.createdate DESC
        `;
        
        const [donations] = await pool.query(query);
        
        const processedDonations = donations.map(donation => ({
            id: donation.id,
            donationid: donation.donationid,
            nameid: donation.nameid,
            date: donation.date,
            amount: parseFloat(donation.amount) || 0,
            fund: donation.fund,
            fund_name: donation.fund_name || 'Unknown Fund',
            paymentmethod: donation.paymentmethod || 'Cash',
            status: donation.status,
            createdate: donation.createdate,
            donor_name: donation.donor_name || `Donor ${donation.nameid}`,
            donor_email: donation.donor_email,
            donor_phone: donation.donor_phone
        }));
        
        console.log(`Active donations found: ${processedDonations.length}`);
        
        const response = {
            success: true,
            msg: "Active donations fetched successfully",
            donations: processedDonations,
            count: processedDonations.length
        };
        
        donationCache.set(cacheKey, response);
        
        res.json(response);
    } catch (err) {
        console.error("Fetch Active Donations Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};

// Fetch recent donations (last 10) for home screen
exports.getRecentDonations = async (req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit) || 10, 50); // Max 50 limit
        
        const cacheKey = `recent_donations_limit_${limit}`;
        let cachedData = donationCache.get(cacheKey);
        
        if (cachedData) {
            console.log("Serving recent donations from cache");
            return res.json(cachedData);
        }
        
        const query = `
            SELECT 
                d.id,
                d.donationid,
                d.nameid,
                d.date,
                d.amount,
                d.fund,
                d.paymentmethod,
                d.status,
                d.createdate,
                CONCAT(COALESCE(don.firstname, ''), ' ', COALESCE(don.lastname, '')) as donor_name,
                don.emailid as donor_email,
                COALESCE(f.fundsname, CONCAT('Fund ', d.fund)) as fund_name
            FROM donations d
            LEFT JOIN donors don ON d.nameid = don.id AND don.status = 0
            LEFT JOIN funds f ON d.fund = f.id AND f.status = 0
            WHERE d.status = 0
            ORDER BY d.createdate DESC
            LIMIT ?
        `;
        
        const [donations] = await pool.query(query, [limit]);
        
        const processedDonations = donations.map(donation => ({
            id: donation.id,
            donationid: donation.donationid,
            nameid: donation.nameid,
            date: donation.date,
            amount: parseFloat(donation.amount) || 0,
            fund: donation.fund,
            fund_name: donation.fund_name || 'Unknown Fund',
            paymentmethod: donation.paymentmethod || 'Cash',
            status: donation.status,
            createdate: donation.createdate,
            donor_name: donation.donor_name || `Donor ${donation.nameid}`,
            donor_email: donation.donor_email
        }));
        
        const response = {
            success: true,
            msg: "Recent donations fetched successfully",
            donations: processedDonations,
            count: processedDonations.length
        };
        
        donationCache.set(cacheKey, response);
        
        res.json(response);
    } catch (err) {
        console.error("Fetch Recent Donations Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};

// Fetch donations by donor (nameid) with caching
exports.getDonationsByDonor = async (req, res) => {
    try {
        const { donorId } = req.params;
        const cacheKey = `donor_${donorId}_donations`;
        let cachedData = donationCache.get(cacheKey);
        
        if (cachedData) {
            console.log("Serving donor donations from cache");
            return res.json(cachedData);
        }
        
        const [donations] = await pool.query(`
            SELECT 
                d.id,
                d.donationid,
                d.nameid,
                d.date,
                d.amount,
                d.fund,
                d.paymentmethod,
                d.status,
                d.createdate,
                CONCAT(COALESCE(don.firstname, ''), ' ', COALESCE(don.lastname, '')) as donor_name,
                COALESCE(f.fundsname, CONCAT('Fund ', d.fund)) as fund_name
            FROM donations d
            LEFT JOIN donors don ON d.nameid = don.id AND don.status = 0
            LEFT JOIN funds f ON d.fund = f.id AND f.status = 0
            WHERE d.nameid = ? AND d.status = 0 
            ORDER BY d.createdate DESC
        `, [donorId]);
        
        const processedDonations = donations.map(donation => ({
            id: donation.id,
            donationid: donation.donationid,
            nameid: donation.nameid,
            date: donation.date,
            amount: parseFloat(donation.amount) || 0,
            fund: donation.fund,
            fund_name: donation.fund_name || 'Unknown Fund',
            paymentmethod: donation.paymentmethod || 'Cash',
            status: donation.status,
            createdate: donation.createdate,
            donor_name: donation.donor_name || `Donor ${donation.nameid}`
        }));
        
        const totalAmount = processedDonations.reduce((sum, don) => sum + don.amount, 0);
        
        const response = {
            success: true,
            msg: "Donations fetched successfully",
            donations: processedDonations,
            count: processedDonations.length,
            totalAmount: totalAmount
        };
        
        donationCache.set(cacheKey, response);
        
        res.json(response);
    } catch (err) {
        console.error("Fetch Donations By Donor Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};

// Fetch donations by fund with caching
exports.getDonationsByFund = async (req, res) => {
    try {
        const { fundId } = req.params;
        const cacheKey = `fund_${fundId}_donations`;
        let cachedData = donationCache.get(cacheKey);
        
        if (cachedData) {
            console.log("Serving fund donations from cache");
            return res.json(cachedData);
        }
        
        const [donations] = await pool.query(`
            SELECT 
                d.id,
                d.donationid,
                d.nameid,
                d.date,
                d.amount,
                d.fund,
                d.paymentmethod,
                d.status,
                d.createdate,
                CONCAT(COALESCE(don.firstname, ''), ' ', COALESCE(don.lastname, '')) as donor_name,
                COALESCE(f.fundsname, CONCAT('Fund ', d.fund)) as fund_name
            FROM donations d
            LEFT JOIN donors don ON d.nameid = don.id AND don.status = 0
            LEFT JOIN funds f ON d.fund = f.id AND f.status = 0
            WHERE d.fund = ? AND d.status = 0 
            ORDER BY d.createdate DESC
        `, [fundId]);
        
        const processedDonations = donations.map(donation => ({
            id: donation.id,
            donationid: donation.donationid,
            nameid: donation.nameid,
            date: donation.date,
            amount: parseFloat(donation.amount) || 0,
            fund: donation.fund,
            fund_name: donation.fund_name || 'Unknown Fund',
            paymentmethod: donation.paymentmethod || 'Cash',
            status: donation.status,
            createdate: donation.createdate,
            donor_name: donation.donor_name || `Donor ${donation.nameid}`
        }));
        
        const totalAmount = processedDonations.reduce((sum, don) => sum + don.amount, 0);
        
        const response = {
            success: true,
            msg: "Donations fetched successfully",
            donations: processedDonations,
            count: processedDonations.length,
            totalAmount: totalAmount
        };
        
        donationCache.set(cacheKey, response);
        
        res.json(response);
    } catch (err) {
        console.error("Fetch Donations By Fund Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};

// Update donation
exports.updateDonation = async (req, res) => {
    try {
        const { id } = req.params;
        const { donationid, nameid, date, amount, fund, paymentmethod, status } = req.body;
        
        const [existing] = await pool.query(
            'SELECT nameid, fund FROM donations WHERE id = ?',
            [id]
        );
        
        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                msg: "Donation not found"
            });
        }
        
        const oldData = existing[0];
        const updates = [];
        const values = [];
        
        if (donationid) {
            updates.push('donationid = ?');
            values.push(donationid);
        }
        if (nameid) {
            updates.push('nameid = ?');
            values.push(nameid);
        }
        if (date) {
            updates.push('date = ?');
            values.push(date);
        }
        if (amount) {
            updates.push('amount = ?');
            values.push(amount);
        }
        if (fund) {
            updates.push('fund = ?');
            values.push(fund);
        }
        if (paymentmethod) {
            updates.push('paymentmethod = ?');
            values.push(paymentmethod);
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
            `UPDATE donations SET ${updates.join(', ')} WHERE id = ?`,
            values
        );
        
        const [updated] = await pool.query(
            'SELECT * FROM donations WHERE id = ?',
            [id]
        );
        
        // Clear all relevant caches
        donationCache.del(['active_donations', 'recent_donations']);
        donationCache.del(`donor_${oldData.nameid}_donations`);
        if (nameid && nameid !== oldData.nameid) {
            donationCache.del(`donor_${nameid}_donations`);
        }
        donationCache.del(`fund_${oldData.fund}_donations`);
        if (fund && fund !== oldData.fund) {
            donationCache.del(`fund_${fund}_donations`);
        }
        
        // Clear pagination caches
        const keys = donationCache.keys();
        keys.forEach(key => {
            if (key.startsWith('donations_page_')) {
                donationCache.del(key);
            }
        });
        
        res.json({
            success: true,
            msg: "Donation updated successfully",
            donation: updated[0]
        });
    } catch (err) {
        console.error("Update Donation Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};

// Delete donation (soft delete - status 1)
exports.deleteDonation = async (req, res) => {
    try {
        const { id } = req.params;
        
        const [existing] = await pool.query(
            'SELECT nameid, fund FROM donations WHERE id = ? AND status = 0',
            [id]
        );
        
        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                msg: "Donation not found or already deleted"
            });
        }
        
        const oldData = existing[0];
        
        await pool.query(
            'UPDATE donations SET status = 1 WHERE id = ?',
            [id]
        );
        
        // Clear all relevant caches
        donationCache.del(['active_donations', 'recent_donations']);
        donationCache.del(`donor_${oldData.nameid}_donations`);
        donationCache.del(`fund_${oldData.fund}_donations`);
        
        // Clear pagination caches
        const keys = donationCache.keys();
        keys.forEach(key => {
            if (key.startsWith('donations_page_')) {
                donationCache.del(key);
            }
        });
        
        res.json({
            success: true,
            msg: "Donation deleted successfully"
        });
    } catch (err) {
        console.error("Delete Donation Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};

// Get donation by ID
exports.getDonationById = async (req, res) => {
    try {
        const { id } = req.params;
        const cacheKey = `donation_${id}`;
        let cachedData = donationCache.get(cacheKey);
        
        if (cachedData) {
            console.log("Serving donation from cache");
            return res.json(cachedData);
        }
        
        const [donations] = await pool.query(`
            SELECT 
                d.id,
                d.donationid,
                d.nameid,
                d.date,
                d.amount,
                d.fund,
                d.paymentmethod,
                d.status,
                d.createdate,
                CONCAT(COALESCE(don.firstname, ''), ' ', COALESCE(don.lastname, '')) as donor_name,
                don.emailid as donor_email,
                don.phone as donor_phone,
                COALESCE(f.fundsname, CONCAT('Fund ', d.fund)) as fund_name
            FROM donations d
            LEFT JOIN donors don ON d.nameid = don.id AND don.status = 0
            LEFT JOIN funds f ON d.fund = f.id AND f.status = 0
            WHERE d.id = ? AND d.status = 0
        `, [id]);
        
        if (donations.length === 0) {
            return res.status(404).json({
                success: false,
                msg: "Donation not found"
            });
        }
        
        const donation = donations[0];
        
        const response = {
            success: true,
            msg: "Donation fetched successfully",
            donation: {
                id: donation.id,
                donationid: donation.donationid,
                nameid: donation.nameid,
                date: donation.date,
                amount: parseFloat(donation.amount) || 0,
                fund: donation.fund,
                fund_name: donation.fund_name || 'Unknown Fund',
                paymentmethod: donation.paymentmethod || 'Cash',
                status: donation.status,
                createdate: donation.createdate,
                donor_name: donation.donor_name || `Donor ${donation.nameid}`,
                donor_email: donation.donor_email,
                donor_phone: donation.donor_phone
            }
        };
        
        donationCache.set(cacheKey, response);
        
        res.json(response);
    } catch (err) {
        console.error("Get Donation Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};

// Optional: Get donation statistics
exports.getDonationStats = async (req, res) => {
    try {
        const cacheKey = 'donation_stats';
        let cachedData = donationCache.get(cacheKey);
        
        if (cachedData) {
            return res.json(cachedData);
        }
        
        const [stats] = await pool.query(`
            SELECT 
                COUNT(*) as total_donations,
                SUM(amount) as total_amount,
                AVG(amount) as average_amount,
                MIN(amount) as min_amount,
                MAX(amount) as max_amount,
                COUNT(DISTINCT nameid) as unique_donors,
                COUNT(DISTINCT fund) as unique_funds
            FROM donations
            WHERE status = 0
        `);
        
        const [monthlyStats] = await pool.query(`
            SELECT 
                DATE_FORMAT(createdate, '%Y-%m') as month,
                COUNT(*) as donation_count,
                SUM(amount) as total_amount
            FROM donations
            WHERE status = 0 AND createdate >= DATE_SUB(NOW(), INTERVAL 12 MONTH)
            GROUP BY DATE_FORMAT(createdate, '%Y-%m')
            ORDER BY month DESC
        `);
        
        const response = {
            success: true,
            stats: {
                total_donations: stats[0].total_donations || 0,
                total_amount: parseFloat(stats[0].total_amount) || 0,
                average_amount: parseFloat(stats[0].average_amount) || 0,
                min_amount: parseFloat(stats[0].min_amount) || 0,
                max_amount: parseFloat(stats[0].max_amount) || 0,
                unique_donors: stats[0].unique_donors || 0,
                unique_funds: stats[0].unique_funds || 0
            },
            monthly_stats: monthlyStats
        };
        
        donationCache.set(cacheKey, response, 600); // Cache for 10 minutes
        
        res.json(response);
    } catch (err) {
        console.error("Get Donation Stats Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};