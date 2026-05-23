const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  userid: { type: String, required: true, unique: true },
  firstname: { type: String, required: true },
  lastname: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  phone: String,
  password: { type: String, required: true },
  role: { type: String, enum: ["admin", "user"], default: "user" },
  status: { type: Number, default: 1 }, // 1=active, 0=inactive
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("User", userSchema);