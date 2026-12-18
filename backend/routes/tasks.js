const express = require("express");
const router = express.Router();
const db = require("../config/db");

// GET TASKS
router.get("/", (req, res) => {
    const role = req.user.role;
    const employeeId = req.user.employee_id;

    let sql = `
        SELECT tasks.*, employees.name AS employee_name
        FROM tasks
        LEFT JOIN employees
        ON tasks.assigned_to = employees.employee_id
    `;

    let params = [];

    // Employees see only their assigned tasks
    if (role === "Employee") {
        sql += " WHERE tasks.assigned_to = ?";
        params.push(employeeId);
    }

    sql += " ORDER BY tasks.created_at DESC";

    db.query(sql, params, (err, results) => {
        if (err) {
            console.error("Get tasks error:", err);
            return res.status(500).json({
                error: "Unable to fetch tasks"
            });
        }

        res.json(results);
    });
});


// CREATE TASK - ADMIN AND MANAGER
router.post("/", (req, res) => {
    if (!["Admin", "Manager"].includes(req.user.role)) {
        return res.status(403).json({
            error: "Only Admin and Manager can create tasks"
        });
    }

    const {
        title,
        description,
        assigned_to,
        priority,
        due_date
    } = req.body;

    if (!title || typeof title !== "string" || title.trim().length < 3) {
        return res.status(400).json({
            error: "Task title must contain at least 3 characters"
        });
    }

    if (description && typeof description !== "string") {
        return res.status(400).json({
            error: "Invalid task description"
        });
    }

    const allowedPriorities = ["Low", "Medium", "High"];
    const taskPriority = priority || "Medium";

    if (!allowedPriorities.includes(taskPriority)) {
        return res.status(400).json({
            error: "Invalid task priority"
        });
    }

    if (due_date) {
        const datePattern = /^\d{4}-\d{2}-\d{2}$/;
        const date = new Date(due_date + "T00:00:00Z");

        if (
            !datePattern.test(due_date) ||
            Number.isNaN(date.getTime()) ||
            date.toISOString().slice(0, 10) !== due_date
        ) {
            return res.status(400).json({
                error: "Invalid due date"
            });
        }
    }

    const createTask = () => {
        const sql = `
            INSERT INTO tasks
            (title, description, assigned_to, priority, due_date)
            VALUES (?, ?, ?, ?, ?)
        `;

        db.query(
            sql,
            [
                title.trim(),
                description ? description.trim() : null,
                assigned_to || null,
                taskPriority,
                due_date || null
            ],
            (err, result) => {
                if (err) {
                    console.error("Create task error:", err);
                    return res.status(500).json({
                        error: "Unable to create task"
                    });
                }

                res.status(201).json({
                    message: "Task created successfully!",
                    id: result.insertId
                });
            }
        );
    };

    if (assigned_to) {
        db.query(
            "SELECT employee_id FROM employees WHERE employee_id = ?",
            [assigned_to],
            (err, employees) => {
                if (err) {
                    return res.status(500).json({
                        error: "Database error"
                    });
                }

                if (employees.length === 0) {
                    return res.status(404).json({
                        error: "Assigned employee not found"
                    });
                }

                createTask();
            }
        );
    } else {
        createTask();
    }
});


// UPDATE TASK STATUS
router.put("/:id", (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body;
    const role = req.user.role;
    const employeeId = req.user.employee_id;

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            error: "Invalid task ID"
        });
    }

    const allowedStatuses = [
        "Pending",
        "In Progress",
        "Completed"
    ];

    if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
            error: "Invalid task status"
        });
    }

    db.query(
        "SELECT assigned_to FROM tasks WHERE id = ?",
        [id],
        (err, results) => {
            if (err) {
                return res.status(500).json({
                    error: "Unable to find task"
                });
            }

            if (results.length === 0) {
                return res.status(404).json({
                    error: "Task not found"
                });
            }

            if (
                role === "Employee" &&
                results[0].assigned_to !== employeeId
            ) {
                return res.status(403).json({
                    error: "You can update only your assigned tasks"
                });
            }

            db.query(
                "UPDATE tasks SET status = ? WHERE id = ?",
                [status, id],
                (updateErr) => {
                    if (updateErr) {
                        return res.status(500).json({
                            error: "Unable to update task"
                        });
                    }

                    res.json({
                        message: "Task status updated successfully!"
                    });
                }
            );
        }
    );
});


// DELETE TASK - ADMIN ONLY
router.delete("/:id", (req, res) => {
    if (req.user.role !== "Admin") {
        return res.status(403).json({
            error: "Only Admin can delete tasks"
        });
    }

    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            error: "Invalid task ID"
        });
    }

    db.query(
        "DELETE FROM tasks WHERE id = ?",
        [id],
        (err, result) => {
            if (err) {
                console.error("Delete task error:", err);
                return res.status(500).json({
                    error: "Unable to delete task"
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    error: "Task not found"
                });
            }

            res.json({
                message: "Task deleted successfully!"
            });
        }
    );
});

module.exports = router;
