// const Donor = require("../models/Donor");
// const bcrypt = require("bcryptjs");
// const jwt = require("jsonwebtoken");
// const { v4: uuidv4 } = require("uuid");

// // Register Donor
// exports.registerDonor = async (req, res, next) => {
//   try {
//     const { title, firstname, lastname, emailid, phone, address, idtype, idnumber, city, state, password } = req.body;

//     const existingUser = await Donor.findOne({ emailid });
//     if (existingUser) return res.status(400).json({ msg: "User Already Exists" });

//     const hashedPassword = await bcrypt.hash(password, 10);

//     const donor = new Donor({
//       donorid: uuidv4(),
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
//       password: hashedPassword,
//     });

//     await donor.save();
//     console.log("Donor saved ✅"); // <-- check console

//     res.status(201).json({ msg: "Donor Registered", donor });
//   } catch (err) {
//     console.error("Register Error:", err);
//     res.status(500).json({ msg: "Server Error", error: err.message });
//   }
// };

// // Admin Login
// exports.adminLogin = async (req, res) => {
//   try {
//     const { emailid, password } = req.body;

//     const user = await Donor.findOne({ emailid });
//     if (!user) return res.status(404).json({ msg: "User not found" });

//     const isMatch = await bcrypt.compare(password, user.password);
//     if (!isMatch) return res.status(400).json({ msg: "Wrong password" });

//     // Only allow login if status === 2
//     if (user.status !== 2) return res.status(403).json({ msg: "No Permission" });

//     const token = jwt.sign({ id: user._id }, "secretkey", { expiresIn: "1d" });
//     res.json({ msg: "Login Success", token });
//   } catch (err) {
//     console.error("Login Error:", err);
//     res.status(500).json({ msg: "Server Error", error: err.message });
//   }
// };

// // Fetch all users
// exports.getAllUsers = async (req, res) => {
//   try {
//     const users = await Donor.find({}, "-password"); // exclude passwords
//     res.json({ users });
//   } catch (err) {
//     res.status(500).json({ msg: "Server Error", err });
//   }
// };


// controllers/authController.js
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { v4: uuidv4 } = require("uuid");
const { pool } = require("../config/db"); // সঠিকভাবে ইম্পোর্ট করুন

// Register Donor
exports.registerDonor = async (req, res) => {
    try {
        const { title, firstname, lastname, emailid, phone, address, idtype, idnumber, city, state, password } = req.body;

        // চেক করা ইউজার আছে কিনা
        const [existingUsers] = await pool.query('SELECT * FROM donors WHERE emailid = ?', [emailid]);
        
        if (existingUsers.length > 0) {
            return res.status(400).json({ msg: "User Already Exists" });
        }

        // পাসওয়ার্ড হ্যাশ করা
        const hashedPassword = await bcrypt.hash(password, 10);
        const donorid = uuidv4();

        // ডোনার তৈরি করা - এখানে pool.query ব্যবহার করুন (not pool.execute)
        const [result] = await pool.query(
            `INSERT INTO donors (donorid, title, firstname, lastname, emailid, phone, address, idtype, idnumber, city, state, password, status) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [donorid, title || null, firstname, lastname, emailid, phone || null, address || null, idtype || null, idnumber || null, city || null, state || null, hashedPassword, 1]
        );

        console.log("Donor saved ✅");

        res.status(201).json({ 
            msg: "Donor Registered", 
            donor: {
                id: result.insertId,
                donorid: donorid,
                firstname: firstname,
                lastname: lastname,
                emailid: emailid
            } 
        });
    } catch (err) {
        console.error("Register Error:", err);
        res.status(500).json({ msg: "Server Error", error: err.message });
    }
};

// Admin Login
exports.adminLogin = async (req, res) => {
    try {
        const { username, password } = req.body;
        
        // Input validation early exit
        if (!username || !password) {
            return res.status(400).json({ msg: "Username and password required" });
        }
        
        console.log("Login attempt for:", username);

        // শুধু প্রয়োজনীয় কলামগুলো নিন
        const [users] = await pool.query(
            'SELECT * FROM schools WHERE email = ? LIMIT 1', 
            [username]
        );
        
        if (users.length === 0) {
            return res.status(404).json({ msg: "User not found" });
        }
        
        const user = users[0];
        
        // Password compare - এটা সময় নেয় কিন্তু সুরক্ষার জন্য প্রয়োজন
        const isMatch = await bcrypt.compare(password, user.apppassword);
        if (!isMatch) {
            return res.status(400).json({ msg: "Wrong password" });
        }

        // টোকেন তৈরি - JWT sign অপারেশন
        const token = jwt.sign(
            { 
                id: user.id, 
                email: user.email, 
                role: 'admin',
                donorid: user.id
            }, 
            process.env.JWT_SECRET || "secretkey", 
            { expiresIn: "1d" }
        );
        
        // Success response
        res.json({ 
            msg: "Login Success", 
            token,
            user: {
                id: user.id,
                donorid: user.donorid,
                firstname: user.firstname,
                lastname: user.lastname,
                emailid: user.emailid
            }
        });
        
    } catch (err) {
        console.error("Login Error:", err);
        res.status(500).json({ msg: "Server Error", error: err.message });
    }
};

// Fetch all users
exports.getAllUsers = async (req, res) => {
    try {
        const [users] = await pool.query(
            'SELECT * FROM donors ORDER BY created_at DESC'
        );
        res.json({ users });
    } catch (err) {
        console.error("Fetch Error:", err);
        res.status(500).json({ msg: "Server Error", error: err.message });
    }
};

// Update user status
exports.updateUserStatus = async (req, res) => {
    try {
        const { id, status } = req.body;
        
        const [result] = await pool.query('UPDATE donors SET status = ? WHERE id = ?', [status, id]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ msg: "User not found" });
        }
        
        res.json({ msg: "User status updated successfully" });
    } catch (err) {
        console.error("Update Status Error:", err);
        res.status(500).json({ msg: "Server Error", error: err.message });
    }
};