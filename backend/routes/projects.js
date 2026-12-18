const express = require("express");
const router = express.Router();
const db = require("../config/db");

const roles = ["Admin", "HR", "Manager", "Employee"];

function getProjectAccess(projectId, user, callback) {
    db.query(
        "SELECT * FROM projects WHERE id = ?",
        [projectId],
        (err, rows) => {
            if (err) return callback(err);
            if (!rows.length) return callback(null, null);

            const p = rows[0];
            const allowed =
                user.role === "Admin" ||
                (user.role === "HR" && p.assigned_hr_id === user.employee_id) ||
                (user.role === "Manager" && p.assigned_manager_id === user.employee_id);

            callback(null, allowed ? p : false);
        }
    );
}

function checkEmployeeRole(employeeId, role, callback) {
    db.query(
        `SELECT u.employee_id
         FROM users u
         JOIN employees e ON e.employee_id = u.employee_id
         WHERE u.employee_id = ? AND u.role = ? AND e.status = 'Active'`,
        [employeeId, role],
        (err, rows) => callback(err, rows && rows.length > 0)
    );
}

// GET PROJECTS
router.get("/", (req, res) => {
    const { role, employee_id } = req.user;

    let sql = `
        SELECT p.*,
            hr.name AS hr_name,
            manager.name AS manager_name
        FROM projects p
        LEFT JOIN employees hr ON hr.employee_id = p.assigned_hr_id
        LEFT JOIN employees manager ON manager.employee_id = p.assigned_manager_id
    `;

    let params = [];

    if (role === "HR") {
        sql += " WHERE p.assigned_hr_id = ?";
        params.push(employee_id);
    } else if (role === "Manager") {
        sql += " WHERE p.assigned_manager_id = ?";
        params.push(employee_id);
    } else if (role === "Employee") {
        sql += ` WHERE EXISTS (
            SELECT 1 FROM project_tasks pt
            WHERE pt.project_id = p.id AND pt.assigned_to = ?
        )`;
        params.push(employee_id);
    }

    sql += " ORDER BY p.created_at DESC";

    db.query(sql, params, (err, rows) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: "Unable to fetch projects" });
        }
        res.json(rows);
    });
});

// CREATE PROJECT - ADMIN OR HR
router.post("/", (req, res) => {
    const { role, employee_id } = req.user;
    const { title, description, assigned_hr_id } = req.body;

    if (!["Admin", "HR"].includes(role)) {
        return res.status(403).json({ error: "Only Admin or HR can create projects" });
    }

    if (typeof title !== "string" || title.trim().length < 3) {
        return res.status(400).json({ error: "Project title must contain at least 3 characters" });
    }

    const hrId = role === "HR" ? employee_id : assigned_hr_id;

    if (!hrId) {
        return res.status(400).json({ error: "Please select an HR employee" });
    }

    checkEmployeeRole(hrId, "HR", (err, valid) => {
        if (err) return res.status(500).json({ error: "Database error" });
        if (!valid) return res.status(400).json({ error: "Selected HR account is invalid" });

        db.query(
            `INSERT INTO projects
             (title, description, assigned_hr_id, created_by)
             VALUES (?, ?, ?, ?)`,
            [title.trim(), description || null, hrId, employee_id],
            (insertErr, result) => {
                if (insertErr) {
                    console.error(insertErr);
                    return res.status(500).json({ error: "Unable to create project" });
                }

                res.status(201).json({
                    message: "Project created successfully",
                    project_id: result.insertId
                });
            }
        );
    });
});

// HR ASSIGNS PROJECT TO MANAGER
router.put("/:id/assign-manager", (req, res) => {
    const projectId = Number(req.params.id);
    const { manager_id } = req.body;
    const user = req.user;

    if (!Number.isInteger(projectId) || projectId <= 0) {
        return res.status(400).json({ error: "Invalid project ID" });
    }

    if (!["HR", "Admin"].includes(user.role)) {
        return res.status(403).json({ error: "Only HR or Admin can assign managers" });
    }

    if (!manager_id) {
        return res.status(400).json({ error: "Manager ID is required" });
    }

    getProjectAccess(projectId, user, (err, project) => {
        if (err) return res.status(500).json({ error: "Database error" });
        if (project === null) return res.status(404).json({ error: "Project not found" });
        if (project === false) return res.status(403).json({ error: "You cannot access this project" });

        checkEmployeeRole(manager_id, "Manager", (roleErr, valid) => {
            if (roleErr) return res.status(500).json({ error: "Database error" });
            if (!valid) return res.status(400).json({ error: "Selected Manager account is invalid" });

            db.query(
                `UPDATE projects
                 SET assigned_manager_id = ?, status = 'In Progress'
                 WHERE id = ?`,
                [manager_id, projectId],
                updateErr => {
                    if (updateErr) return res.status(500).json({ error: "Unable to assign manager" });
                    res.json({ message: "Project assigned to Manager successfully" });
                }
            );
        });
    });
});

// GET PROJECT DETAILS AND TASKS
router.get("/:id", (req, res) => {
    const projectId = Number(req.params.id);

    getProjectAccess(projectId, req.user, (err, project) => {
        if (err) return res.status(500).json({ error: "Database error" });
        if (project === null) return res.status(404).json({ error: "Project not found" });
        if (project === false) {
            if (req.user.role !== "Employee") {
                return res.status(403).json({ error: "Access denied" });
            }
        }

        const employeeCondition = req.user.role === "Employee";
        let sql = `
            SELECT pt.*, e.name AS employee_name
            FROM project_tasks pt
            LEFT JOIN employees e ON e.employee_id = pt.assigned_to
            WHERE pt.project_id = ?
        `;
        const params = [projectId];

        if (employeeCondition) {
            sql += " AND pt.assigned_to = ?";
            params.push(req.user.employee_id);
        }

        db.query(sql, params, (taskErr, tasks) => {
            if (taskErr) return res.status(500).json({ error: "Unable to fetch project tasks" });

            db.query(
                "SELECT * FROM project_reviews WHERE project_id = ? ORDER BY created_at DESC",
                [projectId],
                (reviewErr, reviews) => {
                    if (reviewErr) return res.status(500).json({ error: "Unable to fetch reviews" });
                    res.json({ project, tasks, reviews });
                }
            );
        });
    });
});

// MANAGER CREATES AND ASSIGNS SUBTASK
router.post("/:id/tasks", (req, res) => {
    const projectId = Number(req.params.id);
    const { title, description, assigned_to } = req.body;
    const user = req.user;

    if (user.role !== "Manager") {
        return res.status(403).json({ error: "Only Managers can create project tasks" });
    }

    if (typeof title !== "string" || title.trim().length < 3 || !assigned_to) {
        return res.status(400).json({ error: "Task title and employee assignment are required" });
    }

    getProjectAccess(projectId, user, (err, project) => {
        if (err) return res.status(500).json({ error: "Database error" });
        if (!project) return res.status(404).json({ error: "Project not found or access denied" });

        checkEmployeeRole(assigned_to, "Employee", (roleErr, valid) => {
            if (roleErr) return res.status(500).json({ error: "Database error" });
            if (!valid) return res.status(400).json({ error: "Selected employee account is invalid" });

            db.query(
                `INSERT INTO project_tasks
                 (project_id, title, description, assigned_to, created_by)
                 VALUES (?, ?, ?, ?, ?)`,
                [projectId, title.trim(), description || null, assigned_to, user.employee_id],
                (insertErr, result) => {
                    if (insertErr) {
                        console.error(insertErr);
                        return res.status(500).json({ error: "Unable to create project task" });
                    }
                    res.status(201).json({
                        message: "Task assigned to employee successfully",
                        task_id: result.insertId
                    });
                }
            );
        });
    });
});

// EMPLOYEE SUBMITS TASK
router.put("/tasks/:taskId/submit", (req, res) => {
    const taskId = Number(req.params.taskId);
    const { employee_submission } = req.body;

    if (req.user.role !== "Employee") {
        return res.status(403).json({ error: "Only Employees can submit their work" });
    }

    if (!Number.isInteger(taskId) || taskId <= 0 ||
        typeof employee_submission !== "string" || !employee_submission.trim()) {
        return res.status(400).json({ error: "Valid task ID and submission are required" });
    }

    db.query(
        `UPDATE project_tasks
         SET employee_submission = ?,
             status = 'Under Review',
             manager_review_status = 'Pending'
         WHERE id = ? AND assigned_to = ?`,
        [employee_submission.trim(), taskId, req.user.employee_id],
        (err, result) => {
            if (err) return res.status(500).json({ error: "Unable to submit work" });
            if (!result.affectedRows) return res.status(404).json({ error: "Assigned task not found" });
            res.json({ message: "Work submitted successfully for Manager review" });
        }
    );
});

// MANAGER REVIEWS EMPLOYEE SUBMISSION
router.put("/tasks/:taskId/review", (req, res) => {
    const taskId = Number(req.params.taskId);
    const { decision, feedback } = req.body;

    if (req.user.role !== "Manager") {
        return res.status(403).json({ error: "Only Managers can review submissions" });
    }

    if (!["Approved", "Rejected"].includes(decision)) {
        return res.status(400).json({ error: "Decision must be Approved or Rejected" });
    }

    db.query(
        `SELECT pt.id, pt.project_id
         FROM project_tasks pt
         JOIN projects p ON p.id = pt.project_id
         WHERE pt.id = ? AND p.assigned_manager_id = ?`,
        [taskId, req.user.employee_id],
        (err, rows) => {
            if (err) return res.status(500).json({ error: "Database error" });
            if (!rows.length) return res.status(404).json({ error: "Task not found in your projects" });

            const status = decision === "Approved" ? "Completed" : "In Progress";

            db.query(
                `UPDATE project_tasks
                 SET manager_review_status = ?,
                     manager_feedback = ?,
                     status = ?
                 WHERE id = ? AND status = 'Under Review'`,
                [decision, feedback || null, status, taskId],
                (updateErr, result) => {
                    if (updateErr) return res.status(500).json({ error: "Unable to review task" });
                    if (!result.affectedRows) {
                        return res.status(400).json({ error: "Task has not been submitted for review" });
                    }
                    res.json({ message: `Submission ${decision.toLowerCase()} successfully` });
                }
            );
        }
    );
});

// HR ADDS FEEDBACK TO A TASK
router.put("/tasks/:taskId/hr-feedback", (req, res) => {
    const taskId = Number(req.params.taskId);

    if (req.user.role !== "HR") {
        return res.status(403).json({ error: "Only HR can provide HR feedback" });
    }

    const { feedback } = req.body;
    if (typeof feedback !== "string" || !feedback.trim()) {
        return res.status(400).json({ error: "Feedback is required" });
    }

    db.query(
        `UPDATE project_tasks pt
         JOIN projects p ON p.id = pt.project_id
         SET pt.hr_feedback = ?
         WHERE pt.id = ? AND p.assigned_hr_id = ?`,
        [feedback.trim(), taskId, req.user.employee_id],
        (err, result) => {
            if (err) return res.status(500).json({ error: "Unable to save feedback" });
            if (!result.affectedRows) return res.status(404).json({ error: "Task not found in your projects" });
            res.json({ message: "HR feedback saved successfully" });
        }
    );
});

// ADMIN FINAL PROJECT REVIEW
router.put("/:id/admin-review", (req, res) => {
    const projectId = Number(req.params.id);
    const { decision, feedback } = req.body;

    if (req.user.role !== "Admin") {
        return res.status(403).json({ error: "Only Admin can give final project approval" });
    }

    if (!["Accepted", "Rejected"].includes(decision)) {
        return res.status(400).json({ error: "Decision must be Accepted or Rejected" });
    }

    db.query(
        "SELECT id FROM projects WHERE id = ?",
        [projectId],
        (err, rows) => {
            if (err) return res.status(500).json({ error: "Database error" });
            if (!rows.length) return res.status(404).json({ error: "Project not found" });

            const status = decision === "Accepted" ? "Completed" : "In Progress";

            db.query(
                `UPDATE projects SET status = ?, admin_feedback = ?
                 WHERE id = ?`,
                [status, feedback || null, projectId],
                updateErr => {
                    if (updateErr) return res.status(500).json({ error: "Unable to update project" });

                    db.query(
                        `INSERT INTO project_reviews
                         (project_id, reviewer_id, reviewer_role, decision, feedback)
                         VALUES (?, ?, 'Admin', ?, ?)`,
                        [projectId, req.user.employee_id, decision, feedback || null],
                        reviewErr => {
                            if (reviewErr) return res.status(500).json({ error: "Project updated but review record failed" });
                            res.json({ message: `Project ${decision.toLowerCase()} successfully` });
                        }
                    );
                }
            );
        }
    );
});

module.exports = router;
