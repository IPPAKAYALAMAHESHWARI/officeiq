import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Users,
  Clock,
} from "lucide-react";

function Login() {
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showForgotMessage, setShowForgotMessage] = useState(false);
  const [resetEmployeeId, setResetEmployeeId] = useState("");
  const [resetEmail, setResetEmail] = useState("");
  const [resetPassword, setResetPassword] = useState("");

  // LOGIN
  const handleLogin = async (e) => {
    e.preventDefault();

    try {
      const response = await fetch("http://localhost:5000/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          employee_id: email,
          password: password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.error || "Login failed");
        return;
      }

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      alert("Login successful!");
      navigate("/dashboard");

    } catch (error) {
      alert("Cannot connect to server. Check backend.");
    }
  };

  // FORGOT PASSWORD
  const handleForgotPassword = async (e) => {
    e.preventDefault();

    if (!resetEmployeeId.trim() || !resetEmail.trim() || resetPassword.length < 8) {
      alert("Enter Employee ID, registered email and a password of at least 8 characters.");
      return;
    }

    try {
      const response = await fetch("http://localhost:5000/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_id: resetEmployeeId.trim(),
          email: resetEmail.trim(),
          new_password: resetPassword
        })
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.error || "Password reset failed.");
        return;
      }

      alert(data.message);
      setShowForgotMessage(false);
      setResetEmployeeId("");
      setResetEmail("");
      setResetPassword("");
    } catch (error) {
      alert("Cannot connect to server. Check backend.");
    }
  };

  return (
    <main className="login-page">

      {/* LEFT SECTION */}
      <section className="login-left">

        <div className="brand">
          <div className="brand-icon">
            <img src="/officeiq-logo.png" alt="OfficeIQ Logo" />
          </div>

          <span>
            Office<span className="brand-highlight">IQ</span>
          </span>
        </div>

        <div className="welcome-content">

          <div className="welcome-tag">
            SMARTER WORKPLACE MANAGEMENT
          </div>

          <h1>
            Manage your
            <br />
            workplace <span>smarter.</span>
          </h1>

          <p>
            One intelligent platform to simplify office operations,
            empower employees, and keep your organization connected.
          </p>

          <div className="feature-list">

            <div className="feature-item">
              <div className="feature-icon">
                <Users size={21} />
              </div>

              <div>
                <h3>Employee Management</h3>
                <p>Manage your people in one place.</p>
              </div>
            </div>

            <div className="feature-item">
              <div className="feature-icon">
                <Clock size={21} />
              </div>

              <div>
                <h3>Smart Attendance</h3>
                <p>QR-based and location-aware attendance.</p>
              </div>
            </div>

            <div className="feature-item">
              <div className="feature-icon">
                <ShieldCheck size={21} />
              </div>

              <div>
                <h3>Secure Workflows</h3>
                <p>Streamline approvals and daily tasks.</p>
              </div>
            </div>

          </div>
        </div>

        <div className="left-footer">
          © 2026 OfficeIQ. Intelligent office management.
        </div>

      </section>

      {/* RIGHT SECTION */}
      <section className="login-right">

        <div className="login-card">

          <div className="mobile-brand">
            <img src="/officeiq-logo.png" alt="OfficeIQ Logo" />

            <span>
              Office<span className="brand-highlight">IQ</span>
            </span>
          </div>

          <div className="login-heading">
            <span className="small-label">WELCOME BACK</span>

            <h2>Sign in to OfficeIQ</h2>

            <p>Enter your details to access your workspace.</p>
          </div>

          <form onSubmit={handleLogin}>

            {/* EMPLOYEE ID */}
            <label htmlFor="email">Employee ID</label>

            <div className="input-wrapper">
              <Mail size={19} />

              <input
                id="email"
                type="text"
                value={email}
                placeholder="Enter employee ID"
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            {/* PASSWORD LABEL */}
            <div className="password-label">

              <label htmlFor="password">Password</label>

              <button
                type="button"
                className="forgot-button"
                onClick={() => setShowForgotMessage((previous) => !previous)}
              >
                Forgot password?
              </button>

            </div>

            {/* FORGOT PASSWORD RESET FORM */}
            {showForgotMessage && (
              <div className="forgot-message" role="region">
                <strong>Reset Your Password</strong>
                <p>Enter your Employee ID and registered email.</p>

                <input
                  type="text"
                  placeholder="Employee ID"
                  value={resetEmployeeId}
                  onChange={(e) => setResetEmployeeId(e.target.value)}
                  style={{width:"100%", padding:"11px", marginTop:"10px", borderRadius:"8px", border:"1px solid #ccc"}}
                />

                <input
                  type="email"
                  placeholder="Registered email address"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  style={{width:"100%", padding:"11px", marginTop:"10px", borderRadius:"8px", border:"1px solid #ccc"}}
                />

                <input
                  type="password"
                  placeholder="New password (minimum 8 characters)"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  minLength={8}
                  style={{width:"100%", padding:"11px", marginTop:"10px", borderRadius:"8px", border:"1px solid #ccc"}}
                />

                <button
                  type="button"
                  onClick={handleForgotPassword}
                  style={{width:"100%", padding:"12px", marginTop:"12px", border:0, borderRadius:"8px", cursor:"pointer"}}
                >
                  Reset Password
                </button>
              </div>
            )}

            {/* PASSWORD INPUT */}
            <div className="input-wrapper">
              <Lock size={19} />

              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              <button
                type="button"
                className="eye-button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label="Toggle password visibility"
              >
                {showPassword ? (
                  <EyeOff size={19} />
                ) : (
                  <Eye size={19} />
                )}
              </button>

            </div>

            {/* SIGN IN */}
            <button type="submit" className="login-button">
              Sign in <ArrowRight size={19} />
            </button>

          </form>

          <div className="security-note">
            <ShieldCheck size={17} />
            Your workspace is protected with secure access.
          </div>

        </div>

        <div className="right-footer">
          Need help? Contact your office administrator.
        </div>

      </section>

    </main>
  );
}

export default Login;
