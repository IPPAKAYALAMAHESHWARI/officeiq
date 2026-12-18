const express = require("express");
const router = express.Router();
const db = require("../config/db");

// Get annual leave policy
router.get("/limit", (req, res) => {
    db.query(
        "SELECT max_leaves_per_year FROM leave_settings WHERE id = 1",
        (err, results) => {
            if (err) {
                return res.status(500).json({
                    error: "Unable to fetch leave policy"
                });
            }

            res.json({
                max_leaves_per_year: results[0]?.max_leaves_per_year ?? 20
            });
        }
    );
});

// Admin updates annual leave policy
router.put("/limit", (req, res) => {
    if (req.user.role !== "Admin") {
        return res.status(403).json({
            error: "Only Admin can update the annual leave limit"
        });
    }

    const limit = Number(req.body.max_leaves_per_year);

    if (!Number.isInteger(limit) || limit < 1 || limit > 365) {
        return res.status(400).json({
            error: "Annual leave limit must be between 1 and 365 days"
        });
    }

    db.query(
        `INSERT INTO leave_settings (id, max_leaves_per_year)
         VALUES (1, ?)
         ON DUPLICATE KEY UPDATE max_leaves_per_year = VALUES(max_leaves_per_year)`,
        [limit],
        (err) => {
            if (err) {
                return res.status(500).json({
                    error: "Unable to update annual leave limit"
                });
            }

            res.json({
                message: "Annual leave limit updated successfully",
                max_leaves_per_year: limit
            });
        }
    );
});

// Get leave requests
router.get("/", (req, res) => {
    const role = req.user.role;
    const employeeId = req.user.employee_id;

    let sql = `
        SELECT leaves.*, employees.name
        FROM leaves
        JOIN employees ON leaves.employee_id = employees.employee_id
    `;

    let params = [];

    if (role === "Employee") {
        sql += " WHERE leaves.employee_id = ?";
        params.push(employeeId);
    }

    sql += " ORDER BY leaves.applied_at DESC";

    db.query(sql, params, (err, results) => {
        if (err) {
            return res.status(500).json({
                error: "Unable to fetch leaves"
            });
        }

        res.json(results);
    });
});

// Apply for leave
router.post("/", (req, res) => {
    const role = req.user.role;

    if (role === "Admin") {
        return res.status(403).json({
            error: "Admin cannot apply for leave"
        });
    }

    const employeeId = req.user.employee_id;
    const { leave_type, start_date, end_date, reason } = req.body;

    if (!leave_type || !start_date || !end_date || !reason) {
        return res.status(400).json({
            error: "All leave fields are required"
        });
    }

    if (
        typeof leave_type !== "string" ||
        typeof start_date !== "string" ||
        typeof end_date !== "string" ||
        typeof reason !== "string"
    ) {
        return res.status(400).json({
            error: "Invalid leave details"
        });
    }

    const allowedTypes = ["Casual", "Sick", "Earned", "Other"];

    if (!allowedTypes.includes(leave_type)) {
        return res.status(400).json({
            error: "Invalid leave type"
        });
    }

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (!datePattern.test(start_date) || !datePattern.test(end_date)) {
        return res.status(400).json({
            error: "Enter valid leave dates"
        });
    }

    const start = new Date(start_date + "T00:00:00Z");
    const end = new Date(end_date + "T00:00:00Z");

    if (
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime()) ||
        start.toISOString().slice(0, 10) !== start_date ||
        end.toISOString().slice(0, 10) !== end_date
    ) {
        return res.status(400).json({
            error: "Invalid calendar date"
        });
    }

    if (end < start) {
        return res.status(400).json({
            error: "End date cannot be before start date"
        });
    }

    if (reason.trim().length < 5) {
        return res.status(400).json({
            error: "Reason must contain at least 5 characters"
        });
    }

    // Fetch annual leave limit
    db.query(
        "SELECT max_leaves_per_year FROM leave_settings WHERE id = 1",
        (err, settings) => {
            if (err) {
                return res.status(500).json({
                    error: "Unable to check leave policy"
                });
            }

            const maxLeaves = settings[0]?.max_leaves_per_year ?? 20;

            // Check every calendar year covered by the request.
            const firstYear = start.getUTCFullYear();
            const lastYear = end.getUTCFullYear();

            const checkYear = (year) => {
                if (year > lastYear) {
                    return db.query(
                        `INSERT INTO leaves
                         (employee_id, leave_type, start_date, end_date, reason, applicant_role)
                         VALUES (?, ?, ?, ?, ?, ?)`,
                        [employeeId, leave_type, start_date, end_date, reason.trim(), role],
                        (insertErr, result) => {
                            if (insertErr) {
                                return res.status(500).json({
                                    error: "Unable to submit leave"
                                });
                            }

                            res.status(201).json({
                                message: "Leave request submitted successfully!",
                                id: result.insertId
                            });
                        }
                    );
                }

                const yearStart = `${year}-01-01`;
                const yearEnd = `${year}-12-31`;

                const requestedStart =
                    start_date > yearStart ? start_date : yearStart;

                const requestedEnd =
                    end_date < yearEnd ? end_date : yearEnd;

                const requestedDays =
                    Math.floor(
                        (Date.parse(requestedEnd + "T00:00:00Z") -
                        Date.parse(requestedStart + "T00:00:00Z")) / 86400000
                    ) + 1;

                db.query(
                    `SELECT COALESCE(
                        SUM(
                            DATEDIFF(
                                LEAST(end_date, ?),
                                GREATEST(start_date, ?)
                            ) + 1
                        ), 0
                    ) AS used_days
                    FROM leaves
                    WHERE employee_id = ?
                    AND status IN ('Pending', 'Approved')
                    AND start_date <= ?
                    AND end_date >= ?`,
                    [yearEnd, yearStart, employeeId, yearEnd, yearStart],
                    (countErr, results) => {
                        if (countErr) {
                            return res.status(500).json({
                                error: "Unable to calculate leave balance"
                            });
                        }

                        const usedDays = Number(results[0].used_days || 0);

                        if (usedDays + requestedDays > maxLeaves) {
                            return res.status(400).json({
                                error: `Annual leave limit is ${maxLeaves} days. You have ${usedDays} days already requested or approved in ${year}.`
                            });
                        }

                        checkYear(year + 1);
                    }
                );
            };

            checkYear(firstYear);
        }
    );
});

// Approve or reject leave - role-based permissions
router.put("/:id", (req, res) => {
    const role = req.user.role;
    const id = Number(req.params.id);
    const { status } = req.body;

    if (!["Admin", "HR", "Manager"].includes(role)) {
        return res.status(403).json({
            error: "You are not allowed to approve or reject leave"
        });
    }

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            error: "Invalid leave request ID"
        });
    }

    if (!["Approved", "Rejected"].includes(status)) {
        return res.status(400).json({
            error: "Invalid leave status"
        });
    }

    db.query(
        "SELECT applicant_role, status FROM leaves WHERE id = ?",
        [id],
        (err, results) => {
            if (err) {
                return res.status(500).json({
                    error: "Unable to check leave request"
                });
            }

            if (!results.length) {
                return res.status(404).json({
                    error: "Leave request not found"
                });
            }

            const applicantRole = results[0].applicant_role || "Employee";

            const allowed = {
                Manager: ["Admin", "HR"],
                HR: ["Admin"],
                Employee: ["Admin", "HR", "Manager"]
            };

            if (!allowed[applicantRole]?.includes(role)) {
                return res.status(403).json({
                    error: `Only ${allowed[applicantRole]?.join(" and ") || "authorized users"} can approve this leave request`
                });
            }

            if (results[0].status !== "Pending") {
                return res.status(409).json({
                    error: "This leave request has already been processed"
                });
            }

            db.query(
                "UPDATE leaves SET status = ? WHERE id = ? AND status = 'Pending'",
                [status, id],
                (updateErr, result) => {
                    if (updateErr) {
                        return res.status(500).json({
                            error: "Unable to update leave"
                        });
                    }

                    if (result.affectedRows === 0) {
                        return res.status(409).json({
                            error: "This leave request has already been processed"
                        });
                    }

                    res.json({
                        message: `Leave request ${status.toLowerCase()} successfully!`
                    });
                }
            );
        }
    );
});

module.exports = router;
