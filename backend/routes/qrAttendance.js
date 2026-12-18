const express = require("express");
const router = express.Router();
const QRCode = require("qrcode");
const crypto = require("crypto");
const db = require("../config/db");

const CAMPUS_LATITUDE = 18.885063;
const CAMPUS_LONGITUDE = 77.924956;
const QR_SECRET = process.env.QR_ATTENDANCE_SECRET;

// Get current Indian date and time
function getIndiaNow() {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23"
    }).formatToParts(new Date());

    const values = {};
    parts.forEach(p => {
        values[p.type] = p.value;
    });

    return {
        date: `${values.year}-${values.month}-${values.day}`,
        minutes: Number(values.hour) * 60 + Number(values.minute)
    };
}

// Determine active shift
function getActiveShift() {
    const now = getIndiaNow();
    const time = now.minutes;

    if (time >= 540 && time < 1020) {
        return {
            type: "Day",
            date: now.date,
            start: "09:00 AM",
            end: "05:00 PM"
        };
    }

    if (time >= 1260 || time < 300) {
        const nightDate = time < 300
            ? new Date(new Date(`${now.date}T00:00:00+05:30`).getTime() - 86400000)
                .toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })
            : now.date;

        return {
            type: "Night",
            date: nightDate,
            start: "09:00 PM",
            end: "05:00 AM"
        };
    }

    return null;
}

// Create secure shift token
function generateShiftToken(date, shift) {
    return crypto
        .createHmac("sha256", QR_SECRET)
        .update(`OfficeIQ-${date}-${shift}`)
        .digest("hex");
}

// GPS distance calculation
function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const rad = degrees => degrees * Math.PI / 180;

    const dLat = rad(lat2 - lat1);
    const dLon = rad(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(rad(lat1)) *
        Math.cos(rad(lat2)) *
        Math.sin(dLon / 2) ** 2;

    return R * 2 * Math.atan2(
        Math.sqrt(a),
        Math.sqrt(1 - a)
    );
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

// ADMIN: Get automatically generated active shift QR
router.get("/code", async (req, res) => {
    try {
        if (req.user.role !== "Admin") {
            return res.status(403).json({
                error: "Only Admin can display the QR code"
            });
        }

        if (!QR_SECRET) {
            return res.status(500).json({
                error: "QR secret is not configured"
            });
        }

        const shift = getActiveShift();

        if (!shift) {
            return res.status(400).json({
                error: "No active shift currently"
            });
        }

        const token = generateShiftToken(
            shift.date,
            shift.type
        );

        const qrData = JSON.stringify({
            date: shift.date,
            shift: shift.type,
            token
        });

        const qrImage = await QRCode.toDataURL(qrData);

        res.json({
            message: "Shift QR generated successfully",
            shift: shift.type,
            date: shift.date,
            qrImage,
            startTime: shift.start,
            endTime: shift.end
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "QR generation failed"
        });
    }
});

// EMPLOYEE: Scan QR and mark attendance
router.post("/scan", (req, res) => {
    const employeeId = req.user.employee_id;
    const { qrData, latitude, longitude } = req.body;

    if (!QR_SECRET) {
        return res.status(500).json({
            error: "QR secret is not configured"
        });
    }

    if (
        typeof latitude !== "number" ||
        typeof longitude !== "number" ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 ||
        longitude < -180 || longitude > 180
    ) {
        return res.status(400).json({
            error: "Valid GPS coordinates are required"
        });
    }

    let scannedQR;

    try {
        scannedQR = JSON.parse(qrData);
    } catch {
        return res.status(400).json({
            error: "Invalid QR code"
        });
    }

    const activeShift = getActiveShift();

    if (!activeShift) {
        return res.status(403).json({
            error: "Attendance is currently closed"
        });
    }

    if (
        scannedQR.date !== activeShift.date ||
        scannedQR.shift !== activeShift.type ||
        typeof scannedQR.token !== "string"
    ) {
        return res.status(403).json({
            error: "QR code expired or belongs to another shift"
        });
    }

    const expectedToken = generateShiftToken(
        activeShift.date,
        activeShift.type
    );

    const received = Buffer.from(scannedQR.token, "hex");
    const expected = Buffer.from(expectedToken, "hex");

    if (
        received.length !== expected.length ||
        !crypto.timingSafeEqual(received, expected)
    ) {
        return res.status(403).json({
            error: "Invalid QR security token"
        });
    }

    const distance = calculateDistance(
        CAMPUS_LATITUDE,
        CAMPUS_LONGITUDE,
        latitude,
        longitude
    );

    if ((
    latitude < 18.8700 ||
    latitude > 19.1078 ||
    longitude < 77.9100 ||
    longitude > 77.9624
)) {
        return res.status(403).json({
            error: `GPS outside mapped campus boundary. Received location: ${latitude}, ${longitude}. Distance from configured centre: ${Math.round(distance)} metres.`,
            latitude,
            longitude,
            distance: Math.round(distance),
            allowedArea: "Mapped RGUKT Basar campus boundary"
        });
    }

    db.query(
        "SELECT employee_id FROM employees WHERE employee_id = ?",
        [employeeId],
        (err, employees) => {
            if (err) {
                return res.status(500).json({
                    error: "Database error"
                });
            }

            if (!employees.length) {
                return res.status(404).json({
                    error: "Employee not found"
                });
            }

            db.query(
                `SELECT id FROM attendance
                 WHERE employee_id = ?
                 AND attendance_date = ?
                 AND shift_type = ?`,
                [
                    employeeId,
                    activeShift.date,
                    activeShift.type
                ],
                (err, records) => {
                    if (err) {
                        return res.status(500).json({
                            error: "Database error"
                        });
                    }

                    if (records.length) {
                        return res.status(409).json({
                            error: "Attendance already marked for this shift"
                        });
                    }

                    db.query(
                        `INSERT INTO attendance
                         (employee_id, attendance_date, check_in,
                          latitude, longitude, status, shift_type)
                         VALUES (?, ?, CURTIME(), ?, ?, 'Present', ?)`,
                        [
                            employeeId,
                            activeShift.date,
                            latitude,
                            longitude,
                            activeShift.type
                        ],
                        (err, result) => {
                            if (err) {
                                return res.status(500).json({
                                    error: "Unable to save attendance"
                                });
                            }

                            res.status(201).json({
                                message: "QR attendance marked successfully!",
                                shift: activeShift.type,
                                date: activeShift.date,
                                distance: Math.round(distance),
                                id: result.insertId
                            });
                        }
                    );
                }
            );
        }
    );
});

module.exports = router;
