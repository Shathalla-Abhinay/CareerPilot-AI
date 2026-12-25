const $ = (id) => document.getElementById(id);
$("year").textContent = new Date().getFullYear();
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const chips = (items, missing = false) => items?.length ? items.map((item) => `<span class="chip ${missing ? "missing" : ""}">${esc(item)}</span>`).join("") : `<span class="chip">${missing ? "No major gaps detected" : "No skills detected"}</span>`;
const list = (items) => `<ol class="result-list">${(items || []).map((item) => `<li>${esc(item)}</li>`).join("")}</ol>`;
async function responseData(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "The request failed. Please try again.");
  return data;
}

// Extract PDF/DOCX text. The server processes the file in memory only.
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
    const result = await responseData(await fetch("/api/analyze", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resume: $("resume").value, jobDescription: $("jobDescription").value })
    }));
    $("emptyState").classList.add("hidden"); $("results").classList.remove("hidden");
    $("results").innerHTML = `<small>YOUR MATCH REPORT · ${esc(result.source)}</small><h3>${esc(result.level)}</h3>
      <div class="result-score">${Number(result.score) || 0}/100</div><p>${esc(result.summary)}</p>
      <div class="result-block"><h4>✓ Skills you can demonstrate</h4><div class="chips">${chips(result.matchedSkills)}</div></div>
      <div class="result-block"><h4>＋ Skills to strengthen</h4><div class="chips">${chips(result.missingSkills, true)}</div></div>
      <div class="result-block"><h4>✧ Resume improvement ideas</h4>${list(result.suggestions)}</div>
      <div class="result-block"><h4>↗ Your next steps</h4>${list(result.nextSteps)}</div>
      <div class="result-block"><h4>◎ Interview practice questions</h4>${list(result.questions)}</div>`;
  } catch (error) { $("analyzeError").textContent = error.message; }
  finally { button.disabled = false; button.textContent = "Analyse my match ✦"; }
});

async function loadApplications() {
  const items = await responseData(await fetch("/api/applications"));
  $("appCount").textContent = items.length + " tracked"; $("totalCount").textContent = items.length;
  $("interviewCount").textContent = items.filter((item) => item.status === "Interview").length;
  $("offerCount").textContent = items.filter((item) => item.status === "Offer").length;
  if (!items.length) { $("applicationList").innerHTML = '<p class="empty">Your application journey starts with one entry.</p>'; return; }
  const statuses = ["Interested", "Applied", "Assessment", "Interview", "Offer", "Rejected"];
  $("applicationList").innerHTML = items.map((item) => `<article class="app-item"><div><b>${esc(item.role)} · ${esc(item.company)}</b><p>${esc(item.status)} ${item.notes ? "· " + esc(item.notes) : ""}</p></div>
    <div><select aria-label="Update status" data-status-id="${esc(item.id)}">${statuses.map((status) => `<option ${status === item.status ? "selected" : ""}>${status}</option>`).join("")}</select>
    <button class="delete-btn" data-delete-id="${esc(item.id)}" aria-label="Delete application">×</button></div></article>`).join("");
}
$("applicationForm").addEventListener("submit", async (event) => {
  event.preventDefault(); $("trackerError").textContent = "";
  try {
    await responseData(await fetch("/api/applications", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ company: $("company").value, role: $("role").value, status: $("status").value, notes: $("notes").value }) }));
    event.target.reset(); await loadApplications();
  } catch (error) { $("trackerError").textContent = error.message; }
});
$("applicationList").addEventListener("change", async (event) => {
  const id = event.target.dataset.statusId; if (!id) return;
  try {
    await responseData(await fetch("/api/applications/" + encodeURIComponent(id), { method: "PATCH",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: event.target.value }) }));
    await loadApplications();
  } catch (error) { alert(error.message); }
});
$("applicationList").addEventListener("click", async (event) => {
  const id = event.target.dataset.deleteId; if (!id || !confirm("Delete this application?")) return;
  try {
    const response = await fetch("/api/applications/" + encodeURIComponent(id), { method: "DELETE" });
    if (!response.ok) throw new Error("Could not delete this application.");
    await loadApplications();
  } catch (error) { alert(error.message); }
});
loadApplications().catch(() => { $("applicationList").textContent = "Could not load applications. Refresh the page."; });
