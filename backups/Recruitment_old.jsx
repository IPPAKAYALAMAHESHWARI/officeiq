import { useEffect, useState } from "react";
import {
    Plus,
    Trash2,
    ArrowLeft,
    UserPlus
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import apiFetch from "../api";
import "./Recruitment.css";

function Recruitment() {
    const navigate = useNavigate();

    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const isAdmin = user.role === "Admin";
    const isHR = user.role === "HR";

    const [candidates, setCandidates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [convertingId, setConvertingId] = useState(null);

    const [form, setForm] = useState({
        candidate_name: "",
        email: "",
        phone: "",
        job_title: "",
        experience_years: 0
    });

    const [credentials, setCredentials] = useState(null);

    const handleUnauthorized = (response) => {
        if (response.status === 401) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            navigate("/");
            return true;
        }
        return false;
    };

    const loadCandidates = async () => {
        try {
            const response = await apiFetch("/api/recruitment");

            if (handleUnauthorized(response)) return;

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to load candidates");
            }

            setCandidates(data);
            setError("");
        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadCandidates();
    }, []);

    const handleChange = (e) => {
        setForm({
            ...form,
            [e.target.name]: e.target.value
        });
    };

    const addCandidate = async (e) => {
        e.preventDefault();
        setError("");

        try {
            const response = await apiFetch("/api/recruitment", {
                method: "POST",
                body: JSON.stringify(form)
            });

            if (handleUnauthorized(response)) return;

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to add candidate");
            }

            alert("Candidate added successfully!");

            setForm({
                candidate_name: "",
                email: "",
                phone: "",
                job_title: "",
                experience_years: 0
            });

            await loadCandidates();
        } catch (error) {
            setError(error.message);
        }
    };

    const updateStatus = async (id, status) => {
        setError("");

        try {
            const response = await apiFetch(`/api/recruitment/${id}`, {
                method: "PUT",
                body: JSON.stringify({
                    application_status: status
                })
            });

            if (handleUnauthorized(response)) return;

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to update status");
            }

            await loadCandidates();
        } catch (error) {
            setError(error.message);
        }
    };

    const deleteCandidate = async (id) => {
        if (!window.confirm("Delete this candidate?")) return;

        setError("");

        try {
            const response = await apiFetch(`/api/recruitment/${id}`, {
                method: "DELETE"
            });

            if (handleUnauthorized(response)) return;

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to delete candidate");
            }

            await loadCandidates();
        } catch (error) {
            setError(error.message);
        }
    };

    const convertCandidate = async (candidate) => {
        const confirmed = window.confirm(
            `Create an employee account for ${candidate.candidate_name}?`
        );

        if (!confirmed) return;

        setConvertingId(candidate.id);
        setError("");
        setCredentials(null);

        try {
            const response = await apiFetch(
                `/api/recruitment/${candidate.id}/convert`,
                {
                    method: "POST"
                }
            );

            if (handleUnauthorized(response)) return;

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to create employee");
            }

            setCredentials({
                employee_id: data.employee.employee_id,
                name: data.employee.name,
                email: data.employee.email,
                password: data.temporary_password
            });

            alert("Employee account created successfully!");

            await loadCandidates();
        } catch (error) {
            setError(error.message);
        } finally {
            setConvertingId(null);
        }
    };

    return (
        <div className="recruitment-page">

            <button
                onClick={() => navigate("/dashboard")}
                className="back-btn"
            >
                <ArrowLeft size={18} /> Back to Dashboard
            </button>

            <h1>Recruitment Management</h1>

            <p>Manage job applications and candidate details.</p>

            {error && (
                <p style={{ color: "red", margin: "15px 0" }}>
                    {error}
                </p>
            )}

            {credentials && (
                <div className="candidate-card">
                    <h2>Employee Account Created!</h2>

                    <p>
                        <strong>Name:</strong> {credentials.name}
                    </p>

                    <p>
                        <strong>Employee ID:</strong> {credentials.employee_id}
                    </p>

                    <p>
                        <strong>Email:</strong> {credentials.email}
                    </p>

                    <p>
                        <strong>Temporary Password:</strong>{" "}
                        {credentials.password}
                    </p>

                    <p style={{ color: "red" }}>
                        Save this temporary password now. It will not be
                        displayed again after leaving this page.
                    </p>

                    <button
                        onClick={() => {
                            navigator.clipboard.writeText(
                                `Employee ID: ${credentials.employee_id}\nTemporary Password: ${credentials.password}`
                            );
                            alert("Login details copied!");
                        }}
                    >
                        Copy Login Details
                    </button>

                    <button onClick={() => setCredentials(null)}>
                        Close
                    </button>
                </div>
            )}

            {isAdmin && (
                <form
                    onSubmit={addCandidate}
                    className="recruitment-form"
                >
                    <h2>Add Candidate</h2>

                    <input
                        name="candidate_name"
                        placeholder="Candidate Name"
                        value={form.candidate_name}
                        onChange={handleChange}
                        required
                    />

                    <input
                        name="email"
                        type="email"
                        placeholder="Email"
                        value={form.email}
                        onChange={handleChange}
                        required
                    />

                    <input
                        name="phone"
                        placeholder="Phone"
                        value={form.phone}
                        onChange={handleChange}
                    />

                    <input
                        name="job_title"
                        placeholder="Job Title"
                        value={form.job_title}
                        onChange={handleChange}
                        required
                    />

                    <input
                        name="experience_years"
                        type="number"
                        min="0"
                        max="50"
                        placeholder="Experience (years)"
                        value={form.experience_years}
                        onChange={handleChange}
                    />

                    <button type="submit">
                        <Plus size={18} /> Add Candidate
                    </button>
                </form>
            )}

            <h2>Candidate Applications ({candidates.length})</h2>

            {loading ? (
                <p>Loading candidates...</p>
            ) : (
                <div className="candidate-list">

                    {candidates.map((candidate) => (
                        <div
                            className="candidate-card"
                            key={candidate.id}
                        >
                            <h3>{candidate.candidate_name}</h3>

                            <p>Email: {candidate.email}</p>

                            <p>
                                Phone: {candidate.phone || "Not provided"}
                            </p>

                            <p>Position: {candidate.job_title}</p>

                            <p>
                                Experience: {candidate.experience_years} years
                            </p>

                            <p>
                                Status: <strong>
                                    {candidate.application_status}
                                </strong>
                            </p>

                            {isHR && (
                                <div>
                                    <label>Update Application Status: </label>

                                    <select
                                        value={candidate.application_status}
                                        onChange={(e) =>
                                            updateStatus(
                                                candidate.id,
                                                e.target.value
                                            )
                                        }
                                    >
                                        <option value="Applied">
                                            Applied
                                        </option>

                                        <option value="Shortlisted">
                                            Shortlisted
                                        </option>

                                        <option value="Rejected">
                                            Rejected
                                        </option>

                                        <option value="Hired">
                                            Hired
                                        </option>
                                    </select>
                                </div>
                            )}

                            {isAdmin && candidate.application_status === "Hired" && (
                                <button
                                    onClick={() =>
                                        convertCandidate(candidate)
                                    }
                                    disabled={convertingId === candidate.id}
                                >
                                    <UserPlus size={17} />

                                    {convertingId === candidate.id
                                        ? "Creating Employee..."
                                        : "Create Employee"}
                                </button>
                            )}

                            {isAdmin && (
                                <button
                                    onClick={() =>
                                        deleteCandidate(candidate.id)
                                    }
                                    className="delete-btn"
                                >
                                    <Trash2 size={16} /> Delete
                                </button>
                            )}
                        </div>
                    ))}

                    {candidates.length === 0 && (
                        <p>No candidates added yet.</p>
                    )}
                </div>
            )}
        </div>
    );
}

export default Recruitment;
