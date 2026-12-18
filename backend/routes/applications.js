const express = require("express");
const router = express.Router();
const db = require("../config/db");

// Public applicant application
router.post("/:jobId/apply", (req, res) => {
    const jobId = Number(req.params.jobId);

    const {
        candidate_name,
        email,
        phone,
        qualification,
        skills,
        experience_years
    } = req.body;

    if (!Number.isInteger(jobId) || jobId <= 0) {
        return res.status(400).json({ error: "Invalid job ID" });
    }

    if (!candidate_name || candidate_name.trim().length < 2 ||
        !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
        !phone || !/^\d{10}$/.test(String(phone)) ||
        !qualification || !skills) {
        return res.status(400).json({
            error: "Please enter valid name, email, 10-digit phone, qualification and skills"
        });
    }

    const experience = Number(experience_years || 0);

    if (!Number.isFinite(experience) || experience < 0 || experience > 50) {
        return res.status(400).json({ error: "Invalid experience" });
    }

    db.query(
        `SELECT job_title FROM job_openings
         WHERE id = ? AND job_status = 'Published'
         AND last_date >= CURDATE()`,
        [jobId],
        (jobError, jobs) => {
            if (jobError) {
                return res.status(500).json({ error: "Unable to verify job" });
            }

            if (!jobs.length) {
                return res.status(404).json({
                    error: "This job is no longer accepting applications"
                });
            }

            db.query(
                `SELECT id FROM recruitment
                 WHERE job_id = ? AND email = ?`,
                [jobId, email.trim().toLowerCase()],
                (checkError, existing) => {
                    if (checkError) {
                        return res.status(500).json({ error: "Unable to check application" });
                    }

                    if (existing.length) {
                        return res.status(409).json({
                            error: "You have already applied for this job"
                        });
                    }

                    db.query(
                        `INSERT INTO recruitment
                         (candidate_name, email, phone, job_title,
                          experience_years, job_id, qualification, skills)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            candidate_name.trim(),
                            email.trim().toLowerCase(),
                            String(phone),
                            jobs[0].job_title,
                            experience,
                            jobId,
                            qualification.trim(),
                            skills.trim()
                        ],
                        (insertError, result) => {
                            if (insertError) {
                                return res.status(500).json({
                                    error: "Unable to submit application"
                                });
                            }

                            res.status(201).json({
                                message: "Application submitted successfully",
                                application_id: result.insertId
                            });
                        }
                    );
                }
            );
        }
    );
});

module.exports = router;
