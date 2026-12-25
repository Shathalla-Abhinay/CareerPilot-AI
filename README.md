# CareerPilot AI ✦

An AI-powered career assistant with separate user accounts. Each person creates a username and password and gets a private job application tracker.

## Features
- User registration and login (username or email)
- Passwords stored as bcrypt hashes, never as plain text
- Server-side sessions with HTTP-only, SameSite cookies and session regeneration on login
- Rate-limited login and registration endpoints
- Private application tracker: every list, update and delete is scoped to the signed-in user on the server
- PDF/DOCX resume upload with automatic text extraction (5 MB limit; processed in memory)
- Resume-to-job matching, skill-gap analysis and interview questions
- Optional Google Gemini integration with local rules-based resume-analysis fallback
- ROCKY multilingual AI career assistant (English, Telugu, Hindi, Tamil, Kannada, Malayalam, Marathi, Bengali and Urdu)
- ROCKY can explain career paths, skill gaps, resumes, projects and interview preparation in the selected language
- Responsive cinematic dashboard with a floating ROCKY chat panel
- Responsive login screen and career dashboard

## Tech stack
HTML, CSS, Vanilla JavaScript, Node.js, Express, express-session, connect-session-file-store, bcryptjs, Multer, pdf-parse, Mammoth, optional Gemini API and JSON-file storage.

## Requirements
Node.js 18 or later and npm.

## Run locally
```bash
git clone https://github.com/Shathalla-Abhinay/CareerPilot-AI.git
cd CareerPilot-AI
npm install
```
Create a `.env` file (copy `.env.example`) and set a long random session secret:
```env
PORT=3000
SESSION_SECRET=replace_with_a_long_random_secret
GEMINI_API_KEY=your_key_here
```
The Gemini key enables live resume analysis and ROCKY's multilingual AI replies. Without it, resume matching still works with local rules, but ROCKY chat returns setup instructions. Get a key from Google AI Studio: https://aistudio.google.com/app/apikey. For local development, the app has a development-only fallback session secret; always set your own secret for deployment.
```bash
npm start
```
Open http://localhost:3000. Run automated tests with `npm test`.

## Accounts and privacy
- Choose **Create an account** on the first screen. Usernames must be 3–30 letters, numbers or underscores; passwords must be at least 8 characters.
- Each account's applications are filtered by its authenticated user ID in the backend. Changing an ID in a browser request cannot access another user's tracker.
- Passwords are hashed with bcrypt (12 rounds). Session cookies are HTTP-only and SameSite=Strict; secure cookies are enabled when `NODE_ENV=production`.
- User records are stored in `data/users.json`; applications are stored in `data/applications.json`; session files are stored under `data/sessions/`. These are runtime files and must not be committed.
- Resume files are parsed in memory and are not stored. If Gemini is enabled, resume and job-description text is sent to Google's Gemini API.
- Use HTTPS, a strong unique `SESSION_SECRET`, persistent private storage and a production database before hosting this for real users. The JSON storage and file-based sessions are suitable for a learning/demo deployment, not a high-scale production service.
- This starter does not include email verification or password reset. Do not reuse passwords from other services.

## API
| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/auth/register | Create an account |
| POST | /api/auth/login | Log in |
| GET | /api/auth/me | Get current account |
| POST | /api/auth/logout | Log out |
| GET | /api/health | Health check |
| POST | /api/resume/parse | Extract PDF/DOCX text (login required) |
| POST | /api/analyze | Analyse resume against job description (login required) |
| POST | /api/rocky/chat | Ask ROCKY a question in a supported language (login required; Gemini API key required) |
| GET/POST | /api/applications | List/add own applications (login required) |
| PATCH/DELETE | /api/applications/:id | Update/delete own application (login required) |

## Project structure
- `public/` — frontend
- `src/` — analysis engine and Gemini integration
- `test/` — automated tests
- `data/` — local runtime account, session and application data (do not commit)
- `server.js` — Express API, authentication, authorization and resume parser

The matcher score is an estimate, not an ATS certification or guarantee of employment.
