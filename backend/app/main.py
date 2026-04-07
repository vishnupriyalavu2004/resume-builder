import io
import os
import re
from collections import Counter
from typing import Literal

from docx import Document
from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from openai import OpenAI
from pydantic import BaseModel, Field
from PyPDF2 import PdfReader
from dotenv import load_dotenv


load_dotenv()


class ImprovementItem(BaseModel):
    area: str
    suggestion: str
    example: str


class AnalysisResponse(BaseModel):
    score: int = Field(ge=0, le=100)
    summary: str
    matched_keywords: list[str]
    missing_keywords: list[str]
    missing_skills: list[str]
    weak_sections: list[str]
    suggested_improvements: list[ImprovementItem]
    ats_optimization_tips: list[str]
    gap_highlights: list[str]
    prompt_used: str
    mode: Literal["gpt", "heuristic"]


SAMPLE_ROLES = [
    "Frontend Developer",
    "Backend Engineer",
    "Full Stack Developer",
    "Data Analyst",
    "Product Manager",
    "DevOps Engineer",
]

STOPWORDS = {
    "a",
    "an",
    "and",
    "are",
    "as",
    "at",
    "be",
    "by",
    "for",
    "from",
    "in",
    "is",
    "it",
    "of",
    "on",
    "or",
    "that",
    "the",
    "to",
    "with",
    "will",
    "have",
    "has",
    "had",
    "need",
    "needs",
    "must",
    "should",
    "ideal",
    "preferred",
    "required",
    "requirements",
    "qualification",
    "qualifications",
    "candidate",
    "candidates",
    "role",
    "team",
    "years",
    "year",
    "work",
    "working",
    "experience",
    "responsibilities",
    "responsibility",
    "ability",
    "strong",
    "plus",
    "using",
    "your",
    "you",
    "this",
    "our",
    "we",
}


app = FastAPI(title="Resume Analyzer API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    return {"status": "ok"}


@app.get("/api/sample-roles")
def sample_roles():
    return {"roles": SAMPLE_ROLES}


@app.post("/api/analyze", response_model=AnalysisResponse)
async def analyze_resume(
    resume: UploadFile = File(...),
    job_description: str = Form(...),
    role_title: str = Form(default=""),
    openai_api_key: str | None = Header(default=None, alias="X-OpenAI-API-Key"),
):
    if resume.content_type not in {
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/msword",
    } and not resume.filename.lower().endswith((".pdf", ".docx")):
        raise HTTPException(status_code=400, detail="Please upload a PDF or DOCX resume.")

    resume_bytes = await resume.read()
    resume_text = extract_resume_text(resume.filename, resume_bytes)

    if not resume_text.strip():
        raise HTTPException(status_code=400, detail="Could not extract text from the uploaded resume.")

    prompt = build_analysis_prompt(resume_text=resume_text, job_description=job_description, role_title=role_title)

    api_key = (openai_api_key or "").strip() or os.getenv("OPENAI_API_KEY")
    if api_key:
        try:
            return analyze_with_gpt(api_key, prompt)
        except Exception:
            # Fall back to heuristic analysis so the prototype still works locally.
            pass

    heuristic_result = heuristic_analysis(resume_text, job_description, role_title)
    heuristic_result["prompt_used"] = prompt
    heuristic_result["mode"] = "heuristic"
    return heuristic_result


def extract_resume_text(filename: str, file_bytes: bytes) -> str:
    if filename.lower().endswith(".pdf"):
        reader = PdfReader(io.BytesIO(file_bytes))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n".join(pages)

    if filename.lower().endswith(".docx"):
        document = Document(io.BytesIO(file_bytes))
        paragraphs = [paragraph.text for paragraph in document.paragraphs]
        return "\n".join(paragraphs)

    raise HTTPException(status_code=400, detail="Unsupported file type.")


def build_analysis_prompt(resume_text: str, job_description: str, role_title: str) -> str:
    role_context = role_title.strip() or "Not specified"
    return f"""
You are an expert resume reviewer and ATS optimization coach.

Analyze the candidate resume against the job description and return structured feedback.

Instructions:
1. Compare the resume to the job description for skills, keywords, scope, tools, achievements, and ATS alignment.
2. Give a realistic score out of 100.
3. Identify matched keywords, missing keywords, missing skills, weak resume sections, improvement suggestions, ATS tips, and key gaps.
4. Keep feedback actionable, specific, and concise.
5. Do not invent experience that is not present in the resume.

Role title: {role_context}

Resume:
\"\"\"
{resume_text}
\"\"\"

Job Description:
\"\"\"
{job_description}
\"\"\"
""".strip()


def analyze_with_gpt(api_key: str, prompt: str) -> AnalysisResponse:
    client = OpenAI(api_key=api_key)
    response = client.responses.parse(
        model=os.getenv("OPENAI_MODEL", "gpt-4.1-mini"),
        input=[
            {
                "role": "system",
                "content": "Return resume analysis in the provided schema and stay grounded in the supplied text only.",
            },
            {"role": "user", "content": prompt},
        ],
        text_format=AnalysisResponse,
    )
    parsed = response.output_parsed
    parsed.prompt_used = prompt
    parsed.mode = "gpt"
    return parsed


def heuristic_analysis(resume_text: str, job_description: str, role_title: str) -> dict:
    resume_keywords = keyword_set(resume_text)
    job_keywords = keyword_set(job_description)

    matched = sorted(job_keywords & resume_keywords)
    missing = sorted(job_keywords - resume_keywords)
    score = max(35, min(95, int((len(matched) / max(len(job_keywords), 1)) * 100)))

    weak_sections = infer_weak_sections(resume_text)
    top_missing = missing[:12]
    top_matched = matched[:12]

    improvements = [
        {
            "area": "Keyword alignment",
            "suggestion": "Mirror the job description's most relevant technical terms and responsibilities in your summary and experience bullets.",
            "example": f"Add bullets that naturally mention: {', '.join(top_missing[:4]) or 'core tools and responsibilities from the job description'}.",
        },
        {
            "area": "Impact statements",
            "suggestion": "Rewrite weak bullets to show measurable outcomes, ownership, and tools used.",
            "example": "Use a format like: Built X using Y, which improved Z by N%.",
        },
        {
            "area": "ATS optimization",
            "suggestion": "Group technical skills into a dedicated section and reuse exact role terminology where accurate.",
            "example": f"Create a Skills section that includes matched terms such as {', '.join(top_matched[:5]) or 'relevant tools and frameworks'}.",
        },
    ]

    gap_highlights = [
        f"The resume matches {len(matched)} of the key extracted job keywords and misses {len(missing)}.",
        f"The current estimated alignment score is {score}/100 for the {role_title or 'target role'}.",
    ]

    if weak_sections:
        gap_highlights.append(f"Weak or underdeveloped sections detected: {', '.join(weak_sections)}.")
    if top_missing:
        gap_highlights.append(f"Important missing terms include: {', '.join(top_missing[:6])}.")

    return {
        "score": score,
        "summary": (
            "This heuristic review highlights how closely the resume language matches the target role. "
            "Add missing keywords only when they reflect real experience, and strengthen results-focused bullets for better ATS and recruiter performance."
        ),
        "matched_keywords": top_matched,
        "missing_keywords": top_missing,
        "missing_skills": top_missing[:8],
        "weak_sections": weak_sections,
        "suggested_improvements": improvements,
        "ats_optimization_tips": [
            "Use a dedicated Skills section with exact, relevant keywords from the job description.",
            "Keep job titles, dates, and section headings standard for ATS parsing.",
            "Lead bullets with action verbs and include tools plus measurable outcomes.",
        ],
        "gap_highlights": gap_highlights,
    }


def keyword_set(text: str) -> set[str]:
    normalized = re.sub(r"[^a-zA-Z0-9+#./ ]", " ", text.lower())
    tokens = [token.strip(".,") for token in normalized.split()]
    filtered = [token for token in tokens if len(token) > 2 and token not in STOPWORDS]
    counts = Counter(filtered)
    return {token for token, count in counts.items() if count >= 1}


def infer_weak_sections(resume_text: str) -> list[str]:
    text = resume_text.lower()
    weak_sections = []

    if "summary" not in text and "profile" not in text:
        weak_sections.append("Professional summary")
    if "skills" not in text:
        weak_sections.append("Skills section")
    if "project" not in text and "experience" not in text:
        weak_sections.append("Projects or experience")
    if not re.search(r"\b\d+%|\b\d+\+|\b\d+\b", resume_text):
        weak_sections.append("Quantified achievements")

    return weak_sections[:4]
