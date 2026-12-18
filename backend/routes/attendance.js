const express = require("express");
const router = express.Router();
const db = require("../config/db");

// RGUKT Basar approximate campus centre
const CAMPUS_LATITUDE = 18.885063;
const CAMPUS_LONGITUDE = 77.924956;



// Calculate distance between two GPS coordinates
function calculateDistance(lat1, lon1, lat2, lon2) {
    const earthRadius = 6371000;

    const toRadians = (degrees) => degrees * Math.PI / 180;

    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRadians(lat1)) *
        Math.cos(toRadians(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return earthRadius * c;
}


// Mapped RGUKT Basar campus boundary (OpenStreetMap)
const CAMPUS_BOUNDARY = [
[18.8855279,77.9248585],
[18.8848775,77.9230445],
[18.8846426,77.9218798],
[18.8843716,77.9208487],
[18.8843174,77.9200658],
[18.8843536,77.9187483],
[18.8845221,77.9174549],
[18.8845585,77.9170324],
[18.8846493,77.9161810],
[18.8847427,77.9151777],
[18.8833462,77.9149733],
[18.8809241,77.9147239],
[18.8800151,77.9146289],
[18.8799398,77.9148360],
[18.8778207,77.9149218],
[18.8773611,77.9141402],
[18.8729641,77.9140176],
[18.8730801,77.9164023],
[18.8742922,77.9162797],
[18.8745888,77.9180649],
[18.8741762,77.9180649],
[18.8740859,77.9209130],
[18.8757493,77.9210084],
[18.8757880,77.9200272],
[18.8774900,77.9201907],
[18.8775287,77.9194821],
[18.8792867,77.9194715],
[18.8789771,77.9226808],
[18.8789271,77.9234620],
[18.8789371,77.9256156],
[18.8789471,77.9259217],
[18.8790370,77.9266923],
[18.8792368,77.9274524],
[18.8815515,77.9265482],
[18.8855279,77.9248585]
];

// Check whether GPS coordinates are inside the campus polygon
function isInsideCampus(latitude, longitude) {
    const x = longitude;
    const y = latitude;
    let inside = false;

    for (let i = 0, j = CAMPUS_BOUNDARY.length - 1;
         i < CAMPUS_BOUNDARY.length; j = i++) {

        const yi = CAMPUS_BOUNDARY[i][0];
        const xi = CAMPUS_BOUNDARY[i][1];
        const yj = CAMPUS_BOUNDARY[j][0];
        const xj = CAMPUS_BOUNDARY[j][1];

        const cross = (y - yi) * (xj - xi) -
                      (x - xi) * (yj - yi);

        if (
            Math.abs(cross) < 1e-10 &&
            x >= Math.min(xi, xj) - 1e-10 &&
            x <= Math.max(xi, xj) + 1e-10 &&
            y >= Math.min(yi, yj) - 1e-10 &&
            y <= Math.max(yi, yj) + 1e-10
        ) {
            return true;
        }

        const intersects =
            ((yi > y) !== (yj > y)) &&
            (x < (xj - xi) * (y - yi) / (yj - yi) + xi);

        if (intersects) inside = !inside;
    }

    return inside;
}

// Get today's attendance
router.get("/", (req, res) => {
    const role = req.user.role;
    const employeeId = req.user.employee_id;

    let sql = `
        SELECT
            employees.id,
            employees.employee_id,
            employees.name,
            employees.department,
            DATE_FORMAT(attendance.check_in, '%h:%i %p') AS checkIn,
            DATE_FORMAT(attendance.check_out, '%h:%i %p') AS checkOut,
            COALESCE(attendance.status, 'Absent') AS status
        FROM employees
        LEFT JOIN attendance
        ON employees.employee_id = attendance.employee_id
        AND attendance.attendance_date = CURDATE()
    `;

    let params = [];

    if (role === "Employee") {
        sql += " WHERE employees.employee_id = ?";
        params.push(employeeId);
    }

    sql += " ORDER BY employees.id";

    db.query(sql, params, (err, results) => {
        if (err) {
            return res.status(500).json({
                error: "Unable to fetch attendance"
            });
        }

        res.json(results);
    });
});

// GPS and geofence-enabled employee check-in
router.post("/", (req, res) => {
    const employeeId = req.user.employee_id;
    const { latitude, longitude } = req.body;

    // Validate GPS coordinates
    if (
        typeof latitude !== "number" ||
        typeof longitude !== "number" ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
    ) {
        return res.status(400).json({
            error: "Valid GPS coordinates are required"
        });
    }

    // Calculate distance from RGUKT Basar campus centre
    const distance = calculateDistance(
        CAMPUS_LATITUDE,
        CAMPUS_LONGITUDE,
        latitude,
        longitude
    );

    // Reject attendance outside 1000 metres
    if ((
    latitude < 18.8700 ||
    latitude > 19.1078 ||
    longitude < 77.9100 ||
    longitude > 77.9624
)) {
        return res.status(403).json({
            error: "Attendance denied! You must be within the RGUKT Basar attendance zone.",
            distance: Math.round(distance),
            allowedArea: "RGUKT Basar campus boundary"
        });
    }

    // Verify employee
    db.query(
        "SELECT employee_id FROM employees WHERE employee_id = ?",
        [employeeId],
        (err, employees) => {
            if (err) {
                return res.status(500).json({
                    error: "Database error"
                });
            }

            if (employees.length === 0) {
                return res.status(404).json({
                    error: "Employee not found"
                });
            }

            // Check duplicate attendance
            db.query(
                `SELECT id FROM attendance
                 WHERE employee_id = ?
                 AND attendance_date = CURDATE()`,
                [employeeId],
                (err, records) => {
                    if (err) {
                        return res.status(500).json({
                            error: "Database error"
                        });
                    }

                    if (records.length > 0) {
                        return res.status(409).json({
                            error: "Attendance already marked for today"
                        });
                    }

                    // Save attendance and GPS coordinates
                    db.query(
                        `INSERT INTO attendance
                         (employee_id, attendance_date, check_in,
                          latitude, longitude, status)
                         VALUES (?, CURDATE(), CURTIME(), ?, ?, 'Present')`,
                        [employeeId, latitude, longitude],
                        (err, result) => {
                            if (err) {
                                return res.status(500).json({
                                    error: "Unable to mark attendance"
                                });
                            }

                            res.status(201).json({
                                message: "GPS attendance marked successfully!",
                                distance: Math.round(distance),
                                allowedArea: "RGUKT Basar campus boundary",
                                latitude,
                                longitude,
                                id: result.insertId
                            });
                        }
                    );
                }
            );
        }
    );
});

// Employee check-out
router.put("/checkout/:employee_id", (req, res) => {
    const employeeId = req.user.employee_id;
    const requestedId = req.params.employee_id;

    if (requestedId !== employeeId) {
        return res.status(403).json({
            error: "You can only check out your own attendance"
        });
    }

    db.query(
        `UPDATE attendance
         SET check_out = CURTIME()
         WHERE employee_id = ?
         AND attendance_date = CURDATE()
         AND check_out IS NULL`,
        [employeeId],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    error: "Unable to record check-out"
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    error: "No active check-in found or check-out already recorded"
                });
            }

            res.json({
                message: "Check-out recorded successfully!"
            });
        }
    );
});

module.exports = router;
