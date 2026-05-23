// const Fund = require("../models/Fund");
// const FundAmount = require("../models/FundAmount");
// const mongoose = require("mongoose");

// // ==========================
// // Create a new Fund
// // ==========================
// exports.createFund = async (req, res) => {
//   try {
//     const { fundname } = req.body;
//     if (!fundname) return res.status(400).json({ msg: "Fund name is required" });

//     const fund = new Fund({ fundname });
//     await fund.save();

//     res.status(201).json({ msg: "Fund created successfully", fund });
//   } catch (err) {
//     console.error("Create Fund Error:", err);
//     res.status(500).json({ msg: "Server Error", error: err.message });
//   }
// };

// // ==========================
// // Create a donation for a fund (FundAmount)
// // ==========================
// exports.createFundAmount = async (req, res) => {
//   try {
//     const { donationid, donorid, fundname, fundid, amount, method } = req.body;

//     if (!donationid || !donorid || !fundname || !fundid || !amount || !method) {
//       return res.status(400).json({ msg: "All fields are required" });
//     }

//     const fundAmount = new FundAmount({
//       donationid,
//       donorid,
//       fundname,
//       fundid,
//       amount,
//       method,
//       status: 1
//     });

//     await fundAmount.save();

//     res.status(201).json({ msg: "Donation added to fund successfully", fundAmount });
//   } catch (err) {
//     console.error("Create FundAmount Error:", err);
//     res.status(500).json({ msg: "Server Error", error: err.message });
//   }
// };

// // ==========================
// // Get all funds with total donations
// // ==========================
// exports.getFundsWithTotal = async (req, res) => {
//   try {
//     const funds = await Fund.aggregate([
//       {
//         $lookup: {
//           from: "fundamounts", // Mongo collection name
//           localField: "_id",
//           foreignField: "fundid",
//           as: "donations"
//         }
//       },
//       {
//         $addFields: {
//           totalAmount: {
//             $sum: {
//               $map: {
//                 input: "$donations",
//                 as: "d",
//                 in: { $cond: [{ $eq: ["$$d.status", 1] }, "$$d.amount", 0] } // only active donations
//               }
//             }
//           }
//         }
//       },
//       {
//         $project: {
//           fundname: 1,
//           totalAmount: 1,
//           createdAt: 1
//         }
//       }
//     ]);

//     res.json({ msg: "Funds fetched successfully", funds });
//   } catch (err) {
//     console.error("Get Funds Error:", err);
//     res.status(500).json({ msg: "Server Error", error: err.message });
//   }
// };

// // ==========================
// // Get details of a single fund with donations
// // ==========================
// exports.getFundDetails = async (req, res) => {
//   try {
//     const { fundid } = req.params;

//     if (!mongoose.Types.ObjectId.isValid(fundid)) {
//       return res.status(400).json({ msg: "Invalid Fund ID" });
//     }

//     const fund = await Fund.findById(fundid);
//     if (!fund) return res.status(404).json({ msg: "Fund not found" });

//     const donations = await FundAmount.find({ fundid: fund._id, status: 1 });

//     const totalAmount = donations.reduce((sum, d) => sum + d.amount, 0);

//     res.json({ msg: "Fund details fetched successfully", fund, donations, totalAmount });
//   } catch (err) {
//     console.error("Get Fund Details Error:", err);
//     res.status(500).json({ msg: "Server Error", error: err.message });
//   }
// };

// // ==========================
// // Optional: Deactivate a donation
// // ==========================
// exports.deactivateDonation = async (req, res) => {
//   try {
//     const { donationid } = req.params;

//     if (!mongoose.Types.ObjectId.isValid(donationid)) {
//       return res.status(400).json({ msg: "Invalid Donation ID" });
//     }

//     const donation = await FundAmount.findById(donationid);
//     if (!donation) return res.status(404).json({ msg: "Donation not found" });

//     donation.status = 2; // mark inactive
//     await donation.save();

//     res.json({ msg: "Donation deactivated successfully", donation });
//   } catch (err) {
//     console.error("Deactivate Donation Error:", err);
//     res.status(500).json({ msg: "Server Error", error: err.message });
//   }
// };

// controllers/fundController.js
const { pool } = require('../config/db');

// ==========================
// Create a new Fund
// ==========================
exports.createFund = async (req, res) => {
    try {
        const { fundsname } = req.body;
        
        if (!fundsname) {
            return res.status(400).json({ 
                success: false,
                msg: "Fund name is required" 
            });
        }
        
        // চেক করুন ফান্ড ইতিমধ্যে আছে কিনা
        const [existing] = await pool.query(
            'SELECT * FROM funds WHERE fundsname = ?',
            [fundsname]
        );
        
        if (existing.length > 0) {
            return res.status(400).json({ 
                success: false,
                msg: "Fund already exists" 
            });
        }
        
        // নতুন ফান্ড যোগ করুন
        const [result] = await pool.query(
            'INSERT INTO funds (fundsname, status, date) VALUES (?, "Verified", NOW())',
            [fundsname]
        );
        
        const [newFund] = await pool.query(
            'SELECT * FROM funds WHERE id = ?',
            [result.insertId]
        );
        
        res.status(201).json({ 
            success: true,
            msg: "Fund created successfully", 
            fund: newFund[0]
        });
    } catch (err) {
        console.error("Create Fund Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};

// ==========================
// Get all funds with total donations (donations টেবিল থেকে)
// ==========================
// ব্যাকএন্ডে আপনার fundController.js এর getFundsWithTotal ফাংশনটি এমন হওয়া উচিত:
exports.getFundsWithTotal = async (req, res) => {
    try {
        const query = `
            SELECT 
                f.id,
                f.fundsname,
                f.date,
                f.status,
                COALESCE(SUM(d.amount), 0) as totalAmount,
                COUNT(d.id) as totalDonations
            FROM funds f
            LEFT JOIN donations d ON d.fund = f.id AND d.status = 1
            WHERE f.status = "Verified"
            GROUP BY f.id, f.fundsname, f.date, f.status
            ORDER BY f.date DESC
        `;
        
        const [funds] = await pool.query(query);
        
        // ফান্ড ডাটা সঠিক ফরম্যাটে পাঠান
        res.json({ 
            success: true,
            funds: funds.map(fund => ({
                id: fund.id,
                _id: fund.id,  // Frontend এর জন্য _id যোগ করুন
                fundname: fund.fundsname,  // fundname ফিল্ড যোগ করুন
                fundsname: fund.fundsname,
                date: fund.date,
                status: fund.status,
                totalAmount: fund.totalAmount,
                totalDonations: fund.totalDonations
            }))
        });
    } catch (err) {
        console.error("Get Funds Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};

// ==========================
// Get details of a single fund with donations (donations টেবিল থেকে)
// ==========================
exports.getFundDetails = async (req, res) => {
    try {
        const { fundid } = req.params;
        
        // ফান্ডের তথ্য
        const [fundRows] = await pool.query(
            'SELECT id, fundsname, date, status FROM funds WHERE id = ? AND status = "Verified"',
            [fundid]
        );
        
        if (fundRows.length === 0) {
            return res.status(404).json({ 
                success: false,
                msg: "Fund not found" 
            });
        }
        
        const fund = fundRows[0];
        
        // ডোনেশন গুলো (donations টেবিল থেকে)
        const [donations] = await pool.query(
            `SELECT 
                id, 
                donationid, 
                nameid, 
                date, 
                amount, 
                fund, 
                paymentmethod, 
                status, 
                createdate
             FROM donations 
             WHERE fund = ? AND status = 1 
             ORDER BY createdate DESC`,
            [fundid]
        );
        
        // মোট_amount
        const [totalResult] = await pool.query(
            'SELECT COALESCE(SUM(amount), 0) as total FROM donations WHERE fund = ? AND status = 1',
            [fundid]
        );
        
        res.json({ 
            success: true,
            msg: "Fund details fetched successfully", 
            fund: fund,
            donations: donations,
            totalAmount: totalResult[0].total,
            totalDonations: donations.length
        });
    } catch (err) {
        console.error("Get Fund Details Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};

// ==========================
// Create a donation (donations টেবিলে)
// ==========================
exports.createFundAmount = async (req, res) => {
    try {
        const { donationid, nameid, date, amount, fund, paymentmethod } = req.body;
        
        if (!donationid || !nameid || !amount || !fund) {
            return res.status(400).json({ 
                success: false,
                msg: "Required fields: donationid, nameid, amount, fund" 
            });
        }
        
        // চেক করুন ফান্ড আছে কিনা
        const [fundExists] = await pool.query(
            'SELECT id FROM funds WHERE id = ? AND status = "Verified"',
            [fund]
        );
        
        if (fundExists.length === 0) {
            return res.status(404).json({ 
                success: false,
                msg: "Fund not found" 
            });
        }
        
        // ডোনেশন যোগ করুন
        const [result] = await pool.query(
            `INSERT INTO donations (donationid, nameid, date, amount, fund, paymentmethod, status, createdate) 
             VALUES (?, ?, ?, ?, ?, ?, 1, NOW())`,
            [donationid, nameid, date || new Date(), amount, fund, paymentmethod || null]
        );
        
        const [newDonation] = await pool.query(
            'SELECT * FROM donations WHERE id = ?',
            [result.insertId]
        );
        
        res.status(201).json({ 
            success: true,
            msg: "Donation added successfully", 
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

// ==========================
// Deactivate a donation (status = 0)
// ==========================
exports.deactivateDonation = async (req, res) => {
    try {
        const { donationid } = req.params;
        
        // চেক করুন ডোনেশন আছে কিনা
        const [existing] = await pool.query(
            'SELECT * FROM donations WHERE id = ?',
            [donationid]
        );
        
        if (existing.length === 0) {
            return res.status(404).json({ 
                success: false,
                msg: "Donation not found" 
            });
        }
        
        // ডোনেশন ডিঅ্যাক্টিভেট করুন (status 0)
        await pool.query(
            'UPDATE donations SET status = 0 WHERE id = ?',
            [donationid]
        );
        
        const [updated] = await pool.query(
            'SELECT * FROM donations WHERE id = ?',
            [donationid]
        );
        
        res.json({ 
            success: true,
            msg: "Donation deactivated successfully", 
            donation: updated[0]
        });
    } catch (err) {
        console.error("Deactivate Donation Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};

// ==========================
// Get all donations
// ==========================
exports.getAllDonations = async (req, res) => {
    try {
        const [donations] = await pool.query(`
            SELECT 
                d.*,
                f.fundsname as fund_name
            FROM donations d
            LEFT JOIN funds f ON d.fund = f.id
            WHERE d.status = 1
            ORDER BY d.createdate DESC
        `);
        
        res.json({ 
            success: true,
            msg: "Donations fetched successfully", 
            donations: donations 
        });
    } catch (err) {
        console.error("Get Donations Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};

// ==========================
// Update Fund
// ==========================
exports.updateFund = async (req, res) => {
    try {
        const { id } = req.params;
        const { fundsname, status } = req.body;
        
        if (!fundsname && !status) {
            return res.status(400).json({ 
                success: false,
                msg: "At least one field is required to update" 
            });
        }
        
        // চেক করুন ফান্ড আছে কিনা
        const [existing] = await pool.query(
            'SELECT * FROM funds WHERE id = ?',
            [id]
        );
        
        if (existing.length === 0) {
            return res.status(404).json({ 
                success: false,
                msg: "Fund not found" 
            });
        }
        
        // যদি নাম পরিবর্তন করা হয়, চেক করুন ডুপ্লিকেট আছে কিনা
        if (fundsname && fundsname.trim() !== existing[0].fundsname) {
            const [duplicate] = await pool.query(
                'SELECT * FROM funds WHERE fundsname = ? AND id != ?',
                [fundsname.trim(), id]
            );
            if (duplicate.length > 0) {
                return res.status(400).json({ 
                    success: false,
                    msg: "Fund name already exists" 
                });
            }
        }
        
        // আপডেট কোয়েরি বিল্ড
        const updates = [];
        const values = [];
        
        if (fundsname) {
            updates.push('fundsname = ?');
            values.push(fundsname.trim());
        }
        if (status) {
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
            `UPDATE funds SET ${updates.join(', ')} WHERE id = ?`,
            values
        );
        
        const [updated] = await pool.query(
            'SELECT id, fundsname, status, date FROM funds WHERE id = ?',
            [id]
        );
        
        res.json({ 
            success: true,
            msg: "Fund updated successfully", 
            fund: updated[0]
        });
    } catch (err) {
        console.error("Update Fund Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};

// ==========================
// Delete Fund (Soft Delete)
// ==========================
// exports.deleteFund = async (req, res) => {
//     try {
//         const { id } = req.params;
        
//         // চেক করুন ফান্ড আছে কিনা
//         const [existing] = await pool.query(
//             'SELECT * FROM funds WHERE id = ?',
//             [id]
//         );
        
//         if (existing.length === 0) {
//             return res.status(404).json({ 
//                 success: false,
//                 msg: "Fund not found" 
//             });
//         }
        
//         // সফট ডিলিট - status পরিবর্তন করে "Inactive" করুন
//         await pool.query(
//             'UPDATE funds SET status = "Inactive" WHERE id = ?',
//             [id]
//         );
        
//         res.json({ 
//             success: true,
//             msg: "Fund deleted successfully" 
//         });
//     } catch (err) {
//         console.error("Delete Fund Error:", err);
//         res.status(500).json({ 
//             success: false,
//             msg: "Server Error", 
//             error: err.message 
//         });
//     }
// };

// ==========================
// Hard Delete Fund (Permanently)
// ==========================
exports.deleteFund = async (req, res) => {
    try {
        const { id } = req.params;
        
        const [existing] = await pool.query(
            'SELECT * FROM funds WHERE id = ?',
            [id]
        );
        
        if (existing.length === 0) {
            return res.status(404).json({ 
                success: false,
                msg: "Fund not found" 
            });
        }
        
        await pool.query('DELETE FROM funds WHERE id = ?', [id]);
        
        res.json({ 
            success: true,
            msg: "Fund permanently deleted" 
        });
    } catch (err) {
        console.error("Hard Delete Fund Error:", err);
        res.status(500).json({ 
            success: false,
            msg: "Server Error", 
            error: err.message 
        });
    }
};