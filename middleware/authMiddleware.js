const jwt = require('jsonwebtoken');
const secretkey = "secretkey"; // JWT secret must match login

module.exports = (req, res, next) => {
    const authHeader = req.headers.authorization; // get header
    if (!authHeader) return res.status(401).json({ msg: "No Token" });

    const token = authHeader.split(" ")[1]; // "Bearer TOKEN"
    if (!token) return res.status(401).json({ msg: "No Token" });

    try {
        const decoded = jwt.verify(token, secretkey);
        req.user = decoded.id; // attach user id to request
        next();
    } catch (err) {
        console.error("JWT Error:", err);
        res.status(401).json({ msg: "Invalid Token", error: err.message });
    }
};