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


// HR: Hire selected candidate and create Employee login
router.post("/:id/convert", (req, res) => {
    if (req.user.role !== "HR") {
        return res.status(403).json({
            error: "Only HR can hire candidates and create employee accounts"
        });
    }

    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid candidate ID" });
    }

    db.query(
        `SELECT r.*, j.department
         FROM recruitment r
         LEFT JOIN job_openings j ON r.job_id = j.id
         WHERE r.id = ?`,
        [id],
        (findError, candidates) => {
            if (findError)
                return res.status(500).json({ error: "Unable to find candidate" });

            if (!candidates.length)
                return res.status(404).json({ error: "Candidate not found" });

            const candidate = candidates[0];

            if (candidate.application_status !== "Selected") {
                return res.status(400).json({
                    error: "Only Selected candidates can be hired"
                });
            }

            db.query(
                "SELECT employee_id FROM employees WHERE email = ?",
                [candidate.email],
                (checkError, existing) => {
                    if (checkError)
                        return res.status(500).json({ error: "Unable to check employee records" });

                    if (existing.length) {
                        return res.status(409).json({
                            error: "An employee already exists with this email"
                        });
                    }

                    const employeeId =
                        "EMP" + Date.now() + crypto.randomInt(100, 1000);

                    const temporaryPassword =
                        crypto.randomBytes(9).toString("base64url");

                    bcrypt.hash(temporaryPassword, 10, (hashError, passwordHash) => {
                        if (hashError)
                            return res.status(500).json({ error: "Password generation failed" });

                        db.beginTransaction((transactionError) => {
                            if (transactionError)
                                return res.status(500).json({ error: "Unable to start onboarding" });

                            const rollback = (status, message) => {
                                return db.rollback(() =>
                                    res.status(status).json({ error: message })
                                );
                            };

                            db.query(
                                `INSERT INTO employees
                                (employee_id, name, email, department,
                                 designation, phone, joining_date)
                                VALUES (?, ?, ?, ?, ?, ?, CURDATE())`,
                                [
                                    employeeId,
                                    candidate.candidate_name,
                                    candidate.email,
                                    candidate.department || null,
                                    candidate.job_title,
                                    candidate.phone || null
                                ],
                                (employeeError) => {
                                    if (employeeError) {
                                        return rollback(
                                            employeeError.code === "ER_DUP_ENTRY" ? 409 : 500,
                                            "Unable to create employee record"
                                        );
                                    }

                                    db.query(
                                        `INSERT INTO users
                                        (employee_id, password_hash, role)
                                        VALUES (?, ?, 'Employee')`,
                                        [employeeId, passwordHash],
                                        (userError) => {
                                            if (userError)
                                                return rollback(500, "Unable to create login account");

                                            db.query(
                                                `UPDATE recruitment
                                                 SET application_status = 'Hired'
                                                 WHERE id = ?
                                                 AND application_status = 'Selected'`,
                                                [id],
                                                (statusError, result) => {
                                                    if (statusError || !result.affectedRows) {
                                                        return rollback(
                                                            500,
                                                            "Unable to update hiring status"
                                                        );
                                                    }

                                                    db.commit((commitError) => {
                                                        if (commitError)
                                                            return rollback(500, "Onboarding could not be completed");

                                                        return res.status(201).json({
                                                            message: "Employee account created successfully",
                                                            employee: {
                                                                employee_id: employeeId,
                                                                name: candidate.candidate_name,
                                                                email: candidate.email,
                                                                department: candidate.department || null,
                                                                designation: candidate.job_title,
                                                                role: "Employee"
                                                            },
                                                            temporary_password: temporaryPassword
                                                        });
                                                    });
                                                }
                                            );
                                        }
                                    );
                                }
                            );
                        });
                    });
                }
            );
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


// Manager: View applications awaiting screening
router.get("/manager/applications", (req, res) => {
    if (req.user.role !== "Manager") {
        return res.status(403).json({ error: "Manager access only" });
    }

    db.query(
        `SELECT r.*, j.department, j.required_skills
         FROM recruitment r
         LEFT JOIN job_openings j ON r.job_id = j.id
         WHERE r.application_status = 'Applied'
         ORDER BY r.applied_at DESC`,
        (err, results) => {
            if (err) {
                return res.status(500).json({ error: "Unable to fetch applications" });
            }
            res.json(results);
        }
    );
});

// Manager: Screen an application
router.put("/:id/screen", (req, res) => {
    if (req.user.role !== "Manager") {
        return res.status(403).json({ error: "Manager access only" });
    }

    const id = Number(req.params.id);
    const { application_status, manager_feedback } = req.body;

    const allowed = ["Shortlisted", "Rejected", "Forwarded to HR"];

    if (!Number.isInteger(id) || id <= 0 || !allowed.includes(application_status)) {
        return res.status(400).json({ error: "Invalid application or screening status" });
    }

    db.query(
        `UPDATE recruitment
         SET application_status = ?, manager_feedback = ?, screened_by = ?
         WHERE id = ? AND application_status = 'Applied'`,
        [application_status, manager_feedback || null, req.user.employee_id, id],
        (err, result) => {
            if (err) {
                return res.status(500).json({ error: "Unable to save screening result" });
            }

            if (!result.affectedRows) {
                return res.status(404).json({
                    error: "Application not found or already screened"
                });
            }

            res.json({ message: "Manager screening completed successfully" });
        }
    );
});



// HR: View applications forwarded by Manager
router.get("/hr/applications", (req, res) => {
    if (req.user.role !== "HR") {
        return res.status(403).json({ error: "HR access only" });
    }

    db.query(
        `SELECT r.*, j.department, j.required_skills
         FROM recruitment r
         LEFT JOIN job_openings j ON r.job_id = j.id
         WHERE r.application_status IN
         ('Forwarded to HR', 'Interview Scheduled',
          'Interview Completed', 'Selected', 'On Hold', 'Hired')
         ORDER BY r.applied_at DESC`,
        (err, results) => {
            if (err) {
                return res.status(500).json({ error: "Unable to fetch HR applications" });
            }
            res.json(results);
        }
    );
});

// HR: Schedule interview and update result
router.put("/:id/interview", (req, res) => {
    if (req.user.role !== "HR") {
        return res.status(403).json({ error: "HR access only" });
    }

    const id = Number(req.params.id);
    const { application_status, interview_date, interview_feedback } = req.body;

    const allowed = [
        "Interview Scheduled",
        "Interview Completed",
        "Selected",
        "Rejected",
        "On Hold"
    ];

    if (!Number.isInteger(id) || id <= 0 || !allowed.includes(application_status)) {
        return res.status(400).json({ error: "Invalid application or interview status" });
    }

    if (application_status === "Interview Scheduled" && !interview_date) {
        return res.status(400).json({ error: "Please provide an interview date" });
    }

    db.query(
        `UPDATE recruitment
         SET application_status = ?,
             interview_date = COALESCE(?, interview_date),
             interview_feedback = ?,
             interviewed_by = ?
         WHERE id = ?
         AND application_status IN
         ('Forwarded to HR', 'Interview Scheduled',
          'Interview Completed', 'On Hold')`,
        [
            application_status,
            interview_date || null,
            interview_feedback || null,
            req.user.employee_id,
            id
        ],
        (err, result) => {
            if (err) {
                return res.status(500).json({ error: "Unable to update interview result" });
            }

            if (!result.affectedRows) {
                return res.status(404).json({
                    error: "Application not found or not forwarded to HR"
                });
            }

            res.json({ message: "Interview details updated successfully" });
        }
    );
});


module.exports = router;
