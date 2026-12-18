import { useState, useEffect, useRef } from "react";
import {
  CalendarCheck,
  Clock,
  CheckCircle,
  XCircle,
  ArrowLeft,
  MapPin,
  QrCode,
} from "lucide-react";
import { Html5QrcodeScanner } from "html5-qrcode";
import { useNavigate } from "react-router-dom";
import apiFetch from "../api";
import "./Attendance.css";

function Attendance() {
  const navigate = useNavigate();

  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);

  const [qrInfo, setQrInfo] = useState(null);
  const [qrError, setQrError] = useState("");
  const [qrLoading, setQrLoading] = useState(false);
  const [qrSubmitting, setQrSubmitting] = useState(false);

  const scannerRef = useRef(null);
  const scannedRef = useRef(false);

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const isAdmin = user.role === "Admin";

  const handleUnauthorized = (response) => {
    if (response.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      alert("Session expired. Please login again.");
      navigate("/");
      return true;
    }
    return false;
  };

  // Load attendance records
  const loadAttendance = async () => {
    try {
      const response = await apiFetch("/api/attendance");

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to load attendance");
      }

      setAttendance(data);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAttendance();
  }, []);

  // Admin: Generate and display active shift QR
  const loadQRCode = async () => {
    try {
      setQrLoading(true);
      setQrError("");

      const response = await apiFetch("/api/qr-attendance/code");

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to generate QR code");
      }

      setQrInfo(data);
    } catch (err) {
      setQrInfo(null);
      setQrError(err.message);
    } finally {
      setQrLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;

    loadQRCode();

    const interval = setInterval(loadQRCode, 60000);

    return () => clearInterval(interval);
  }, [isAdmin]);

  // Employee: Submit scanned QR with GPS location
  const submitQRAttendance = (decodedText) => {
    if (scannedRef.current) return;

    scannedRef.current = true;
    setQrSubmitting(true);
    setQrError("");

    if (!navigator.geolocation) {
      setQrError("GPS is not supported by this browser.");
      setQrSubmitting(false);
      scannedRef.current = false;
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const response = await apiFetch("/api/qr-attendance/scan", {
            method: "POST",
            body: JSON.stringify({
              qrData: decodedText,
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            }),
          });

          if (handleUnauthorized(response)) return;

          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.error || "QR attendance failed");
          }

          alert(
            `Attendance marked successfully!\nShift: ${data.shift}\nDistance from campus centre: ${data.distance} metres`
          );

          await loadAttendance();
        } catch (err) {
          setQrError(err.message);
        } finally {
          setQrSubmitting(false);
          scannedRef.current = false;
        }
      },
      (gpsError) => {
        let message = "Unable to get your location.";

        if (gpsError.code === 1) {
          message = "Please allow location access in your browser.";
        } else if (gpsError.code === 2) {
          message = "Your current location is unavailable.";
        } else if (gpsError.code === 3) {
          message = "Location request timed out. Try again.";
        }

        setQrError(message);
        setQrSubmitting(false);
        scannedRef.current = false;
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      },
      {
        enableHighAccuracy: true,
        timeout: 30000,
        maximumAge: 0
      }
    );
  };

  // Start QR scanner for non-admin users
  useEffect(() => {
    if (isAdmin) return;

    const scanner = new Html5QrcodeScanner(
      "qr-reader",
      {
        fps: 10,
        qrbox: { width: 250, height: 250 },
      },
      false
    );

    scannerRef.current = scanner;

    scanner.render(
      (decodedText) => {
        if (!scannedRef.current) {
          submitQRAttendance(decodedText);
        }
      },
      () => {}
    );

    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, [isAdmin]);

  // Existing GPS check-in
  const markAttendance = (employeeId) => {
    setError("");

    if (!navigator.geolocation) {
      setError("GPS is not supported by this browser.");
      return;
    }

    setGpsLoading(true);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const response = await apiFetch("/api/attendance", {
            method: "POST",
            body: JSON.stringify({
              employee_id: employeeId,
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            }),
          });

          if (handleUnauthorized(response)) return;

          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.error || "Unable to mark attendance");
          }

          alert("GPS attendance marked successfully!");
          await loadAttendance();
        } catch (err) {
          setError(err.message);
        } finally {
          setGpsLoading(false);
        }
      },
      (gpsError) => {
        let message = "Unable to get your location.";

        if (gpsError.code === 1) {
          message = "Please allow location access in your browser.";
        } else if (gpsError.code === 2) {
          message = "Your current location is unavailable.";
        } else if (gpsError.code === 3) {
          message = "Location request timed out. Try again.";
        }

        setError(message);
        setGpsLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      },
      {
        enableHighAccuracy: true,
        timeout: 30000,
        maximumAge: 0
      }
    );
  };

  // Check-out
  const markCheckOut = async (employeeId) => {
    try {
      const response = await apiFetch(
        `/api/attendance/checkout/${employeeId}`,
        {
          method: "PUT",
        }
      );

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to check out");
      }

      alert("Check-out recorded successfully!");
      await loadAttendance();
    } catch (err) {
      setError(err.message);
    }
  };

  const presentCount = attendance.filter(
    (employee) => employee.status === "Present"
  ).length;

  const absentCount = attendance.length - presentCount;

  return (
    <div className="attendance-page">
      <header className="attendance-header">
        <div>
          <h1>Attendance Management</h1>
          <p>Track and manage employee attendance.</p>
        </div>

        <button
          className="attendance-back"
          onClick={() => navigate("/dashboard")}
        >
          <ArrowLeft size={18} /> Dashboard
        </button>
      </header>

      {error && (
        <p style={{ color: "red", margin: "15px 0" }}>
          {error}
        </p>
      )}

      {/* ADMIN QR DISPLAY */}
      {isAdmin && (
        <div className="attendance-card" style={{ textAlign: "center" }}>
          <h2>
            <QrCode size={22} /> Automatic Shift QR Code
          </h2>

          {qrLoading && <p>Generating shift QR code...</p>}

          {qrError && (
            <p style={{ color: "red" }}>{qrError}</p>
          )}

          {qrInfo && (
            <div>
              <h3>{qrInfo.shift} Shift</h3>

              <p>
                Date: {qrInfo.date}
              </p>

              <p>
                Timing: {qrInfo.startTime} - {qrInfo.endTime}
              </p>

              <img
                src={qrInfo.qrImage}
                alt="OfficeIQ Attendance QR Code"
                style={{
                  width: "280px",
                  maxWidth: "100%",
                  margin: "15px auto",
                  display: "block",
                }}
              />

              <p>
                Employees must scan this QR inside the RGUKT Basar campus boundary.
              </p>

              <button
                className="mark-attendance"
                onClick={loadQRCode}
                disabled={qrLoading}
              >
                Refresh QR
              </button>
            </div>
          )}
        </div>
      )}

      {/* EMPLOYEE QR SCANNER */}
      {!isAdmin && (
        <div className="attendance-card">
          <h2>
            <QrCode size={22} /> Scan Attendance QR
          </h2>

          <p>
            Scan the QR code displayed by the Admin to mark
            your attendance.
          </p>

          <div
            id="qr-reader"
            style={{
              width: "100%",
              maxWidth: "400px",
              margin: "20px auto",
            }}
          />

          {qrSubmitting && (
            <p>Verifying QR code and GPS location...</p>
          )}

          {qrError && (
            <p style={{ color: "red" }}>{qrError}</p>
          )}

          <p>
            <MapPin size={16} /> GPS must be enabled. You must be
            inside the RGUKT Basar campus boundary.
          </p>
        </div>
      )}

      <div className="attendance-stats">
        <div className="attendance-stat">
          <CheckCircle />
          <h2>{presentCount}</h2>
          <p>Present</p>
        </div>

        <div className="attendance-stat">
          <XCircle />
          <h2>{absentCount}</h2>
          <p>Absent</p>
        </div>

        <div className="attendance-stat">
          <CalendarCheck />
          <h2>{attendance.length}</h2>
          <p>Total Employees</p>
        </div>
      </div>

      <div className="attendance-card">
        <h2>Today's Attendance</h2>

        <div className="attendance-table-wrapper">
          <table className="attendance-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Department</th>
                <th>Check In</th>
                <th>Check Out</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6">Loading attendance...</td>
                </tr>
              ) : attendance.length === 0 ? (
                <tr>
                  <td colSpan="6">No employees found.</td>
                </tr>
              ) : (
                attendance.map((employee) => (
                  <tr key={employee.id}>
                    <td>{employee.name}</td>
                    <td>{employee.department || "--"}</td>
                    <td>{employee.checkIn || "--"}</td>
                    <td>{employee.checkOut || "--"}</td>

                    <td>
                      <span
                        className={`attendance-status ${employee.status.toLowerCase()}`}
                      >
                        {employee.status}
                      </span>
                    </td>

                    <td>
                      {employee.status === "Absent" ? (
                        <button
                          className="mark-attendance"
                          onClick={() =>
                            markAttendance(employee.employee_id)
                          }
                          disabled={gpsLoading}
                        >
                          <MapPin size={15} />
                          {gpsLoading ? "Getting GPS..." : "GPS Check In"}
                        </button>
                      ) : employee.status === "Present" &&
                        !employee.checkOut ? (
                        <button
                          className="mark-attendance"
                          onClick={() =>
                            markCheckOut(employee.employee_id)
                          }
                        >
                          Check Out
                        </button>
                      ) : (
                        "--"
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="attendance-note">
        <Clock size={20} />
        <p>
          OfficeIQ supports QR-based shift attendance and GPS
          verification inside the RGUKT Basar campus boundary.
        </p>
      </div>
    </div>
  );
}

export default Attendance;
