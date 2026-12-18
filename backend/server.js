const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();

const authRoutes = require("./routes/auth");
const passwordResetRoutes = require("./routes/passwordResets");
const verifyToken = require("./middleware/auth");
const authorizeRole = require("./middleware/authorizeRole");

const recruitmentRoutes = require("./routes/recruitment");
const jobsRoutes = require("./routes/jobs");
const publicJobsRoutes = require("./routes/publicJobs");
const applicationsRoutes = require("./routes/applications");
const assistantRoutes = require("./routes/assistant");
const employeeRoutes = require("./routes/employees");
const leaveRoutes = require("./routes/leaves");
const attendanceRoutes = require("./routes/attendance");
const qrAttendanceRoutes = require("./routes/qrAttendance");
const taskRoutes = require("./routes/tasks");
const workflowRoutes = require("./routes/workflows");
const payrollRoutes = require("./routes/payroll");
const communicationRoutes = require("./routes/communication");
const projectRoutes = require("./routes/projects");

app.use(cors());
app.use(express.json({ limit: '6mb' }));

// Public authentication and applicant job routes
app.use("/api/public/jobs", publicJobsRoutes);
app.use("/api/applications", applicationsRoutes);

// Public authentication routes
app.use("/api/auth", authRoutes);
app.use("/api/password-resets", passwordResetRoutes);

// Dashboard access: all logged-in users
app.use("/api/dashboard", verifyToken);

// Recruitment: Admin, Manager and HR
app.use(
    "/api/recruitment",
    verifyToken,
    authorizeRole("Admin", "Manager", "HR"),
    recruitmentRoutes
);

// Job advertisements: Admin only
app.use(
    "/api/jobs",
    verifyToken,
    authorizeRole("Admin"),
    jobsRoutes
);

// AI Assistant: all roles
app.use(
    "/api/assistant",
    verifyToken,
    authorizeRole("Admin", "HR", "Manager", "Employee"),
    assistantRoutes
);

// Employees: Admin and HR
// Employees: Admin, HR and Manager
app.use(
    "/api/employees",
    verifyToken,
    authorizeRole("Admin", "HR", "Manager"),
    employeeRoutes
);
// Leave: all roles
app.use(
    "/api/leaves",
    verifyToken,
    authorizeRole("Admin", "HR", "Manager", "Employee"),
    leaveRoutes
);

// Attendance: all roles
app.use(
    "/api/attendance",
    verifyToken,
    authorizeRole("Admin", "HR", "Manager", "Employee"),
    attendanceRoutes
);
app.use("/api/qr-attendance", verifyToken, authorizeRole("Admin", "HR", "Manager", "Employee"), qrAttendanceRoutes);
// Tasks: Admin, Manager and Employee
app.use(
    "/api/tasks",
    verifyToken,
    authorizeRole("Admin", "HR", "Manager", "Employee"),
    taskRoutes
);

// Projects: Admin, HR, Manager and Employee
app.use(
    "/api/projects",
    verifyToken,
    authorizeRole("Admin", "HR", "Manager", "Employee"),
    projectRoutes
);

// Workflow: Admin and Manager
app.use(
    "/api/workflows",
    verifyToken,
    authorizeRole("Admin", "Manager"),
    workflowRoutes
);

// Payroll: Admin only
app.use(
    "/api/payroll",
    verifyToken,
    authorizeRole("Admin", "HR", "Manager", "Employee"),
    payrollRoutes
);

app.use(
    "/api/communication",
    verifyToken,
    authorizeRole("Admin", "HR", "Manager", "Employee"),
    communicationRoutes
);

app.get("/", (req, res) => {
    res.send("OfficeIQ Backend Server is Running!");
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`OfficeIQ server running on port ${PORT}`);
});
