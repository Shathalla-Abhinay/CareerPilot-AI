const test = require("node:test");
const assert = require("node:assert/strict");
const { analyzeWithRules, normalizeAnalysis, findSkills } = require("../src/analyzer");
test("findSkills detects known skills without matching partial words", () => {
  assert.deepEqual(findSkills("I use JavaScript, React and Node.js"), ["javascript", "react", "node.js"]);
  assert.deepEqual(findSkills("I like reacting to things"), []);
});
test("analysis calculates a match score and reports missing skills", () => {
  const result = analyzeWithRules("Built a project using JavaScript, React and HTML. Added a GitHub portfolio.", "We need React, JavaScript, Node.js, SQL and GitHub.");
  assert.equal(result.score, 60);
  assert.deepEqual(result.matchedSkills, ["javascript", "react", "github"]);
  assert.deepEqual(result.missingSkills, ["node.js", "sql"]);
});
test("normalizer clamps score and filters malformed arrays", () => {
  const result = normalizeAnalysis({ score: 140, matchedSkills: ["React", 4], questions: "not an array" });
  assert.equal(result.score, 100);
  assert.deepEqual(result.matchedSkills, ["React"]);
  assert.deepEqual(result.questions, []);
});
