import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2, Mail, Lock, Eye, EyeOff, ArrowRight,
  ShieldCheck, Users, Clock, KeyRound
} from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const AUTH = `${API_URL}/api/auth`;
const RESET = `${API_URL}/api/password-resets`;

function Login() {
  const navigate = useNavigate();

  const [employeeId, setEmployeeId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [mode, setMode] = useState("login");
  const [resetId, setResetId] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setBusy(true);

    try {
      const response = await fetch(`${AUTH}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employee_id: employeeId, password })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Login failed.");

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      navigate("/dashboard");
    } catch (error) {
      alert(error.message || "Cannot connect to server.");
    } finally {
      setBusy(false);
    }
  };

  const submitRequest = async (e) => {
    e.preventDefault();
    setBusy(true);

    try {
      const response = await fetch(`${RESET}/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employee_id: resetId })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Request failed.");

      alert(data.message);
      setMode("complete");
    } catch (error) {
      alert(error.message || "Cannot connect to server.");
    } finally {
      setBusy(false);
    }
  };

  const completeReset = async (e) => {
    e.preventDefault();

    if (newPassword.length < 8) {
      alert("Password must contain at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      alert("Passwords do not match.");
      return;
    }

    setBusy(true);

    try {
      const response = await fetch(`${RESET}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_id: resetId,
          code: resetCode,
          new_password: newPassword
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Password reset failed.");

      alert(data.message);
      setEmployeeId(resetId);
      setPassword("");
      setMode("login");
      setResetCode("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      alert(error.message || "Cannot connect to server.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-left">
        <div className="brand">
          <div className="brand-icon"><Building2 size={25} /></div>
          <span>Office<span className="brand-highlight">IQ</span></span>
        </div>

        <div className="welcome-content">
          <div className="welcome-tag">SMARTER WORKPLACE MANAGEMENT</div>
          <h1>Manage your<br />workplace <span>smarter.</span></h1>
          <p>
            One intelligent platform to simplify office operations,
            empower employees, and keep your organization connected.
          </p>

          <div className="feature-list">
            <div className="feature-item">
              <div className="feature-icon"><Users size={21} /></div>
              <div><h3>Employee Management</h3><p>Manage your people in one place.</p></div>
            </div>
            <div className="feature-item">
              <div className="feature-icon"><Clock size={21} /></div>
              <div><h3>Smart Attendance</h3><p>QR-based and location-aware attendance.</p></div>
            </div>
            <div className="feature-item">
              <div className="feature-icon"><ShieldCheck size={21} /></div>
              <div><h3>Secure Workflows</h3><p>Streamline approvals and daily tasks.</p></div>
            </div>
          </div>
        </div>

        <div className="left-footer">© 2026 OfficeIQ. Intelligent office management.</div>
      </section>

      <section className="login-right">
        <div className="login-card">
          <div className="mobile-brand">
            <Building2 size={24} />
            <span>Office<span className="brand-highlight">IQ</span></span>
          </div>

          <div className="login-heading">
            <span className="small-label">
              {mode === "login" ? "WELCOME BACK" : "ACCOUNT RECOVERY"}
            </span>
            <h2>
              {mode === "login" ? "Sign in to OfficeIQ" :
                mode === "request" ? "Request Password Reset" : "Create New Password"}
            </h2>
            <p>
              {mode === "login" ? "Enter your details to access your workspace." :
                mode === "request" ? "Enter your Employee ID. Admin approval is required." :
                "Enter the one-time code provided by your Admin."}
            </p>
          </div>

          {mode === "login" && (
            <form onSubmit={handleLogin}>
              <label htmlFor="employeeId">Employee ID</label>
              <div className="input-wrapper">
                <Mail size={19} />
                <input
                  id="employeeId" type="text" value={employeeId}
                  placeholder="Enter employee ID"
                  onChange={(e) => setEmployeeId(e.target.value)} required
                />
              </div>

              <div className="password-label">
                <label htmlFor="password">Password</label>
                <button type="button" className="forgot-button"
                  onClick={() => { setResetId(employeeId); setMode("request"); }}>
                  Forgot password?
                </button>
              </div>

              <div className="input-wrapper">
                <Lock size={19} />
                <input
                  id="password" type={showPassword ? "text" : "password"}
                  placeholder="Enter your password" value={password}
                  onChange={(e) => setPassword(e.target.value)} required
                />
                <button type="button" className="eye-button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility">
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>

              <button type="submit" className="login-button" disabled={busy}>
                {busy ? "Please wait..." : <>Sign in <ArrowRight size={19} /></>}
              </button>
            </form>
          )}

          {mode === "request" && (
            <form onSubmit={submitRequest}>
              <label htmlFor="resetId">Employee ID</label>
              <div className="input-wrapper">
                <Mail size={19} />
                <input id="resetId" value={resetId}
                  placeholder="Enter your Employee ID"
                  onChange={(e) => setResetId(e.target.value)} required />
              </div>
              <button className="login-button" type="submit" disabled={busy}>
                {busy ? "Submitting..." : <>Submit Request <ArrowRight size={19} /></>}
              </button>
              <button type="button" className="forgot-button"
                style={{ marginTop: 18 }}
                onClick={() => setMode("login")}>Back to Login</button>
            </form>
          )}

          {mode === "complete" && (
            <form onSubmit={completeReset}>
              <label htmlFor="resetCode">8-digit reset code</label>
              <div className="input-wrapper">
                <KeyRound size={19} />
                <input id="resetCode" inputMode="numeric" maxLength={8}
                  value={resetCode} placeholder="Enter code from Admin"
                  onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ""))}
                  required />
              </div>

              <label htmlFor="newPassword">New password</label>
              <div className="input-wrapper">
                <Lock size={19} />
                <input id="newPassword" type="password" minLength={8}
                  value={newPassword} placeholder="At least 8 characters"
                  onChange={(e) => setNewPassword(e.target.value)} required />
              </div>

              <label htmlFor="confirmPassword">Confirm new password</label>
              <div className="input-wrapper">
                <Lock size={19} />
                <input id="confirmPassword" type="password"
                  value={confirmPassword} placeholder="Re-enter new password"
                  onChange={(e) => setConfirmPassword(e.target.value)} required />
              </div>

              <button className="login-button" type="submit" disabled={busy}>
                {busy ? "Updating..." : <>Change Password <ArrowRight size={19} /></>}
              </button>
              <p style={{ fontSize: 12, color: "#777", marginTop: 12 }}>
                The code expires 15 minutes after Admin approval and can be used once.
              </p>
            </form>
          )}

          <div className="security-note">
            <ShieldCheck size={17} />
            Your workspace is protected with secure access.
          </div>
        </div>

        <div className="right-footer">Need help? Contact your office administrator.</div>
      </section>
    </main>
  );
}

export default Login;
