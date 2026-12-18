import Recruitment from "./pages/Recruitment";
import ApplicantPortal from "./pages/ApplicantPortal";
import Payroll from "./pages/Payroll";
import Assistant from "./pages/Assistant";
import Leave from "./pages/Leave";
import Attendance from "./pages/Attendance";
import Employees from "./pages/Employees";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Communication from "./pages/Communication";
import PasswordResetRequests from "./pages/PasswordResetRequests";
import Projects from "./pages/Projects";

import AppLayout from "./components/AppLayout";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";

import "./App.css";

// Protect pages from users who are not logged in
function ProtectedRoute({ children }) {
  const token = localStorage.getItem("token");

  if (!token) {
    return <Navigate to="/" replace />;
  }

  return children;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* Public route */}
        <Route path="/" element={<Login />} />
        <Route path="/careers" element={<ApplicantPortal />} />

        {/* Protected routes with common layout */}
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >

          <Route path="/projects" element={<Projects />} />

          <Route path="/dashboard" element={<Dashboard />} />

          <Route path="/employees" element={<Employees />} />

          <Route path="/attendance" element={<Attendance />} />

          <Route path="/leave" element={<Leave />} />


          <Route path="/assistant" element={<Assistant />} />


          <Route path="/payroll" element={<Payroll />} />

          <Route path="/recruitment" element={<Recruitment />} />

          <Route path="/communication" element={<Communication />} />
          <Route path="/password-reset-requests" element={<PasswordResetRequests />} />

        </Route>

        {/* Invalid routes */}
        <Route path="*" element={<Navigate to="/" replace />} />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
