const express = require("express");
const router = express.Router();
const db = require("../config/db");

// View published jobs - public applicant portal
router.get("/public", (req, res) => {
    db.query(
        `SELECT id, job_title, department, vacancies,
                qualification, required_skills, experience_years,
                salary_range, job_description, last_date
         FROM job_openings
         WHERE job_status = 'Published'
         AND last_date >= CURDATE()
         ORDER BY created_at DESC`,
        (err, results) => {
            if (err) {
                return res.status(500).json({ error: "Unable to fetch jobs" });
            }
            res.json(results);
        }
    );
});

// Admin: View all job advertisements
router.get("/", (req, res) => {
    if (req.user.role !== "Admin") {
        return res.status(403).json({ error: "Admin access only" });
    }

    db.query(
        "SELECT * FROM job_openings ORDER BY created_at DESC",
        (err, results) => {
            if (err) {
                return res.status(500).json({ error: "Unable to fetch advertisements" });
            }
            res.json(results);
        }
    );
});

// Admin: Create job advertisement
router.post("/", (req, res) => {
    if (req.user.role !== "Admin") {
        return res.status(403).json({ error: "Admin access only" });
    }

    const {
        job_title, department, vacancies, qualification,
        required_skills, experience_years, salary_range,
        job_description, last_date
    } = req.body;

    if (
        !job_title || !department || !qualification ||
        !required_skills || !last_date
    ) {
        return res.status(400).json({ error: "Please fill all required fields" });
    }

    const sql = `
        INSERT INTO job_openings
        (job_title, department, vacancies, qualification,
         required_skills, experience_years, salary_range,
         job_description, last_date, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    db.query(sql, [
        job_title.trim(),
        department.trim(),
        Number(vacancies) || 1,
        qualification.trim(),
        required_skills.trim(),
        Number(experience_years) || 0,
        salary_range || null,
        job_description || null,
        last_date,
        req.user.employee_id
    ], (err, result) => {
        if (err) {
            return res.status(500).json({ error: "Unable to create job advertisement" });
        }

        res.status(201).json({
            message: "Job advertisement created successfully",
            id: result.insertId
        });
    });
});

// Admin: Publish, close or save as draft
router.put("/:id/status", (req, res) => {
    if (req.user.role !== "Admin") {
        return res.status(403).json({ error: "Admin access only" });
    }

    const { job_status } = req.body;
    const allowed = ["Draft", "Published", "Closed"];

    if (!allowed.includes(job_status)) {
        return res.status(400).json({ error: "Invalid job status" });
    }

    db.query(
        "UPDATE job_openings SET job_status = ? WHERE id = ?",
        [job_status, req.params.id],
        (err, result) => {
            if (err) {
                return res.status(500).json({ error: "Unable to update advertisement" });
            }

            if (!result.affectedRows) {
                return res.status(404).json({ error: "Advertisement not found" });
            }

            res.json({ message: "Advertisement status updated successfully" });
        }
    );
});

module.exports = router;
