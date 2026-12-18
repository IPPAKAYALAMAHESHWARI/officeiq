import { useState, useEffect } from "react";
import {
  GitBranch,
  Plus,
  CheckCircle,
  XCircle,
  ArrowLeft,
  Trash2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import apiFetch from "../api";
import "./Workflow.css";

function Workflow() {
  const navigate = useNavigate();

  const [workflows, setWorkflows] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    title: "",
    description: "",
    requested_by: "",
    assigned_to: "",
  });

  const handleUnauthorized = (response) => {
    if (response.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      navigate("/");
      return true;
    }
    return false;
  };

  const loadData = async () => {
    try {
      const [workflowResponse, employeeResponse] = await Promise.all([
        apiFetch("/api/workflows"),
        apiFetch("/api/employees"),
      ]);

      if (handleUnauthorized(workflowResponse) ||
          handleUnauthorized(employeeResponse)) return;

      const workflowData = await workflowResponse.json();
      const employeeData = await employeeResponse.json();

      if (!workflowResponse.ok) {
        throw new Error(workflowData.error || "Unable to load workflows");
      }

      if (!employeeResponse.ok) {
        throw new Error(employeeData.error || "Unable to load employees");
      }

      setWorkflows(workflowData);
      setEmployees(employeeData);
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

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const addWorkflow = async (e) => {
    e.preventDefault();

    try {
      const response = await apiFetch("/api/workflows", {
        method: "POST",
        body: JSON.stringify(form),
      });

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to create workflow");
      }

      setForm({
        title: "",
        description: "",
        requested_by: "",
        assigned_to: "",
      });

      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      const response = await apiFetch(`/api/workflows/${id}`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to update workflow");
      }

      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteWorkflow = async (id) => {
    if (!window.confirm("Delete this workflow request?")) return;

    try {
      const response = await apiFetch(`/api/workflows/${id}`, {
        method: "DELETE",
      });

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to delete workflow");
      }

      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const pendingCount = workflows.filter(
    (item) => item.status === "Pending"
  ).length;

  const approvedCount = workflows.filter(
    (item) => item.status === "Approved"
  ).length;

  const rejectedCount = workflows.filter(
    (item) => item.status === "Rejected"
  ).length;

  return (
    <div className="workflow-page">
      <header className="workflow-header">
        <div>
          <h1>Workflow Engine</h1>
          <p>Manage office requests and approval processes.</p>
        </div>

        <button onClick={() => navigate("/dashboard")}>
          <ArrowLeft size={18} /> Dashboard
        </button>
      </header>

      {error && (
        <p style={{ color: "red", margin: "15px 0" }}>{error}</p>
      )}

      <div className="workflow-stats">
        <div className="workflow-stat">
          <GitBranch />
          <h2>{workflows.length}</h2>
          <p>Total Requests</p>
        </div>

        <div className="workflow-stat">
          <GitBranch />
          <h2>{pendingCount}</h2>
          <p>Pending</p>
        </div>

        <div className="workflow-stat">
          <CheckCircle />
          <h2>{approvedCount}</h2>
          <p>Approved</p>
        </div>

        <div className="workflow-stat">
          <XCircle />
          <h2>{rejectedCount}</h2>
          <p>Rejected</p>
        </div>
      </div>

      <div className="workflow-card">
        <h2><Plus size={20} /> Create Approval Request</h2>

        <form className="workflow-form" onSubmit={addWorkflow}>
          <input
            type="text"
            name="title"
            placeholder="Request title"
            value={form.title}
            onChange={handleChange}
            required
          />

          <textarea
            name="description"
            placeholder="Request description"
            value={form.description}
            onChange={handleChange}
          />

          <label>Requested By</label>

          <select
            name="requested_by"
            value={form.requested_by}
            onChange={handleChange}
            required
          >
            <option value="">Select requester</option>

            {employees.map((employee) => (
              <option key={employee.employee_id} value={employee.employee_id}>
                {employee.name}
              </option>
            ))}
          </select>

          <label>Assign Approver</label>

          <select
            name="assigned_to"
            value={form.assigned_to}
            onChange={handleChange}
          >
            <option value="">Select approver</option>

            {employees.map((employee) => (
              <option key={employee.employee_id} value={employee.employee_id}>
                {employee.name}
              </option>
            ))}
          </select>

          <button type="submit" className="workflow-submit">
            <Plus size={18} /> Submit Request
          </button>
        </form>
      </div>

      <div className="workflow-card">
        <h2>Approval Requests</h2>

        {loading ? (
          <p>Loading workflows...</p>
        ) : workflows.length === 0 ? (
          <p>No approval requests available.</p>
        ) : (
          <div className="workflow-list">
            {workflows.map((item) => (
              <div className="workflow-item" key={item.id}>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.description || "No description"}</p>
                  <p>Requested by: {item.requester_name || "--"}</p>
                  <p>Approver: {item.approver_name || "Not assigned"}</p>

                  <span className={`workflow-status ${item.status.toLowerCase()}`}>
                    {item.status}
                  </span>
                </div>

                <div className="workflow-actions">
                  {item.status === "Pending" && (
                    <>
                      <button onClick={() => updateStatus(item.id, "Approved")}>
                        <CheckCircle size={17} /> Approve
                      </button>

                      <button onClick={() => updateStatus(item.id, "Rejected")}>
                        <XCircle size={17} /> Reject
                      </button>
                    </>
                  )}

                  <button
                    onClick={() => deleteWorkflow(item.id)}
                    className="workflow-delete"
                  >
                    <Trash2 size={17} /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default Workflow;
