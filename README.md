# Prompt Engineering-Based Resume Analyzer and Feedback Using GPT

This is a full-stack prototype that lets users upload a PDF or DOCX resume, paste a job description, and receive structured feedback with score, missing skills, keyword gaps, ATS tips, and improvement suggestions.

## Stack

- Frontend: React + Vite + Tailwind CSS
- Backend: FastAPI
- File parsing: `PyPDF2`, `python-docx`
- AI integration: OpenAI Responses API with structured outputs

## Project Structure

```text
backend/
  app/main.py
  requirements.txt
frontend/
  src/App.jsx
  package.json
README.md
```

## Backend Setup

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload
```

Set `OPENAI_API_KEY` in `backend/.env` to enable GPT-powered analysis.

If the API key is missing or the API call fails, the app falls back to a local heuristic analyzer so the prototype still runs.

You can also skip `backend/.env` entirely and paste an OpenAI API key into the frontend UI at runtime. The frontend sends it as a request header for that session, which is useful for Git demos across multiple laptops.

## Frontend Setup

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

The frontend expects the backend at `http://127.0.0.1:8000` by default.

If you do not want to create any env file before demoing:

1. Start the backend as-is
2. Start the frontend
3. Paste your OpenAI API key into the app's `OpenAI API Key` field
4. Run the analysis

This avoids committing secrets to Git while still letting you use GPT on another machine.

## API

### `POST /api/analyze`

Multipart form fields:

- `resume`: PDF or DOCX file
- `job_description`: text
- `role_title`: optional text

### `GET /api/sample-roles`

Returns sample job roles for the dropdown.

## Prompt Design

The backend uses a prompt that asks GPT to:

- compare the resume against the job description
- assign a score out of 100
- identify matched and missing keywords
- identify missing skills and weak sections
- suggest improvements and ATS optimizations
- return structured JSON through a schema-backed response model

## Output

The frontend displays the results in cards and lets the user download the feedback as a PDF report.
