require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");
const session = require("express-session");
const FileStore = require("session-file-store")(session);
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");
const { analyzeWithRules, normalizeAnalysis } = require("./src/analyzer");
const { askGemini, askRocky } = require("./src/gemini");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const dir = path.join(__dirname, "data");
const file = path.join(dir, "applications.json");
const usersFile = path.join(dir, "users.json");
const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const MAX_RESUME_CHARS = 30000;
const isProduction = process.env.NODE_ENV === "production";
const sessionSecret = process.env.SESSION_SECRET || (!isProduction ? "careerpilot-local-development-secret-change-me" : null);

if (!sessionSecret) throw new Error("SESSION_SECRET must be set in production.");
fs.mkdirSync(dir, { recursive: true });
if (!fs.existsSync(file)) fs.writeFileSync(file, "[]");
if (!fs.existsSync(usersFile)) fs.writeFileSync(usersFile, "[]");
fs.mkdirSync(path.join(dir, "sessions"), { recursive: true });

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));
app.use(session({
  name: "careerpilot.sid",
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  store: new FileStore({ path: path.join(dir, "sessions"), ttl: 86400, retries: 0 }),
  cookie: { httpOnly: true, sameSite: "strict", secure: isProduction, maxAge: 24 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, "public")));
app.use("/api/", rateLimit({ windowMs: 60000, limit: 60, standardHeaders: true, legacyHeaders: false }));
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { error: "Too many login attempts. Please try again in 15 minutes." } });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESUME_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (ext === ".pdf" || ext === ".docx") return cb(null, true);
    cb(new Error("Please upload a PDF or DOCX file."));
  }
});
const readJson = (target, fallback = []) => { try { return JSON.parse(fs.readFileSync(target, "utf8")); } catch { return fallback; } };
const readUsers = () => readJson(usersFile);
const readApplications = () => readJson(file);
const writeJson = (target, rows) => fs.writeFileSync(target, JSON.stringify(rows, null, 2), { mode: 0o600 });
const writeApplications = (rows) => writeJson(file, rows);
const clean = (value, max = 12000) => typeof value === "string" ? value.trim().slice(0, max) : "";
const publicUser = (user) => ({ id: user.id, username: user.username, email: user.email || "" });
const requireAuth = (req, res, next) => {
  if (!req.session.userId) return res.status(401).json({ error: "Please log in to continue." });
  next();
};

app.get("/api/health", (_req, res) => res.json({
  status: "ok", service: "CareerPilot AI", aiEnabled: Boolean(process.env.GEMINI_API_KEY)
}));

app.post("/api/auth/register", authLimiter, async (req, res, next) => {
  try {
    const username = clean(req.body.username, 30);
    const email = clean(req.body.email, 254).toLowerCase();
    const password = typeof req.body.password === "string" ? req.body.password : "";
    if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) return res.status(400).json({ error: "Username must be 3–30 characters and use only letters, numbers or underscores." });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email address or leave it blank." });
    if (password.length < 8 || password.length > 72) return res.status(400).json({ error: "Password must be between 8 and 72 characters." });
    const users = readUsers();
    if (users.some((u) => u.username.toLowerCase() === username.toLowerCase())) return res.status(409).json({ error: "That username is already taken. Choose another one." });
    if (email && users.some((u) => u.email && u.email.toLowerCase() === email)) return res.status(409).json({ error: "An account with that email already exists." });
    const user = { id: crypto.randomUUID(), username, email, passwordHash: await bcrypt.hash(password, 12), createdAt: new Date().toISOString() };
    users.push(user);
    writeJson(usersFile, users);
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      req.session.save((saveErr) => saveErr ? next(saveErr) : res.status(201).json({ user: publicUser(user) }));
    });
  } catch (error) { next(error); }
});

app.post("/api/auth/login", authLimiter, async (req, res, next) => {
  try {
    const loginId = clean(req.body.loginId, 254).toLowerCase();
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const user = readUsers().find((u) => u.username.toLowerCase() === loginId || (u.email && u.email.toLowerCase() === loginId));
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: "Invalid username/email or password." });
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      req.session.save((saveErr) => saveErr ? next(saveErr) : res.json({ user: publicUser(user) }));
    });
  } catch (error) { next(error); }
});

app.get("/api/auth/me", (req, res) => {
  if (!req.session.userId) return res.json({ user: null });
  const user = readUsers().find((u) => u.id === req.session.userId);
  if (!user) { req.session.destroy(() => {}); return res.json({ user: null }); }
  res.json({ user: publicUser(user) });
});
app.post("/api/auth/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ error: "Could not log out. Please try again." });
    res.clearCookie("careerpilot.sid", { httpOnly: true, sameSite: "strict", secure: isProduction });
    res.json({ success: true });
  });
});

app.use("/api", (req, res, next) => {
  if (["/health", "/auth/register", "/auth/login", "/auth/me", "/auth/logout"].includes(req.path)) return next();
  requireAuth(req, res, next);
});

// Resume files are parsed in memory and are never written to disk.
app.post("/api/resume/parse", (req, res) => {
  upload.single("resume")(req, res, async (uploadError) => {
    if (uploadError) {
      const message = uploadError.code === "LIMIT_FILE_SIZE" ? "File is too large. Maximum size is 5 MB." : uploadError.message || "Could not upload this file.";
      return res.status(400).json({ error: message });
    }
    if (!req.file) return res.status(400).json({ error: "Choose a PDF or DOCX resume first." });
    try {
      const ext = path.extname(req.file.originalname).toLowerCase();
      let extracted = "";
      if (ext === ".pdf") {
        if (req.file.buffer.subarray(0, 5).toString() !== "%PDF-") return res.status(400).json({ error: "This file does not look like a valid PDF." });
        extracted = (await pdfParse(req.file.buffer)).text || "";
      } else {
        if (req.file.buffer.subarray(0, 2).toString() !== "PK") return res.status(400).json({ error: "This file does not look like a valid DOCX document." });
        extracted = (await mammoth.extractRawText({ buffer: req.file.buffer })).value || "";
      }
      extracted = extracted.replace(/\u0000/g, "").trim().slice(0, MAX_RESUME_CHARS);
      if (extracted.length < 40) return res.status(422).json({ error: "We could not find enough selectable text. Scanned/image PDFs may need OCR, or paste the text manually." });
      res.json({ text: extracted, characters: extracted.length, filename: req.file.originalname });
    } catch (error) {
      console.error("Resume parsing failed:", error.message);
      res.status(422).json({ error: "Could not read this document. Try another PDF/DOCX or paste your resume text." });
    }
  });
});

app.post("/api/analyze", async (req, res) => {
  const resume = clean(req.body.resume);
  const jobDescription = clean(req.body.jobDescription);
  if (resume.length < 40 || jobDescription.length < 40) return res.status(400).json({ error: "Please enter at least 40 characters for both fields." });
  try {
    let result, source = "Built-in analysis engine";
    if (process.env.GEMINI_API_KEY) {
      try { result = await askGemini(resume, jobDescription); source = "Gemini AI"; }
      catch (error) { console.error("Gemini fallback:", error.message); result = analyzeWithRules(resume, jobDescription); source = "Built-in analysis engine (AI fallback)"; }
    } else result = analyzeWithRules(resume, jobDescription);
    res.json({ ...normalizeAnalysis(result), source });
  } catch (error) { console.error(error); res.status(500).json({ error: "Could not analyze these details." }); }
});


const rockyLimiter = rateLimit({ windowMs: 60 * 1000, limit: 12, standardHeaders: true, legacyHeaders: false, message: { error: "ROCKY is taking a short break. Please try again in a minute." } });
app.post("/api/rocky/chat", rockyLimiter, async (req, res) => {
  const question = clean(req.body.question, 1500);
  const language = clean(req.body.language, 20);
  const context = clean(req.body.context, 5000);
  const supportedLanguages = ["English", "Telugu", "Hindi", "Tamil", "Kannada", "Malayalam", "Marathi", "Bengali", "Urdu"];
  if (question.length < 2) return res.status(400).json({ error: "Please enter a question for ROCKY." });
  if (!supportedLanguages.includes(language)) return res.status(400).json({ error: "Please choose a supported chat language." });
  if (!process.env.GEMINI_API_KEY) {
    const fallback = {
      English: "ROCKY needs a Gemini API key to answer your question. Add GEMINI_API_KEY to your local .env file, restart CareerPilot AI, and try again. You can still explore Resume Studio, Career Roadmap and Interview Lab.",
      Telugu: "మీ ప్రశ్నలకు సమాధానం ఇవ్వడానికి ROCKY కి Gemini API key అవసరం. మీ .env ఫైల్‌లో GEMINI_API_KEY జోడించి, CareerPilot AI ని మళ్లీ ప్రారంభించండి.",
      Hindi: "आपके सवालों का जवाब देने के लिए ROCKY को Gemini API key चाहिए। अपनी .env फ़ाइल में GEMINI_API_KEY जोड़ें और CareerPilot AI को फिर से शुरू करें।",
      Tamil: "உங்கள் கேள்விகளுக்கு பதிலளிக்க ROCKY-க்கு Gemini API key தேவை. உங்கள் .env கோப்பில் GEMINI_API_KEY சேர்த்து CareerPilot AI-ஐ மீண்டும் தொடங்கவும்.",
      Kannada: "ನಿಮ್ಮ ಪ್ರಶ್ನೆಗಳಿಗೆ ಉತ್ತರಿಸಲು ROCKYಗೆ Gemini API key ಅಗತ್ಯವಿದೆ. ನಿಮ್ಮ .env ಕಡತದಲ್ಲಿ GEMINI_API_KEY ಸೇರಿಸಿ CareerPilot AI ಅನ್ನು ಮರುಪ್ರಾರಂಭಿಸಿ.",
      Malayalam: "നിങ്ങളുടെ ചോദ്യങ്ങൾക്ക് മറുപടി നൽകാൻ ROCKY-ക്ക് Gemini API key ആവശ്യമാണ്. .env ഫയലിൽ GEMINI_API_KEY ചേർത്ത് CareerPilot AI വീണ്ടും ആരംഭിക്കുക.",
      Marathi: "तुमच्या प्रश्नांची उत्तरे देण्यासाठी ROCKY ला Gemini API key आवश्यक आहे. .env फाइलमध्ये GEMINI_API_KEY जोडा आणि CareerPilot AI पुन्हा सुरू करा.",
      Bengali: "আপনার প্রশ্নের উত্তর দিতে ROCKY-এর Gemini API key দরকার। .env ফাইলে GEMINI_API_KEY যোগ করে CareerPilot AI আবার চালু করুন।",
      Urdu: "آپ کے سوالات کے جواب دینے کے لیے ROCKY کو Gemini API key درکار ہے۔ اپنی .env فائل میں GEMINI_API_KEY شامل کریں اور CareerPilot AI دوبارہ شروع کریں।"
    };
    return res.status(503).json({ error: fallback[language] });
  }
  try {
    const answer = await askRocky(question, language, context);
    res.json({ answer, language, assistant: "ROCKY" });
  } catch (error) {
    console.error("ROCKY chat failed:", error.message);
    res.status(502).json({ error: "ROCKY could not respond just now. Please try again." });
  }
});

// Every tracker query is scoped to the authenticated account on the server.
app.get("/api/applications", (req, res) => res.json(
  readApplications().filter((item) => item.userId === req.session.userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
));
app.post("/api/applications", (req, res) => {
  const company = clean(req.body.company, 100), role = clean(req.body.role, 100);
  const status = clean(req.body.status, 30) || "Applied", notes = clean(req.body.notes, 1000);
  const allowed = ["Interested", "Applied", "Assessment", "Interview", "Offer", "Rejected"];
  if (!company || !role) return res.status(400).json({ error: "Company and role are required." });
  if (!allowed.includes(status)) return res.status(400).json({ error: "Invalid status." });
  const rows = readApplications();
  const item = { id: crypto.randomUUID(), userId: req.session.userId, company, role, status, notes, createdAt: new Date().toISOString() };
  rows.push(item); writeApplications(rows);
  res.status(201).json({ id: item.id, company, role, status, notes, createdAt: item.createdAt });
});
app.patch("/api/applications/:id", (req, res) => {
  const rows = readApplications();
  const item = rows.find((entry) => entry.id === req.params.id && entry.userId === req.session.userId);
  const allowed = ["Interested", "Applied", "Assessment", "Interview", "Offer", "Rejected"];
  if (!item) return res.status(404).json({ error: "Application not found." });
  if (req.body.status && !allowed.includes(req.body.status)) return res.status(400).json({ error: "Invalid status." });
  if (req.body.status) item.status = req.body.status;
  if (req.body.notes !== undefined) item.notes = clean(req.body.notes, 1000);
  writeApplications(rows);
  res.json({ id: item.id, company: item.company, role: item.role, status: item.status, notes: item.notes, createdAt: item.createdAt });
});
app.delete("/api/applications/:id", (req, res) => {
  const rows = readApplications();
  const item = rows.find((entry) => entry.id === req.params.id && entry.userId === req.session.userId);
  if (!item) return res.status(404).json({ error: "Application not found." });
  writeApplications(rows.filter((entry) => !(entry.id === req.params.id && entry.userId === req.session.userId)));
  res.status(204).end();
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: "Something went wrong. Please try again." });
});
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
if (require.main === module) app.listen(PORT, () => console.log(`CareerPilot AI running at http://localhost:${PORT}`));
module.exports = app;