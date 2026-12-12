(() => {
  "use strict";
  const { el, getFirebase, onAuthChange, getCurrentUser } = window.MHTCET;

  // Adjust score thresholds and reference percentile bands here without touching planner.html.
  const PERCENTILE_BANDS_DATA = [
    { minScore: 165, label: "99.3+ percentile (Top Autonomous / Govt tier)" },
    { minScore: 145, label: "98.0 to 99.2 percentile (High competitive tier)" },
    { minScore: 125, label: "95.0 to 97.9 percentile (Strong metro tier)" },
    { minScore: 105, label: "90.0 to 94.9 percentile (Mid metro & regional tier)" },
    { minScore: 85, label: "80.0 to 89.9 percentile (Regional institute tier)" },
    { minScore: 0, label: "Below 80 percentile (Focus on high-weightage HSC chapters)" }
  ];

  // Paste new college cutoff objects into PCM or PCB below without editing HTML.
  const CUTOFF_STREAMS_DATA = {
    PCM: {
      label: "PCM (Engineering / Tech)",
      rows: [
        { college: "COEP Technological University, Pune", tierKey: "autonomous", tierLabel: "State Autonomous / Top Govt", branch: "Computer Engineering / IT", band: "99.6+ %ile (Reference Band)", note: "Verify CAP Round I-III PDFs on fe.mahacet.org" },
        { college: "VJTI Mumbai", tierKey: "autonomous", tierLabel: "State Autonomous / Top Govt", branch: "Electronics & Telecommunication (ENTC)", band: "99.2+ %ile (Reference Band)", note: "Verify CAP Round I-III PDFs on fe.mahacet.org" },
        { college: "Walchand College of Engineering, Sangli", tierKey: "autonomous", tierLabel: "State Autonomous / Top Govt", branch: "Mechanical / Electrical Engineering", band: "96.0 to 98.5 %ile (Reference Band)", note: "Verify CAP Round I-III PDFs on fe.mahacet.org" },
        { college: "SPIT Mumbai / PICT Pune", tierKey: "metro", tierLabel: "Metro Private Tier-1 (Mumbai / Pune)", branch: "Computer / AI & Data Science", band: "98.5 to 99.6 %ile (Reference Band)", note: "Check Minority / TFWS seats in official PDF" },
        { college: "DJSCE Mumbai / VIT Pune", tierKey: "metro", tierLabel: "Metro Private Tier-1 (Mumbai / Pune)", branch: "ENTC / Instrumentation", band: "94.5 to 98.0 %ile (Reference Band)", note: "Home vs Other University quota changes closing rank" },
        { college: "Regional Accredited Institutes (Nagpur / Nashik / Aurangabad)", tierKey: "regional", tierLabel: "Regional Accredited Institutes", branch: "Computer / Mechanical / Civil", band: "75.0 to 92.0 %ile (Reference Band)", note: "Check NBA accreditation and placement records directly" }
      ]
    },
    PCB: {
      label: "PCB (Pharmacy)",
      rows: [
        { college: "Institute of Chemical Technology (ICT), Mumbai", tierKey: "autonomous", tierLabel: "State Autonomous / Top Govt", branch: "B.Pharmacy", band: "99.0+ %ile (Reference Band)", note: "Verify on ph.mahacet.org CAP cutoff lists" },
        { college: "Bombay College of Pharmacy, Mumbai", tierKey: "autonomous", tierLabel: "State Autonomous / Top Govt", branch: "B.Pharmacy", band: "98.0+ %ile (Reference Band)", note: "Verify on ph.mahacet.org CAP cutoff lists" },
        { college: "Poona College of Pharmacy / Govt College of Pharmacy, Karad", tierKey: "metro", tierLabel: "Metro Private Tier-1 (Mumbai / Pune)", branch: "B.Pharmacy", band: "94.0 to 98.0 %ile (Reference Band)", note: "PCB or PCM eligibility depends on CET Cell rules" },
        { college: "Regional Accredited Pharmacy Institutes", tierKey: "regional", tierLabel: "Regional Accredited Institutes", branch: "B.Pharmacy", band: "80.0 to 93.5 %ile (Reference Band)", note: "Verify institute PCI approval and CAP PDFs" }
      ]
    }
  };

  const toolTabs = Array.from(document.querySelectorAll(".tool-tab"));
  const toolPanels = { planner: document.getElementById("panel-planner"), cutoff: document.getElementById("panel-cutoff") };

  function switchTab(key) {
    toolTabs.forEach((t) => {
      const active = t.dataset.tool === key;
      t.classList.toggle("is-active", active);
      t.setAttribute("aria-selected", String(active));
      t.setAttribute("tabindex", active ? "0" : "-1");
    });
    Object.entries(toolPanels).forEach(([k, p]) => { p.hidden = k !== key; });
  }

  toolTabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => switchTab(tab.dataset.tool));
    tab.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      const next = toolTabs[(idx + 1) % toolTabs.length];
      switchTab(next.dataset.tool);
      next.focus();
    });
  });

  const form = document.getElementById("planner-form");
  const streamEl = document.getElementById("stream-select");
  const labelThird = document.getElementById("label-third-subject");
  const inputs = [document.getElementById("score-physics"), document.getElementById("score-chemistry"), document.getElementById("score-third")];
  const errEl = document.getElementById("planner-error");
  const emptyEl = document.getElementById("planner-empty");
  const resultEl = document.getElementById("planner-result");
  const saveBtn = document.getElementById("planner-save-btn");
  const loginPromptBtn = document.getElementById("planner-login-prompt");
  const saveStatusEl = document.getElementById("planner-save-status");
  const historySubEl = document.getElementById("planner-history-sub");
  const historyLoginBtn = document.getElementById("planner-history-login-btn");
  const historyLoadingEl = document.getElementById("planner-history-loading");
  const historyErrorEl = document.getElementById("planner-history-error");
  const historyErrorTextEl = document.getElementById("planner-history-error-text");
  const historyEmptyEl = document.getElementById("planner-history-empty");
  const historyWrapEl = document.getElementById("planner-history-wrap");
  const historyTbodyEl = document.getElementById("planner-history-tbody");
  let lastEvaluated = null;
  let lastSavedSig = null;
  let saveInFlight = false;
  document.getElementById("planner-loading").hidden = true;

  const syncStreamLabel = () => {
    const pcb = streamEl.value === "PCB";
    labelThird.textContent = pcb ? "Biology (0 to 100)" : "Mathematics (0 to 100)";
    inputs[2].placeholder = pcb ? "e.g. 78" : "e.g. 68";
  };
  streamEl.addEventListener("change", syncStreamLabel);

  function evaluatePlanner() {
    const thirdName = streamEl.value === "PCB" ? "Biology" : "Mathematics";
    const specs = [["Physics", 50], ["Chemistry", 50], [thirdName, 100]];
    const vals = [];
    let firstInvalid = null;
    let firstMsg = "";

    inputs.forEach((input, i) => {
      const [name, max] = specs[i];
      const raw = input.value.trim();
      const num = Number(raw);
      const ok = raw !== "" && Number.isInteger(num) && num >= 0 && num <= max;
      input.setAttribute("aria-invalid", String(!ok));
      if (!ok && !firstInvalid) {
        firstInvalid = input;
        firstMsg = raw === "" ? `Enter a ${name} score between 0 and ${max}.` : `${name} must be a whole number from 0 to ${max}.`;
      }
      vals.push(num);
    });

    if (firstInvalid) {
      errEl.hidden = false;
      errEl.textContent = firstMsg;
      firstInvalid.focus();
      return;
    }

    errEl.hidden = true;
    const [p, c, third] = vals;
    const total = p + c + third;
    const ranked = [
      { name: "Physics", pct: p / 50 },
      { name: "Chemistry", pct: c / 50 },
      { name: thirdName, pct: third / 100 }
    ].sort((a, b) => a.pct - b.pct);

    const weakest = ranked[0];
    const strongest = ranked[2];
    const band = PERCENTILE_BANDS_DATA.find((b) => total >= b.minScore) || PERCENTILE_BANDS_DATA[PERCENTILE_BANDS_DATA.length - 1];

    document.getElementById("res-total").textContent = String(total);
    document.getElementById("res-percentile").textContent = band.label;
    document.getElementById("res-diagnosis").textContent = `Your strongest subject right now is ${strongest.name} (${Math.round(strongest.pct * 100)}%), while ${weakest.name} (${Math.round(weakest.pct * 100)}%) has the most room for quick score gains.`;
    document.getElementById("res-next-step").textContent =
      total < 110 ? `Priority: lock down direct HSC Board textbook concepts in Chemistry and formula-based questions in ${weakest.name} before attempting harder multi-concept problems.`
      : total < 145 ? `Priority: practice past MHT-CET PYQs for ${weakest.name} under strict 90-minute slot timers to push past the 145-mark threshold.`
      : `Priority: eliminate silly mistakes in ${weakest.name} and maintain speed in the second 90-minute ${thirdName} slot.`;

    emptyEl.hidden = true;
    resultEl.hidden = false;

    lastEvaluated = {
      stream: streamEl.value,
      physics: p,
      chemistry: c,
      third,
      thirdName,
      total,
      percentileBand: band.label
    };
    saveStatusEl.textContent = "";
    saveStatusEl.className = "save-status";

    const currentUser = getCurrentUser();
    syncPlannerAuthButtons(currentUser);
    if (currentUser) {
      savePlannerScore(lastEvaluated, { auto: true });
    }
  }

  function buildScoreSignature(uid, data) {
    return `${uid}|${data.stream}|${data.physics}|${data.chemistry}|${data.third}|${data.total}`;
  }

  function syncPlannerAuthButtons(user) {
    if (user) {
      if (saveBtn) {
        saveBtn.hidden = false;
        saveBtn.style.display = "";
        const alreadySaved = Boolean(
          lastEvaluated && lastSavedSig === buildScoreSignature(user.uid, lastEvaluated)
        );
        if (!saveInFlight) {
          saveBtn.disabled = alreadySaved;
          saveBtn.textContent = alreadySaved ? "Saved ✓" : "Save Score to My Account";
        }
      }
      if (loginPromptBtn) {
        loginPromptBtn.hidden = true;
        loginPromptBtn.style.display = "none";
      }
      if (historyLoginBtn) {
        historyLoginBtn.hidden = true;
        historyLoginBtn.style.display = "none";
      }
    } else {
      if (saveBtn) {
        saveBtn.hidden = true;
        saveBtn.style.display = "none";
      }
      if (loginPromptBtn) {
        loginPromptBtn.hidden = false;
        loginPromptBtn.style.display = "";
      }
      if (historyLoginBtn) {
        historyLoginBtn.hidden = false;
        historyLoginBtn.style.display = "";
      }
    }
  }

  function formatSavedDate(ts) {
    if (!ts) return "Just now";
    const d = typeof ts.toDate === "function" ? ts.toDate() : new Date(ts);
    if (Number.isNaN(d.getTime())) return "Just now";
    return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  }

  async function loadPlannerHistory(user) {
    if (!user || !user.emailVerified) {
      historySubEl.textContent = "Sign in to save your mock scores and track percentile progress across sessions.";
      historyLoginBtn.hidden = false;
      historyLoadingEl.hidden = true;
      historyErrorEl.hidden = true;
      historyEmptyEl.hidden = true;
      historyWrapEl.hidden = true;
      return;
    }

    historySubEl.textContent = `Showing saved mock test scores for ${user.displayName || user.email}.`;
    historyLoginBtn.hidden = true;
    historyLoadingEl.hidden = false;
    historyErrorEl.hidden = true;
    historyEmptyEl.hidden = true;
    historyWrapEl.hidden = true;

    try {
      const fb = await getFirebase();
      const q = fb.firestoreSdk.query(
        fb.firestoreSdk.collection(fb.db, "plannerProgress"),
        fb.firestoreSdk.where("uid", "==", user.uid)
      );
      const snap = await fb.firestoreSdk.getDocs(q);
      const items = snap.docs
        .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
        .sort((a, b) => {
          const ta = typeof a.createdAt?.toMillis === "function" ? a.createdAt.toMillis() : 0;
          const tb = typeof b.createdAt?.toMillis === "function" ? b.createdAt.toMillis() : 0;
          return tb - ta;
        });

      historyLoadingEl.hidden = true;
      if (items.length === 0) {
        historyEmptyEl.hidden = false;
        historyWrapEl.hidden = true;
        return;
      }

      historyEmptyEl.hidden = true;
      historyWrapEl.hidden = false;
      historyTbodyEl.replaceChildren(...items.map((item) =>
        el("tr", null,
          el("td", null, formatSavedDate(item.createdAt)),
          el("td", null, item.stream || "PCM"),
          el("td", null, `${item.physics ?? "-"}/50`),
          el("td", null, `${item.chemistry ?? "-"}/50`),
          el("td", null, `${item.thirdScore ?? "-"}/100 (${item.thirdSubject || (item.stream === "PCB" ? "Biology" : "Maths")})`),
          el("th", { scope: "row" }, `${item.total ?? "-"}/200`),
          el("td", null, item.percentileBand || "-")
        )
      ));
    } catch (err) {
      historyLoadingEl.hidden = true;
      historyErrorEl.hidden = false;
      historyErrorTextEl.textContent = err?.code === "permission-denied"
        ? "Database permission denied when reading your saved scores. Check your Firestore security rules."
        : "Unable to load saved mock scores right now. Please check your connection.";
    }
  }

  async function savePlannerScore(scoreData, { auto = false } = {}) {
    if (!scoreData || saveInFlight) return;
    const fb = await getFirebase().catch(() => null);
    if (!fb) return;
    const user = fb.auth.currentUser || getCurrentUser();
    if (!user || !user.emailVerified) return;

    const scoreSig = buildScoreSignature(user.uid, scoreData);
    if (scoreSig === lastSavedSig) {
      saveBtn.hidden = false;
      saveBtn.disabled = true;
      saveBtn.textContent = "Saved ✓";
      saveStatusEl.textContent = "✓ Score automatically saved to your account";
      saveStatusEl.className = "save-status is-success";
      return;
    }

    saveInFlight = true;
    saveBtn.hidden = false;
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";
    saveStatusEl.textContent = "Saving score to your account...";
    saveStatusEl.className = "save-status";

    try {
      await fb.firestoreSdk.addDoc(
        fb.firestoreSdk.collection(fb.db, "plannerProgress"),
        {
          uid: user.uid,
          email: user.email || "",
          stream: scoreData.stream,
          physics: scoreData.physics,
          chemistry: scoreData.chemistry,
          thirdSubject: scoreData.thirdName,
          thirdScore: scoreData.third,
          total: scoreData.total,
          percentileBand: scoreData.percentileBand,
          createdAt: fb.firestoreSdk.serverTimestamp()
        }
      );
      lastSavedSig = scoreSig;
      saveBtn.disabled = true;
      saveBtn.textContent = "Saved ✓";
      saveStatusEl.textContent = auto
        ? "✓ Score automatically saved to your account"
        : "✓ Score saved to your account";
      saveStatusEl.className = "save-status is-success";
      await loadPlannerHistory(user);
    } catch (err) {
      saveBtn.disabled = false;
      saveBtn.textContent = "Retry Save";
      saveStatusEl.textContent = err?.code === "permission-denied"
        ? "Permission denied. Check Firestore rules."
        : "Could not save score. Click Retry Save to try again.";
      saveStatusEl.className = "save-status is-error";
    } finally {
      saveInFlight = false;
    }
  }

  saveBtn?.addEventListener("click", () => {
    if (lastEvaluated) savePlannerScore(lastEvaluated, { auto: false });
  });

  onAuthChange(async (user) => {
    if (user && !user.emailVerified) {
      lastSavedSig = null;
      syncPlannerAuthButtons(null);
      loadPlannerHistory(null);
      window.MHTCET.clearSessionCookie?.();
      try {
        const { auth, authSdk } = await getFirebase();
        await authSdk.signOut(auth);
      } catch {
        // Ignore sign-out errors during redirect.
      }
      window.location.replace("../auth/auth.html?redirect=/planner/planner.html");
      return;
    }
    if (!user) lastSavedSig = null;
    syncPlannerAuthButtons(user);
    loadPlannerHistory(user);
    if (user && lastEvaluated && buildScoreSignature(user.uid, lastEvaluated) !== lastSavedSig) {
      savePlannerScore(lastEvaluated, { auto: true });
    }
  });

  form.addEventListener("submit", (e) => { e.preventDefault(); evaluatePlanner(); });
  document.getElementById("load-sample-score").addEventListener("click", () => {
    streamEl.value = "PCM";
    syncStreamLabel();
    [inputs[0].value, inputs[1].value, inputs[2].value] = ["36", "38", "66"];
    evaluatePlanner();
  });
  document.getElementById("planner-clear").addEventListener("click", () => {
    form.reset();
    syncStreamLabel();
    inputs.forEach((el) => el.removeAttribute("aria-invalid"));
    errEl.hidden = true;
    resultEl.hidden = true;
    emptyEl.hidden = false;
    lastEvaluated = null;
    lastSavedSig = null;
    saveStatusEl.textContent = "";
    saveStatusEl.className = "save-status";
    syncPlannerAuthButtons(getCurrentUser());
  });

  const streamTabsEl = document.getElementById("cutoff-stream-tabs");
  const cutoffTier = document.getElementById("cutoff-tier");
  const cutoffSearch = document.getElementById("cutoff-search");
  const cutoffTbody = document.getElementById("cutoff-tbody");
  const cutoffWrap = document.getElementById("cutoff-table-wrap");
  const cutoffLoading = document.getElementById("cutoff-loading");
  const cutoffEmpty = document.getElementById("cutoff-empty");
  const cutoffError = document.getElementById("cutoff-error");
  let activeCutoffStream = "PCM";
  let cutoffData = null;

  function renderCutoffs() {
    if (!cutoffData) return;
    streamTabsEl?.querySelectorAll(".stream-btn").forEach((b) => {
      const active = b.dataset.stream === activeCutoffStream;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });

    const q = cutoffSearch.value.trim().toLowerCase();
    const rows = (cutoffData[activeCutoffStream] || cutoffData.PCM).rows;
    const matches = rows.filter((r) =>
      (cutoffTier.value === "ALL" || r.tierKey === cutoffTier.value) &&
      (!q || `${r.college} ${r.branch} ${r.tierLabel}`.toLowerCase().includes(q))
    );

    cutoffEmpty.hidden = matches.length > 0;
    cutoffWrap.hidden = matches.length === 0;
    cutoffTbody.replaceChildren(...matches.map((r) =>
      el("tr", null,
        el("th", { scope: "row" }, r.college),
        el("td", null, r.tierLabel),
        el("td", null, r.branch),
        el("td", null, r.band),
        el("td", null, r.note)
      )
    ));
  }

  async function loadCutoffs() {
    cutoffLoading.hidden = false;
    cutoffError.hidden = true;
    cutoffEmpty.hidden = true;
    cutoffWrap.hidden = true;

    try {
      if (!navigator.onLine) throw new Error("Offline");
      // ponytail: file:// fallback avoids browser CORS blocks when opened locally; HTTP(S) always fetches cutoffs.json.
      if (window.location.protocol === "file:") {
        cutoffData = CUTOFF_STREAMS_DATA;
      } else {
        const res = await fetch("cutoffs.json", { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        cutoffData = await res.json();
      }
      cutoffLoading.hidden = true;
      streamTabsEl?.replaceChildren(...Object.entries(cutoffData).map(([key, val]) =>
        el("button", { type: "button", class: "stream-btn", "data-stream": key, on: { click: () => { activeCutoffStream = key; renderCutoffs(); } } }, val.label)
      ));
      renderCutoffs();
    } catch {
      cutoffData = null;
      cutoffLoading.hidden = true;
      cutoffWrap.hidden = true;
      cutoffEmpty.hidden = true;
      cutoffError.hidden = false;
    }
  }

  cutoffTier.addEventListener("change", renderCutoffs);
  cutoffSearch.addEventListener("input", renderCutoffs);
  document.getElementById("cutoff-reset").addEventListener("click", () => {
    cutoffTier.value = "ALL";
    cutoffSearch.value = "";
    renderCutoffs();
  });
  document.getElementById("cutoff-retry").addEventListener("click", loadCutoffs);
  window.addEventListener("offline", loadCutoffs);
  window.addEventListener("online", loadCutoffs);

  loadCutoffs();
})();
