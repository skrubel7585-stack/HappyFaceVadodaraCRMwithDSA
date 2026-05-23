// // const mongoose = require("mongoose");
// // const bcrypt = require("bcryptjs");

// // const donorSchema = new mongoose.Schema({
// //   donorid: { type: String, required: true, unique: true },
// //   title: String,
// //   firstname: String,
// //   lastname: String,
// //   emailid: { type: String, required: true, unique: true },
// //   phone: String,
// //   address: String,
// //   city: String,
// //   state: String,
// //   password: { type: String, required: true, default: "123456" }, // ✅ string type
// //   status: { type: Number, default: 1 },
// //   idtype: String,
// //   idnumber: String,
// //   createdAt: { type: Date, default: Date.now }
// // });

// // module.exports = mongoose.model("Donor", donorSchema);

// // models/Donor.js
// const { pool } = require("../config/db");

// class Donor {
//   // ডোনার তৈরি
//   static async create(donorData) {
//     const {
//       donorid,
//       title,
//       firstname,
//       lastname,
//       emailid,
//       phone,
//       address,
//       idtype,
//       idnumber,
//       city,
//       state,
//       password,
//       status = 1,
//     } = donorData;

//     const [result] = await pool.execute(
//       `INSERT INTO donors (donorid, title, firstname, lastname, emailid, phone, address, idtype, idnumber, city, state, password, status) 
//              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
//       [
//         donorid,
//         title || null,
//         firstname,
//         lastname,
//         emailid,
//         phone || null,
//         address || null,
//         idtype || null,
//         idnumber || null,
//         city || null,
//         state || null,
//         password,
//         status,
//       ],
//     );

//     return { id: result.insertId, ...donorData };
//   }

//   // ইমেইল দ্বারা ডোনার খোঁজা
//   static async findOneByEmail(emailid) {
//     const [rows] = await pool.execute(
//       "SELECT * FROM donors WHERE emailid = ?",
//       [emailid],
//     );
//     return rows[0] || null;
//   }

//   static async findOneByEmailAdmin(emailid) {
//     const [rows] = await pool.execute(
//       "SELECT * FROM schools WHERE email = ?",
//       [emailid],
//     );
//     return rows[0] || null;
//   }

//   // সব ডোনার পাওয়া (পাসওয়ার্ড ছাড়া)
//   static async findAll() {
//     const [rows] = await pool.execute(
//       "SELECT id, donorid, title, firstname, lastname, emailid, phone, address, idtype, idnumber, city, state, status, created_at FROM donors ORDER BY created_at DESC",
//     );
//     return rows;
//   }

//   // স্ট্যাটাস আপডেট
//   static async updateStatus(emailid, status) {
//     const [result] = await pool.execute(
//       "UPDATE donors SET status = ? WHERE emailid = ?",
//       [status, emailid],
//     );
//     return result.affectedRows > 0;
//   }
// }

// module.exports = Donor;


// models/Donor.js
const { pool } = require('../config/db');

class Donor {
    // সব ডোনার পাওয়া (status 2 বাদে)
    static async findAllExcludingAdmin(filters = {}) {
        try {
            let query = 'SELECT * FROM donors';
            const params = [];
            
            if (filters.donorid) {
                query += ' AND donorid = ?';
                params.push(filters.donorid);
            }
            
            query += ' ORDER BY date DESC';
            
            const [rows] = await pool.query(query, params);
            return rows;
        } catch (error) {
            console.error('Find all donors error:', error);
            throw error;
        }
    }
    
    // আইডি দ্বারা ডোনার খোঁজা
    static async findById(id) {
        try {
            const [rows] = await pool.query(
                'SELECT * FROM donors WHERE id = ?',
                [id]
            );
            return rows[0] || null;
        } catch (error) {
            console.error('Find by id error:', error);
            throw error;
        }
    }
    
    // ডোনার আইডি দ্বারা খোঁজা
    static async findByDonorId(donorid) {
        try {
            const [rows] = await pool.query(
                'SELECT * FROM donors WHERE donorid = ?',
                [donorid]
            );
            return rows[0] || null;
        } catch (error) {
            console.error('Find by donorid error:', error);
            throw error;
        }
    }
    
    // ইমেইল দ্বারা ডোনার খোঁজা
    static async findByEmail(emailid) {
        try {
            const [rows] = await pool.query(
                'SELECT * FROM donors WHERE emailid = ?',
                [emailid]
            );
            return rows[0] || null;
        } catch (error) {
            console.error('Find by email error:', error);
            throw error;
        }
    }
    
    // ডোনার আপডেট
    static async updateById(id, updateData) {
        try {
            const fields = [];
            const values = [];
            
            const allowedFields = ['nametag', 'firstname', 'lastname', 'emailid', 'phone', 'addressone', 'pan', 'city', 'state', 'pincode', 'country', 'status', 'idtype', 'idnumber', 'password'];
            
            for (const [key, value] of Object.entries(updateData)) {
                if (allowedFields.includes(key) && value !== undefined) {
                    fields.push(`${key} = ?`);
                    values.push(value);
                }
            }
            
            if (fields.length === 0) return false;
            
            values.push(id);
            const [result] = await pool.query(
                `UPDATE donors SET ${fields.join(', ')}, updated_at = NOW() WHERE id = ?`,
                values
            );
            
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Update donor error:', error);
            throw error;
        }
    }
    
    // ডোনার ডিলিট
    static async deleteById(id) {
        try {
            const [result] = await pool.query('DELETE FROM donors WHERE id = ?', [id]);
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Delete donor error:', error);
            throw error;
        }
    }
    
    // স্ট্যাটাস চেক (status 2 কিনা)
    static async isStatusTwo(id) {
        try {
            const [rows] = await pool.query(
                'SELECT status FROM donors WHERE id = ?',
                [id]
            );
            return rows[0] && rows[0].status === 2;
        } catch (error) {
            console.error('Check status error:', error);
            throw error;
        }
    }
}

module.exports = Donor;