const SKILLS = [
  "javascript", "typescript", "python", "java", "c++", "c#", "html", "css",
  "react", "next.js", "node.js", "express", "angular", "vue", "sql", "mysql",
  "postgresql", "mongodb", "redis", "rest api", "graphql", "git", "github",
  "docker", "kubernetes", "aws", "azure", "gcp", "linux", "figma", "tailwind",
  "bootstrap", "machine learning", "deep learning", "artificial intelligence",
  "generative ai", "llm", "prompt engineering", "pandas", "numpy", "fastapi",
  "flask", "spring boot", "testing", "jest", "agile", "communication",
  "problem solving", "data structures", "algorithms"
];
function escapeRegExp(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function findSkills(text) {
  const lower = text.toLowerCase();
  return SKILLS.filter(skill => new RegExp(`(^|[^a-z0-9+#])${escapeRegExp(skill)}($|[^a-z0-9+#])`, "i").test(lower));
}
function analyzeWithRules(resume, jobDescription) {
  const resumeSkills = findSkills(resume), requiredSkills = findSkills(jobDescription);
  const matchedSkills = requiredSkills.filter(s => resumeSkills.includes(s));
  const missingSkills = requiredSkills.filter(s => !resumeSkills.includes(s));
  const score = requiredSkills.length ? Math.round(matchedSkills.length / requiredSkills.length * 100) : 0;
  const suggestions = [];
  if (!/project/i.test(resume)) suggestions.push("Add 1–2 relevant projects and explain your personal contribution.");
  if (!/github|portfolio/i.test(resume)) suggestions.push("Add a GitHub or portfolio link with working project demos.");
  if (!/\b(result|improved|built|developed|created|reduced|increased)\b/i.test(resume)) suggestions.push("Rewrite experience bullets to start with action verbs and show measurable results.");
  if (missingSkills.length) suggestions.push(`Build a small project that demonstrates: ${missingSkills.slice(0, 4).join(", ")}.`);
  if (!suggestions.length) suggestions.push("Tailor your project descriptions to the exact responsibilities in this job description.");
  const level = score >= 75 ? "Strong match" : score >= 45 ? "Developing match" : "Early match";
  return {
    score, level, matchedSkills, missingSkills, suggestions,
    summary: `Your resume shows ${matchedSkills.length} of ${requiredSkills.length} skills detected in the job description. This is a keyword-based estimate, not a hiring decision. Review the missing skills and make sure your resume proves the skills you genuinely have.`,
    questions: [
      "Walk me through a project where you used the most relevant skills for this role.",
      `How would you use ${matchedSkills[0] || "your strongest technical skill"} to solve a real user problem?`,
      "Describe a technical problem you struggled with and how you debugged it.",
      "How do you make an application reliable, secure and easy to maintain?",
      "What would you learn first if you joined this team?"
    ],
    nextSteps: [
      "Prioritize the missing skills that appear repeatedly in the job description.",
      "Add evidence: project links, features you built, and outcomes you can explain.",
      "Practice explaining one project from architecture to testing and deployment."
    ]
  };
}
function normalizeAnalysis(data) {
  const safeArray = value => Array.isArray(value) ? value.filter(x => typeof x === "string").slice(0, 12) : [];
  const score = Math.max(0, Math.min(100, Number(data.score) || 0));
  return {
    score, level: String(data.level || (score >= 75 ? "Strong match" : score >= 45 ? "Developing match" : "Early match")).slice(0, 60),
    summary: String(data.summary || "Analysis complete.").slice(0, 1200),
    matchedSkills: safeArray(data.matchedSkills), missingSkills: safeArray(data.missingSkills),
    suggestions: safeArray(data.suggestions), questions: safeArray(data.questions), nextSteps: safeArray(data.nextSteps)
  };
}
module.exports = { analyzeWithRules, normalizeAnalysis, findSkills };
