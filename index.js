// const express = require('express');
// const cors = require('cors');
// const dotenv = require('dotenv');
// const authRoutes = require('./routes/authRoutes');
// const connectDB = require('./config/db'); // MongoDB connection
// const admindashboard = require('./routes/userRoutes');
// const middauth = require('./middleware/authMiddleware');
// const donationRoutes = require("./routes/donationRoutes");

// dotenv.config();

// const app = express();
// const PORT = process.env.PORT || 5000;

// // মিডলওয়্যার
// app.use(cors({
//     origin: "*", // or "http://your-app-domain.com"
//     methods: ["GET","POST","PUT","DELETE"],
//     allowedHeaders: ["Content-Type", "Authorization"]
// }));
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));

// // MongoDB connect
// connectDB();

// // রাউট
// app.use('/api/auth', authRoutes);
// app.use('/api/fetch/admin', middauth, admindashboard);
// app.use("/api/donations", donationRoutes);
// const fundRoutes = require("./routes/fundRoutes");
// app.use("/api", fundRoutes);
// const paymentMethodRoutes = require("./routes/paymentMethodRoutes");
// app.use("/api", paymentMethodRoutes);

// // হোম রাউট
// app.get('/', (req, res) => {
//     res.json({
//         message: 'Welcome My Backend',
//         version: '1.0.0'
//     });
// });

// // এরর হ্যান্ডলিং
// app.use((err, req, res, next) => {
//     console.error(err.stack);
//     res.status(500).json({
//         success: false,
//         message: 'wrong '
//     });
// });

// // সার্ভার চালু
// app.listen(PORT, () => {
//     console.log(`Server start on ${PORT} `);
// });

const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const mysql = require('mysql2/promise'); // promise version ব্যবহার করুন

// রাউটস
const authRoutes = require('./routes/authRoutes');
const admindashboard = require('./routes/userRoutes');
const middauth = require('./middleware/authMiddleware');
const donationRoutes = require("./routes/donationRoutes");
const fundRoutes = require("./routes/fundRoutes");
const paymentMethodRoutes = require("./routes/paymentMethodRoutes");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// মিডলওয়্যার
const corsOptions = {
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// MySQL Database সংযোগ (প্রতিটি রিকোয়েস্টের জন্য)
const db = mysql.createPool({
    host: process.env.DB_HOST || 'srv1337.hstgr.io',
    user: process.env.DB_USER || 'u951360235_receipt',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'u951360235_receipt',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0
});

// ডাটাবেস কানেকশন টেস্ট
async function testConnection() {
    try {
        const connection = await db.getConnection();
        console.log('✅ MySQL connected successfully!');
        connection.release();
    } catch (err) {
        console.error('❌ MySQL connection failed:', err.message);
        process.exit(1);
    }
}

testConnection();

// ডাটাবেস মিডলওয়্যার (রাউটে ব্যবহারের জন্য)
app.use((req, res, next) => {
    req.db = db;
    next();
});

// রাউটস
app.use('/api/auth', authRoutes);
app.use('/api/fetch/admin', middauth, admindashboard);
app.use("/api/donations", donationRoutes);
app.use("/api", fundRoutes);
app.use("/api", paymentMethodRoutes);

// হোম রাউট
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'Welcome to MySQL Backend API',
        version: '1.0.0',
        database: 'MySQL',
        endpoints: {
            auth: '/api/auth',
            admin: '/api/fetch/admin',
            donations: '/api/donations',
            funds: '/api/funds',
            payments: '/api/payment-methods'
        }
    });
});

// 404 হ্যান্ডলার
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route not found'
    });
});

// গ্লোবাল এরর হ্যান্ডলিং
app.use((err, req, res, next) => {
    console.error('Error:', err.message);
    
    // MySQL এরর হ্যান্ডলিং
    if (err.code === 'ER_ACCESS_DENIED_ERROR') {
        return res.status(401).json({
            success: false,
            message: 'Database access denied'
        });
    }
    
    if (err.code === 'ER_BAD_DB_ERROR') {
        return res.status(500).json({
            success: false,
            message: 'Database not found'
        });
    }
    
    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Internal Server Error',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});

// সার্ভার চালু
const server = app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`📝 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🗄️  Database: MySQL`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received, closing server...');
    server.close(async () => {
        await db.end();
        console.log('Server and database connections closed');
        process.exit(0);
    });
});