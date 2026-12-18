const mysql = require("mysql2");
const path = require("path");

require("dotenv").config({
    path: path.join(__dirname, "../.env")
});

const db = mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 4000),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl: {
        rejectUnauthorized: true
    }
});

db.connect((err) => {
    if (err) {
        console.error("Database connection failed:", err.message);
    } else {
        console.log("OfficeIQ TiDB Cloud Connected Successfully!");
    }
});

module.exports = db;
