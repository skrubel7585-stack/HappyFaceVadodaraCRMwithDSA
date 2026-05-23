// // Edit/Update Donor
// const Donor = require("../models/Donor");
// const bcrypt = require("bcryptjs");
// const jwt = require("jsonwebtoken");
// const { v4: uuidv4 } = require("uuid");


// // Fetch All Donors with donorid = 1 and newest first
// // Get all donors (exclude status = 2)
// exports.getAllDonors = async (req, res) => {
//   try {
//     const { donorid } = req.query;

//     let query = {
//       status: { $ne: 2 } // ❌ exclude status 2
//     };

//     if (donorid) {
//       query.donorid = donorid;
//     }

//     const donors = await Donor.find(query, "-password")
//       .sort({ createdAt: -1 });

//     res.json({
//       msg: "Donors fetched successfully",
//       donors
//     });

//   } catch (err) {
//     console.error("Fetch Donors Error:", err);
//     res.status(500).json({
//       msg: "Server Error",
//       error: err.message
//     });
//   }
// };

// exports.updateDonor = async (req, res) => {
//   try {
//     const donorId = req.params.id;  // URL থেকে donor এর _id
//     const updateData = { ...req.body };

//     // শুধু তখনই password update করো যদি user নতুন password পাঠায়
//     if (updateData.password) {
//       const hashedPassword = await bcrypt.hash(updateData.password, 10);
//       updateData.password = hashedPassword;
//     } else {
//       delete updateData.password; // না থাকলে remove করে দাও
//     }

//     // Donor খুঁজে update করো
//     const updatedDonor = await Donor.findOneAndUpdate(
//       { _id: donorId },             // MongoDB _id
//       { $set: updateData },
//       {
//         runValidators: true,        // schema validations চালু রাখে
//         returnDocument: "after"     // updated document return করবে
//       }
//     ).select("-password");          // password response থেকে hide

//     if (!updatedDonor) {
//       return res.status(404).json({ msg: "Donor পাওয়া যায়নি" });
//     }

//     res.json({ msg: "Donor সফলভাবে update হয়েছে", donor: updatedDonor });
//   } catch (err) {
//     console.error("Update Donor Error:", err);
//     res.status(500).json({ msg: "Server Error", error: err.message });
//   }
// };


// exports.deleteDonor = async (req, res) => {
//   try {
//     const donorId = req.params.id;

//     const donor = await Donor.findById(donorId);
//     if (!donor) return res.status(404).json({ msg: "Donor not found" });

//     // status = 2 হলে delete blocked
//     if (donor.status === 2) {
//       return res
//         .status(403)
//         .json({ msg: "Cannot delete donor with status 2" });
//     }
// console.log("Deleting donor with id:", donorId);
// console.log("Donor found:", donor);
//     await Donor.deleteOne({ _id: donorId });

//     return res.json({ msg: "Donor deleted successfully" });
//   } catch (err) {
//     console.error(err);
//     return res.status(500).json({ msg: "Server Error", error: err.message });
//   }
// };

// controllers/donorController.js
const { pool } = require('../config/db');
const bcrypt = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");
const jwt = require("jsonwebtoken");

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const NodeCache = require('node-cache');

// Initialize cache with 5 minutes TTL
const donorCache = new NodeCache({ stdTTL: 300, checkperiod: 60 });

// ==================== DATABASE INDEXES (Run these once) ====================
/*
-- Donors table indexes for better performance
CREATE INDEX idx_donors_emailid ON donors(emailid);
CREATE INDEX idx_donors_status ON donors(status);
CREATE INDEX idx_donors_date ON donors(date);
CREATE INDEX idx_donors_phone ON donors(phone);
CREATE INDEX idx_donors_city ON donors(city);
CREATE INDEX idx_donors_state ON donors(state);

-- Composite indexes for common queries
CREATE INDEX idx_donors_status_date ON donors(status, date);
CREATE INDEX idx_donors_status_email ON donors(status, emailid);
CREATE INDEX idx_donors_name ON donors(firstname, lastname);

-- For admin login (status=2 and email)
CREATE INDEX idx_donors_admin_login ON donors(emailid, status);
*/

// ==================== DONOR CRUD OPERATIONS ====================

// Get all donors (exclude status 2 - super admin) with pagination
exports.getAllDonors = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;
        const offset = (page - 1) * limit;
        const search = req.query.search || '';
        
        const cacheKey = `donors_page_${page}_limit_${limit}_search_${search}`;
        let cachedData = donorCache.get(cacheKey);
        
        if (cachedData) {
            console.log("Serving donors from cache");
            return res.json(cachedData);
        }
        
        let query = 'SELECT id, donorid, nametag, firstname, lastname, emailid, phone, city, state, idtype, idnumber, status, date FROM donors WHERE status != 2';
        let countQuery = 'SELECT COUNT(*) as total FROM donors WHERE status != 2';
        let queryParams = [];
        let countParams = [];
        
        // Add search functionality
        if (search) {
            query += ' AND (firstname LIKE ? OR lastname LIKE ? OR emailid LIKE ? OR phone LIKE ?)';
            countQuery += ' AND (firstname LIKE ? OR lastname LIKE ? OR emailid LIKE ? OR phone LIKE ?)';
            const searchParam = `%${search}%`;
            queryParams.push(searchParam, searchParam, searchParam, searchParam);
            countParams.push(searchParam, searchParam, searchParam, searchParam);
        }
        
        query += ' ORDER BY date DESC LIMIT ? OFFSET ?';
        queryParams.push(limit, offset);
        
        // Get total count
        const [countResult] = await pool.query(countQuery, countParams);
        const total = countResult[0].total;
        
        // Get donors with pagination
        const [donors] = await pool.query(query, queryParams);
        
        const response = {
            success: true,
            msg: "Donors fetched successfully",
            donors: donors,
            pagination: {
                currentPage: page,
                totalPages: Math.ceil(total / limit),
                totalItems: total,
                itemsPerPage: limit,
                hasNext: page < Math.ceil(total / limit),
                hasPrev: page > 1
            }
        };
        
        donorCache.set(cacheKey, response);
        
        res.json(response);
    } catch (err) {
        console.error("Fetch Donors Error:", err);
        res.status(500).json({
            success: false,
            msg: "Server Error",
            error: err.message
        });
    }
};

// Get donor by ID with caching
exports.getDonorById = async (req, res) => {
    try {
        const { id } = req.params;
        const cacheKey = `donor_${id}`;
        let cachedData = donorCache.get(cacheKey);
        
        if (cachedData) {
            console.log("Serving donor from cache");
            return res.json(cachedData);
        }
        
        const [donors] = await pool.query(
            'SELECT id, donorid, nametag, firstname, lastname, emailid, phone, city, state, idtype, idnumber, status, date FROM donors WHERE id = ? AND status != 2',
            [id]
        );
        
        if (donors.length === 0) {
            return res.status(404).json({
                success: false,
                msg: "Donor not found"
            });
        }
        
        const response = {
            success: true,
            msg: "Donor fetched successfully",
            donor: donors[0]
        };
        
        donorCache.set(cacheKey, response);
        
        res.json(response);
    } catch (err) {
        console.error("Get Donor Error:", err);
        res.status(500).json({
            success: false,
            msg: "Server Error",
            error: err.message
        });
    }
};

// Create donor (register) with optimization
exports.createDonor = async (req, res) => {
    try {
        const { nametag, firstname, lastname, emailid, phone, city, state, idtype, idnumber, password } = req.body;
        
        console.log("Received data:", { nametag, firstname, lastname, emailid, phone, city, state, idtype, idnumber });
        
        // Validation - early exit
        if (!nametag || !firstname || !lastname || !emailid || !idtype || !idnumber) {
            return res.status(400).json({
                success: false,
                msg: "Required fields: nametag, firstname, lastname, emailid, idtype, idnumber"
            });
        }
        
        // Check if email exists - using index
        const [existing] = await pool.query(
            'SELECT id FROM donors WHERE emailid = ?',
            [emailid]
        );
        
        if (existing.length > 0) {
            return res.status(400).json({
                success: false,
                msg: "Email already exists"
            });
        }
        
        // Check if phone exists (if provided)
        if (phone) {
            const [phoneExists] = await pool.query(
                'SELECT id FROM donors WHERE phone = ?',
                [phone]
            );
            if (phoneExists.length > 0) {
                return res.status(400).json({
                    success: false,
                    msg: "Phone number already exists"
                });
            }
        }
        
        // Hash password
        const hashedPassword = await bcrypt.hash(password || "123456", 10);
        const donorid = uuidv4();
        
        // Insert donor with transaction
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        
        try {
            const [result] = await connection.query(
                `INSERT INTO donors (donorid, nametag, firstname, lastname, emailid, phone, city, state, idtype, idnumber, password, status, date) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())`,
                [donorid, nametag, firstname, lastname, emailid, phone || null, city || null, state || null, idtype, idnumber, hashedPassword]
            );
            
            const [newDonor] = await connection.query(
                'SELECT id, donorid, nametag, firstname, lastname, emailid, phone, city, state, idtype, idnumber, status, date FROM donors WHERE id = ?',
                [result.insertId]
            );
            
            await connection.commit();
            
            // Clear donors list cache
            const keys = donorCache.keys();
            keys.forEach(key => {
                if (key.startsWith('donors_page_')) {
                    donorCache.del(key);
                }
            });
            
            res.status(201).json({
                success: true,
                msg: "Donor registered successfully",
                donor: newDonor[0]
            });
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        console.error("Create Donor Error:", err);
        res.status(500).json({
            success: false,
            msg: "Server Error",
            error: err.message
        });
    }
};

// Update donor with optimization
exports.updateDonor = async (req, res) => {
    try {
        const { id } = req.params;
        const { nametag, firstname, lastname, emailid, phone, city, state, idtype, idnumber, password } = req.body;
        
        // Check if donor exists
        const [existing] = await pool.query(
            'SELECT id, emailid, phone, status FROM donors WHERE id = ?',
            [id]
        );
        
        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                msg: "Donor not found"
            });
        }
        
        // Check if status is 2 (super admin)
        if (existing[0].status === 2) {
            return res.status(403).json({
                success: false,
                msg: "Cannot update super admin donor"
            });
        }
        
        // Check if email already exists for another donor
        if (emailid && emailid !== existing[0].emailid) {
            const [emailExists] = await pool.query(
                'SELECT id FROM donors WHERE emailid = ? AND id != ?',
                [emailid, id]
            );
            if (emailExists.length > 0) {
                return res.status(400).json({
                    success: false,
                    msg: "Email already exists"
                });
            }
        }
        
        // Check if phone already exists for another donor
        if (phone && phone !== existing[0].phone) {
            const [phoneExists] = await pool.query(
                'SELECT id FROM donors WHERE phone = ? AND id != ?',
                [phone, id]
            );
            if (phoneExists.length > 0) {
                return res.status(400).json({
                    success: false,
                    msg: "Phone number already exists"
                });
            }
        }
        
        // Build update query dynamically
        const updates = [];
        const values = [];
        
        if (nametag) {
            updates.push('nametag = ?');
            values.push(nametag);
        }
        if (firstname) {
            updates.push('firstname = ?');
            values.push(firstname);
        }
        if (lastname) {
            updates.push('lastname = ?');
            values.push(lastname);
        }
        if (emailid) {
            updates.push('emailid = ?');
            values.push(emailid);
        }
        if (phone) {
            updates.push('phone = ?');
            values.push(phone);
        }
        if (city) {
            updates.push('city = ?');
            values.push(city);
        }
        if (state) {
            updates.push('state = ?');
            values.push(state);
        }
        if (idtype) {
            updates.push('idtype = ?');
            values.push(idtype);
        }
        if (idnumber) {
            updates.push('idnumber = ?');
            values.push(idnumber);
        }
        if (password && password.trim() !== '') {
            const hashedPassword = await bcrypt.hash(password, 10);
            updates.push('password = ?');
            values.push(hashedPassword);
        }
        
        if (updates.length === 0) {
            return res.status(400).json({
                success: false,
                msg: "No fields to update"
            });
        }
        
        values.push(id);
        await pool.query(
            `UPDATE donors SET ${updates.join(', ')} WHERE id = ?`,
            values
        );
        
        const [updated] = await pool.query(
            'SELECT id, donorid, nametag, firstname, lastname, emailid, phone, city, state, idtype, idnumber, status, date FROM donors WHERE id = ?',
            [id]
        );
        
        // Clear all relevant caches
        donorCache.del(`donor_${id}`);
        const keys = donorCache.keys();
        keys.forEach(key => {
            if (key.startsWith('donors_page_')) {
                donorCache.del(key);
            }
        });
        
        res.json({
            success: true,
            msg: "Donor updated successfully",
            donor: updated[0]
        });
    } catch (err) {
        console.error("Update Donor Error:", err);
        res.status(500).json({
            success: false,
            msg: "Server Error",
            error: err.message
        });
    }
};

// Delete donor (soft delete - set status to 0)
exports.deleteDonor = async (req, res) => {
    try {
        const { id } = req.params;
        
        const [existing] = await pool.query(
            'SELECT status FROM donors WHERE id = ?',
            [id]
        );
        
        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                msg: "Donor not found"
            });
        }
        
        // Check if status is 2 (super admin)
        if (existing[0].status === 2) {
            return res.status(403).json({
                success: false,
                msg: "Cannot delete super admin donor"
            });
        }
        
        // Check if donor has any active donations
        const [donations] = await pool.query(
            'SELECT COUNT(*) as count FROM donations WHERE nameid = ? AND status = 0',
            [id]
        );
        
        if (donations[0].count > 0) {
            return res.status(400).json({
                success: false,
                msg: `Cannot delete donor with ${donations[0].count} active donations. Please delete or transfer donations first.`
            });
        }
        
        // Soft delete - set status to 0
        await pool.query(
            'UPDATE donors SET status = 0 WHERE id = ?',
            [id]
        );
        
        // Clear all caches
        donorCache.del(`donor_${id}`);
        const keys = donorCache.keys();
        keys.forEach(key => {
            if (key.startsWith('donors_page_') || key.startsWith('donor_')) {
                donorCache.del(key);
            }
        });
        
        res.json({
            success: true,
            msg: "Donor deleted successfully"
        });
    } catch (err) {
        console.error("Delete Donor Error:", err);
        res.status(500).json({
            success: false,
            msg: "Server Error",
            error: err.message
        });
    }
};

// ==================== ADMIN LOGIN ====================

// Admin Login with optimization
exports.adminLogin = async (req, res) => {
    try {
        const { emailid, password } = req.body;
        
        // Early validation
        if (!emailid || !password) {
            return res.status(400).json({ 
                success: false,
                msg: "Email and password required" 
            });
        }
        
        // Using composite index idx_donors_admin_login
        const [users] = await pool.query(
            'SELECT id, donorid, firstname, lastname, emailid, password, status FROM donors WHERE emailid = ? AND status = 2 LIMIT 1',
            [emailid]
        );
        
        if (users.length === 0) {
            return res.status(404).json({ 
                success: false,
                msg: "Admin user not found" 
            });
        }
        
        const user = users[0];
        
        // Compare password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ 
                success: false,
                msg: "Wrong password" 
            });
        }
        
        // Generate JWT token
        const token = jwt.sign(
            { 
                id: user.id, 
                email: user.emailid, 
                role: 'admin',
                donorid: user.donorid
            }, 
            process.env.JWT_SECRET || "secretkey", 
            { expiresIn: "1d" }
        );
        
        // Don't send password back
        const { password: _, ...userWithoutPassword } = user;
        
        res.json({ 
            success: true,
            msg: "Login Success", 
            token,
            user: userWithoutPassword
        });
    } catch (err) {
        console.error("Login Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};

// ==================== ADDITIONAL UTILITY FUNCTIONS ====================

// Get donor by email (for verification)
exports.getDonorByEmail = async (req, res) => {
    try {
        const { email } = req.params;
        const cacheKey = `donor_email_${email}`;
        let cachedData = donorCache.get(cacheKey);
        
        if (cachedData) {
            return res.json(cachedData);
        }
        
        const [donors] = await pool.query(
            'SELECT id, donorid, nametag, firstname, lastname, emailid, phone, city, state, status FROM donors WHERE emailid = ? AND status != 2',
            [email]
        );
        
        const response = {
            success: true,
            donor: donors[0] || null
        };
        
        if (donors[0]) {
            donorCache.set(cacheKey, response);
        }
        
        res.json(response);
    } catch (err) {
        console.error("Get Donor By Email Error:", err);
        res.status(500).json({
            success: false,
            msg: "Server Error",
            error: err.message
        });
    }
};

// Get donor statistics
exports.getDonorStats = async (req, res) => {
    try {
        const cacheKey = 'donor_stats';
        let cachedData = donorCache.get(cacheKey);
        
        if (cachedData) {
            return res.json(cachedData);
        }
        
        const [stats] = await pool.query(`
            SELECT 
                COUNT(*) as total_donors,
                SUM(CASE WHEN status = 1 THEN 1 ELSE 0 END) as active_donors,
                SUM(CASE WHEN status = 0 THEN 1 ELSE 0 END) as inactive_donors,
                SUM(CASE WHEN status = 2 THEN 1 ELSE 0 END) as admin_donors,
                COUNT(DISTINCT city) as unique_cities,
                COUNT(DISTINCT state) as unique_states
            FROM donors
            WHERE status != 2
        `);
        
        const [monthlyDonors] = await pool.query(`
            SELECT 
                DATE_FORMAT(date, '%Y-%m') as month,
                COUNT(*) as new_donors
            FROM donors
            WHERE status != 2 AND date >= DATE_SUB(NOW(), INTERVAL 12 MONTH)
            GROUP BY DATE_FORMAT(date, '%Y-%m')
            ORDER BY month DESC
        `);
        
        const response = {
            success: true,
            stats: stats[0],
            monthly_donors: monthlyDonors
        };
        
        donorCache.set(cacheKey, response, 600); // Cache for 10 minutes
        
        res.json(response);
    } catch (err) {
        console.error("Get Donor Stats Error:", err);
        res.status(500).json({
            success: false,
            msg: "Server Error",
            error: err.message
        });
    }
};

// Bulk create donors (for migration/import)
exports.bulkCreateDonors = async (req, res) => {
    try {
        const { donors } = req.body;
        
        if (!Array.isArray(donors) || donors.length === 0) {
            return res.status(400).json({
                success: false,
                msg: "Donors array is required"
            });
        }
        
        if (donors.length > 100) {
            return res.status(400).json({
                success: false,
                msg: "Maximum 100 donors per bulk insert"
            });
        }
        
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        
        try {
            let inserted = 0;
            let failed = [];
            
            for (const donor of donors) {
                const { nametag, firstname, lastname, emailid, phone, city, state, idtype, idnumber, password } = donor;
                
                // Check if email exists
                const [existing] = await connection.query(
                    'SELECT id FROM donors WHERE emailid = ?',
                    [emailid]
                );
                
                if (existing.length === 0) {
                    const hashedPassword = await bcrypt.hash(password || "123456", 10);
                    const donorid = uuidv4();
                    
                    await connection.query(
                        `INSERT INTO donors (donorid, nametag, firstname, lastname, emailid, phone, city, state, idtype, idnumber, password, status, date) 
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())`,
                        [donorid, nametag, firstname, lastname, emailid, phone || null, city || null, state || null, idtype, idnumber, hashedPassword]
                    );
                    inserted++;
                } else {
                    failed.push({ emailid, reason: "Email already exists" });
                }
            }
            
            await connection.commit();
            
            // Clear cache
            const keys = donorCache.keys();
            keys.forEach(key => {
                if (key.startsWith('donors_page_')) {
                    donorCache.del(key);
                }
            });
            
            res.json({
                success: true,
                msg: `${inserted} donors created successfully`,
                inserted,
                failed: failed.length,
                failed_details: failed
            });
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        console.error("Bulk Create Donors Error:", err);
        res.status(500).json({
            success: false,
            msg: "Server Error",
            error: err.message
        });
    }
};

// Search donors (optimized search)
exports.searchDonors = async (req, res) => {
    try {
        const { query, field, page = 1, limit = 20 } = req.query;
        
        if (!query || query.trim() === '') {
            return res.status(400).json({
                success: false,
                msg: "Search query is required"
            });
        }
        
        const offset = (page - 1) * limit;
        const searchTerm = `%${query}%`;
        
        let whereClause = '';
        let params = [];
        
        if (field && ['firstname', 'lastname', 'emailid', 'phone'].includes(field)) {
            whereClause = `WHERE ${field} LIKE ? AND status != 2`;
            params = [searchTerm, limit, offset];
        } else {
            whereClause = `WHERE (firstname LIKE ? OR lastname LIKE ? OR emailid LIKE ? OR phone LIKE ?) AND status != 2`;
            params = [searchTerm, searchTerm, searchTerm, searchTerm, limit, offset];
        }
        
        const [countResult] = await pool.query(
            `SELECT COUNT(*) as total FROM donors ${whereClause}`,
            params.slice(0, -2)
        );
        
        const [donors] = await pool.query(
            `SELECT id, donorid, nametag, firstname, lastname, emailid, phone, city, state, status, date 
             FROM donors ${whereClause}
             ORDER BY date DESC
             LIMIT ? OFFSET ?`,
            params
        );
        
        res.json({
            success: true,
            donors: donors,
            pagination: {
                currentPage: parseInt(page),
                totalPages: Math.ceil(countResult[0].total / limit),
                totalItems: countResult[0].total,
                itemsPerPage: parseInt(limit)
            }
        });
    } catch (err) {
        console.error("Search Donors Error:", err);
        res.status(500).json({
            success: false,
            msg: "Server Error",
            error: err.message
        });
    }
};