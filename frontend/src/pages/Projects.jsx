import { useEffect, useState } from "react";
import apiFetch from "../api";
import "./Projects.css";

function Projects() {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const role = user.role;

    const [projects, setProjects] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [selectedProject, setSelectedProject] = useState(null);
    const [detail, setDetail] = useState(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(true);

    const [projectForm, setProjectForm] = useState({
        title: "", description: "", assigned_hr_id: ""
    });

    const [taskForm, setTaskForm] = useState({
        title: "", description: "", assigned_to: ""
    });

    const [managerId, setManagerId] = useState("");

    const request = async (url, options = {}) => {
        const response = await apiFetch(url, {
            ...options,
            headers: {
                ...(options.headers || {}),
                ...(options.body ? {} : {})
            }
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || data.error || "Request failed");
        return data;
    };

    const loadProjects = async () => {
        try {
            setLoading(true);
            const data = await request("/api/projects");
            setProjects(Array.isArray(data) ? data : data.projects || []);
            setError("");
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const loadEmployees = async () => {
        try {
            const data = await request("/api/employees");
            setEmployees(Array.isArray(data) ? data : data.employees || []);
        } catch {
            setEmployees([]);
        }
    };

    const openProject = async (id) => {
        try {
            const data = await request(`/api/projects/${id}`);
            setSelectedProject(id);
            setDetail(data);
            setError("");
        } catch (err) {
            setError(err.message);
        }
    };

    useEffect(() => {
        loadProjects();
        loadEmployees();
    }, []);

    const createProject = async (e) => {
        e.preventDefault();
        try {
            await request("/api/projects", {
                method: "POST",
                body: JSON.stringify(projectForm)
            });
            setProjectForm({ title: "", description: "", assigned_hr_id: "" });
            setMessage("Project created successfully.");
            loadProjects();
        } catch (err) {
            setError(err.message);
        }
    };

    const assignManager = async (projectId) => {
        try {
            await request(`/api/projects/${projectId}/assign-manager`, {
                method: "PUT",
                body: JSON.stringify({ manager_id: managerId })
            });
            setMessage("Manager assigned successfully.");
            setManagerId("");
            loadProjects();
            openProject(projectId);
        } catch (err) {
            setError(err.message);
        }
    };

    const createTask = async (e) => {
        e.preventDefault();
        try {
            await request(`/api/projects/${selectedProject}/tasks`, {
                method: "POST",
                body: JSON.stringify(taskForm)
            });
            setTaskForm({ title: "", description: "", assigned_to: "" });
            setMessage("Task created successfully.");
            openProject(selectedProject);
        } catch (err) {
            setError(err.message);
        }
    };

    const submitTask = async (taskId, submission) => {
        try {
            await request(`/api/projects/tasks/${taskId}/submit`, {
                method: "PUT",
                body: JSON.stringify({ employee_submission: submission })
            });
            setMessage("Work submitted successfully.");
            openProject(selectedProject);
        } catch (err) {
            setError(err.message);
        }
    };

    const reviewTask = async (taskId, decision, feedback) => {
        try {
            await request(`/api/projects/tasks/${taskId}/review`, {
                method: "PUT",
                body: JSON.stringify({ decision, feedback })
            });
            setMessage("Task review submitted.");
            openProject(selectedProject);
        } catch (err) {
            setError(err.message);
        }
    };

    const hrFeedback = async (taskId, feedback) => {
        try {
            await request(`/api/projects/tasks/${taskId}/hr-feedback`, {
                method: "PUT",
                body: JSON.stringify({ feedback })
            });
            setMessage("HR feedback saved.");
            openProject(selectedProject);
        } catch (err) {
            setError(err.message);
        }
    };

    const adminReview = async (decision, feedback) => {
        try {
            await request(`/api/projects/${selectedProject}/admin-review`, {
                method: "PUT",
                body: JSON.stringify({ decision, feedback })
            });
            setMessage("Final project review submitted.");
            openProject(selectedProject);
            loadProjects();
        } catch (err) {
            setError(err.message);
        }
    };

    const projectList = (
        <div className="project-list">
            {projects.map(project => (
                <button
                    className={`project-card ${selectedProject === project.id ? "active" : ""}`}
                    key={project.id}
                    onClick={() => openProject(project.id)}
                >
                    <strong>{project.title}</strong>
                    <span>{project.status}</span>
                    <small>Project #{project.id}</small>
                </button>
            ))}
            {!projects.length && !loading && <p>No projects available.</p>}
        </div>
    );

    return (
        <div className="projects-page">
            <div className="projects-heading">
                <div>
                    <h1>Project Management</h1>
                    <p>Create, assign, monitor and review project work.</p>
                </div>
                <button onClick={loadProjects}>Refresh</button>
            </div>

            {error && <div className="project-alert error">{error}</div>}
            {message && <div className="project-alert success">{message}</div>}

            {(role === "Admin" || role === "HR") && (
                <section className="project-panel">
                    <h2>Create New Project</h2>
                    <form onSubmit={createProject}>
                        <input
                            placeholder="Project title"
                            value={projectForm.title}
                            onChange={e => setProjectForm({ ...projectForm, title: e.target.value })}
                            required
                        />
                        <textarea
                            placeholder="Project description"
                            value={projectForm.description}
                            onChange={e => setProjectForm({ ...projectForm, description: e.target.value })}
                        />
                        {role === "Admin" && (
                            <select
                                value={projectForm.assigned_hr_id}
                                onChange={e => setProjectForm({ ...projectForm, assigned_hr_id: e.target.value })}
                                required
                            >
                                <option value="">Select HR</option>
                                {employees.filter(emp => emp.role === "HR").map(emp => (
                                    <option key={emp.employee_id} value={emp.employee_id}>
                                        {emp.name} ({emp.employee_id})
                                    </option>
                                ))}
                            </select>
                        )}
                        <button type="submit">Create Project</button>
                    </form>
                </section>
            )}

            <div className="projects-layout">
                <section className="project-panel project-sidebar">
                    <h2>Projects</h2>
                    {loading ? <p>Loading projects...</p> : projectList}
                </section>

                <section className="project-panel project-content">
                    {!detail ? (
                        <div className="project-empty">
                            <h2>Select a project</h2>
                            <p>Choose a project to view its details and tasks.</p>
                        </div>
                    ) : (
                        <>
                            <h2>{detail.project?.title || detail.title || "Project Details"}</h2>
                            <p>{detail.project?.description || detail.description}</p>
                            <p className="project-status">
                                Status: {detail.project?.status || detail.status}
                            </p>

                            {(role === "Admin" || role === "HR") && (
                                <div className="project-action">
                                    <h3>Assign Manager</h3>
                                    <select value={managerId} onChange={e => setManagerId(e.target.value)}>
                                        <option value="">Select Manager</option>
                                        {employees.filter(emp => emp.role === "Manager").map(emp => (
                                            <option key={emp.employee_id} value={emp.employee_id}>
                                                {emp.name} ({emp.employee_id})
                                            </option>
                                        ))}
                                    </select>
                                    <button disabled={!managerId} onClick={() => assignManager(selectedProject)}>
                                        Assign Manager
                                    </button>
                                </div>
                            )}

                            {role === "Manager" && (
                                <form className="project-action" onSubmit={createTask}>
                                    <h3>Create and Assign Task</h3>
                                    <input placeholder="Task title" value={taskForm.title}
                                        onChange={e => setTaskForm({ ...taskForm, title: e.target.value })} required />
                                    <textarea placeholder="Task description" value={taskForm.description}
                                        onChange={e => setTaskForm({ ...taskForm, description: e.target.value })} />
                                    <select value={taskForm.assigned_to}
                                        onChange={e => setTaskForm({ ...taskForm, assigned_to: e.target.value })} required>
                                        <option value="">Select Employee</option>
                                        {employees.filter(emp => emp.role === "Employee").map(emp => (
                                            <option key={emp.employee_id} value={emp.employee_id}>
                                                {emp.name} ({emp.employee_id})
                                            </option>
                                        ))}
                                    </select>
                                    <button type="submit">Assign Task</button>
                                </form>
                            )}

                            <h3>Project Tasks</h3>
                            <div className="project-tasks">
                                {(detail.tasks || []).map(task => (
                                    <TaskCard
                                        key={task.id}
                                        task={task}
                                        role={role}
                                        onSubmit={submitTask}
                                        onReview={reviewTask}
                                        onHRFeedback={hrFeedback}
                                    />
                                ))}
                                {!(detail.tasks || []).length && <p>No tasks created yet.</p>}
                            </div>

                            {role === "Admin" && (
                                <div className="project-action">
                                    <h3>Final Admin Approval</h3>
                                    <textarea id="admin-feedback" placeholder="Final feedback" />
                                    <div className="project-buttons">
                                        <button onClick={() => adminReview("Accepted", document.getElementById("admin-feedback").value)}>
                                            Approve Project
                                        </button>
                                        <button className="danger" onClick={() => adminReview("Rejected", document.getElementById("admin-feedback").value)}>
                                            Reject Project
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </section>
            </div>
        </div>
    );
}

function TaskCard({ task, role, onSubmit, onReview, onHRFeedback }) {
    const [submission, setSubmission] = useState(task.employee_submission || "");
    const [feedback, setFeedback] = useState(task.manager_feedback || "");
    const [hrNote, setHrNote] = useState(task.hr_feedback || "");

    return (
        <article className="project-task-card">
            <h4>{task.title}</h4>
            <p>{task.description}</p>
            <p><strong>Assigned to:</strong> {task.assigned_to}</p>
            <p><strong>Status:</strong> {task.status}</p>
            {task.employee_submission && (
                <p><strong>Employee submission:</strong> {task.employee_submission}</p>
            )}

            {role === "Employee" && (
                <div>
                    <textarea value={submission} onChange={e => setSubmission(e.target.value)}
                        placeholder="Describe your completed work" />
                    <button onClick={() => onSubmit(task.id, submission)} disabled={!submission.trim()}>
                        Submit Work
                    </button>
                </div>
            )}

            {role === "Manager" && task.employee_submission && (
                <div>
                    <textarea value={feedback} onChange={e => setFeedback(e.target.value)}
                        placeholder="Manager feedback" />
                    <div className="project-buttons">
                        <button onClick={() => onReview(task.id, "Approved", feedback)}>Approve</button>
                        <button className="danger" onClick={() => onReview(task.id, "Rejected", feedback)}>Reject</button>
                    </div>
                </div>
            )}

            {role === "HR" && (
                <div>
                    <textarea value={hrNote} onChange={e => setHrNote(e.target.value)}
                        placeholder="HR feedback" />
                    <button onClick={() => onHRFeedback(task.id, hrNote)}>Save HR Feedback</button>
                </div>
            )}
        </article>
    );
}

export default Projects;
