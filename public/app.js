const $ = (id) => document.getElementById(id);
$("year").textContent = new Date().getFullYear();
let activeUser = null, latestQuestions = [], latestAnalysis = null, latestResume = "", latestJobDescription = [];
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const chips = (items, missing = false) => items?.length ? items.map((item) => `<span class="chip ${missing ? "missing" : ""}">${esc(item)}</span>`).join("") : `<span class="chip">${missing ? "No major gaps detected" : "No skills detected"}</span>`;
const list = (items) => `<ol class="result-list">${(items || []).map((item) => `<li>${esc(item)}</li>`).join("")}</ol>`;

const roleLibrary = [
 {name:"Frontend Developer",terms:["html","css","javascript","react","typescript","ui","frontend"],learn:["HTML semantics and accessible forms","CSS layouts, Flexbox, Grid and responsive design","JavaScript ES6+, DOM, async/await and APIs","React components, hooks and routing","Git, testing and deployment"],project:"Build a responsive job-application dashboard with login, filters and API data.",practice:"Explain the event loop, closures, React state, component lifecycle and responsive design."},
 {name:"Backend Developer",terms:["node","express","java","spring","python","django","api","sql","mongodb","postgresql"],learn:["Choose one backend language and master its fundamentals","HTTP, REST APIs, validation and error handling","SQL, joins, indexes and database design","Authentication, sessions, security basics and testing","Deployment, logging and environment variables"],project:"Create a secure REST API for a student placement portal with authentication and CRUD.",practice:"Explain REST, authentication vs authorization, database indexes, HTTP status codes and error handling."},
 {name:"Full Stack Developer",terms:["html","css","javascript","react","node","express","java","spring","sql","mongodb","api"],learn:["HTML, CSS and JavaScript fundamentals","React or another frontend framework","Node/Express or Java/Spring backend","Database design and API integration","Authentication, Git, testing and deployment"],project:"Build and deploy a full-stack placement tracker with a dashboard and role-based access.",practice:"Explain how frontend, backend, APIs and database work together; discuss one end-to-end project."},
 {name:"Python Developer",terms:["python","django","flask","fastapi","sql","api","pandas","automation"],learn:["Python data types, functions, OOP and exceptions","File handling, modules, virtual environments and packages","REST APIs using Flask or FastAPI","SQL and data modelling","Unit testing, Git and deployment"],project:"Build a Python API that analyses a resume and returns structured skill insights.",practice:"Explain Python collections, decorators, generators, exception handling and API design."},
 {name:"Data Analyst",terms:["python","sql","excel","power bi","tableau","pandas","statistics","data"],learn:["Excel formulas, pivot tables and cleaning","SQL filtering, joins, grouping and subqueries","Statistics: averages, spread, correlation and sampling","Python with Pandas and visualisation","Power BI/Tableau dashboards and storytelling"],project:"Analyse a public placement or hiring dataset and publish a dashboard with clear findings.",practice:"Explain SQL joins, NULL values, KPIs, data cleaning and how you communicate insights."},
 {name:"QA / Test Engineer",terms:["testing","selenium","java","python","javascript","api","postman","automation"],learn:["Testing fundamentals and test-case design","SDLC, STLC, bug lifecycle and severity vs priority","SQL basics and API testing with Postman","Automation with Selenium or Playwright","Git, test reports and CI basics"],project:"Write test cases and automate a login plus application-submission flow for a demo website.",practice:"Explain smoke vs regression testing, test scenarios, bug reports and automation trade-offs."},
 {name:"Cloud / DevOps Engineer",terms:["linux","aws","azure","docker","kubernetes","jenkins","git","ci/cd","network"],learn:["Linux commands, processes, permissions and networking","Git and shell scripting","Docker images, containers and volumes","CI/CD pipeline concepts with GitHub Actions or Jenkins","Cloud fundamentals, monitoring and infrastructure basics"],project:"Containerise a small web app and create a CI pipeline that runs tests on each push.",practice:"Explain containers vs virtual machines, CI vs CD, DNS, ports and environment configuration."},
 {name:"Cybersecurity Analyst",terms:["linux","network","python","security","siem","wireshark","owasp","windows"],learn:["Networking: TCP/IP, DNS, HTTP, ports and subnetting","Linux and Windows fundamentals","Security principles, vulnerabilities and access control","Log analysis and SIEM fundamentals","Web security basics and incident-response workflow"],project:"Create a home lab to analyse sample logs and document defensive security findings.",practice:"Explain CIA triad, phishing indicators, least privilege, common web risks and incident triage."}
];
function buildRoadmap(resume, jobDescription, analysis) {
 const text = (resume + " " + jobDescription).toLowerCase();
 const ranked = roleLibrary.map(role => {
   const hits = role.terms.filter(term => text.includes(term)).length;
   const resumeHits = role.terms.filter(term => resume.toLowerCase().includes(term)).length;
   return {...role, hits, resumeHits, score: Math.round((resumeHits / role.terms.length) * 100)};
 }).sort((a,b) => b.hits-a.hits || b.resumeHits-a.resumeHits).slice(0,4);
 const target = ranked[0];
 const gaps = (analysis?.missingSkills || []).slice(0,8);
 const matched = (analysis?.matchedSkills || []).slice(0,8);
 const roleCards = ranked.map((role,index) => `<article class="role-card"><div class="role-top"><small>ROLE MATCH ${String(index+1).padStart(2,"0")}</small><span class="role-fit">${role.resumeHits} related skills found</span></div><h3>${esc(role.name)}</h3><p>${role.hits ? "Your resume and target description contain relevant skill signals for this role." : "This is an adjacent role worth exploring; compare its learning requirements with your interests."}</p><div class="role-skills"><b>Skills to build</b><div class="chips">${chips(role.learn.slice(0,3),true)}</div></div><button class="text-action role-guide-button" type="button" data-role-index="${index}">View learning guide ↗</button></article>`).join("");
 const steps = target.learn.map((item,i)=>`<label class="guide-step"><input type="checkbox" class="guide-check"><span><b>Step ${i+1}</b>${esc(item)}</span></label>`).join("");
 $("roadmapContent").innerHTML = `<div class="roadmap-summary panel"><div><small>YOUR TOP SUGGESTED DIRECTION</small><h2>${esc(target.name)}</h2><p>Based on the skills and keywords found in your resume and target job description. These are suggestions to explore, not a guarantee of job fit.</p><div class="chips">${chips(matched)}</div></div><div class="roadmap-callout"><small>FIRST PRIORITIES</small><h3>${gaps.length ? "Close these gaps next" : "Strengthen your evidence"}</h3><div class="chips">${chips(gaps,true)}</div></div></div><div class="roadmap-section-title"><small>EXPLORE YOUR OPTIONS</small><h2>Job roles that may suit you</h2><p>Compare these related paths and choose the one that matches your interests.</p></div><div class="role-grid">${roleCards}</div><div class="roadmap-section-title"><small>YOUR ACTION PLAN</small><h2>${esc(target.name)} learning guide</h2><p>Tick each step as you complete it. Start with fundamentals, then build proof through projects.</p></div><div class="guide-layout"><div class="panel guide-panel"><div class="guide-heading"><div><small>LEARNING CHECKLIST</small><h3>From beginner to interview-ready</h3></div><span id="guideProgress">0/${target.learn.length} complete</span></div><div id="guideSteps">${steps}</div><div class="guide-progress"><i id="guideProgressBar"></i></div></div><div class="panel guide-panel"><small>BUILD YOUR PROOF</small><h3>Practical portfolio project</h3><p>${esc(target.project)}</p><div class="guide-tip"><b>Interview preparation</b><p>${esc(target.practice)}</p></div><div class="guide-tip"><b>Resume improvement</b><p>For every project, add the problem, tools used, what you personally built, and measurable results. Never add skills or experience you do not actually have.</p></div></div></div>`;
 $("roadmapEmpty").classList.add("hidden"); $("roadmapContent").classList.remove("hidden");
 const guideRoles = ranked;
 $("roadmapContent").querySelectorAll(".role-guide-button").forEach(button => button.addEventListener("click", () => {
   const role = guideRoles[Number(button.dataset.roleIndex)]; if (!role) return;
   const title = $("roadmapContent").querySelector(".guide-heading h3");
   title.textContent = role.name + " learning guide";
   $("roadmapContent").querySelector("#guideSteps").innerHTML = role.learn.map((item,i)=>`<label class="guide-step"><input type="checkbox" class="guide-check"><span><b>Step ${i+1}</b>${esc(item)}</span></label>`).join("");
   $("roadmapContent").querySelector(".guide-panel:nth-child(2) h3").textContent = "Portfolio project for " + role.name;
   $("roadmapContent").querySelector(".guide-panel:nth-child(2)>p").textContent = role.project;
   $("roadmapContent").querySelector(".guide-panel:nth-child(2) .guide-tip p").textContent = role.practice;
   updateGuideProgress();
 }));
 $("roadmapContent").querySelectorAll(".guide-check").forEach(check => check.addEventListener("change", updateGuideProgress));
 updateGuideProgress();
}
function updateGuideProgress() {
 const checks = [...document.querySelectorAll("#guideSteps .guide-check")];
 const done = checks.filter(check=>check.checked).length;
 if ($("guideProgress")) $("guideProgress").textContent = done + "/" + checks.length + " complete";
 if ($("guideProgressBar")) $("guideProgressBar").style.width = (checks.length ? done/checks.length*100 : 0) + "%";
}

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
  const titles = {overview:"Overview",matcher:"AI Resume Studio",tracker:"Application Tracker",interview:"Interview Lab",roadmap:"Career Roadmap",profile:"My Profile"};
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
    latestQuestions = result.questions || []; latestAnalysis = result; latestResume = $("resume").value; latestJobDescription = $("jobDescription").value; buildRoadmap(latestResume, latestJobDescription, result); renderInterviewQuestions();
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


function openRocky() {
  $("rockyPanel").classList.remove("hidden");
  $("rockyPanel").classList.add("rocky-open");
  setTimeout(()=>$("rockyInput").focus(),120);
}
function closeRocky() { $("rockyPanel").classList.add("hidden"); $("rockyPanel").classList.remove("rocky-open"); }
$("rockyLauncher").addEventListener("click",openRocky);
$("openRockyNav").addEventListener("click",openRocky);
$("rockyClose").addEventListener("click",closeRocky);
document.querySelectorAll("[data-rocky-prompt]").forEach(button=>button.addEventListener("click",()=>{
  $("rockyInput").value=button.dataset.rockyPrompt; $("rockyInput").focus();
}));
function addRockyMessage(message, who) {
  const item=document.createElement("div");
  item.className="rocky-message "+(who==="user"?"rocky-user":"rocky-bot");
  const label=document.createElement("b"); label.textContent=who==="user"?"YOU":"ROCKY";
  const body=document.createElement("p"); body.textContent=message;
  item.append(label,body); $("rockyMessages").append(item); $("rockyMessages").scrollTop=$("rockyMessages").scrollHeight;
  return item;
}
$("rockyForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const question=$("rockyInput").value.trim(); if(!question) return;
  const language=$("rockyLanguage").value;
  addRockyMessage(question,"user"); $("rockyInput").value="";
  const pending=addRockyMessage("Thinking through your question…","bot");
  $("rockySend").disabled=true;
  const context=latestAnalysis?JSON.stringify({score:latestAnalysis.score,matchedSkills:latestAnalysis.matchedSkills,missingSkills:latestAnalysis.missingSkills,summary:latestAnalysis.summary,role: $("jobDescription").value.slice(0,1200)}):"";
  try {
    const response=await fetch("/api/rocky/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question,language,context})});
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.error||"ROCKY could not respond.");
    pending.querySelector("p").textContent=data.answer;
  } catch(error) { pending.querySelector("p").textContent=error.message; }
  finally { $("rockySend").disabled=false; $("rockyMessages").scrollTop=$("rockyMessages").scrollHeight; }
});
