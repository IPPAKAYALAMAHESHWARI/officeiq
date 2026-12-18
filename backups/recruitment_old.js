const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const router = express.Router();
const db = require("../config/db");

// View candidates: Admin and HR
router.get("/", (req, res) => {
    db.query(
        "SELECT * FROM recruitment ORDER BY id DESC",
        (err, results) => {
            if (err) {
                return res.status(500).json({
                    error: "Unable to fetch candidates"
                });
            }
            res.json(results);
        }
    );
});

// Add candidate: Admin only
router.post("/", (req, res) => {
    if (req.user.role !== "Admin") {
        return res.status(403).json({
            error: "Only Admin can add candidates"
        });
    }

    const {
        candidate_name,
        email,
        phone,
        job_title,
        experience_years
    } = req.body;

    if (
        typeof candidate_name !== "string" ||
        candidate_name.trim().length < 2
    ) {
        return res.status(400).json({
            error: "Candidate name must contain at least 2 characters"
        });
    }

    if (
        typeof email !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
        return res.status(400).json({
            error: "Enter a valid email address"
        });
    }

    if (
        typeof job_title !== "string" ||
        job_title.trim().length < 2
    ) {
        return res.status(400).json({
            error: "Enter a valid job title"
        });
    }

    if (phone && !/^\d{10}$/.test(String(phone))) {
        return res.status(400).json({
            error: "Phone number must contain exactly 10 digits"
        });
    }

    const experience = Number(experience_years ?? 0);

    if (
        !Number.isInteger(experience) ||
        experience < 0 ||
        experience > 50
    ) {
        return res.status(400).json({
            error: "Experience must be between 0 and 50 years"
        });
    }

    const sql = `
        INSERT INTO recruitment
        (candidate_name, email, phone, job_title, experience_years)
        VALUES (?, ?, ?, ?, ?)
    `;

    db.query(
        sql,
        [
            candidate_name.trim(),
            email.trim().toLowerCase(),
            phone || null,
            job_title.trim(),
            experience
        ],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    error: "Unable to add candidate"
                });
            }

            res.status(201).json({
                message: "Candidate added successfully",
                id: result.insertId
            });
        }
    );
});

// Update application status: HR only
router.put("/:id", (req, res) => {
    if (req.user.role !== "HR") {
        return res.status(403).json({
            error: "Only HR can update application status"
        });
    }

    const id = Number(req.params.id);
    const { application_status } = req.body;

    const allowed = [
        "Applied",
        "Shortlisted",
        "Rejected",
        "Hired"
    ];

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            error: "Invalid candidate ID"
        });
    }

    if (!allowed.includes(application_status)) {
        return res.status(400).json({
            error: "Invalid application status"
        });
    }

    db.query(
        "UPDATE recruitment SET application_status = ? WHERE id = ?",
        [application_status, id],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    error: "Unable to update application status"
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    error: "Candidate not found"
                });
            }

            res.json({
                message: "Application status updated successfully"
            });
        }
    );
});

// Convert hired candidate into employee: Admin only
router.post("/:id/convert", (req, res) => {
    if (req.user.role !== "Admin") {
        return res.status(403).json({
            error: "Only Admin can convert candidates"
        });
    }

    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            error: "Invalid candidate ID"
        });
    }

    db.query(
        "SELECT * FROM recruitment WHERE id = ?",
        [id],
        (err, candidates) => {
            if (err) {
                return res.status(500).json({
                    error: "Database error"
                });
            }

            if (candidates.length === 0) {
                return res.status(404).json({
                    error: "Candidate not found"
                });
            }

            const candidate = candidates[0];

            if (candidate.application_status !== "Hired") {
                return res.status(400).json({
                    error: "Only Hired candidates can become employees"
                });
            }

            const employeeId =
                "EMP" + Date.now() + crypto.randomInt(100, 1000);

            const temporaryPassword =
                crypto.randomBytes(9).toString("base64url");

            bcrypt.hash(temporaryPassword, 10, (hashError, passwordHash) => {
                if (hashError) {
                    return res.status(500).json({
                        error: "Password generation failed"
                    });
                }

                db.beginTransaction((transactionError) => {
                    if (transactionError) {
                        return res.status(500).json({
                            error: "Unable to start transaction"
                        });
                    }

                    const employeeSql = `
                        INSERT INTO employees
                        (employee_id, name, email, designation, phone, joining_date)
                        VALUES (?, ?, ?, ?, ?, CURDATE())
                    `;

                    db.query(
                        employeeSql,
                        [
                            employeeId,
                            candidate.candidate_name,
                            candidate.email,
                            candidate.job_title,
                            candidate.phone
                        ],
                        (employeeError) => {
                            if (employeeError) {
                                return db.rollback(() => {
                                    res.status(409).json({
                                        error: "Employee could not be created. This email or Employee ID may already exist."
                                    });
                                });
                            }

                            const userSql = `
                                INSERT INTO users
                                (employee_id, password_hash, role)
                                VALUES (?, ?, 'Employee')
                            `;

                            db.query(
                                userSql,
                                [employeeId, passwordHash],
                                (userError) => {
                                    if (userError) {
                                        return db.rollback(() => {
                                            res.status(500).json({
                                                error: "Unable to create login account"
                                            });
                                        });
                                    }

                                    db.commit((commitError) => {
                                        if (commitError) {
                                            return db.rollback(() => {
                                                res.status(500).json({
                                                    error: "Unable to complete conversion"
                                                });
                                            });
                                        }

                                        res.status(201).json({
                                            message: "Candidate converted successfully",
                                            employee: {
                                                employee_id: employeeId,
                                                name: candidate.candidate_name,
                                                email: candidate.email,
                                                role: "Employee"
                                            },
                                            temporary_password: temporaryPassword
                                        });
                                    });
                                }
                            );
                        }
                    );
                });
            });
        }
    );
});

// Delete candidate: Admin only
router.delete("/:id", (req, res) => {
    if (req.user.role !== "Admin") {
        return res.status(403).json({
            error: "Only Admin can delete candidates"
        });
    }

    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            error: "Invalid candidate ID"
        });
    }

    db.query(
        "DELETE FROM recruitment WHERE id = ?",
        [id],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    error: "Unable to delete candidate"
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    error: "Candidate not found"
                });
            }

            res.json({
                message: "Candidate deleted successfully"
            });
        }
    );
});

module.exports = router;
