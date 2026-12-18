import { useEffect, useState } from "react";
import { Briefcase, Send, GraduationCap } from "lucide-react";
import "./Recruitment.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function ApplicantPortal() {
    const [jobs,setJobs] = useState([]);
    const [selected,setSelected] = useState(null);
    const [message,setMessage] = useState("");
    const [form,setForm] = useState({
        candidate_name:"",email:"",phone:"",
        qualification:"",skills:"",experience_years:0
    });

    useEffect(() => {
        fetch(`${API}/api/public/jobs`)
            .then(r => r.json())
            .then(setJobs)
            .catch(() => setMessage("Unable to load job advertisements."));
    }, []);

    const apply = async (e) => {
        e.preventDefault();
        try {
            const response = await fetch(`${API}/api/applications/${selected.id}/apply`,{
                method:"POST",
                headers:{"Content-Type":"application/json"},
                body:JSON.stringify(form)
            });
            const data = await response.json();
            if(!response.ok) throw new Error(data.error || "Application failed");
            setMessage("Your application has been submitted successfully!");
            setSelected(null);
            setForm({candidate_name:"",email:"",phone:"",qualification:"",skills:"",experience_years:0});
        } catch(error) {
            setMessage(error.message);
        }
    };

    return (
        <div className="recruitment-page">
            <header className="recruitment-heading">
                <div>
                    <span className="recruitment-label">OFFICEIQ CAREERS</span>
                    <h1>Build Your Future With Us</h1>
                    <p>Explore opportunities and apply for your next career.</p>
                </div>
                <Briefcase size={42}/>
            </header>

            {message && <div className="recruitment-message">{message}</div>}

            {selected ? (
                <section className="recruitment-panel">
                    <h2>Apply for {selected.job_title}</h2>
                    <form className="job-form" onSubmit={apply}>
                        <input required placeholder="Full Name" value={form.candidate_name}
                            onChange={e=>setForm({...form,candidate_name:e.target.value})}/>
                        <input required type="email" placeholder="Email Address" value={form.email}
                            onChange={e=>setForm({...form,email:e.target.value})}/>
                        <input required maxLength="10" placeholder="10-digit Phone Number" value={form.phone}
                            onChange={e=>setForm({...form,phone:e.target.value.replace(/\D/g,"")})}/>
                        <input required placeholder="Qualification" value={form.qualification}
                            onChange={e=>setForm({...form,qualification:e.target.value})}/>
                        <input required placeholder="Your Skills" value={form.skills}
                            onChange={e=>setForm({...form,skills:e.target.value})}/>
                        <input type="number" min="0" max="50" placeholder="Experience in years"
                            value={form.experience_years}
                            onChange={e=>setForm({...form,experience_years:e.target.value})}/>
                        <button className="primary-btn" type="submit"><Send size={17}/> Submit Application</button>
                        <button className="secondary-btn" type="button" onClick={()=>setSelected(null)}>Cancel</button>
                    </form>
                </section>
            ) : (
                <section className="recruitment-panel">
                    <h2><GraduationCap/> Current Openings</h2>
                    {jobs.length === 0 ? <p>No published vacancies are available currently.</p> :
                        <div className="recruitment-grid">
                            {jobs.map(job=>(
                                <article className="recruitment-card" key={job.id}>
                                    <span className="status-badge published">Applications Open</span>
                                    <h3>{job.job_title}</h3>
                                    <p>Department: {job.department}</p>
                                    <p>Vacancies: {job.vacancies}</p>
                                    <p>Qualification: {job.qualification}</p>
                                    <p>Required Skills: {job.required_skills}</p>
                                    <p>Experience: {job.experience_years} years</p>
                                    <p>Salary: {job.salary_range || "As per company policy"}</p>
                                    <p>Last Date: {String(job.last_date).slice(0,10)}</p>
                                    <p>{job.job_description}</p>
                                    <button className="primary-btn" onClick={()=>{setSelected(job);setMessage("");}}>
                                        Apply Now
                                    </button>
                                </article>
                            ))}
                        </div>
                    }
                </section>
            )}
        </div>
    );
}
