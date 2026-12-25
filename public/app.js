const $ = (id) => document.getElementById(id);
$("year").textContent = new Date().getFullYear();
let activeUser = null, latestQuestions = [];
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const chips = (items, missing = false) => items?.length ? items.map((item) => `<span class="chip ${missing ? "missing" : ""}">${esc(item)}</span>`).join("") : `<span class="chip">${missing ? "No major gaps detected" : "No skills detected"}</span>`;
const list = (items) => `<ol class="result-list">${(items || []).map((item) => `<li>${esc(item)}</li>`).join("")}</ol>`;
let authMode = "login";
function showAuth(message = "") {
  $("authScreen").classList.remove("hidden"); $("appShell").classList.add("hidden");
  $("authError").textContent = message;
}
function showApp(user) {
  activeUser = user; $("authScreen").classList.add("hidden"); $("appShell").classList.remove("hidden");
  $("welcomeUser").textContent = user.username; $("userAvatar").textContent = user.username.slice(0,1).toUpperCase();
  $("profileAvatar").textContent = user.username.slice(0,1).toUpperCase(); $("profileUsername").textContent = user.username;
  $("profileEmail").textContent = user.email || "No email added"; navigate("overview");
  loadApplications().catch((error) => { $("applicationList").textContent = error.message; });
}
function navigate(view) {
  const target = $("view-" + view); if (!target) return;
  document.querySelectorAll(".page-view").forEach(page => page.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("active", item.dataset.view === view));
  target.classList.add("active"); target.classList.remove("entering"); void target.offsetWidth; target.classList.add("entering");
  const titles = {overview:"Overview",matcher:"AI Resume Studio",tracker:"Application Tracker",interview:"Interview Lab",profile:"My Profile"};
  $("pageTitle").textContent = titles[view] || "Workspace"; window.scrollTo({top:0,behavior:"smooth"});
}
document.addEventListener("click", event => {
  const nav = event.target.closest("[data-view]"); if (nav) { event.preventDefault(); navigate(nav.dataset.view); }
  const go = event.target.closest("[data-go]"); if (go) navigate(go.dataset.go);
});
function setAuthMode(mode) {
  authMode = mode;
  const registering = mode === "register";
  $("loginForm").classList.toggle("hidden", registering);
  $("registerForm").classList.toggle("hidden", !registering);
  $("authTitle").textContent = registering ? "Create your account." : "Welcome back.";
  $("authSubtitle").textContent = registering ? "Start your own private career workspace." : "Log in to continue your career journey.";
  $("authSwitch").innerHTML = registering ? 'Already have an account? <button type="button" id="showLogin">Log in</button>' : 'New here? <button type="button" id="showRegister">Create an account</button>';
  $("authError").textContent = "";
}
$("authSwitch").addEventListener("click", (event) => {
  if (event.target.id === "showRegister") setAuthMode("register");
  if (event.target.id === "showLogin") setAuthMode("login");
});
async function responseData(response) {
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) { showAuth("Your session has ended. Please log in again."); throw new Error(data.error || "Please log in."); }
  if (!response.ok) throw new Error(data.error || "The request failed. Please try again.");
  return data;
}
$("loginForm").addEventListener("submit", async (event) => {
  event.preventDefault(); $("loginButton").disabled = true; $("loginButton").textContent = "Logging in…"; $("authError").textContent = "";
  try {
    const data = await responseData(await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ loginId: $("loginId").value, password: $("loginPassword").value }) }));
    showApp(data.user);
  } catch (error) { $("authError").textContent = error.message; }
  finally { $("loginButton").disabled = false; $("loginButton").textContent = "Log in →"; }
});
$("registerForm").addEventListener("submit", async (event) => {
  event.preventDefault(); $("registerButton").disabled = true; $("registerButton").textContent = "Creating account…"; $("authError").textContent = "";
  try {
    const data = await responseData(await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: $("registerUsername").value, email: $("registerEmail").value, password: $("registerPassword").value }) }));
    showApp(data.user);
  } catch (error) { $("authError").textContent = error.message; }
  finally { $("registerButton").disabled = false; $("registerButton").textContent = "Create my account →"; }
});
$("logoutButton").addEventListener("click", async () => {
  try { await responseData(await fetch("/api/auth/logout", { method: "POST" })); }
  finally { $("loginPassword").value = ""; showAuth("You have been logged out."); }
});

// Resume documents are parsed in memory only.
$("uploadButton").addEventListener("click", async () => {
  const input = $("resumeFile"), status = $("uploadStatus"), button = $("uploadButton");
  $("analyzeError").textContent = "";
  if (!input.files?.length) { status.textContent = "Choose a PDF or DOCX file first."; status.className = "hint error"; return; }
  const selected = input.files[0];
  if (selected.size > 5 * 1024 * 1024) { status.textContent = "This file is larger than 5 MB."; status.className = "hint error"; return; }
  button.disabled = true; button.textContent = "Extracting…"; status.textContent = "Reading your resume securely…"; status.className = "hint";
  try {
    const form = new FormData(); form.append("resume", selected);
    const result = await responseData(await fetch("/api/resume/parse", { method: "POST", body: form }));
    $("resume").value = result.text;
    status.textContent = `✓ Extracted ${result.characters.toLocaleString()} characters from ${result.filename}. Review the text before analysing.`;
    status.className = "hint success";
  } catch (error) { status.textContent = error.message; status.className = "hint error"; }
  finally { button.disabled = false; button.textContent = "Extract text"; }
});
$("resumeFile").addEventListener("change", () => {
  const selected = $("resumeFile").files?.[0];
  if (selected) { $("uploadStatus").textContent = `${selected.name} selected · ${(selected.size / 1024 / 1024).toFixed(2)} MB`; $("uploadStatus").className = "hint"; }
});
$("analyzeForm").addEventListener("submit", async (event) => {
  event.preventDefault(); $("analyzeError").textContent = "";
  const button = $("analyzeButton"); button.disabled = true; button.textContent = "Analysing…";
  try {
    const result = await responseData(await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resume: $("resume").value, jobDescription: $("jobDescription").value }) }));
    latestQuestions = result.questions || []; renderInterviewQuestions();
    $("emptyState").classList.add("hidden"); $("results").classList.remove("hidden");
    $("results").innerHTML = `<small>YOUR MATCH REPORT · ${esc(result.source)}</small><h3>${esc(result.level)}</h3><div class="result-score">${Number(result.score) || 0}/100</div><p>${esc(result.summary)}</p>
      <div class="result-block"><h4>✓ Skills you can demonstrate</h4><div class="chips">${chips(result.matchedSkills)}</div></div>
      <div class="result-block"><h4>＋ Skills to strengthen</h4><div class="chips">${chips(result.missingSkills, true)}</div></div>
      <div class="result-block"><h4>✧ Resume improvement ideas</h4>${list(result.suggestions)}</div>
      <div class="result-block"><h4>↗ Your next steps</h4>${list(result.nextSteps)}</div>
      <div class="result-block"><h4>◎ Interview practice questions</h4>${list(result.questions)}</div><button class="button" type="button" id="openInterview">Open Interview Lab ↗</button>`;
    $("openInterview").addEventListener("click", () => navigate("interview"));
  } catch (error) { $("analyzeError").textContent = error.message; }
  finally { button.disabled = false; button.textContent = "Analyse my match ✦"; }
});
function renderInterviewQuestions() {
  if (!latestQuestions.length) return;
  $("interviewEmpty").classList.add("hidden"); $("interviewQuestions").classList.remove("hidden");
  $("interviewQuestions").innerHTML = latestQuestions.map((q,i) => `<article class="question-card"><small>QUESTION ${String(i+1).padStart(2,"0")}</small><h3>${esc(q)}</h3><p>Practice with a real example from your experience. Structure your answer using Situation, Task, Action and Result.</p></article>`).join("");
}
async function loadApplications() {
  const items = await responseData(await fetch("/api/applications"));
  const interviewCount = items.filter(item => item.status === "Interview").length, offerCount = items.filter(item => item.status === "Offer").length;
  $("appCount").textContent = items.length + " opportunities tracked"; $("totalCount").textContent = items.length;
  $("interviewCount").textContent = interviewCount; $("offerCount").textContent = offerCount;
  $("trackerTotal").textContent = items.length; $("trackerInterviews").textContent = interviewCount; $("trackerOffers").textContent = offerCount;
  if (!items.length) { $("applicationList").innerHTML = '<p class="empty">Your application journey starts with one entry.</p>'; return; }
  const statuses = ["Interested", "Applied", "Assessment", "Interview", "Offer", "Rejected"];
  $("applicationList").innerHTML = items.map((item) => `<article class="app-item"><div><b>${esc(item.role)} · ${esc(item.company)}</b><p>${esc(item.status)} ${item.notes ? "· " + esc(item.notes) : ""}</p></div>
    <div><select aria-label="Update status" data-status-id="${esc(item.id)}">${statuses.map((status) => `<option ${status === item.status ? "selected" : ""}>${status}</option>`).join("")}</select>
    <button class="delete-btn" data-delete-id="${esc(item.id)}" aria-label="Delete application">×</button></div></article>`).join("");
}
$("applicationForm").addEventListener("submit", async (event) => {
  event.preventDefault(); $("trackerError").textContent = "";
  try {
    await responseData(await fetch("/api/applications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ company: $("company").value, role: $("role").value, status: $("status").value, notes: $("notes").value }) }));
    event.target.reset(); await loadApplications();
  } catch (error) { $("trackerError").textContent = error.message; }
});
$("applicationList").addEventListener("change", async (event) => {
  const id = event.target.dataset.statusId; if (!id) return;
  try { await responseData(await fetch("/api/applications/" + encodeURIComponent(id), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: event.target.value }) })); await loadApplications(); }
  catch (error) { alert(error.message); }
});
$("applicationList").addEventListener("click", async (event) => {
  const id = event.target.dataset.deleteId; if (!id || !confirm("Delete this application?")) return;
  try { const response = await fetch("/api/applications/" + encodeURIComponent(id), { method: "DELETE" }); if (response.status === 401) { showAuth("Please log in again."); return; } if (!response.ok) throw new Error("Could not delete this application."); await loadApplications(); }
  catch (error) { alert(error.message); }
});
(async function init() {
  try { const data = await responseData(await fetch("/api/auth/me")); if (data.user) showApp(data.user); else showAuth(); }
  catch { showAuth("Please log in to continue."); }
})();