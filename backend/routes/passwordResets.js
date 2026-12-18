const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const db = require("../config/db");
const verifyToken = require("../middleware/auth");

const router = express.Router();

const hashCode = (code) =>
    crypto.createHash("sha256").update(code).digest("hex");

const isAdmin = (req, res, next) => {
    if (String(req.user?.role || "").toLowerCase() !== "admin") {
        return res.status(403).json({ error: "Admin access required." });
    }
    next();
};

// Create the table automatically.
db.query(`
    CREATE TABLE IF NOT EXISTS password_reset_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        employee_id VARCHAR(100) NOT NULL,
        status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
        code_hash VARCHAR(64) DEFAULT NULL,
        expires_at DATETIME DEFAULT NULL,
        used_at DATETIME DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_reset_employee (employee_id),
        INDEX idx_reset_status (status)
    )
`, (err) => {
    if (err) console.error("Password reset table creation failed:", err);
    else console.log("Password reset requests table is ready.");
});

// EMPLOYEE: Submit request using Employee ID only.
router.post("/request", (req, res) => {
    const employeeId = String(req.body.employee_id || "").trim();

    if (!employeeId) {
        return res.status(400).json({ error: "Employee ID is required." });
    }

    const sql = `
        SELECT u.employee_id
        FROM users u
        JOIN employees e ON e.employee_id = u.employee_id
        WHERE u.employee_id = ? AND e.status = 'Active'
        LIMIT 1
    `;

    db.query(sql, [employeeId], (err, rows) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: "Unable to submit request." });
        }

        // Do not reveal whether an employee account exists.
        if (!rows.length) {
            return res.json({
                message: "If the account exists, your request has been submitted. Contact your administrator."
            });
        }

        db.query(
            `SELECT id FROM password_reset_requests
             WHERE employee_id = ? AND status = 'pending' LIMIT 1`,
            [employeeId],
            (checkErr, pending) => {
                if (checkErr) {
                    return res.status(500).json({ error: "Unable to submit request." });
                }

                if (pending.length) {
                    return res.json({ message: "Your password reset request is already pending Admin approval." });
                }

                db.query(
                    "INSERT INTO password_reset_requests (employee_id) VALUES (?)",
                    [employeeId],
                    (insertErr) => {
                        if (insertErr) {
                            console.error(insertErr);
                            return res.status(500).json({ error: "Unable to submit request." });
                        }

                        res.status(201).json({
                            message: "Password reset request submitted. Please contact your Admin for approval."
                        });
                    }
                );
            }
        );
    });
});

// EMPLOYEE: Use approved one-time code to set a new password.
router.post("/complete", async (req, res) => {
    const employeeId = String(req.body.employee_id || "").trim();
    const code = String(req.body.code || "").trim();
    const newPassword = req.body.new_password;

    if (!employeeId || !/^\d{8}$/.test(code) ||
        typeof newPassword !== "string" || newPassword.length < 8) {
        return res.status(400).json({
            error: "Enter Employee ID, the 8-digit reset code, and a password of at least 8 characters."
        });
    }

    try {
        const passwordHash = await bcrypt.hash(newPassword, 10);
        const codeHash = hashCode(code);

        db.query(
            `UPDATE password_reset_requests
             SET used_at = NOW()
             WHERE employee_id = ?
               AND code_hash = ?
               AND status = 'approved'
               AND used_at IS NULL
               AND expires_at > NOW()`,
            [employeeId, codeHash],
            (err, result) => {
                if (err) {
                    console.error(err);
                    return res.status(500).json({ error: "Unable to reset password." });
                }

                if (!result.affectedRows) {
                    return res.status(400).json({
                        error: "Invalid, expired, or already used reset code."
                    });
                }

                db.query(
                    "UPDATE users SET password_hash = ? WHERE employee_id = ?",
                    [passwordHash, employeeId],
                    (updateErr, updateResult) => {
                        if (updateErr || !updateResult.affectedRows) {
                            console.error(updateErr);
                            return res.status(500).json({
                                error: "Password update failed. Contact Admin."
                            });
                        }

                        res.json({
                            message: "Password changed successfully. You can now log in."
                        });
                    }
                );
            }
        );
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Password processing failed." });
    }
});

// ADMIN: View requests.
router.get("/requests", verifyToken, isAdmin, (req, res) => {
    const sql = `
        SELECT r.id, r.employee_id, e.name, r.status, r.created_at
        FROM password_reset_requests r
        LEFT JOIN employees e ON e.employee_id = r.employee_id
        ORDER BY
            CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END,
            r.created_at DESC
    `;

    db.query(sql, (err, rows) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: "Unable to load requests." });
        }
        res.json(rows);
    });
});

// ADMIN: Approve or reject a request.
router.put("/requests/:id/decision", verifyToken, isAdmin, (req, res) => {
    const id = Number(req.params.id);
    const decision = String(req.body.decision || "").toLowerCase();

    if (!Number.isInteger(id) || id <= 0 ||
        !["approve", "reject"].includes(decision)) {
        return res.status(400).json({ error: "Invalid request or decision." });
    }

    db.query(
        "SELECT id, employee_id FROM password_reset_requests WHERE id = ? AND status = 'pending'",
        [id],
        (err, rows) => {
            if (err) {
                return res.status(500).json({ error: "Database error." });
            }

            if (!rows.length) {
                return res.status(404).json({ error: "Pending request not found." });
            }

            if (decision === "reject") {
                return db.query(
                    "UPDATE password_reset_requests SET status = 'rejected' WHERE id = ? AND status = 'pending'",
                    [id],
                    (updateErr) => {
                        if (updateErr) {
                            return res.status(500).json({ error: "Unable to reject request." });
                        }
                        res.json({ message: "Password reset request rejected." });
                    }
                );
            }

            const code = String(crypto.randomInt(10000000, 100000000));
            const codeHash = hashCode(code);

            db.query(
                `UPDATE password_reset_requests
                 SET status = 'approved',
                     code_hash = ?,
                     expires_at = DATE_ADD(NOW(), INTERVAL 15 MINUTE)
                 WHERE id = ? AND status = 'pending'`,
                [codeHash, id],
                (updateErr, result) => {
                    if (updateErr || !result.affectedRows) {
                        return res.status(500).json({ error: "Unable to approve request." });
                    }

                    // The plain code is returned only once to the Admin.
                    res.json({
                        message: "Request approved. Share this code securely with the employee.",
                        reset_code: code,
                        employee_id: rows[0].employee_id,
                        expires_in_minutes: 15
                    });
                }
            );
        }
    );
});

module.exports = router;
