const pool = require('./config/db'); // তোমার pool file

async function testDB() {
  try {
    const [rows] = await pool.query("SELECT 1");
    console.log("✅ Database connected successfully!");
  } catch (err) {
    console.error("❌ Database connection failed:", err.message);
  }
}

testDB();