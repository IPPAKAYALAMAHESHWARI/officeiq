# OfficeIQ – AI-Powered Human Resource Management System

## 1. Project Overview

**OfficeIQ** is a smart, web-based Human Resource Management System (HRMS) designed to simplify and automate organizational HR activities.

The platform provides a centralized environment where administrators, HR personnel, managers, and employees can manage daily organizational operations such as employee management, attendance tracking, leave management, payroll, recruitment, project management, and communication.

OfficeIQ combines modern web technologies with AI-powered assistance and automated workflows to improve productivity, transparency, and efficiency within an organization.

## 2. Objectives

- Automate daily HR activities.
- Simplify employee record management.
- Provide secure role-based access.
- Track employee attendance using QR codes and geolocation.
- Streamline leave application and approval processes.
- Manage recruitment and employee onboarding.
- Improve communication between employees, HR, and managers.
- Monitor projects and employee task progress.
- Provide centralized access to organizational information.

## 3. Key Features

### 3.1 Role-Based Access Control

OfficeIQ provides four different user roles:

- **Admin:** Manages the overall system, employees, HR accounts, job openings, and organizational activities.
- **HR:** Manages employee records, recruitment, leave approvals, and HR operations.
- **Manager:** Monitors team activities, screens recruitment applications, and manages assigned responsibilities.
- **Employee:** Accesses personal information, attendance, leave, payroll, assigned projects, and communication.

### 3.2 Employee Management

- Add and manage employee records.
- Generate employee IDs.
- Automatically create employee login accounts.
- Update employee information.
- Activate and deactivate employee accounts.
- Maintain historical employee records.

### 3.3 QR-Based Attendance Management

- QR-code-based attendance marking.
- GPS-based location verification.
- Campus boundary validation.
- Attendance record management.
- Helps prevent unauthorized attendance marking.

### 3.4 Leave Management

- Employees can submit leave applications.
- HR, Admin, and Managers can manage leave approvals according to their roles.
- Track leave application status.
- Maintain leave history and annual leave limits.

### 3.5 Payroll Management

- Centralized payroll information.
- Employee payroll records.
- Role-based payroll access.
- Easy access to salary-related information.

### 3.6 Recruitment Management

- Admin can create and manage job openings.
- Public career portal for applicants.
- Applicants can submit job applications.
- Managers can screen applications.
- HR can schedule interviews and update recruitment status.
- Selected candidates can be converted into employee accounts.
- Automatic employee ID and temporary password generation during onboarding.

### 3.7 Project and Task Management

- Admin assigns projects to HR.
- HR creates and assigns employee subtasks.
- Employees update task progress.
- Task status tracking:
  - Pending
  - In Progress
  - Under Review
  - Completed
- HR reviews submitted tasks.
- Project completion is tracked based on task progress.

### 3.8 Communication Module

- Centralized employee communication.
- Role-based access to communication features.
- Supports communication between organizational members.

### 3.9 Password Reset Management

- Employees can request password resets using their Employee ID.
- Admin can approve or reject reset requests.
- Approved requests generate a temporary one-time password.
- Temporary password expires after 15 minutes.

### 3.10 AI Assistant

- Provides an AI-assisted interface for employee support.
- Designed to make accessing organizational assistance easier.

### 3.11 Workflow Management

- Centralized workflow management.
- Helps organize and monitor organizational processes.
- Supports improved coordination between departments and employees.

## 4. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js |
| Build Tool | Vite |
| Backend | Node.js |
| Backend Framework | Express.js |
| Database | MySQL / TiDB Cloud |
| Authentication | JWT |
| Password Encryption | bcryptjs |
| API Communication | REST API |
| QR Attendance | QR Code and Geolocation |
| Deployment | Render |
| Version Control | Git and GitHub |

## 5. System Architecture

OfficeIQ follows a three-tier architecture.

### Presentation Layer
React.js and Vite provide the user interface and dashboards.

### Application Layer
Node.js and Express.js handle authentication, business logic, API requests, employee operations, and workflow processing.

### Database Layer
MySQL-compatible TiDB Cloud stores employee information, user credentials, attendance, leave records, payroll, recruitment information, projects, and other organizational data.

**Application Flow:**

User → React Frontend → Express REST APIs → TiDB Cloud Database

## 6. Project Folder Structure

```text
officeIQ/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── api.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── config/
│   │   └── db.js
│   ├── middleware/
│   ├── routes/
│   ├── server.js
│   ├── package.json
│   └── .env
│
├── .gitignore
└── README.md
```

## 7. Installation and Setup

### Prerequisites

Install the following:

- Node.js and npm
- MySQL-compatible database
- Git
- Code editor or terminal

### Step 1: Clone the Repository

```bash
git clone https://github.com/IPPAKAYALAMAHESHWARI/officeiq.git
```

### Step 2: Navigate to the Project

```bash
cd officeiq
```

### Step 3: Install Backend Dependencies

```bash
cd backend
npm install
```

### Step 4: Configure Backend Environment Variables

Create a `.env` file inside the backend folder.

```env
PORT=5000
DB_HOST=localhost
DB_PORT=3306
DB_USER=your_database_username
DB_PASSWORD=your_database_password
DB_NAME=officeiq
JWT_SECRET=your_jwt_secret
QR_ATTENDANCE_SECRET=your_qr_secret
```

Replace the database values with your actual configuration.

### Step 5: Start Backend

```bash
npm start
```

Backend runs at:

```text
http://localhost:5000
```

### Step 6: Install Frontend Dependencies

Open another terminal:

```bash
cd officeiq/frontend
npm install
```

### Step 7: Start Frontend

```bash
npm run dev
```

Frontend runs at:

```text
http://localhost:5173
```

## 8. Database Configuration

OfficeIQ uses a MySQL-compatible relational database.

The database stores information in tables such as:

- users
- employees
- attendance
- leaves
- payroll
- recruitment
- jobs
- job_openings
- projects
- project_tasks
- communication-related tables
- password reset request tables

The database connection is configured through environment variables.

## 9. Deployment

OfficeIQ is deployed using Render and TiDB Cloud.

| Component | Platform |
|---|---|
| Frontend | Render Static Site |
| Backend | Render Web Service |
| Database | TiDB Cloud |

### Live Application

Frontend:

https://officeiq-frontend.onrender.com

Backend:

https://officeiq-backend-2hm1.onrender.com

Backend health check:

https://officeiq-backend-2hm1.onrender.com/

The frontend communicates with the deployed backend through the `VITE_API_URL` environment variable.

## 10. Security Features

- JWT-based authentication.
- Role-based authorization.
- Password hashing using bcryptjs.
- Protected API routes.
- Environment-based secret management.
- Temporary password expiration for password reset requests.
- Location verification for attendance.

## 11. Future Enhancements

- Advanced AI-powered HR assistance.
- Automated payroll processing.
- Email and notification integration.
- Advanced employee performance analytics.
- Attendance reports and visual dashboards.
- Mobile application integration.
- Enhanced real-time employee communication.
- Advanced workflow automation.

## 12. Conclusion

OfficeIQ provides an integrated platform for managing organizational HR operations efficiently. By combining employee management, attendance tracking, recruitment, leave management, payroll, project tracking, communication, and AI-assisted support, the system aims to reduce manual work and improve organizational productivity.

**OfficeIQ – Smarter HR Management, Better Workplace Productivity.**

---

## Author

**Project:** OfficeIQ – AI-Powered Human Resource Management System

**Repository:** https://github.com/IPPAKAYALAMAHESHWARI/officeiq

**Developed as an academic project.**
