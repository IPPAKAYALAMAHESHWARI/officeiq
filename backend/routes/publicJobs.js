const express = require("express");
const router = express.Router();
const db = require("../config/db");

router.get("/", (req, res) => {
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
                return res.status(500).json({
                    error: "Unable to fetch published jobs"
                });
            }
            res.json(results);
        }
    );
});

module.exports = router;
