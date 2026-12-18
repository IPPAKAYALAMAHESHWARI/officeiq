import { useState, useEffect } from "react";
import {
  CalendarDays, CheckCircle, XCircle, Clock, ArrowLeft, Plus,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import apiFetch from "../api";
import "./Leave.css";

function Leave() {
  const navigate = useNavigate();

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const role = user.role || "";

  const canManage = ["Admin", "HR", "Manager"].includes(role);
  const isAdmin = role === "Admin";

  // Approval permissions depend on the applicant's role.
  const canApproveRequest = (request) => {
    const applicantRole = request.applicant_role || "Employee";

    if (role === "Admin") return true;

    if (applicantRole === "Manager") {
      return role === "HR";
    }

    if (applicantRole === "HR") {
      return false;
    }

    if (applicantRole === "Employee") {
      return ["Manager", "HR"].includes(role);
    }

    return false;
  };

  const [requests, setRequests] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [maxLeaves, setMaxLeaves] = useState(20);
  const [limitInput, setLimitInput] = useState("20");
  const [savingLimit, setSavingLimit] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    employee_id: user.employee_id || "",
    leave_type: "Casual",
    start_date: "",
    end_date: "",
    reason: "",
  });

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

  const loadData = async () => {
    try {
      const leaveResponse = await apiFetch("/api/leaves");

      if (handleUnauthorized(leaveResponse)) return;

      const leaveData = await leaveResponse.json();

      if (!leaveResponse.ok) {
        throw new Error(leaveData.error || "Unable to load leave requests");
      }

      setRequests(leaveData);

      const limitResponse = await apiFetch("/api/leaves/limit");

      if (handleUnauthorized(limitResponse)) return;

      const limitData = await limitResponse.json();

      if (!limitResponse.ok) {
        throw new Error(limitData.error || "Unable to load leave policy");
      }

      setMaxLeaves(limitData.max_leaves_per_year);
      setLimitInput(String(limitData.max_leaves_per_year));

      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveLeaveLimit = async (e) => {
    e.preventDefault();
    setError("");

    const limit = Number(limitInput);

    if (!Number.isInteger(limit) || limit < 1 || limit > 365) {
      setError("Enter a maximum annual leave limit between 1 and 365 days.");
      return;
    }

    setSavingLimit(true);

    try {
      const response = await apiFetch("/api/leaves/limit", {
        method: "PUT",
        body: JSON.stringify({ max_leaves_per_year: limit }),
      });

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to update leave policy");
      }

      setMaxLeaves(data.max_leaves_per_year);
      alert("Annual leave limit updated successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingLimit(false);
    }
  };

  const submitRequest = async (e) => {
    e.preventDefault();
    setError("");

    if (form.end_date < form.start_date) {
      setError("To date cannot be before From date.");
      return;
    }

    try {
      const requestBody = {
        leave_type: form.leave_type,
        start_date: form.start_date,
        end_date: form.end_date,
        reason: form.reason,
      };

      const response = await apiFetch("/api/leaves", {
        method: "POST",
        body: JSON.stringify(requestBody),
      });

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Submission failed");
      }

      setForm({
        employee_id: user.employee_id || "",
        leave_type: "Casual",
        start_date: "",
        end_date: "",
        reason: "",
      });

      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateStatus = async (id, status) => {
    setError("");

    try {
      const response = await apiFetch(`/api/leaves/${id}`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Update failed");
      }

      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const pending = requests.filter((r) => r.status === "Pending").length;
  const approved = requests.filter((r) => r.status === "Approved").length;
  const rejected = requests.filter((r) => r.status === "Rejected").length;

  return (
    <div className="leave-page">
      <header className="leave-header">
        <div>
          <h1>Leave Management</h1>
          <p>Submit and manage employee leave requests.</p>
        </div>
        <button className="leave-back" onClick={() => navigate("/dashboard")}>
          <ArrowLeft size={18} /> Dashboard
        </button>
      </header>

      <div className="leave-stats">
        <div className="leave-stat">
          <Clock />
          <h2>{pending}</h2>
          <p>Pending Requests</p>
        </div>
        <div className="leave-stat">
          <CheckCircle />
          <h2>{approved}</h2>
          <p>Approved</p>
        </div>
        <div className="leave-stat">
          <XCircle />
          <h2>{rejected}</h2>
          <p>Rejected</p>
        </div>
      </div>

      {isAdmin && (
        <div className="leave-card" style={{ marginBottom: "20px" }}>
          <h2>Annual Leave Policy</h2>
          <p>Set the maximum number of leave days allowed per employee each calendar year.</p>
          <form onSubmit={saveLeaveLimit} style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap", marginTop: "15px" }}>
            <label htmlFor="max-leaves">Maximum annual leaves</label>
            <input
              id="max-leaves"
              type="number"
              min="1"
              max="365"
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
              required
              style={{ maxWidth: "120px" }}
            />
            <button type="submit" disabled={savingLimit}>
              {savingLimit ? "Saving..." : "Save Policy"}
            </button>
          </form>
          <p style={{ marginTop: "10px" }}>Current annual limit: <strong>{maxLeaves} days</strong></p>
        </div>
      )}

      <div className="leave-card">
        <div className="leave-card-header">
          <h2>Leave Requests</h2>
          {!isAdmin && (
            <button
              className="add-leave-btn"
              onClick={() => setShowForm(!showForm)}
            >
              <Plus size={18} /> Apply Leave
            </button>
          )}
        </div>

        {error && <p style={{ color: "red", padding: "10px" }}>{error}</p>}

        {showForm && (
          <form className="leave-form" onSubmit={submitRequest}>


            <select
              value={form.leave_type}
              onChange={(e) => setForm({ ...form, leave_type: e.target.value })}
            >
              <option value="Casual">Casual Leave</option>
              <option value="Sick">Sick Leave</option>
              <option value="Earned">Earned Leave</option>
              <option value="Other">Other</option>
            </select>

            <label>From date</label>
            <input
              type="date"
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              required
            />

            <label>To date</label>
            <input
              type="date"
              value={form.end_date}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              required
            />

            <textarea
              placeholder="Reason for leave"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              required
            />

            <button type="submit">Submit Request</button>
          </form>
        )}

        <div className="leave-table-wrapper">
          <table className="leave-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Leave Type</th>
                <th>From</th>
                <th>To</th>
                <th>Reason</th>
                <th>Status</th>
                {canManage && <th>Action</th>}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={canManage ? 7 : 6}>Loading leave requests...</td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 7 : 6}>No leave requests found.</td>
                </tr>
              ) : (
                requests.map((request) => (
                  <tr key={request.id}>
                    <td>{request.name}</td>
                    <td>{request.leave_type}</td>
                    <td>{String(request.start_date).slice(0, 10)}</td>
                    <td>{String(request.end_date).slice(0, 10)}</td>
                    <td>{request.reason}</td>
                    <td>
                      <span className={`leave-status ${request.status.toLowerCase()}`}>
                        {request.status}
                      </span>
                    </td>
                    {canManage && (
                      <td>
                        {request.status === "Pending" && canApproveRequest(request) && (
                          <div className="leave-actions">
                            <button onClick={() => updateStatus(request.id, "Approved")}>
                              Approve
                            </button>
                            <button onClick={() => updateStatus(request.id, "Rejected")}>
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="leave-note">
        <CalendarDays size={20} />
        <p>Leave requests are saved in the OfficeIQ database.</p>
      </div>
    </div>
  );
}

export default Leave;
