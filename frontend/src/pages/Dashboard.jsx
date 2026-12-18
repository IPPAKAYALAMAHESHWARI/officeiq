import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  Clock,
  Bell,
  CheckCircle,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  Briefcase,
  Bot,
  ArrowUpRight
} from "lucide-react";

import apiFetch from "../api";
import "./Dashboard.css";

function Dashboard() {
  const navigate = useNavigate();

  const [attendance, setAttendance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  const role = user.role || "Employee";

  // LOAD DASHBOARD DATA
  const loadDashboard = async () => {
    try {
      const requests = [
        apiFetch("/api/attendance"),
        apiFetch("/api/leaves"),
        apiFetch("/api/tasks")
      ];

      if (role === "Admin" || role === "HR") {
        requests.push(apiFetch("/api/employees"));
      }

      const responses = await Promise.all(requests);

      for (const response of responses) {
        if (response.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");

          alert("Session expired. Please login again.");
          navigate("/");
          return;
        }

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));

          throw new Error(
            data.error || "Could not load dashboard information."
          );
        }
      }

      const data = await Promise.all(
        responses.map(response => response.json())
      );

      setAttendance(Array.isArray(data[0]) ? data[0] : []);
      setLeaves(Array.isArray(data[1]) ? data[1] : []);
      setTasks(Array.isArray(data[2]) ? data[2] : []);

      if (role === "Admin" || role === "HR") {
        setEmployees(Array.isArray(data[3]) ? data[3] : []);
      }

    } catch (error) {
      console.error("Dashboard loading error:", error);
      alert(error.message);

    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  // CHECK IN
  const handleCheckIn = async () => {
    try {
      if (!user.employee_id) {
        alert("Employee information not found. Please login again.");
        return;
      }

      const response = await apiFetch("/api/attendance", {
        method: "POST",
        body: JSON.stringify({})
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Check-in failed");
      }

      alert(data.message || "Check-in successful!");

      loadDashboard();

    } catch (error) {
      alert(error.message);
    }
  };

  // DASHBOARD CALCULATIONS
  const presentCount = attendance.filter(
    item => item.status === "Present"
  ).length;

  const pendingLeaves = leaves.filter(
    item => item.status === "Pending"
  ).length;

  const pendingTasks = tasks.filter(
    item => item.status === "Pending"
  ).length;

  const completedTasks = tasks.filter(
    item => item.status === "Completed"
  ).length;

  const myAttendance = attendance.find(
    item => item.employee_id === user.employee_id
  );

  return (
    <div className="dashboard-page">

      {/* WELCOME BANNER */}

      <section className="welcome-banner">
        <div>
          <p>YOUR WORKSPACE AT A GLANCE</p>

          <h1>
            Good Morning, {user.name || "Employee"}!
          </h1>

          <span>
            Stay organized, manage your work and achieve more today.
          </span>
        </div>

        <div className="welcome-icon">
          <Briefcase size={55} />
        </div>
      </section>

      {/* ROLE-BASED STATISTICS */}

      <section className="stats-grid">

        {(role === "Admin" || role === "HR") ? (
          <>
            <div className="stat-card">
              <div className="stat-icon purple"><Briefcase size={23} /></div>
              <p>Total Employees</p>
              <h2>{loading ? "..." : employees.length}</h2>
              <span>Registered employees</span>
            </div>

            <div className="stat-card">
              <div className="stat-icon green"><CalendarCheck size={23} /></div>
              <p>Present Today</p>
              <h2>{loading ? "..." : presentCount}</h2>
              <span>Today's attendance</span>
            </div>

            <div className="stat-card">
              <div className="stat-icon orange"><CalendarDays size={23} /></div>
              <p>Pending Leaves</p>
              <h2>{loading ? "..." : pendingLeaves}</h2>
              <span>Awaiting approval</span>
            </div>

            <div className="stat-card">
              <div className="stat-icon blue"><ClipboardList size={23} /></div>
              <p>Pending Tasks</p>
              <h2>{loading ? "..." : pendingTasks}</h2>
              <span>Tasks awaiting completion</span>
            </div>
          </>
        ) : role === "Manager" ? (
          <>
            <div className="stat-card">
              <div className="stat-icon purple"><Briefcase size={23} /></div>
              <p>Workspace Tasks</p>
              <h2>{loading ? "..." : tasks.length}</h2>
              <span>Tasks in the workspace</span>
            </div>

            <div className="stat-card">
              <div className="stat-icon orange"><Clock size={23} /></div>
              <p>Pending Tasks</p>
              <h2>{loading ? "..." : pendingTasks}</h2>
              <span>Awaiting completion</span>
            </div>

            <div className="stat-card">
              <div className="stat-icon green"><CheckCircle size={23} /></div>
              <p>Completed Tasks</p>
              <h2>{loading ? "..." : completedTasks}</h2>
              <span>Successfully completed</span>
            </div>

            <div className="stat-card">
              <div className="stat-icon blue"><CalendarDays size={23} /></div>
              <p>Pending Leaves</p>
              <h2>{loading ? "..." : pendingLeaves}</h2>
              <span>Leave requests</span>
            </div>
          </>
        ) : (
          <>
            <div className="stat-card">
              <div className="stat-icon blue"><CalendarCheck size={23} /></div>
              <p>Attendance</p>
              <h2>{loading ? "..." : presentCount}</h2>
              <span>Present attendance records</span>
            </div>

            <div className="stat-card">
              <div className="stat-icon green"><CalendarDays size={23} /></div>
              <p>Pending Leaves</p>
              <h2>{loading ? "..." : pendingLeaves}</h2>
              <span>Pending leave requests</span>
            </div>

            <div className="stat-card">
              <div className="stat-icon orange"><ClipboardList size={23} /></div>
              <p>My Tasks</p>
              <h2>{loading ? "..." : pendingTasks}</h2>
              <span>Pending tasks</span>
            </div>

            <div className="stat-card">
              <div className="stat-icon purple"><CheckCircle size={23} /></div>
              <p>Completed</p>
              <h2>{loading ? "..." : completedTasks}</h2>
              <span>Tasks completed</span>
            </div>
          </>
        )}

      </section>

      {/* ATTENDANCE AND TASKS */}

      <section className="dashboard-content">

        <div className="content-card attendance-card">

          <div className="card-heading">
            <h3>Today's Attendance</h3>

            <span className="status-badge">
              {myAttendance?.status || "Not Checked In"}
            </span>
          </div>

          <div className="attendance-time">
            <Clock size={35} />

            <div>
              <h2>
                {myAttendance?.checkIn || "--:--"}
              </h2>

              <p>Check-in time</p>
            </div>
          </div>

          <button
            className="checkin-button"
            onClick={handleCheckIn}
            disabled={Boolean(myAttendance?.checkIn)}
          >
            {myAttendance?.checkIn
              ? "Already Checked In"
              : "Check In"}
          </button>

          <p className="location-note">
            QR code and location verification are planned features.
          </p>

        </div>

        <div className="content-card tasks-card">

          <div className="card-heading">
            <h3>{role === "Employee" ? "My Tasks" : "Recent Tasks"}</h3>

            <Link className="view-all" to="/tasks">
              View all <ArrowUpRight size={15} />
            </Link>
          </div>

          {tasks.slice(0, 3).map(task => (

            <div className="task-row" key={task.id}>

              <div>
                <h4>{task.title}</h4>

                <p>
                  Due: {task.due_date || "Not specified"}
                </p>
              </div>

              <span
                className={
                  task.status === "Completed"
                    ? "task-complete"
                    : task.status === "In Progress"
                    ? "task-progress"
                    : "task-pending"
                }
              >
                {task.status}
              </span>

            </div>

          ))}

          {!loading && tasks.length === 0 && (
            <p>No tasks available.</p>
          )}

        </div>

      </section>

      {/* ANNOUNCEMENTS */}

      <section className="content-card announcement-card">

        <div className="card-heading">
          <h3>Latest Announcements</h3>
          <Bell size={19} />
        </div>

        <div className="announcement">

          <div className="announcement-icon">
            <Bell size={19} />
          </div>

          <div>
            <h4>Welcome to OfficeIQ!</h4>

            <p>
              Your intelligent office management workspace is ready.
            </p>
          </div>

        </div>

      </section>

      {/* AI ASSISTANT */}

      <section className="ai-banner">

        <div className="ai-icon">
          <Bot size={28} />
        </div>

        <div>
          <h3>Meet your AI Assistant</h3>

          <p>
            Get help with office policies, leave balance and tasks.
          </p>
        </div>

        <button onClick={() => navigate("/assistant")}>
          Open Assistant
        </button>

      </section>

    </div>
  );
}

export default Dashboard;
