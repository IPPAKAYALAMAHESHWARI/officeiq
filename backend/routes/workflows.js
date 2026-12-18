const express = require("express");
const router = express.Router();
const db = require("../config/db");

// Get workflows
router.get("/", (req, res) => {
    const role = req.user.role;
    const employeeId = req.user.employee_id;

    let sql = `
        SELECT
            workflows.*,
            requester.name AS requester_name,
            approver.name AS approver_name
        FROM workflows
        LEFT JOIN employees AS requester
            ON workflows.requested_by = requester.employee_id
        LEFT JOIN employees AS approver
            ON workflows.assigned_to = approver.employee_id
    `;

    let params = [];

    if (role === "Manager") {
        sql += " WHERE workflows.assigned_to = ?";
        params.push(employeeId);
    }

    sql += " ORDER BY workflows.created_at DESC";

    db.query(sql, params, (err, results) => {
        if (err) {
            return res.status(500).json({ error: "Unable to fetch workflows" });
        }

        res.json(results);
    });
});

// Create workflow
router.post("/", (req, res) => {
    const { title, description, assigned_to } = req.body;

    const requestedBy = req.user.employee_id;

    if (typeof title !== "string" || title.trim().length < 3) {
        return res.status(400).json({
            error: "Title must contain at least 3 characters"
        });
    }

    if (
        description !== undefined &&
        description !== null &&
        typeof description !== "string"
    ) {
        return res.status(400).json({
            error: "Description must be text"
        });
    }

    if (
        assigned_to !== undefined &&
        assigned_to !== null &&
        assigned_to !== "" &&
        typeof assigned_to !== "string"
    ) {
        return res.status(400).json({
            error: "Invalid approver"
        });
    }

    const insertWorkflow = () => {
        const sql = `
            INSERT INTO workflows
            (title, description, requested_by, assigned_to)
            VALUES (?, ?, ?, ?)
        `;

        db.query(
            sql,
            [
                title.trim(),
                description ? description.trim() : null,
                requestedBy,
                assigned_to || null
            ],
            (err, result) => {
                if (err) {
                    return res.status(500).json({
                        error: "Unable to create workflow"
                    });
                }

                res.status(201).json({
                    message: "Workflow request created successfully!",
                    id: result.insertId
                });
            }
        );
    };

    if (!assigned_to) {
        return insertWorkflow();
    }

    db.query(
        "SELECT employee_id FROM employees WHERE employee_id = ?",
        [assigned_to],
        (err, rows) => {
            if (err) {
                return res.status(500).json({ error: "Database error" });
            }

            if (rows.length === 0) {
                return res.status(404).json({
                    error: "Approver employee does not exist"
                });
            }

            insertWorkflow();
        }
    );
});

// Approve or reject workflow
router.put("/:id", (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body;

    const role = req.user.role;
    const employeeId = req.user.employee_id;

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid workflow ID" });
    }

    if (!["Approved", "Rejected"].includes(status)) {
        return res.status(400).json({
            error: "Invalid workflow status"
        });
    }

    db.query(
        "SELECT assigned_to FROM workflows WHERE id = ?",
        [id],
        (err, results) => {
            if (err) {
                return res.status(500).json({
                    error: "Unable to find workflow"
                });
            }

            if (results.length === 0) {
                return res.status(404).json({
                    error: "Workflow request not found"
                });
            }

            if (
                role === "Manager" &&
                results[0].assigned_to !== employeeId
            ) {
                return res.status(403).json({
                    error: "You can approve only workflows assigned to you"
                });
            }

            db.query(
                "UPDATE workflows SET status = ? WHERE id = ?",
                [status, id],
                (updateErr) => {
                    if (updateErr) {
                        return res.status(500).json({
                            error: "Unable to update workflow"
                        });
                    }

                    res.json({
                        message: `Workflow ${status.toLowerCase()} successfully!`
                    });
                }
            );
        }
    );
});

// Delete workflow - Admin only
router.delete("/:id", (req, res) => {
    if (req.user.role !== "Admin") {
        return res.status(403).json({
            error: "Only Admin can delete workflows"
        });
    }

    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            error: "Invalid workflow ID"
        });
    }

    db.query(
        "DELETE FROM workflows WHERE id = ?",
        [id],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    error: "Unable to delete workflow"
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    error: "Workflow request not found"
                });
            }

            res.json({
                message: "Workflow deleted successfully!"
            });
        }
    );
});

module.exports = router;
