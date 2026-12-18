import { useState, useEffect } from "react";
import { Send, ArrowLeft, Bot, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import apiFetch from "../api";
import "./Assistant.css";

function Assistant() {
  const navigate = useNavigate();

  const currentUser = JSON.parse(localStorage.getItem("user") || "{}");

  const isAdminOrHR = ["Admin", "HR"].includes(currentUser.role);

  const [employees, setEmployees] = useState([]);
  const [employeeId, setEmployeeId] = useState(
    currentUser.employee_id || ""
  );
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [chat, setChat] = useState([
    {
      sender: "bot",
      text: "Hello! I am your OfficeIQ Assistant. Ask me about your attendance, leave requests or assigned tasks."
    }
  ]);

  const handleUnauthorized = (response) => {
    if (response.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      alert("Session expired. Please login again.");
      navigate("/");
      return true;
    }
    return false;
  };

  // Load employee list only for Admin and HR
  useEffect(() => {
    if (!isAdminOrHR) {
      setEmployeeId(currentUser.employee_id || "");
      return;
    }

    const loadEmployees = async () => {
      try {
        const response = await apiFetch("/api/employees");

        if (handleUnauthorized(response)) return;

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load employees");
        }

        setEmployees(data);

        if (currentUser.employee_id) {
          setEmployeeId(currentUser.employee_id);
        } else if (data.length > 0) {
          setEmployeeId(data[0].employee_id);
        }
      } catch (error) {
        console.error("Employee loading error:", error);
      }
    };

    loadEmployees();
  }, []);

  // Send message to Assistant
  const sendMessage = async (e) => {
    e.preventDefault();

    if (!message.trim()) return;

    if (!employeeId) {
      alert("Employee information is unavailable. Please login again.");
      return;
    }

    const userMessage = message.trim();

    setChat(prev => [
      ...prev,
      { sender: "user", text: userMessage }
    ]);

    setMessage("");
    setLoading(true);

    try {
      const response = await apiFetch("/api/assistant", {
        method: "POST",
        body: JSON.stringify({
          employee_id: employeeId,
          message: userMessage
        })
      });

      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Assistant request failed");
      }

      const answer = data.data
        ? data.data.length
          ? JSON.stringify(data.data, null, 2)
          : data.reply
        : data.reply;

      setChat(prev => [
        ...prev,
        {
          sender: "bot",
          text: answer || "No response received."
        }
      ]);

    } catch (error) {
      setChat(prev => [
        ...prev,
        {
          sender: "bot",
          text: error.message || "Unable to connect to the Assistant backend."
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="assistant-page">
      <button
        onClick={() => navigate("/dashboard")}
        className="back-btn"
      >
        <ArrowLeft size={18} /> Back to Dashboard
      </button>

      <h1>OfficeIQ AI Assistant</h1>
      <p>Your office information assistant</p>

      {isAdminOrHR && (
        <>
          <label>Select Employee:</label>

          <select
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
          >
            {employees.map(emp => (
              <option
                key={emp.employee_id}
                value={emp.employee_id}
              >
                {emp.name} ({emp.employee_id})
              </option>
            ))}
          </select>
        </>
      )}

      <div className="chat-container">
        {chat.map((item, index) => (
          <div
            className={`chat-message ${item.sender}`}
            key={index}
          >
            {item.sender === "bot" ? (
              <Bot size={20} />
            ) : (
              <User size={20} />
            )}

            <pre>{item.text}</pre>
          </div>
        ))}

        {loading && (
          <div className="chat-message bot">
            <Bot size={20} />
            <pre>Thinking...</pre>
          </div>
        )}
      </div>

      <form onSubmit={sendMessage} className="chat-form">
        <input
          type="text"
          placeholder="Ask about attendance, leave or tasks..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          disabled={loading}
        />

        <button type="submit" disabled={loading}>
          <Send size={18} />
          Send
        </button>
      </form>
    </div>
  );
}

export default Assistant;
