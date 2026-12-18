const express = require("express");
const router = express.Router();
const db = require("../config/db");

// OfficeIQ AI Assistant
router.post("/", (req, res) => {
    const role = req.user.role;
    const loggedInEmployeeId = req.user.employee_id;

    const { message, employee_id: selectedEmployeeId } = req.body;

    if (typeof message !== "string" || !message.trim()) {
        return res.status(400).json({
            error: "Please enter a message."
        });
    }

    if (message.trim().length > 500) {
        return res.status(400).json({
            error: "Message cannot exceed 500 characters."
        });
    }

    // Admin and HR can select an employee.
    // Manager and Employee use their own employee ID.
    let employeeId = loggedInEmployeeId;

    if (["Admin", "HR"].includes(role)) {
        employeeId = selectedEmployeeId;
    }

    if (!employeeId) {
        return res.status(400).json({
            error: "Please select a valid employee."
        });
    }

    const question = message.toLowerCase().trim();

    let sql = "";
    let reply = "";

    // Attendance questions
    if (
        question.includes("attendance") ||
        question.includes("check in") ||
        question.includes("check-in")
    ) {
        sql = `
            SELECT attendance_date, check_in, check_out, status
            FROM attendance
            WHERE employee_id = ?
            ORDER BY attendance_date DESC
            LIMIT 10
        `;

        reply = "Here is the selected employee's recent attendance:";
    }

    // Leave questions
    else if (question.includes("leave")) {
        sql = `
            SELECT leave_type, start_date, end_date, reason, status
            FROM leaves
            WHERE employee_id = ?
            ORDER BY applied_at DESC
        `;

        reply = "Here are the selected employee's leave requests:";
    }

    // Task questions
    else if (
        question.includes("task") ||
        question.includes("assigned work")
    ) {
        sql = `
            SELECT title, description, priority, status, due_date
            FROM tasks
            WHERE assigned_to = ?
            ORDER BY created_at DESC
        `;

        reply = "Here are the assigned tasks for the selected employee:";
    }

    else {
        return res.json({
            reply: "I can help with attendance, leave requests and assigned tasks. Try asking: Show assigned tasks."
        });
    }

    db.query(sql, [employeeId], (err, results) => {
        if (err) {
            console.error("Assistant database error:", err.message);

            return res.status(500).json({
                error: "Unable to retrieve information."
            });
        }

        const finalReply = results.length === 0
            ? "No matching records found for this employee."
            : reply;

        db.query(
            `INSERT INTO assistant_logs
            (employee_id, user_message, assistant_response)
            VALUES (?, ?, ?)`,
            [employeeId, message.trim(), finalReply],
            (logError) => {
                if (logError) {
                    console.error("Assistant log error:", logError.message);
                }

                res.json({
                    reply: finalReply,
                    data: results
                });
            }
        );
    });
});

module.exports = router;
