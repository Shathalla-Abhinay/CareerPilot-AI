# CareerPilot AI ✦

An AI-powered career assistant for students and early-career developers. Upload a PDF/DOCX resume or paste resume text, compare it with a target job description, identify skill gaps, practise interview questions, and track applications.

## Features
- PDF and DOCX resume upload with automatic text extraction
- Manual resume-text entry remains available
- Uploaded files are processed in memory and are not saved to the server
- Resume-to-job matching and estimated skill alignment score
- Skill-gap analysis, missing keywords and practical resume suggestions
- Role-relevant interview practice questions and next-step recommendations
- Job application tracker with status updates and deletion
- Optional Google Gemini integration with a local rules-based fallback
- Responsive frontend and Express REST API
- Security headers, API rate limiting, request/file-size limits and input validation

## Tech stack
HTML, CSS, Vanilla JavaScript, Node.js, Express, Multer, pdf-parse, Mammoth, optional Gemini API, JSON-file storage, Node.js test runner.

## Requirements
- Node.js 18 or later
- npm

## Run locally
```bash
git clone https://github.com/Shathalla-Abhinay/CareerPilot-AI.git
cd CareerPilot-AI
npm install
```

Copy .env.example to .env. The app works without a Gemini key. To enable Gemini, add your key and port:
```env
GEMINI_API_KEY=your_key_here
PORT=3000
```

Start the app:
```bash
npm start
```
Open http://localhost:3000. During development use npm run dev. Run automated tests with npm test.

## Resume upload notes
- Supported formats: PDF and DOCX
- Maximum upload size: 5 MB
- Text is extracted in memory and returned to the browser for review; the original file is not written to disk.
- Scanned/image-only PDFs may not contain selectable text. Run OCR separately or paste the text manually.
- Always review extracted text for formatting errors before analysing.

## API
| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/health | Health and AI configuration |
| POST | /api/resume/parse | Extract text from PDF/DOCX (multipart field: resume) |
| POST | /api/analyze | Analyze resume against job description |
| GET | /api/applications | List tracked applications |
| POST | /api/applications | Add an application |
| PATCH | /api/applications/:id | Update status or notes |
| DELETE | /api/applications/:id | Delete an application |

## Project structure
- public/ — frontend HTML, CSS and JavaScript
- src/ — analysis engine and Gemini integration
- test/ — automated tests
- data/ — runtime application data (created locally)
- server.js — Express API, resume parser endpoint and static server

## Privacy and limitations
The local matcher uses keyword matching. Its score is an estimate, not an ATS certification, hiring prediction, or guarantee of employment. Review results and only claim skills you genuinely have.

Resume and job-description text are not saved by the tracker API. If Gemini is enabled, text is sent to Google's Gemini API. Application records are stored locally in data/applications.json. This starter project has no authentication and is intended for local demos/portfolio use, not multi-user production. Do not commit .env, API keys, personal resumes, or private application notes.

## Next improvements
- Database-backed storage and authentication
- Application analytics and CSV export
- Interview-session history and deployment pipeline
- OCR for scanned/image-only resumes

Built as an original full-stack learning and portfolio project.
