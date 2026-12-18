import { useEffect, useState } from "react";
import apiFetch from "../api";
import "./Tasks.css";

function Tasks() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const role = user.role || "";
  const isAdmin = role === "Admin";
  const isManager = role === "Manager";
  const isEmployee = role === "Employee";

  const canCreateTask = isAdmin || isManager;

  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    title: "",
    description: "",
    assigned_to: "",
    priority: "Medium",
    due_date: ""
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const taskResponse = await apiFetch("/api/tasks");

      if (taskResponse.status === 401) {
        throw new Error("Session expired. Please log in again.");
      }

      const taskData = await taskResponse.json();

      if (!taskResponse.ok) {
        throw new Error(taskData.error || "Unable to load tasks");
      }

      setTasks(Array.isArray(taskData) ? taskData : []);

      // Admin and Manager can assign tasks to employees.
      if (canCreateTask) {
        const employeeResponse = await apiFetch("/api/employees");

        const employeeData = await employeeResponse.json();

        if (!employeeResponse.ok) {
          throw new Error(
            employeeData.error || "Unable to load employees"
          );
        }

        setEmployees(
          Array.isArray(employeeData) ? employeeData : []
        );
      }
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const addTask = async (e) => {
    e.preventDefault();

    try {
      const response = await apiFetch("/api/tasks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(form)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to create task");
      }

      alert("Task created successfully!");

      setForm({
        title: "",
        description: "",
        assigned_to: "",
        priority: "Medium",
        due_date: ""
      });

      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      const response = await apiFetch(`/api/tasks/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ status })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to update task");
      }

      alert("Task status updated!");
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const deleteTask = async (id) => {
    if (!window.confirm("Are you sure you want to delete this task?")) {
      return;
    }

    try {
      const response = await apiFetch(`/api/tasks/${id}`, {
        method: "DELETE"
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to delete task");
      }

      alert("Task deleted successfully!");
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) {
    return <div className="tasks-page">Loading tasks...</div>;
  }

  return (
    <div className="tasks-page">
      <div className="tasks-header">
        <h1>Task Management</h1>
        <p>Manage, assign and track office tasks.</p>
      </div>

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      {canCreateTask && (
        <div className="task-form-card">
          <h2>Create New Task</h2>

          <form onSubmit={addTask}>
            <input
              type="text"
              name="title"
              placeholder="Task Title"
              value={form.title}
              onChange={handleChange}
              required
              minLength={3}
            />

            <textarea
              name="description"
              placeholder="Task Description"
              value={form.description}
              onChange={handleChange}
            />

            <label>Assign Employee</label>

            <select
              name="assigned_to"
              value={form.assigned_to}
              onChange={handleChange}
            >
              <option value="">Select Employee</option>

              {employees.map((employee) => (
                <option
                  key={employee.employee_id}
                  value={employee.employee_id}
                >
                  {employee.name} ({employee.employee_id})
                </option>
              ))}
            </select>

            <label>Priority</label>

            <select
              name="priority"
              value={form.priority}
              onChange={handleChange}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>

            <label>Due Date</label>

            <input
              type="date"
              name="due_date"
              value={form.due_date}
              onChange={handleChange}
            />

            <button type="submit">
              Create Task
            </button>
          </form>
        </div>
      )}

      <div className="task-list-section">
        <h2>
          {isEmployee ? "My Assigned Tasks" : "All Tasks"}
        </h2>

        {tasks.length === 0 ? (
          <p>No tasks available.</p>
        ) : (
          <div className="task-grid">
            {tasks.map((task) => (
              <div className="task-card" key={task.id}>
                <h3>{task.title}</h3>

                <p>{task.description || "No description"}</p>

                <p>
                  <strong>Assigned To:</strong>{" "}
                  {task.employee_name || task.assigned_to || "Not Assigned"}
                </p>

                <p>
                  <strong>Priority:</strong> {task.priority}
                </p>

                <p>
                  <strong>Due Date:</strong>{" "}
                  {task.due_date
                    ? new Date(task.due_date).toLocaleDateString()
                    : "Not Set"}
                </p>

                <p>
                  <strong>Status:</strong> {task.status}
                </p>

                <label>Update Status</label>

                <select
                  value={task.status}
                  onChange={(e) =>
                    updateStatus(task.id, e.target.value)
                  }
                >
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>

                {isAdmin && (
                  <button
                    className="delete-task-btn"
                    onClick={() => deleteTask(task.id)}
                  >
                    Delete Task
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default Tasks;
