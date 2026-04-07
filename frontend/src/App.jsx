import { useEffect, useState } from "react";
import jsPDF from "jspdf";
import { AlertCircle, CheckCircle2, FileText, LoaderCircle, Sparkles, Target, Upload } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const initialResult = null;

function App() {
  const [resumeFile, setResumeFile] = useState(null);
  const [jobDescription, setJobDescription] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [roles, setRoles] = useState([]);
  const [result, setResult] = useState(initialResult);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/api/sample-roles`)
      .then((res) => res.json())
      .then((data) => setRoles(data.roles || []))
      .catch(() => setRoles([]));
  }, []);

  const handleAnalyze = async (event) => {
    event.preventDefault();
    setError("");
    setResult(null);

    if (!resumeFile) {
      setError("Upload a resume file before running the analysis.");
      return;
    }

    if (!jobDescription.trim()) {
      setError("Paste a job description so the analyzer has something to compare against.");
      return;
    }

    const formData = new FormData();
    formData.append("resume", resumeFile);
    formData.append("job_description", jobDescription);
    formData.append("role_title", roleTitle);

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/analyze`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Analysis failed.");
      }

      setResult(data);
    } catch (requestError) {
      setError(requestError.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const exportPdf = () => {
    if (!result) return;

    const pdf = new jsPDF();
    const lines = [
      "Resume Analyzer Report",
      `Score: ${result.score}/100`,
      `Mode: ${result.mode}`,
      "",
      "Summary",
      result.summary,
      "",
      "Missing Skills",
      ...(result.missing_skills || []),
      "",
      "Missing Keywords",
      ...(result.missing_keywords || []),
      "",
      "ATS Tips",
      ...(result.ats_optimization_tips || []),
    ];

    const wrapped = pdf.splitTextToSize(lines.join("\n"), 180);
    pdf.setFontSize(12);
    pdf.text(wrapped, 15, 20);
    pdf.save("resume-analysis-report.pdf");
  };

  return (
    <div className="min-h-screen text-ink">
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <section className="mb-8 overflow-hidden rounded-[2rem] border border-white/60 bg-white/70 p-8 shadow-soft backdrop-blur">
          <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-accent/10 px-4 py-2 text-sm font-semibold text-accent">
                <Sparkles size={16} />
                Prompt Engineering Resume Analyzer
              </div>
              <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
                Tailor every resume to the role you actually want
              </h1>
              <p className="mt-4 max-w-2xl text-lg text-slate-600">
                Upload a PDF or DOCX resume, paste a job description, and get structured feedback on missing skills,
                keyword gaps, weak sections, and ATS improvements.
              </p>
            </div>

            <div className="rounded-[1.5rem] bg-slate-950 p-6 text-white">
              <p className="text-sm uppercase tracking-[0.3em] text-amber-300">Workflow</p>
              <div className="mt-4 space-y-3 text-sm text-slate-200">
                <div className="rounded-2xl bg-white/10 p-4">1. Upload your resume</div>
                <div className="rounded-2xl bg-white/10 p-4">2. Paste the target job description</div>
                <div className="rounded-2xl bg-white/10 p-4">3. Generate a structured AI review</div>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-8 lg:grid-cols-[0.95fr_1.05fr]">
          <form onSubmit={handleAnalyze} className="rounded-[2rem] border border-white/60 bg-white/80 p-6 shadow-soft backdrop-blur">
            <div className="mb-6 flex items-center gap-3">
              <div className="rounded-2xl bg-accent/10 p-3 text-accent">
                <Upload size={20} />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold">Input</h2>
                <p className="text-sm text-slate-500">Provide your resume and target role details.</p>
              </div>
            </div>

            <label className="mb-5 block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Resume Upload</span>
              <input
                type="file"
                accept=".pdf,.docx"
                onChange={(event) => setResumeFile(event.target.files?.[0] || null)}
                className="block w-full rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm file:mr-4 file:rounded-xl file:border-0 file:bg-accent file:px-4 file:py-2 file:font-semibold file:text-white"
              />
              {resumeFile ? <p className="mt-2 text-sm text-slate-500">{resumeFile.name}</p> : null}
            </label>

            <label className="mb-5 block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Sample Role</span>
              <select
                value={roleTitle}
                onChange={(event) => setRoleTitle(event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none ring-0"
              >
                <option value="">Choose a role or type your own below</option>
                {roles.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </label>

            <label className="mb-5 block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Custom Role Title</span>
              <input
                type="text"
                value={roleTitle}
                onChange={(event) => setRoleTitle(event.target.value)}
                placeholder="Example: AI Product Engineer"
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
              />
            </label>

            <label className="mb-5 block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Job Description</span>
              <textarea
                value={jobDescription}
                onChange={(event) => setJobDescription(event.target.value)}
                rows={12}
                placeholder="Paste the company or job description here..."
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
              />
            </label>

            {error ? (
              <div className="mb-5 flex items-start gap-2 rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-950 px-5 py-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? <LoaderCircle size={18} className="animate-spin" /> : <Target size={18} />}
              {loading ? "Analyzing Resume..." : "Analyze Resume"}
            </button>
          </form>

          <div className="space-y-6">
            <div className="rounded-[2rem] border border-white/60 bg-white/80 p-6 shadow-soft backdrop-blur">
              <div className="mb-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl bg-warm/15 p-3 text-warm">
                    <FileText size={20} />
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-bold">Analysis</h2>
                    <p className="text-sm text-slate-500">Structured feedback generated from your resume and target role.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={exportPdf}
                  disabled={!result}
                  className="rounded-2xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Download PDF
                </button>
              </div>

              {!result ? (
                <div className="rounded-[1.5rem] border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-slate-500">
                  Your scored report will appear here after analysis.
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <MetricCard label="Score" value={`${result.score}/100`} tone="dark" />
                    <MetricCard label="Matched Keywords" value={result.matched_keywords.length} tone="green" />
                    <MetricCard label="Missing Keywords" value={result.missing_keywords.length} tone="amber" />
                  </div>

                  <SectionCard title="Summary" icon={<Sparkles size={18} />}>
                    <p className="text-sm leading-7 text-slate-700">{result.summary}</p>
                  </SectionCard>

                  <div className="grid gap-6 xl:grid-cols-2">
                    <SectionCard title="Matched Keywords" icon={<CheckCircle2 size={18} />}>
                      <TagList items={result.matched_keywords} color="green" />
                    </SectionCard>
                    <SectionCard title="Missing Keywords" icon={<AlertCircle size={18} />}>
                      <TagList items={result.missing_keywords} color="amber" />
                    </SectionCard>
                  </div>

                  <div className="grid gap-6 xl:grid-cols-2">
                    <SectionCard title="Missing Skills" icon={<AlertCircle size={18} />}>
                      <SimpleList items={result.missing_skills} />
                    </SectionCard>
                    <SectionCard title="Weak Sections" icon={<FileText size={18} />}>
                      <SimpleList items={result.weak_sections} />
                    </SectionCard>
                  </div>

                  <SectionCard title="Suggested Improvements" icon={<Target size={18} />}>
                    <div className="space-y-4">
                      {result.suggested_improvements.map((item, index) => (
                        <div key={`${item.area}-${index}`} className="rounded-2xl bg-slate-50 p-4">
                          <p className="font-semibold text-slate-900">{item.area}</p>
                          <p className="mt-1 text-sm text-slate-700">{item.suggestion}</p>
                          <p className="mt-2 text-sm text-accent">Example: {item.example}</p>
                        </div>
                      ))}
                    </div>
                  </SectionCard>

                  <div className="grid gap-6 xl:grid-cols-2">
                    <SectionCard title="ATS Optimization" icon={<CheckCircle2 size={18} />}>
                      <SimpleList items={result.ats_optimization_tips} />
                    </SectionCard>
                    <SectionCard title="Gap Highlights" icon={<Sparkles size={18} />}>
                      <SimpleList items={result.gap_highlights} />
                    </SectionCard>
                  </div>

                  <p className="text-xs text-slate-400">
                    Analysis mode: <span className="font-semibold uppercase">{result.mode}</span>
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function MetricCard({ label, value, tone }) {
  const tones = {
    dark: "bg-slate-950 text-white",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
  };

  return (
    <div className={`rounded-[1.5rem] p-5 ${tones[tone]}`}>
      <p className="text-sm font-semibold opacity-80">{label}</p>
      <p className="mt-3 text-3xl font-extrabold">{value}</p>
    </div>
  );
}

function SectionCard({ title, icon, children }) {
  return (
    <section className="rounded-[1.5rem] border border-slate-200 bg-white p-5">
      <div className="mb-4 flex items-center gap-2 text-slate-900">
        <span className="text-accent">{icon}</span>
        <h3 className="font-display text-lg font-bold">{title}</h3>
      </div>
      {children}
    </section>
  );
}

function TagList({ items, color }) {
  const colorClasses =
    color === "green"
      ? "bg-emerald-50 text-emerald-700"
      : "bg-amber-50 text-amber-700";

  if (!items?.length) {
    return <p className="text-sm text-slate-500">No items detected.</p>;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <span key={item} className={`rounded-full px-3 py-2 text-sm font-semibold ${colorClasses}`}>
          {item}
        </span>
      ))}
    </div>
  );
}

function SimpleList({ items }) {
  if (!items?.length) {
    return <p className="text-sm text-slate-500">No items detected.</p>;
  }

  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item} className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
          {item}
        </li>
      ))}
    </ul>
  );
}

export default App;
