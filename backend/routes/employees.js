const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const router = express.Router();
const db = require("../config/db");

function validateEmployee(name, email, department, designation) {
    if (!name || !email || !department || !designation) {
        return "All employee fields are required";
    }

    if (typeof name !== "string" || name.trim().length < 2) {
        return "Employee name must contain at least 2 characters";
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return "Enter a valid email address";
    }

    return null;
}

// GET EMPLOYEES
router.get("/", (req, res) => {
    db.query(`
        SELECT e.*, u.role
        FROM employees e
        INNER JOIN users u ON e.employee_id = u.employee_id
        WHERE e.status = 'Active'
        ORDER BY e.name ASC
    `, (err, results) => {
        if (err) {
            return res.status(500).json({ error: "Unable to fetch employees" });
        }
        res.json(results);
    });
});

// HR ONLY: ADD EMPLOYEE + CREATE LOGIN ACCOUNT
router.post("/", (req, res) => {
    if (req.user.role !== "HR") {
        return res.status(403).json({
            error: "Only HR can add employees and create login accounts."
        });
    }

    const { name, email, department, designation, phone } = req.body;

    const validationError = validateEmployee(
        name, email, department, designation
    );

    if (validationError) {
        return res.status(400).json({ error: validationError });
    }

    const employeeId = "EMP" + Date.now() + crypto.randomInt(100, 1000);
    const temporaryPassword = crypto.randomBytes(9).toString("base64url");

    bcrypt.hash(temporaryPassword, 10, (hashError, passwordHash) => {
        if (hashError) {
            return res.status(500).json({ error: "Password generation failed" });
        }

        db.beginTransaction((transactionError) => {
            if (transactionError) {
                return res.status(500).json({ error: "Unable to start employee creation" });
            }

            const rollback = (status, message) => {
                db.rollback(() => {
                    if (!res.headersSent) {
                        res.status(status).json({ error: message });
                    }
                });
            };

            db.query(
                `INSERT INTO employees
                (employee_id, name, email, department, designation, phone, joining_date)
                VALUES (?, ?, ?, ?, ?, ?, CURDATE())`,
                [
                    employeeId,
                    name.trim(),
                    email.trim().toLowerCase(),
                    department.trim(),
                    designation.trim(),
                    phone ? String(phone).trim() : null
                ],
                (employeeError) => {
                    if (employeeError) {
                        return rollback(
                            employeeError.code === "ER_DUP_ENTRY" ? 409 : 500,
                            employeeError.code === "ER_DUP_ENTRY"
                                ? "This email or employee ID already exists."
                                : "Unable to create employee record."
                        );
                    }

                    db.query(
                        `INSERT INTO users (employee_id, password_hash, role)
                         VALUES (?, ?, 'Employee')`,
                        [employeeId, passwordHash],
                        (userError) => {
                            if (userError) {
                                return rollback(500, "Unable to create employee login account.");
                            }

                            db.commit((commitError) => {
                                if (commitError) {
                                    return rollback(500, "Unable to complete employee creation.");
                                }

                                return res.status(201).json({
                                    message: "Employee and login account created successfully!",
                                    employee: {
                                        employee_id: employeeId,
                                        name: name.trim(),
                                        email: email.trim().toLowerCase(),
                                        department: department.trim(),
                                        designation: designation.trim()
                                    },
                                    credentials: {
                                        employee_id: employeeId,
                                        temporary_password: temporaryPassword
                                    }
                                });
                            });
                        }
                    );
                }
            );
        });
    });
});

// UPDATE EMPLOYEE
router.put("/:id", (req, res) => {
    const { name, email, department, designation } = req.body;
    const employeeId = req.params.id;

    if (!employeeId || employeeId.length > 20) {
        return res.status(400).json({ error: "Invalid employee ID" });
    }

    const validationError = validateEmployee(name, email, department, designation);
    if (validationError) {
        return res.status(400).json({ error: validationError });
    }

    db.query(
        "SELECT employee_id FROM employees WHERE email = ? AND employee_id != ?",
        [email.trim().toLowerCase(), employeeId],
        (err, results) => {
            if (err) {
                return res.status(500).json({ error: "Database error" });
            }

            if (results.length > 0) {
                return res.status(409).json({
                    error: "Email already belongs to another employee"
                });
            }

            db.query(
                `UPDATE employees
                 SET name=?, email=?, department=?, designation=?
                 WHERE employee_id=?`,
                [
                    name.trim(),
                    email.trim().toLowerCase(),
                    department.trim(),
                    designation.trim(),
                    employeeId
                ],
                (updateError, result) => {
                    if (updateError) {
                        return res.status(500).json({ error: "Unable to update employee" });
                    }

                    if (!result.affectedRows) {
                        return res.status(404).json({ error: "Employee not found" });
                    }

                    res.json({ message: "Employee updated successfully!" });
                }
            );
        }
    );
});

// DEACTIVATE EMPLOYEE AND REMOVE LOGIN ACCESS
router.delete("/:id", (req, res) => {
    const employeeId = req.params.id;

    if (req.user.role !== "HR" && req.user.role !== "Admin") {
        return res.status(403).json({
            error: "Only HR or Admin can deactivate employees."
        });
    }

    if (!employeeId || employeeId.length > 20) {
        return res.status(400).json({ error: "Invalid employee ID" });
    }

    db.beginTransaction((transactionError) => {
        if (transactionError) {
            return res.status(500).json({
                error: "Could not start deactivation."
            });
        }

        db.query(
            "UPDATE employees SET status = 'Inactive' WHERE employee_id = ? AND status = 'Active'",
            [employeeId],
            (updateError, result) => {
                if (updateError || !result.affectedRows) {
                    return db.rollback(() => {
                        res.status(updateError ? 500 : 404).json({
                            error: updateError
                                ? "Could not deactivate employee."
                                : "Active employee not found."
                        });
                    });
                }

                db.query(
                    "DELETE FROM users WHERE employee_id = ?",
                    [employeeId],
                    (userError) => {
                        if (userError) {
                            return db.rollback(() => {
                                res.status(500).json({
                                    error: "Could not remove employee login access."
                                });
                            });
                        }

                        db.commit((commitError) => {
                            if (commitError) {
                                return db.rollback(() => {
                                    res.status(500).json({
                                        error: "Deactivation failed."
                                    });
                                });
                            }

                            res.json({
                                message: "Employee deactivated successfully. Login access removed. Historical records preserved."
                            });
                        });
                    }
                );
            }
        );
    });
});

module.exports = router;
