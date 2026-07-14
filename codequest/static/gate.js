// Shared-passcode gate. Only activates if the server reports it's gated
// (APP_PASSCODE set) and this browser hasn't authed yet. No-op on local dev.
(async function () {
  let status;
  try {
    status = await (await fetch("/api/session")).json();
  } catch (e) {
    return; // can't reach the server yet; let the rest of the app try
  }
  if (!status.gated || status.authed) return;

  const overlay = document.createElement("div");
  overlay.id = "passcode-gate";
  overlay.innerHTML = `
    <div class="gate-card">
      <div class="gate-emoji">🚀</div>
      <h2>CodeQuest</h2>
      <p>Enter the passcode to continue.</p>
      <input type="password" id="gate-input" placeholder="Passcode" autocomplete="off">
      <button id="gate-submit" class="btn primary">Enter</button>
      <p id="gate-error" class="gate-error hidden">Wrong passcode — try again.</p>
    </div>`;
  document.body.appendChild(overlay);

  const input = overlay.querySelector("#gate-input");
  const error = overlay.querySelector("#gate-error");
  input.focus();

  async function submit() {
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode: input.value }),
    });
    if (res.ok) {
      location.reload();
    } else {
      error.classList.remove("hidden");
      input.value = "";
      input.focus();
    }
  }

  overlay.querySelector("#gate-submit").addEventListener("click", submit);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") submit();
  });
})();
