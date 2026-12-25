# CareerPilot AI ✦

An AI-powered career assistant for students and early-career developers.

CareerPilot compares resume text with a target job description, highlights skill matches and gaps, suggests resume improvements, generates interview practice questions, and tracks job applications.

## Features
- Resume-to-job matching and estimated skill alignment score
- Skill-gap analysis and practical resume suggestions
- Role-relevant interview practice questions
- Job application tracker with status updates and deletion
- Optional Google Gemini integration with a local rules-based fallback
- Responsive frontend and Express REST API
- Basic security headers, request-size limits, validation, and rate limiting

## Tech stack
HTML, CSS, Vanilla JavaScript, Node.js, Express, optional Gemini API, JSON-file storage, Node.js test runner.

## Run locally
Requires Node.js 18 or later.

```bash
npm install
```

Copy `.env.example` to `.env`. The app works without a Gemini key. To enable Gemini, add `GEMINI_API_KEY=your_key_here` to `.env`.

```bash
npm start
```

Open http://localhost:3000. Run tests with `npm test`.

## API
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Health and AI configuration |
| POST | `/api/analyze` | Analyze resume against job description |
| GET | `/api/applications` | List tracked applications |
| POST | `/api/applications` | Add an application |
| PATCH | `/api/applications/:id` | Update status or notes |
| DELETE | `/api/applications/:id` | Delete an application |

## Project structure
- `public/` — frontend HTML, CSS and JavaScript
- `src/` — analysis engine and Gemini integration
- `test/` — automated tests
- `data/` — runtime application data (created locally)
- `server.js` — Express API and static server

## Important notes
The local matcher uses keyword matching. Its score is an estimate, not an ATS certification, hiring prediction, or guarantee of employment. Review results and only claim skills you genuinely have.

Resume and job-description text are not saved by the tracker API. If Gemini is enabled, text is sent to Google's Gemini API. Application records are stored locally in `data/applications.json`. This starter project has no authentication and is intended for local demos/portfolio use, not multi-user production.

Never commit `.env`, API keys, personal resumes, or private application notes.

## Future improvements
- PDF/DOCX resume upload and parsing
- Database-backed storage and authentication
- Application analytics and CSV export
- Interview-session history and deployment pipeline

Built as an original full-stack learning and portfolio project.
