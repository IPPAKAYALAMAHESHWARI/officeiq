import { useEffect, useState } from "react";
import { RefreshCw, ShieldCheck, CheckCircle, XCircle, Clock } from "lucide-react";

const API = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/password-resets`;

function PasswordResetRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [codeEmployee, setCodeEmployee] = useState("");

  const token = localStorage.getItem("token");

  const loadRequests = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API}/requests`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `Server error: ${response.status}`);
      }

      setRequests(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const decide = async (id, decision) => {
    if (busy !== null) return;

    const confirmed = window.confirm(
      `Are you sure you want to ${decision} this employee request?`
    );

    if (!confirmed) return;

    setBusy(id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API}/requests/${id}/decision`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ decision })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `Request failed: ${response.status}`);
      }

      if (decision === "approve") {
        if (!data.reset_code) {
          throw new Error("Approved, but the server did not return a reset code.");
        }

        setResetCode(data.reset_code);
        setCodeEmployee(data.employee_id);

        setRequests(old =>
          old.map(r => r.id === id ? { ...r, status: "approved" } : r)
        );

        setMessage("Request approved successfully!");
      } else {
        setRequests(old =>
          old.map(r => r.id === id ? { ...r, status: "rejected" } : r)
        );

        setMessage("Request rejected successfully.");
      }

    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  };

  const pending = requests.filter(r => r.status === "pending").length;

  return (
    <div style={{ padding: 20, color: "#292044" }}>

      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 12,
        marginBottom: 22
      }}>
        <div>
          <h2>Password Reset Requests</h2>
          <p style={{ color: "#777" }}>
            Admin can review employee password reset requests.
          </p>
        </div>

        <button onClick={loadRequests} style={buttonStyle("#7046c5")}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {error && (
        <div style={alertStyle("#ffe8e8", "#b42318")}>
          ERROR: {error}
        </div>
      )}

      {message && (
        <div style={alertStyle("#e6f8ed", "#237a43")}>
          {message}
        </div>
      )}

      <div style={{
        background: "#f2edff",
        padding: 18,
        borderRadius: 12,
        marginBottom: 20
      }}>
        <ShieldCheck size={25} color="#7046c5" />
        <strong style={{ marginLeft: 10 }}>
          {pending} pending request(s)
        </strong>
      </div>

      {resetCode && (
        <div style={{
          background: "#e6f8ed",
          border: "1px solid #9cddb2",
          borderRadius: 12,
          padding: 20,
          marginBottom: 20
        }}>
          <h3>Approval Successful!</h3>
          <p>Employee ID: {codeEmployee}</p>
          <p>Share this one-time code with the employee:</p>

          <div style={{
            fontSize: 32,
            fontWeight: 800,
            letterSpacing: 6,
            margin: "15px 0"
          }}>
            {resetCode}
          </div>

          <p>This code expires in 15 minutes and can only be used once.</p>

          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(resetCode);
                setMessage("Reset code copied!");
              } catch {
                setError("Clipboard unavailable. Please copy the code manually.");
              }
            }}
            style={buttonStyle("#23834a")}
          >
            Copy Code
          </button>
        </div>
      )}

      {loading ? (
        <p>Loading requests...</p>
      ) : requests.length === 0 ? (
        <p>No password reset requests found.</p>
      ) : (
        <div style={{ display: "grid", gap: 14 }}>
          {requests.map(r => (
            <div key={r.id} style={{
              background: "white",
              border: "1px solid #eee8f8",
              borderRadius: 12,
              padding: 20
            }}>
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 12
              }}>
                <div>
                  <strong style={{ fontSize: 17 }}>
                    {r.name || "Employee"}
                  </strong>

                  <p>Employee ID: {r.employee_id}</p>

                  <small style={{ color: "#888" }}>
                    <Clock size={13} />{" "}
                    {new Date(r.created_at).toLocaleString()}
                  </small>
                </div>

                <strong style={{
                  color: r.status === "pending" ? "#a36a00" :
                    r.status === "approved" ? "#23834a" : "#bd3636",
                  textTransform: "uppercase"
                }}>
                  {r.status}
                </strong>
              </div>

              {r.status === "pending" && (
                <div style={{
                  display: "flex",
                  gap: 10,
                  marginTop: 18
                }}>
                  <button
                    disabled={busy !== null}
                    onClick={() => decide(r.id, "approve")}
                    style={{
                      ...buttonStyle("#23834a"),
                      opacity: busy !== null ? 0.6 : 1
                    }}
                  >
                    <CheckCircle size={16} />
                    {busy === r.id ? "Processing..." : "Approve"}
                  </button>

                  <button
                    disabled={busy !== null}
                    onClick={() => decide(r.id, "reject")}
                    style={{
                      ...buttonStyle("#c34242"),
                      opacity: busy !== null ? 0.6 : 1
                    }}
                  >
                    <XCircle size={16} /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const buttonStyle = background => ({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  padding: "11px 17px",
  border: 0,
  borderRadius: 8,
  color: "white",
  background,
  cursor: "pointer",
  fontWeight: 600
});

const alertStyle = (background, color) => ({
  background,
  color,
  padding: 15,
  borderRadius: 9,
  marginBottom: 15,
  fontWeight: 600
});

export default PasswordResetRequests;
