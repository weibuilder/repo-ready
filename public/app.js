const form = document.querySelector("#scan-form");
const pathInput = document.querySelector("#project-path");
const scanSelfButton = document.querySelector("#scan-self");
const result = document.querySelector("#result");

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function statusLabel(status) {
  if (status === "ready") return "Ready to publish";
  if (status === "needs-work") return "Needs a few fixes";
  return "Not ready yet";
}

function renderReport(report) {
  const actions = report.nextActions.length
    ? `<ol class="actions">${report.nextActions.map((action) => `<li>${escapeHtml(action)}</li>`).join("")}</ol>`
    : `<p class="actions">No critical follow-up actions.</p>`;

  result.innerHTML = `
    <section class="scoreboard">
      <div class="score" aria-label="Score ${report.score} out of 100">
        <strong>${report.score}</strong>
      </div>
      <div>
        <h2>${statusLabel(report.status)}</h2>
        <p>${escapeHtml(report.rootPath)}</p>
        <div class="meta">
          <span>${report.summary.passed} passed</span>
          <span>${report.summary.failed} failed</span>
          <span>${report.summary.scannedFiles} files scanned</span>
        </div>
        ${actions}
      </div>
    </section>
    <section class="checks">
      ${report.checks.map((check) => `
        <article class="check ${check.status}">
          <span class="tag ${check.status}">${check.status.toUpperCase()} · ${escapeHtml(check.category)}</span>
          <h3>${escapeHtml(check.title)}</h3>
          <p>${escapeHtml(check.why)}</p>
          ${check.fix ? `<p><strong>Fix:</strong> ${escapeHtml(check.fix)}</p>` : ""}
        </article>
      `).join("")}
    </section>
  `;
}

async function runScan(path) {
  const buttons = document.querySelectorAll("button");
  buttons.forEach((button) => {
    button.disabled = true;
  });
  result.innerHTML = "<p>Scanning project...</p>";

  try {
    const response = await fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path }),
    });
    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.error || "Scan failed.");
    }

    renderReport(payload);
  } catch (error) {
    result.innerHTML = `<p class="error">${escapeHtml(error.message)}</p>`;
  } finally {
    buttons.forEach((button) => {
      button.disabled = false;
    });
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  runScan(pathInput.value.trim());
});

scanSelfButton.addEventListener("click", () => {
  pathInput.value = "";
  runScan("");
});
