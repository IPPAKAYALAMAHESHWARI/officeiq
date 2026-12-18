import { useState, useEffect } from "react";
import {
  Wallet,
  Plus,
  Trash2,
  ArrowLeft,
  IndianRupee,
  CheckCircle,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import apiFetch from "../api";
import "./Payroll.css";

function Payroll() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const role = user.role || "Employee";
  const isAdmin = role === "Admin";

  const [payroll, setPayroll] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    employee_id: "",
    basic_salary: "",
    allowances: "0",
    deductions: "0",
    payment_month: "",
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
      const payrollResponse = await apiFetch("/api/payroll");

      if (handleUnauthorized(payrollResponse)) return;

      const payrollData = await payrollResponse.json();

      if (!payrollResponse.ok) {
        throw new Error(payrollData.error || "Unable to load payroll");
      }

      setPayroll(payrollData);

      if (isAdmin) {
        const employeeResponse = await apiFetch("/api/employees");

        if (handleUnauthorized(employeeResponse)) return;

        const employeeData = await employeeResponse.json();

        if (!employeeResponse.ok) {
          throw new Error(employeeData.error || "Unable to load employees");
        }

        setEmployees(employeeData.filter(employee => employee.role !== "Admin"));
      }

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

  const netSalary =
    Number(form.basic_salary || 0) +
    Number(form.allowances || 0) -
    Number(form.deductions || 0);

  const addPayroll = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.employee_id) {
      setError("Please select an employee.");
      return;
    }

    const basic = Number(form.basic_salary);
    const allowance = Number(form.allowances);
    const deduction = Number(form.deductions);

    if (!form.basic_salary || !Number.isFinite(basic) || basic <= 0) {
      setError("Basic salary must be greater than zero.");
      return;
    }

    if (!Number.isFinite(allowance) || allowance < 0) {
      setError("Allowances cannot be negative.");
      return;
    }

    if (!Number.isFinite(deduction) || deduction < 0) {
      setError("Deductions cannot be negative.");
      return;
    }

    const grossSalary = basic + allowance;

    if (deduction > grossSalary) {
      setError("Deductions cannot exceed gross salary.");
      return;
    }

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(form.payment_month)) {
      setError("Please select a valid payment month.");
      return;
    }

    const duplicate = payroll.some(
      (item) =>
        item.employee_id === form.employee_id &&
        String(item.payment_month).slice(0, 7) === form.payment_month
    );

    if (duplicate) {
      setError("Payroll already exists for this employee and month.");
      return;
    }

    try {
      const response = await apiFetch("/api/payroll", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          basic_salary: basic,
          allowances: allowance,
          deductions: deduction,
        }),
      });

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to create payroll");
      }

      setForm({
        employee_id: "",
        basic_salary: "",
        allowances: "0",
        deductions: "0",
        payment_month: "",
      });

      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const updatePayment = async (id, payment_status) => {
    try {
      const response = await apiFetch(`/api/payroll/${id}`, {
        method: "PUT",
        body: JSON.stringify({ payment_status }),
      });

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to update payment");
      }

      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const deletePayroll = async (id) => {
    if (!window.confirm("Delete this payroll record?")) return;

    try {
      const response = await apiFetch(`/api/payroll/${id}`, {
        method: "DELETE",
      });

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to delete payroll");
      }

      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const totalSalary = payroll.reduce(
    (sum, item) => sum + Number(item.net_salary),
    0
  );

  const paidCount = payroll.filter(
    (item) => item.payment_status === "Paid"
  ).length;

  return (
    <div className="payroll-page">
      <header className="payroll-header">
        <div>
          <h1>Payroll Management</h1>
          <p>Manage employee salaries and payment records.</p>
        </div>

        <button onClick={() => navigate("/dashboard")}>
          <ArrowLeft size={18} /> Dashboard
        </button>
      </header>

      {error && (
        <p style={{ color: "red", margin: "15px 0" }}>{error}</p>
      )}

      <div className="payroll-stats">
        <div className="payroll-stat">
          <Wallet />
          <h2>{payroll.length}</h2>
          <p>Total Records</p>
        </div>

        <div className="payroll-stat">
          <IndianRupee />
          <h2>₹{totalSalary.toLocaleString("en-IN")}</h2>
          <p>Total Net Salary</p>
        </div>

        <div className="payroll-stat">
          <CheckCircle />
          <h2>{paidCount}</h2>
          <p>Paid Records</p>
        </div>
      </div>

      {isAdmin && (
      <div className="payroll-card">
        <h2><Plus size={20} /> Create Payroll Record</h2>

        <form className="payroll-form" onSubmit={addPayroll}>
          <label>Employee</label>

          <select
            name="employee_id"
            value={form.employee_id}
            onChange={handleChange}
            required
          >
            <option value="">Select Employee</option>

            {employees.map((employee) => (
              <option key={employee.employee_id} value={employee.employee_id}>
                {employee.name}
              </option>
            ))}
          </select>

          <label>Basic Salary (₹)</label>

          <input
            type="number"
            name="basic_salary"
            placeholder="Enter basic salary"
            value={form.basic_salary}
            onChange={handleChange}
            min="1"
            required
          />

          <label>Allowances (₹)</label>

          <input
            type="number"
            name="allowances"
            value={form.allowances}
            onChange={handleChange}
            min="0"
          />

          <label>Deductions (₹)</label>

          <input
            type="number"
            name="deductions"
            value={form.deductions}
            onChange={handleChange}
            min="0"
          />

          <label>Payment Month</label>

          <input
            type="month"
            name="payment_month"
            value={form.payment_month}
            onChange={handleChange}
            required
          />

          <div className="salary-preview">
            <h3>Net Salary: ₹{netSalary.toLocaleString("en-IN")}</h3>
          </div>

          <button type="submit" className="payroll-submit">
            <Plus size={18} /> Generate Payroll
          </button>
        </form>
      </div>
      )}

      <div className="payroll-card">
        <h2>{isAdmin ? "Payroll Records" : "My Payroll Records"}</h2>

        {loading ? (
          <p>Loading payroll...</p>
        ) : payroll.length === 0 ? (
          <p>No payroll records available.</p>
        ) : (
          <div className="payroll-table-wrapper">
            <table className="payroll-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Basic Salary</th>
                  <th>Allowances</th>
                  <th>Deductions</th>
                  <th>Net Salary</th>
                  <th>Month</th>
                  <th>Status</th>
                  {isAdmin && <th>Action</th>}
                </tr>
              </thead>

              <tbody>
                {payroll.map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>{item.department || "--"}</td>
                    <td>₹{Number(item.basic_salary).toLocaleString("en-IN")}</td>
                    <td>₹{Number(item.allowances).toLocaleString("en-IN")}</td>
                    <td>₹{Number(item.deductions).toLocaleString("en-IN")}</td>
                    <td>₹{Number(item.net_salary).toLocaleString("en-IN")}</td>
                    <td>{item.payment_month}</td>
                    <td>{item.payment_status}</td>

                    {isAdmin && <td>
                      {item.payment_status === "Pending" && (
                        <button
                          onClick={() => updatePayment(item.id, "Paid")}
                        >
                          Mark Paid
                        </button>
                      )}

                      <button
                        onClick={() => deletePayroll(item.id)}
                        className="payroll-delete"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default Payroll;
