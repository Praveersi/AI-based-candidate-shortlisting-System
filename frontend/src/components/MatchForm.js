import React, { useMemo, useState } from "react";
import axios from "axios";

const API = process.env.REACT_APP_API_URL || "http://localhost:5000";
const TECH_SKILLS = ["JavaScript", "TypeScript", "React", "Next.js", "Angular", "Vue", "HTML", "CSS", "Tailwind", "Node.js", "Express", "Python", "Django", "Flask", "FastAPI", "Java", "Spring Boot", "C#", ".NET", "C++", "Go", "Golang", "Rust", "Ruby", "Rails", "PHP", "Laravel", "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis", "Elasticsearch", "GraphQL", "REST API", "AWS", "Azure", "GCP", "Docker", "Kubernetes", "Terraform", "Jenkins", "GitHub Actions", "CI/CD", "Git", "Linux", "Kafka", "RabbitMQ", "Spark", "Hadoop", "Airflow", "TensorFlow", "PyTorch", "scikit-learn", "Pandas", "NumPy", "Machine Learning", "Deep Learning", "LLM", "OpenAI", "Figma", "Cypress", "Jest", "Playwright", "Selenium"];

function extractSkills(description) {
  const source = description.toLowerCase();
  return TECH_SKILLS.filter((skill) => {
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9+#.])${escaped}($|[^a-z0-9+#.])`, "i").test(source);
  });
}

function getExperience(description) {
  const match = description.match(/(?:minimum|min\.?|at least)\s*(\d+(?:\.\d+)?)\s*\+?\s*years?/i)
    || description.match(/(\d+(?:\.\d+)?)\s*\+?\s*years?\s+(?:of\s+)?experience/i);
  return match ? match[1] : "";
}

export default function MatchForm({ onResults }) {
  const [form, setForm] = useState({ requiredSkills: "", minExperience: "", preferredSkills: "" });
  const [jobDescription, setJobDescription] = useState("");
  const [analyzed, setAnalyzed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState("");
  const extractedSkills = useMemo(() => extractSkills(jobDescription), [jobDescription]);
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const parseSkills = (str) => str.split(",").map((s) => s.trim()).filter(Boolean);

  const analyzeDescription = () => {
    if (!jobDescription.trim()) return setError("Paste a job description to analyze.");
    if (!extractedSkills.length) return setError("No technical skills detected. Add required skills below.");
    setForm((current) => ({ ...current, requiredSkills: extractedSkills.join(", "), minExperience: getExperience(jobDescription) || current.minExperience }));
    setAnalyzed(true);
    setError("");
  };

  const runMatch = async (useAI) => {
    setError("");
    if (!form.requiredSkills.trim()) return setError("Required skills cannot be empty.");
    (useAI ? setAiLoading : setLoading)(true);
    try {
      const payload = { requiredSkills: parseSkills(form.requiredSkills), minExperience: parseFloat(form.minExperience) || 0, preferredSkills: parseSkills(form.preferredSkills) };
      const res = await axios.post(`${API}${useAI ? "/api/ai/shortlist" : "/api/match"}`, payload);
      onResults(res.data, useAI);
    } catch (err) {
      setError(err.response?.data?.details || err.response?.data?.error || (useAI ? "AI shortlisting failed." : "Matching failed."));
    } finally { (useAI ? setAiLoading : setLoading)(false); }
  };

  return <div className="analyzer-layout">
    <div className="page-heading"><div><div className="eyebrow">MATCHING WORKSPACE</div><h1>Job description analyzer</h1><p>Turn a role brief into a ranked shortlist in seconds.</p></div><div className="heading-status"><span className="status-dot" /> Candidate matching ready</div></div>
    {error && <div className="alert alert-error">{error}</div>}
    <div className="analyzer-grid">
      <section className="card analyzer-card">
        <div className="step-label"><span>01</span> ROLE DETAILS</div><h2 className="card-title">Paste a job description</h2><p className="muted-copy">We’ll identify technical skills and experience requirements for you.</p>
        <div className="form-group"><label htmlFor="job-description">Job description</label><textarea id="job-description" className="jd-input" placeholder={"Paste the job description here…\n\nExample: We’re looking for a React and Node.js engineer with 3+ years of experience, PostgreSQL and AWS."} value={jobDescription} onChange={(e) => { setJobDescription(e.target.value); setAnalyzed(false); }} /><div className="form-hint">{jobDescription.trim() ? `${jobDescription.trim().split(/\s+/).length} words` : "Paste the full role description for best results"}</div></div>
        <button className="btn btn-primary" onClick={analyzeDescription}>✦ Analyze description</button>
        {extractedSkills.length > 0 && <div className="detected-panel"><div className="detected-title">{analyzed ? "Detected technical skills" : "Skills detected as you type"}<span>{extractedSkills.length}</span></div><div className="skills-wrap">{extractedSkills.map((skill) => <span className="badge badge-skill" key={skill}>{skill}</span>)}</div></div>}
      </section>
      <section className="card criteria-card">
        <div className="step-label"><span>02</span> MATCH CRITERIA</div><h2 className="card-title">Refine your requirements</h2><p className="muted-copy">Review extracted skills or enter them manually.</p>
        <div className="form-group"><label>Required skills <span className="label-note">(comma separated)</span></label><input name="requiredSkills" placeholder="e.g. React, Node.js, PostgreSQL" value={form.requiredSkills} onChange={handleChange} /></div>
        <div className="form-group"><label>Preferred skills <span className="label-note">(optional)</span></label><input name="preferredSkills" placeholder="e.g. AWS, Docker, TypeScript" value={form.preferredSkills} onChange={handleChange} /><div className="form-hint">Nice-to-have skills boost the basic match score.</div></div>
        <div className="form-group"><label>Minimum experience</label><div className="experience-input"><input name="minExperience" type="number" min="0" step="0.5" placeholder="Any experience" value={form.minExperience} onChange={handleChange} /><span>years</span></div></div>
        <div className="btn-row"><button className="btn btn-secondary" onClick={() => runMatch(false)} disabled={loading || aiLoading}>{loading ? "Matching…" : "Run skills match"}</button><button className="btn btn-ai" onClick={() => runMatch(true)} disabled={loading || aiLoading}>{aiLoading ? "AI analyzing…" : "✦ AI smart match"}</button></div>
        <p className="form-hint mode-hint">Skills match ranks by overlap. AI smart match adds contextual candidate analysis.</p>
      </section>
    </div>
  </div>;
}
