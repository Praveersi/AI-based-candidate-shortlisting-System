import React from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

const scoreColor = (score) => score >= 80 ? "#149875" : score >= 50 ? "#c38a22" : "#d05c62";

export default function ShortlistedResults({ results, isAI }) {
  if (!results) return <div className="empty"><div className="empty-icon">◷</div><div className="empty-text">Run a shortlist to see ranked candidates.</div></div>;
  const candidates = results.results || [];
  if (!candidates.length) return <div className="empty"><div className="empty-icon">⌕</div><div className="empty-text">No candidates matched your criteria.</div></div>;
  const chartData = candidates.slice(0, 10).map((c) => ({ name: c.name.split(" ")[0], score: c.score ?? c.matchScore ?? 0 }));

  return <div>
    <div className="page-heading"><div><div className="eyebrow">SHORTLIST RESULTS</div><h1>{isAI ? "AI ranked candidates" : "Candidate matches"}</h1><p>Review match strength, skill coverage, and candidate context.</p></div><div className="heading-status result-count">{results.total ?? candidates.length} candidates found</div></div>
    <div className="card chart-wrap" style={{ marginBottom: 24 }}><div className="chart-title">Match score distribution</div><ResponsiveContainer width="100%" height={210}><BarChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}><CartesianGrid strokeDasharray="3 3" stroke="#e9ebf0" /><XAxis dataKey="name" tick={{ fill: "#747b8d", fontSize: 12 }} /><YAxis domain={[0, 100]} tick={{ fill: "#747b8d", fontSize: 12 }} /><Tooltip formatter={(v) => [`${v}%`, "Match"]} /><Bar dataKey="score" radius={[6, 6, 0, 0]}>{chartData.map((entry, i) => <Cell key={i} fill={scoreColor(entry.score)} />)}</Bar></BarChart></ResponsiveContainer></div>
    <div className="results-list">{candidates.map((c, idx) => {
      const score = c.score ?? c.matchScore ?? 0;
      const level = c.matchLevel || (score >= 80 ? "High" : score >= 50 ? "Medium" : "Low");
      return <article key={c._id || `${c.email}-${idx}`} className="result-card">
        <div className="result-topline"><div className="result-identity"><span className="avatar">{c.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span><div><div className="candidate-name">{c.name}</div><div className="candidate-email">{c.email || "Candidate profile"}</div></div></div><span className={`badge badge-${level.toLowerCase()}`}>{level} match</span></div>
        <div className="result-score"><div className="score-row"><span>Match percentage</span><strong style={{ color: scoreColor(score) }}>{score}%</strong></div><div className="score-bar-bg"><div className="score-bar-fill" style={{ width: `${Math.max(0, Math.min(score, 100))}%`, background: scoreColor(score) }} /></div></div>
        <div className="candidate-meta">{c.experience} {c.experience === 1 ? "year" : "years"} experience</div>
        <div className="skill-comparison"><div><strong className="matched-label">Matched skills</strong><div className="skills-wrap">{(c.matchedRequired || []).length ? c.matchedRequired.map((skill) => <span className="badge badge-high" key={skill}>{skill}</span>) : <span className="comparison-empty">No required skills matched</span>}</div></div><div><strong className="missing-label">Missing skills</strong><div className="skills-wrap">{(c.missingRequired || []).length ? c.missingRequired.map((skill) => <span className="badge badge-low" key={skill}>{skill}</span>) : <span className="comparison-empty">None</span>}</div></div></div>
        {c.skills?.length > 0 && <div className="profile-skills"><strong>Candidate profile skills</strong><div className="skills-wrap">{c.skills.map((skill) => <span className="badge badge-skill" key={skill}>{skill}</span>)}</div></div>}
        {c.explanation && <div className="ai-explanation"><strong>AI analysis</strong><p>{c.explanation}</p></div>}
        {c.interviewQuestions?.length > 0 && <div className="interview-qs"><h4>Suggested interview questions</h4><ol>{c.interviewQuestions.map((q, i) => <li key={i}>{q}</li>)}</ol></div>}
      </article>;
    })}</div>
  </div>;
}
