import { useEffect, useState } from "react";
import apiFetch from "../api";
import { Briefcase, Users, CalendarDays, CheckCircle, Send, Plus, RefreshCw } from "lucide-react";
import "./Recruitment.css";

export default function Recruitment() {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const role = user.role || "";
    const isAdmin = role === "Admin";
    const isManager = role === "Manager";
    const isHR = role === "HR";

    const [jobs, setJobs] = useState([]);
    const [candidates, setCandidates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");
    const [feedback, setFeedback] = useState({});
    const [interviews, setInterviews] = useState({});
    const [credentials, setCredentials] = useState(null);

    const [form, setForm] = useState({
        job_title: "", department: "", vacancies: 1,
        qualification: "", required_skills: "",
        experience_years: 0, salary_range: "",
        job_description: "", last_date: ""
    });

    const request = async (url, options = {}) => {
        const response = await apiFetch(url, options);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Request failed");
        return data;
    };

    const loadData = async () => {
        setLoading(true);
        setMessage("");
        try {
            if (isAdmin) {
                const [j, c] = await Promise.all([
                    request("/api/jobs"),
                    request("/api/recruitment")
                ]);
                setJobs(j);
                setCandidates(c);
            } else if (isManager) {
                setCandidates(await request("/api/recruitment/manager/applications"));
            } else if (isHR) {
                setCandidates(await request("/api/recruitment/hr/applications"));
            }
        } catch (error) {
            setMessage(error.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const createJob = async (e) => {
        e.preventDefault();
        try {
            await request("/api/jobs", {
                method: "POST",
                body: JSON.stringify(form)
            });
            setMessage("Job advertisement created successfully!");
            setForm({
                job_title: "", department: "", vacancies: 1,
                qualification: "", required_skills: "",
                experience_years: 0, salary_range: "",
                job_description: "", last_date: ""
            });
            loadData();
        } catch (error) {
            setMessage(error.message);
        }
    };

    const updateJob = async (id, status) => {
        try {
            await request(`/api/jobs/${id}/status`, {
                method: "PUT",
                body: JSON.stringify({ job_status: status })
            });
            setMessage(`Advertisement ${status.toLowerCase()} successfully.`);
            loadData();
        } catch (error) {
            setMessage(error.message);
        }
    };

    const screenCandidate = async (id, status) => {
        try {
            await request(`/api/recruitment/${id}/screen`, {
                method: "PUT",
                body: JSON.stringify({
                    application_status: status,
                    manager_feedback: feedback[id] || ""
                })
            });
            setMessage("Screening decision saved successfully.");
            loadData();
        } catch (error) {
            setMessage(error.message);
        }
    };

    const updateInterview = async (id, status) => {
        try {
            await request(`/api/recruitment/${id}/interview`, {
                method: "PUT",
                body: JSON.stringify({
                    application_status: status,
                    interview_date: interviews[id]?.date || null,
                    interview_feedback: interviews[id]?.feedback || ""
                })
            });
            setMessage("Interview details updated successfully.");
            loadData();
        } catch (error) {
            setMessage(error.message);
        }
    };

    const convertCandidate = async (id) => {
        if (!window.confirm("Hire this selected candidate and create an Employee login account?")) return;
        try {
            const result = await request(`/api/recruitment/${id}/convert`, {
                method: "POST"
            });
            setCredentials(result);
            setMessage("Candidate successfully converted into an employee.");
            loadData();
        } catch (error) {
            setMessage(error.message);
        }
    };

    return (
        <div className="recruitment-page">
            <div className="recruitment-heading">
                <div>
                    <span className="recruitment-label">OFFICEIQ • TALENT MANAGEMENT</span>
                    <h1>Recruitment Management</h1>
                    <p>Manage job opportunities, applications and interviews.</p>
                </div>
                <button className="refresh-btn" onClick={loadData}>
                    <RefreshCw size={17} /> Refresh
                </button>
            </div>

            {message && <div className="recruitment-message">{message}</div>}

            {credentials && (
                <div className="credential-box">
                    <h3>Employee account created successfully!</h3>
                    <p>Employee ID: <b>{credentials.employee?.employee_id}</b></p>
                    <p>Temporary Password: <b>{credentials.temporary_password}</b></p>
                    <p>Please securely share these login details with the employee.</p>
                    <button onClick={() => setCredentials(null)}>Close</button>
                </div>
            )}

            {isAdmin && (
                <>
                    <section className="recruitment-panel">
                        <h2><Plus size={20} /> Create Job Advertisement</h2>
                        <form className="job-form" onSubmit={createJob}>
                            <input required placeholder="Job Title"
                                value={form.job_title}
                                onChange={e => setForm({...form, job_title:e.target.value})}/>
                            <input required placeholder="Department"
                                value={form.department}
                                onChange={e => setForm({...form, department:e.target.value})}/>
                            <input required type="number" min="1" placeholder="Vacancies"
                                value={form.vacancies}
                                onChange={e => setForm({...form, vacancies:e.target.value})}/>
                            <input required type="number" min="0" placeholder="Experience (years)"
                                value={form.experience_years}
                                onChange={e => setForm({...form, experience_years:e.target.value})}/>
                            <input required type="date" value={form.last_date}
                                onChange={e => setForm({...form, last_date:e.target.value})}/>
                            <input placeholder="Salary Range"
                                value={form.salary_range}
                                onChange={e => setForm({...form, salary_range:e.target.value})}/>
                            <textarea required placeholder="Required Qualification"
                                value={form.qualification}
                                onChange={e => setForm({...form, qualification:e.target.value})}/>
                            <textarea required placeholder="Required Skills"
                                value={form.required_skills}
                                onChange={e => setForm({...form, required_skills:e.target.value})}/>
                            <textarea className="full-width" placeholder="Job Description"
                                value={form.job_description}
                                onChange={e => setForm({...form, job_description:e.target.value})}/>
                            <button className="primary-btn full-width" type="submit">
                                <Send size={17}/> Create Advertisement
                            </button>
                        </form>
                    </section>

                    <section className="recruitment-panel">
                        <h2><Briefcase size={20}/> Job Advertisements</h2>
                        {jobs.length === 0 && <p>No advertisements created yet.</p>}
                        <div className="recruitment-grid">
                            {jobs.map(job => (
                                <article className="recruitment-card" key={job.id}>
                                    <span className={`status-badge ${job.job_status.toLowerCase()}`}>
                                        {job.job_status}
                                    </span>
                                    <h3>{job.job_title}</h3>
                                    <p>{job.department} • {job.vacancies} vacancies</p>
                                    <p>Qualification: {job.qualification}</p>
                                    <p>Skills: {job.required_skills}</p>
                                    <p>Last date: {String(job.last_date).slice(0,10)}</p>
                                    <div className="card-actions">
                                        {job.job_status !== "Published" &&
                                            <button className="primary-btn" onClick={() => updateJob(job.id,"Published")}>Publish</button>}
                                        {job.job_status !== "Draft" &&
                                            <button className="secondary-btn" onClick={() => updateJob(job.id,"Draft")}>Draft</button>}
                                        {job.job_status !== "Closed" &&
                                            <button className="danger-btn" onClick={() => updateJob(job.id,"Closed")}>Close</button>}
                                    </div>
                                </article>
                            ))}
                        </div>
                    </section>

                    <section className="recruitment-panel">
                        <h2><Users size={20}/> Applicant Records</h2>
                        <CandidateList candidates={candidates} />
</section>
                </>
            )}

            {isManager && (
                <section className="recruitment-panel">
                    <h2><Users size={20}/> Applications Awaiting Manager Screening</h2>
                    {loading ? <p>Loading applications...</p> :
                        candidates.length === 0 ? <p>No new applications to screen.</p> :
                        candidates.map(c => (
                            <article className="candidate-card" key={c.id}>
                                <h3>{c.candidate_name}</h3>
                                <p>{c.job_title} • {c.email} • {c.phone}</p>
                                <p>Qualification: {c.qualification || "Not provided"}</p>
                                <p>Skills: {c.skills || "Not provided"}</p>
                                <p>Experience: {c.experience_years} years</p>
                                <p>Job requirements: {c.required_skills || "Not available"}</p>
                                <textarea placeholder="Manager screening feedback"
                                    value={feedback[c.id] || ""}
                                    onChange={e => setFeedback({...feedback,[c.id]:e.target.value})}/>
                                <div className="card-actions">
                                    <button className="primary-btn" onClick={() => screenCandidate(c.id,"Forwarded to HR")}>Forward to HR</button>
                                    <button className="secondary-btn" onClick={() => screenCandidate(c.id,"Shortlisted")}>Shortlist</button>
                                    <button className="danger-btn" onClick={() => screenCandidate(c.id,"Rejected")}>Reject</button>
                                </div>
                            </article>
                        ))}
                </section>
            )}

            {isHR && (
                <section className="recruitment-panel">
                    <h2><CalendarDays size={20}/> HR Interview Management</h2>
                    {loading ? <p>Loading applications...</p> :
                        candidates.length === 0 ? <p>No applications forwarded to HR yet.</p> :
                        candidates.map(c => (
                            <article className="candidate-card" key={c.id}>
                                <span className="status-badge applied">{c.application_status}</span>
                                <h3>{c.candidate_name}</h3>
                                <p>{c.job_title} • {c.email} • {c.phone}</p>
                                <p>Qualification: {c.qualification || "Not provided"}</p>
                                <p>Skills: {c.skills || "Not provided"}</p>
                                <p>Manager feedback: {c.manager_feedback || "No feedback"}</p>
                                <label>Interview date and time</label>
                                <input type="datetime-local"
                                    value={interviews[c.id]?.date || (c.interview_date ? String(c.interview_date).slice(0,16) : "")}
                                    onChange={e => setInterviews({...interviews,[c.id]:{...interviews[c.id],date:e.target.value}})}/>
                                <label>Interview feedback</label>
                                <textarea placeholder="Enter interview feedback"
                                    value={interviews[c.id]?.feedback ?? c.interview_feedback ?? ""}
                                    onChange={e => setInterviews({...interviews,[c.id]:{...interviews[c.id],feedback:e.target.value}})}/>
                                <div className="card-actions">
                                    <button className="primary-btn" onClick={() => updateInterview(c.id,"Interview Scheduled")}>Schedule Interview</button>
                                    <button className="secondary-btn" onClick={() => updateInterview(c.id,"Interview Completed")}>Interview Completed</button>
                                    <button className="success-btn" onClick={() => updateInterview(c.id,"Selected")}>Select</button>
                                    <button className="danger-btn" onClick={() => updateInterview(c.id,"Rejected")}>Reject</button>
                                    <button className="secondary-btn" onClick={() => updateInterview(c.id,"On Hold")}>On Hold</button>
                                    {c.application_status === "Selected" && (
                                        <button className="success-btn" onClick={() => convertCandidate(c.id)}>
                                            Hire &amp; Create Employee Account
                                        </button>
                                    )}
                                </div>
                            </article>
                        ))}
                </section>
            )}
        </div>
    );
}

function CandidateList({ candidates }) {
    if (!candidates.length) return <p>No applicants yet.</p>;
    return candidates.map(c => (
        <article className="candidate-card" key={c.id}>
            <h3>{c.candidate_name}</h3>
            <p>{c.job_title} • {c.email} • {c.phone}</p>
            <p>Qualification: {c.qualification || "Not provided"}</p>
            <p>Skills: {c.skills || "Not provided"}</p>
            <span className="status-badge applied">{c.application_status}</span>
        </article>
    ));
}
