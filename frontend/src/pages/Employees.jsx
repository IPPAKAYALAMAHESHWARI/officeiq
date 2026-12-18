import { useState, useEffect } from "react";
import {
  Users, Search, Plus, Edit, Trash2, X, ArrowLeft,
} from "lucide-react";

import { useNavigate } from "react-router-dom";
import apiFetch from "../api";
import "./Employees.css";

function Employees() {
  const navigate = useNavigate();

  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [credentials, setCredentials] = useState(null);

  let currentUser = {};
  try {
    currentUser = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    currentUser = {};
  }
  const isHR = currentUser.role === "HR";

  const emptyForm = {
    name: "",
    email: "",
    department: "",
    designation: "",
  };

  const [form, setForm] = useState(emptyForm);

  // Load employees from MySQL
  const fetchEmployees = async () => {
    try {
      const response = await apiFetch("/api/employees");
      const data = await response.json();

      if (!response.ok) throw new Error(data.error);

      setEmployees(data);
    } catch (error) {
      alert("Could not load employees: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  // Add or update employee
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const response = await apiFetch(
        editingId
          ? `/api/employees/${editingId}`
          : "/api/employees",
        {
          method: editingId ? "PUT" : "POST",
          body: JSON.stringify({
            ...form,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || data.message);
      }

      if (!editingId && data.credentials) {
        setCredentials(data.credentials);
      } else {
        alert(data.message);
      }

      setForm(emptyForm);
      setEditingId(null);
      setShowForm(false);
      fetchEmployees();
    } catch (error) {
      alert("Error: " + error.message);
    }
  };

  // Edit employee
  const handleEdit = (employee) => {
    setForm({
      name: employee.name,
      email: employee.email,
      department: employee.department || "",
      designation: employee.designation || "",
    });

    setEditingId(employee.employee_id);
    setShowForm(true);
  };

  // Delete employee
  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this employee?")) {
      return;
    }

    try {
      const response = await apiFetch(`/api/employees/${id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.error || data.message);

      alert(data.message);
      fetchEmployees();
    } catch (error) {
      alert("Error: " + error.message);
    }
  };

  const filteredEmployees = employees.filter((employee) =>
    `${employee.name} ${employee.email} ${employee.department} ${employee.employee_id}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="employees-page">

      <header className="employee-header">
        <div>
          <h1>Employee Management</h1>
          <p>Manage your organization's employees.</p>
        </div>

        {isHR && <button
          className="add-employee-btn"
          onClick={() => {
            setForm(emptyForm);
            setEditingId(null);
            setShowForm(true);
          }}
        >
          <Plus size={18} />
          Add Employee
        </button>}
      </header>

      <div className="employee-summary">
        <Users size={28} />
        <div>
          <p>Total Employees</p>
          <h2>{employees.length}</h2>
        </div>
      </div>

      <div className="employee-table-card">
        <div className="employee-table-heading">
          <h2>All Employees</h2>

          <div className="employee-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search employees..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Employee ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Department</th>
                <th>Designation</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6">Loading employees...</td>
                </tr>
              ) : filteredEmployees.map((employee) => (
                <tr key={employee.employee_id}>
                  <td>{employee.employee_id}</td>
                  <td>{employee.name}</td>
                  <td>{employee.email}</td>
                  <td>{employee.department}</td>
                  <td>{employee.designation}</td>

                  <td>
                    <div className="employee-actions">
                      <button
                        className="edit-btn"
                        onClick={() => handleEdit(employee)}
                        title="Edit"
                      >
                        <Edit size={17} />
                      </button>

                      <button
                        type="button"
                        className="delete-btn"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleDelete(employee.employee_id);
                        }}
                        title="Delete"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {!loading && filteredEmployees.length === 0 && (
                <tr>
                  <td colSpan="6" className="no-employees">
                    No employees found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="employee-modal">
          <div className="employee-form-card">

            <div className="form-heading">
              <h2>
                {editingId ? "Edit Employee" : "Add New Employee"}
              </h2>

              <button onClick={() => setShowForm(false)}>
                <X size={22} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label>Employee Name</label>
              <input
                name="name"
                type="text"
                placeholder="Enter employee name"
                value={form.name}
                onChange={handleChange}
                required
              />

              <label>Email Address</label>
              <input
                name="email"
                type="email"
                placeholder="Enter email address"
                value={form.email}
                onChange={handleChange}
                required
              />

              <label>Department</label>
              <select
                name="department"
                value={form.department}
                onChange={handleChange}
                required
              >
                <option value="">Select department</option>
                <option value="IT">IT</option>
                <option value="HR">HR</option>
                <option value="Finance">Finance</option>
                <option value="Marketing">Marketing</option>
                <option value="Operations">Operations</option>
              </select>

              <label>Designation</label>
              <input
                name="designation"
                type="text"
                placeholder="Enter designation"
                value={form.designation}
                onChange={handleChange}
                required
              />

              <button type="submit" className="save-employee-btn">
                {editingId ? "Update Employee" : "Create Employee & Login"}
              </button>
            </form>

          </div>
        </div>
      )}

      {credentials && (
        <div className="employee-credentials-overlay">
          <div className="employee-credentials-card">
            <h2>Employee Login Created!</h2>
            <p>Share these login details securely with the employee.</p>

            <label>Employee ID</label>
            <div className="credential-value">{credentials.employee_id}</div>

            <label>Temporary Password</label>
            <div className="credential-value">{credentials.temporary_password}</div>

            <p className="credential-warning">
              Save these credentials now. The temporary password is shown only once.
            </p>

            <button
              className="save-employee-btn"
              onClick={() => {
                navigator.clipboard?.writeText(
                  `Employee ID: ${credentials.employee_id}\\nTemporary Password: ${credentials.temporary_password}`
                );
                alert("Login credentials copied.");
              }}
            >
              Copy Credentials
            </button>

            <button
              className="credential-close-btn"
              onClick={() => setCredentials(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}

      <button
        className="back-dashboard-btn"
        onClick={() => navigate("/dashboard")}
      >
        <ArrowLeft size={17} />
        Back to Dashboard
      </button>

    </div>
  );
}

export default Employees;
