import React, { useCallback, useEffect, useRef, useState } from "react";
import AddCandidate from "./components/AddCandidate";
import CandidateList from "./components/CandidateList";
import MatchForm from "./components/MatchForm";
import ShortlistedResults from "./components/ShortlistedResults";
import "./App.css";

const svgProps = {
  width: 17,
  height: 17,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

const icons = {
  match: (
    <svg {...svgProps}>
      <circle cx="11" cy="11" r="6" />
      <path d="M16 16l4 4" />
    </svg>
  ),
  candidates: (
    <svg {...svgProps}>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 19c0-3.3 2.7-5 6-5s6 1.7 6 5" />
      <circle cx="17" cy="9" r="2.2" />
      <path d="M16 14.2c2.8.2 5 1.6 5 4.3" />
    </svg>
  ),
  add: (
    <svg {...svgProps}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
  results: (
    <svg {...svgProps}>
      <path d="M5 6h14M5 12h10M5 18h6" />
    </svg>
  ),
};

// Two overlapping rings: the overlap is the "match".
function LogoMark() {
  return (
    <svg width="30" height="30" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <defs>
        <clipPath id="mf-lens">
          <circle cx="11" cy="14" r="7" />
        </clipPath>
      </defs>
      <circle cx="17" cy="14" r="7" fill="var(--brass)" clipPath="url(#mf-lens)" />
      <circle cx="11" cy="14" r="7" stroke="var(--ink)" strokeWidth="1.2" />
      <circle cx="17" cy="14" r="7" stroke="var(--ink)" strokeWidth="1.2" />
    </svg>
  );
}

const tabs = [
  { id: "match", label: "Job analyzer", icon: icons.match },
  { id: "candidates", label: "Candidates", icon: icons.candidates },
  { id: "add", label: "Add candidate", icon: icons.add },
  { id: "results", label: "Shortlist results", icon: icons.results },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("match");
  const [results, setResults] = useState(null);
  const [isAI, setIsAI] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const shellRef = useRef(null);
  const light = useRef({ x: 0, y: 0, tx: 0, ty: 0, raf: 0 });

  const handleResults = (data, aiMode) => {
    setResults(data);
    setIsAI(aiMode);
    setActiveTab("results");
  };

  // Ambient light eases toward the cursor.
  const tick = useCallback(() => {
    const l = light.current;
    l.x += (l.tx - l.x) * 0.12;
    l.y += (l.ty - l.y) * 0.12;
    if (shellRef.current) {
      shellRef.current.style.setProperty("--sx", `${l.x}px`);
      shellRef.current.style.setProperty("--sy", `${l.y}px`);
    }
    if (Math.abs(l.tx - l.x) > 0.5 || Math.abs(l.ty - l.y) > 0.5) {
      l.raf = requestAnimationFrame(tick);
    } else {
      l.raf = 0;
    }
  }, []);

  const handleMove = useCallback(
    (e) => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce) return;

      // Card highlight follows the pointer inside the card under it.
      const card = e.target.closest && e.target.closest(".card, .candidate-card, .result-card");
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - r.left}px`);
        card.style.setProperty("--my", `${e.clientY - r.top}px`);
      }

      const l = light.current;
      l.tx = e.clientX;
      l.ty = e.clientY;
      if (!l.raf) l.raf = requestAnimationFrame(tick);
    },
    [tick]
  );

  useEffect(() => {
    const l = light.current;
    return () => cancelAnimationFrame(l.raf);
  }, []);

  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.id === activeTab)
  );

  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div className="app-shell" ref={shellRef} onMouseMove={handleMove}>
      <aside className="sidebar">
        <div className="logo">
          <span className="logo-icon">
            <LogoMark />
          </span>
          <span className="logo-text">
            Match <span>Force</span>
          </span>
        </div>

        <div className="workspace-label">Recruiting</div>
        <nav className="nav" style={{ "--i": activeIndex }}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              className={`nav-btn ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
              aria-current={activeTab === tab.id ? "page" : undefined}
            >
              <span className="nav-icon">{tab.icon}</span>
              <span>{tab.label}</span>
              {tab.id === "results" && results && <i className="nav-indicator" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span className="status-dot" /> All systems operational
          <br />
          <small>Match Force intelligence</small>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <span>Recruiting command center</span>
          <span className="topbar-date">{today}</span>
        </header>
        <div className="main-content">
          <div className="page" key={activeTab}>
            {activeTab === "candidates" && <CandidateList key={refreshKey} />}
            {activeTab === "add" && (
              <AddCandidate
                onSuccess={() => {
                  setRefreshKey((k) => k + 1);
                  setActiveTab("candidates");
                }}
              />
            )}
            {activeTab === "match" && <MatchForm onResults={handleResults} />}
            {activeTab === "results" && <ShortlistedResults results={results} isAI={isAI} />}
          </div>
        </div>
      </main>
    </div>
  );
}
