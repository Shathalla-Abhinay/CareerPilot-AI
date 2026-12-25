require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");
const path = require("path");
const fs = require("fs");
const { analyzeWithRules, normalizeAnalysis } = require("./src/analyzer");
const { askGemini } = require("./src/gemini");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const dir = path.join(__dirname, "data");
const file = path.join(dir, "applications.json");
const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const MAX_RESUME_CHARS = 30000;

fs.mkdirSync(dir, { recursive: true });
if (!fs.existsSync(file)) fs.writeFileSync(file, "[]");
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));
app.use("/api/", rateLimit({ windowMs: 60000, limit: 40, standardHeaders: true, legacyHeaders: false }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESUME_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (ext === ".pdf" || ext === ".docx") return cb(null, true);
    cb(new Error("Please upload a PDF or DOCX file."));
  }
});
const read = () => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return []; } };
const write = (rows) => fs.writeFileSync(file, JSON.stringify(rows, null, 2));
const clean = (value, max = 12000) => typeof value === "string" ? value.trim().slice(0, max) : "";

app.get("/api/health", (_req, res) => res.json({
  status: "ok", service: "CareerPilot AI", aiEnabled: Boolean(process.env.GEMINI_API_KEY)
}));

// Uploaded files are parsed in memory and are never written to disk.
app.post("/api/resume/parse", (req, res) => {
  upload.single("resume")(req, res, async (uploadError) => {
    if (uploadError) {
      const message = uploadError.code === "LIMIT_FILE_SIZE"
        ? "File is too large. Maximum size is 5 MB."
        : uploadError.message || "Could not upload this file.";
      return res.status(400).json({ error: message });
    }
    if (!req.file) return res.status(400).json({ error: "Choose a PDF or DOCX resume first." });
    try {
      const ext = path.extname(req.file.originalname).toLowerCase();
      let extracted = "";
      if (ext === ".pdf") {
        if (req.file.buffer.subarray(0, 5).toString() !== "%PDF-") {
          return res.status(400).json({ error: "This file does not look like a valid PDF." });
        }
        const parsed = await pdfParse(req.file.buffer);
        extracted = parsed.text || "";
      } else {
        if (req.file.buffer.subarray(0, 2).toString() !== "PK") {
          return res.status(400).json({ error: "This file does not look like a valid DOCX document." });
        }
        const parsed = await mammoth.extractRawText({ buffer: req.file.buffer });
        extracted = parsed.value || "";
      }
      extracted = extracted.replace(/\u0000/g, "").trim().slice(0, MAX_RESUME_CHARS);
      if (extracted.length < 40) {
        return res.status(422).json({
          error: "We could not find enough selectable text. Scanned/image PDFs may need OCR, or paste the text manually."
        });
      }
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
  if (resume.length < 40 || jobDescription.length < 40) {
    return res.status(400).json({ error: "Please enter at least 40 characters for both fields." });
  }
  try {
    let result;
    let source = "Built-in analysis engine";
    if (process.env.GEMINI_API_KEY) {
      try {
        result = await askGemini(resume, jobDescription);
        source = "Gemini AI";
      } catch (error) {
        console.error("Gemini fallback:", error.message);
        result = analyzeWithRules(resume, jobDescription);
        source = "Built-in analysis engine (AI fallback)";
      }
    } else result = analyzeWithRules(resume, jobDescription);
    res.json({ ...normalizeAnalysis(result), source });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not analyze these details." });
  }
});

app.get("/api/applications", (_req, res) =>
  res.json(read().sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
);
app.post("/api/applications", (req, res) => {
  const company = clean(req.body.company, 100);
  const role = clean(req.body.role, 100);
  const status = clean(req.body.status, 30) || "Applied";
  const notes = clean(req.body.notes, 1000);
  const allowed = ["Interested", "Applied", "Assessment", "Interview", "Offer", "Rejected"];
  if (!company || !role) return res.status(400).json({ error: "Company and role are required." });
  if (!allowed.includes(status)) return res.status(400).json({ error: "Invalid status." });
  const rows = read();
  const item = { id: require("crypto").randomUUID(), company, role, status, notes, createdAt: new Date().toISOString() };
  rows.push(item);
  write(rows);
  res.status(201).json(item);
});
app.patch("/api/applications/:id", (req, res) => {
  const rows = read();
  const item = rows.find((entry) => entry.id === req.params.id);
  const allowed = ["Interested", "Applied", "Assessment", "Interview", "Offer", "Rejected"];
  if (!item) return res.status(404).json({ error: "Application not found." });
  if (req.body.status && !allowed.includes(req.body.status)) return res.status(400).json({ error: "Invalid status." });
  if (req.body.status) item.status = req.body.status;
  if (req.body.notes !== undefined) item.notes = clean(req.body.notes, 1000);
  write(rows);
  res.json(item);
});
app.delete("/api/applications/:id", (req, res) => {
  const rows = read();
  const next = rows.filter((entry) => entry.id !== req.params.id);
  if (rows.length === next.length) return res.status(404).json({ error: "Application not found." });
  write(next);
  res.status(204).end();
});
app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: "Something went wrong. Please try again." });
});
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
if (require.main === module) app.listen(PORT, () =>
  console.log(`CareerPilot AI running at http://localhost:${PORT}`)
);
module.exports = app;
