import { useEffect, useState } from "react";
import { RefreshCw, ShieldCheck, CheckCircle, XCircle, Clock } from "lucide-react";

const API = "http://localhost:5000/api/password-resets";

function PasswordResetRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [resetCode, setResetCode] = useState("");
  const [codeEmployee, setCodeEmployee] = useState("");

  const token = localStorage.getItem("token");

  const loadRequests = async () => {
    try {
      const response = await fetch(`${API}/requests`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Unable to load requests.");
      setRequests(data);
    } catch (error) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const decide = async (id, decision) => {
    console.log("RESET BUTTON CLICKED:", id, decision);
    alert("Button clicked: " + decision);
    if (!window.confirm(`Are you sure you want to ${decision} this request?`)) return;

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
      if (!response.ok) throw new Error(data.error || "Action failed.");

      if (decision === "approve") {
        setResetCode(data.reset_code);
        setCodeEmployee(data.employee_id);
      } else {
        alert(data.message);
      }

      await loadRequests();
    } catch (error) {
      alert(error.message);
    }
  };

  const pending = requests.filter((r) => r.status === "pending").length;

  return (
    <div style={{ padding: "10px", color: "#292044" }}>
      <div style={{
        display: "flex", justifyContent: "space-between",
        alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 22
      }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 25 }}>Password Reset Requests</h2>
          <p style={{ color: "#777", marginTop: 7 }}>
            Review and approve employee password reset requests.
          </p>
        </div>
        <button onClick={loadRequests} style={buttonStyle("#6d45c2")}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <div style={{
        background: "#f2edff", padding: 18, borderRadius: 13,
        marginBottom: 20, display: "flex", alignItems: "center", gap: 12
      }}>
        <ShieldCheck size={27} color="#7046c5" />
        <div>
          <strong>{pending} pending request(s)</strong>
          <div style={{ color: "#71658c", fontSize: 13 }}>
            Only Admins can approve or reject requests.
          </div>
        </div>
      </div>

      {resetCode && (
        <div style={{
          background: "#e9f9ef", border: "1px solid #9cddb2",
          borderRadius: 12, padding: 18, marginBottom: 20
        }}>
          <strong>Request approved for {codeEmployee}</strong>
          <p style={{ margin: "8px 0" }}>Share this one-time reset code securely with the employee:</p>
          <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: 5 }}>
            {resetCode}
          </div>
          <p style={{ fontSize: 13, marginBottom: 0 }}>
            This code expires in 15 minutes and can be used only once. It will not be shown again.
          </p>
          <button
            onClick={() => {
              navigator.clipboard?.writeText(resetCode);
              alert("Code copied if clipboard access is available.");
            }}
            style={buttonStyle("#23834a")}
          >
            Copy code
          </button>
          <button
            onClick={() => { setResetCode(""); setCodeEmployee(""); }}
            style={{ ...buttonStyle("#777"), marginLeft: 8 }}
          >
            Hide code
          </button>
        </div>
      )}

      {loading ? <p>Loading requests...</p> :
        requests.length === 0 ? (
          <div style={emptyStyle}>No password reset requests found.</div>
        ) : (
          <div style={{ display: "grid", gap: 13 }}>
            {requests.map((r) => (
              <div key={r.id} style={{
                background: "#fff", border: "1px solid #eee8f8",
                borderRadius: 13, padding: 18,
                boxShadow: "0 3px 12px rgba(60,35,100,.05)"
              }}>
                <div style={{
                  display: "flex", justifyContent: "space-between",
                  gap: 12, flexWrap: "wrap", alignItems: "center"
                }}>
                  <div>
                    <strong style={{ fontSize: 17 }}>{r.name || "Employee"}</strong>
                    <div style={{ color: "#777", marginTop: 5 }}>
                      Employee ID: {r.employee_id}
                    </div>
                    <div style={{ color: "#999", fontSize: 12, marginTop: 6 }}>
                      <Clock size={13} style={{ verticalAlign: "middle" }} />{" "}
                      {new Date(r.created_at).toLocaleString()}
                    </div>
                  </div>
                  <span style={{
                    padding: "6px 12px", borderRadius: 20, fontSize: 12,
                    fontWeight: 700, textTransform: "capitalize",
                    background: r.status === "pending" ? "#fff4dc" :
                      r.status === "approved" ? "#e5f8ed" : "#ffe9e9",
                    color: r.status === "pending" ? "#a36a00" :
                      r.status === "approved" ? "#23834a" : "#bd3636"
                  }}>
                    {r.status}
                  </span>
                </div>

                {r.status === "pending" && (
                  <div style={{ display: "flex", gap: 9, marginTop: 16 }}>
                    <button onClick={() => decide(r.id, "approve")} style={buttonStyle("#23834a")}>
                      <CheckCircle size={16} /> Approve
                    </button>
                    <button onClick={() => decide(r.id, "reject")} style={buttonStyle("#c34242")}>
                      <XCircle size={16} /> Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      }
    </div>
  );
}

const buttonStyle = (background) => ({
  display: "inline-flex", alignItems: "center", justifyContent: "center",
  gap: 7, padding: "10px 15px", border: 0, borderRadius: 8,
  color: "#fff", background, cursor: "pointer", fontWeight: 600
});

const emptyStyle = {
  padding: 35, textAlign: "center", background: "#faf8ff",
  borderRadius: 12, color: "#777"
};

export default PasswordResetRequests;
