const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const verifyToken = require("../middleware/auth");

const router = express.Router();
const db = require("../config/db");

// REGISTER
router.post("/register", (req, res) => {
    const { employee_id, password } = req.body;

    if (!employee_id || typeof employee_id !== "string") {
        return res.status(400).json({ error: "Employee ID is required" });
    }

    if (typeof password !== "string" || password.length < 8) {
        return res.status(400).json({
            error: "Password must contain at least 8 characters"
        });
    }

    db.query(
        "SELECT employee_id FROM employees WHERE employee_id = ?",
        [employee_id.trim()],
        (err, employees) => {
            if (err) {
                return res.status(500).json({ error: "Database error" });
            }

            if (employees.length === 0) {
                return res.status(404).json({ error: "Employee not found" });
            }

            bcrypt.hash(password, 10, (hashError, passwordHash) => {
                if (hashError) {
                    return res.status(500).json({
                        error: "Password processing failed"
                    });
                }

                db.query(
                    "INSERT INTO users (employee_id, password_hash, role) VALUES (?, ?, ?)",
                    [employee_id.trim(), passwordHash, "Employee"],
                    (insertError) => {
                        if (insertError) {
                            if (insertError.code === "ER_DUP_ENTRY") {
                                return res.status(409).json({
                                    error: "Account already exists"
                                });
                            }

                            return res.status(500).json({
                                error: "Account creation failed"
                            });
                        }

                        res.status(201).json({
                            message: "Employee account created successfully",
                            role: "Employee"
                        });
                    }
                );
            });
        }
    );
});

// LOGIN
router.post("/login", (req, res) => {
    const { employee_id, password } = req.body;

    if (
        typeof employee_id !== "string" ||
        !employee_id.trim() ||
        typeof password !== "string" ||
        !password
    ) {
        return res.status(400).json({
            error: "Employee ID and password are required"
        });
    }

    const sql = `
        SELECT users.employee_id, users.password_hash, users.role,
               employees.name, employees.email
        FROM users
        JOIN employees ON users.employee_id = employees.employee_id
        WHERE users.employee_id = ?
        AND employees.status = 'Active'
    `;

    db.query(sql, [employee_id.trim()], (err, results) => {
        if (err) {
            return res.status(500).json({ error: "Database error" });
        }

        if (results.length === 0) {
            return res.status(401).json({
                error: "Invalid employee ID or password"
            });
        }

        const user = results[0];

        bcrypt.compare(password, user.password_hash, (compareError, valid) => {
            if (compareError || !valid) {
                return res.status(401).json({
                    error: "Invalid employee ID or password"
                });
            }

            const secret = process.env.JWT_SECRET;

            if (!secret) {
                return res.status(500).json({
                    error: "Authentication configuration error"
                });
            }

            const token = jwt.sign(
                {
                    employee_id: user.employee_id,
                    role: user.role
                },
                secret,
                { expiresIn: "2h" }
            );

            res.json({
                message: "Login successful",
                token,
                user: {
                    employee_id: user.employee_id,
                    name: user.name,
                    email: user.email,
                    role: user.role
                }
            });
        });
    });
});

// ADMIN / HR RESET PASSWORD
router.put("/reset-password", verifyToken, (req, res) => {
    const { employee_id, new_password } = req.body;

    if (!["Admin", "HR"].includes(req.user.role)) {
        return res.status(403).json({
            error: "Only Admin and HR can reset employee passwords."
        });
    }

    if (
        typeof employee_id !== "string" ||
        !employee_id.trim() ||
        typeof new_password !== "string" ||
        new_password.length < 8
    ) {
        return res.status(400).json({
            error: "Employee ID and a password of at least 8 characters are required."
        });
    }

    db.query(
        "SELECT employee_id FROM users WHERE employee_id = ?",
        [employee_id.trim()],
        (checkError, results) => {
            if (checkError) {
                return res.status(500).json({ error: "Database error." });
            }

            if (results.length === 0) {
                return res.status(404).json({
                    error: "Employee account not found."
                });
            }

            bcrypt.hash(new_password, 10, (hashError, passwordHash) => {
                if (hashError) {
                    return res.status(500).json({
                        error: "Password processing failed."
                    });
                }

                db.query(
                    "UPDATE users SET password_hash = ? WHERE employee_id = ?",
                    [passwordHash, employee_id.trim()],
                    (updateError) => {
                        if (updateError) {
                            return res.status(500).json({
                                error: "Unable to reset password."
                            });
                        }

                        res.json({
                            message: "Employee password reset successfully."
                        });
                    }
                );
            });
        }
    );
});


// Old email-based self-service reset disabled.
// Use /api/password-resets/request and /api/password-resets/complete.
router.post("/forgot-password", (req, res) => {
    res.status(410).json({
        error: "This reset method is disabled. Submit an Admin-approved password reset request."
    });
});

module.exports = router;
