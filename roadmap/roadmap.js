(() => {
  "use strict";
  const { el } = window.MHTCET;
  const CHECKLIST_KEY = "mhtcet_unlocked_docs_v1";

  // Edit CAP counselling stages and document checklist items in ROADMAP_DATA below without touching roadmap.html.
  const ROADMAP_DATA = {
    steps: [
      {
        stageLabel: "Stage 1",
        shortTitle: "Application & CBT Exam",
        heading: "Stage 1: Application & CBT Exam",
        summary: "Register on the Maharashtra State CET Cell portal, verify your personal details carefully, and appear for the 180-minute computer-based test.",
        actions: [
          "Match your full name, date of birth, and category exactly with your Class X and XII marksheets.",
          "Choose PCM, PCB, or both groups depending on whether you target Engineering or Pharmacy.",
          "Download your admit card early and check your test center reporting window.",
          "Download the official MHT-CET scorecard once results are declared and save multiple PDF copies."
        ],
        pitfall: "Entering a different category or spelling mismatch during registration can block seat verification later during CAP scrutiny."
      },
      {
        stageLabel: "Stage 2",
        shortTitle: "CAP Registration & E-Scrutiny",
        heading: "Stage 2: CAP Registration & E-Scrutiny",
        summary: "Scoring in MHT-CET does not enroll you automatically in college counselling. You must submit a separate CAP application form and get your documents verified.",
        actions: [
          "Register on the respective FE (Engineering) or Pharmacy CAP portal when CET Cell opens counselling.",
          "Upload clear, legible scans of all academic, domicile, and category certificates.",
          "Pick E-Scrutiny (online verification) or Physical Scrutiny Center (FC) depending on CET Cell options.",
          "Check your scrutiny status daily until the acknowledgement shows Verified."
        ],
        pitfall: "Waiting until the last two days to upload Non-Creamy Layer or Caste Validity certificates risks reverting to the Open category."
      },
      {
        stageLabel: "Stage 3",
        shortTitle: "Merit List & Grievances",
        heading: "Stage 3: Provisional & Final Merit List",
        summary: "CET Cell publishes a Provisional Merit List showing your State General Merit Rank, Home University Rank, and Category details.",
        actions: [
          "Verify your HSC PCM/PCB percentage, MHT-CET percentile, gender, and reservation flags.",
          "If any mark, category, or university quota detail is wrong, submit an online grievance within the 2 to 3 day window.",
          "Note your Final Merit Number once grievances close; this rank governs all CAP seat allotments."
        ],
        pitfall: "Ignoring a wrong Home University or TFWS flag in the Provisional Merit List locks that error for the entire admission cycle."
      },
      {
        stageLabel: "Stage 4",
        shortTitle: "Option Form Filling",
        heading: "Stage 4: Option Form Filling",
        summary: "You rank college and branch choices in strict order of preference (from 1 to up to 300 options) before each CAP round.",
        actions: [
          "Place your genuine dream choices at preferences 1 to 15 even if their previous-year cutoff is slightly higher than your percentile.",
          "Add realistic target colleges in the middle and safe backup options near the bottom.",
          "Never leave a college in your top list that you would not actually attend if allotted.",
          "Confirm and lock the Option Form with OTP before the cutoff deadline."
        ],
        pitfall: "Putting a random college as Preference #1 just to test the form can cause an Auto-Freeze if you get allotted your first preference."
      },
      {
        stageLabel: "Stage 5",
        shortTitle: "CAP Rounds & Reporting",
        heading: "Stage 5: Seat Allotment, Freeze/Betterment & Reporting",
        summary: "After each round result, you either accept the seat permanently (Freeze) or hold it while trying for a higher preference in the next round (Not Freeze / Betterment).",
        actions: [
          "If allotted Preference #1, the seat auto-freezes and you must report to the institute.",
          "If allotted Preference #2 or lower and you want a better option, choose Not Freeze (Betterment) and pay the seat acceptance fee online.",
          "Once satisfied or after the final round, Freeze the seat, report in person with original documents, and pay college admission fees."
        ],
        pitfall: "Choosing Betterment without paying the seat acceptance fee online cancels your current allotted seat before the next round."
      }
    ],
    documents: [
      { id: "doc-ssc", label: "Class X (SSC) Marksheet & Passing Certificate" },
      { id: "doc-hsc", label: "Class XII (HSC) Marksheet & Leaving Certificate" },
      { id: "doc-cet", label: "MHT-CET Scorecard & Application Confirmation" },
      { id: "doc-domicile", label: "Maharashtra Domicile / Birth / Nationality Proof" },
      { id: "doc-category", label: "Caste Certificate & Caste Validity (if applicable)" },
      { id: "doc-ncl", label: "Valid Non-Creamy Layer / EWS / Income Certificate" },
      { id: "doc-id", label: "Aadhaar Card & Recent Passport Photographs" }
    ]
  };

  const ROADMAP_STEPS_DATA = ROADMAP_DATA.steps;
  const DOCUMENT_CHECKLIST_DATA = ROADMAP_DATA.documents;

  const stageListEl = document.getElementById("stage-list");
  const stagePanel = document.getElementById("stage-panel");

  function selectStage(index) {
    const step = ROADMAP_STEPS_DATA[index];
    stageListEl.querySelectorAll(".stage-btn").forEach((btn, idx) => {
      const active = idx === index;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
      btn.setAttribute("tabindex", active ? "0" : "-1");
    });
    stagePanel.setAttribute("aria-labelledby", `stage-tab-${index}`);
    document.getElementById("stage-detail-heading").textContent = step.heading;
    document.getElementById("stage-detail-summary").textContent = step.summary;
    document.getElementById("stage-actions").replaceChildren(...step.actions.map((a) => el("li", null, a)));
    document.getElementById("stage-pitfall").textContent = step.pitfall;
  }

  stageListEl.replaceChildren(...ROADMAP_STEPS_DATA.map((step, idx) =>
    el("li", null,
      el("button", {
        type: "button",
        role: "tab",
        id: `stage-tab-${idx}`,
        class: "stage-btn",
        "aria-controls": "stage-panel",
        on: {
          click: () => selectStage(idx),
          keydown: (e) => {
            const len = ROADMAP_STEPS_DATA.length;
            const moves = { ArrowDown: (idx + 1) % len, ArrowRight: (idx + 1) % len, ArrowUp: (idx - 1 + len) % len, ArrowLeft: (idx - 1 + len) % len, Home: 0, End: len - 1 };
            if (!(e.key in moves)) return;
            e.preventDefault();
            selectStage(moves[e.key]);
            document.getElementById(`stage-tab-${moves[e.key]}`).focus();
          }
        }
      }, el("span", { class: "stage-num" }, step.stageLabel), el("span", { class: "stage-title" }, step.shortTitle))
    )
  ));
  selectStage(0);

  const docListEl = document.getElementById("doc-checklist");
  const progressEl = document.getElementById("checklist-progress");
  let checked = [];
  try {
    const parsed = JSON.parse(localStorage.getItem(CHECKLIST_KEY) || "[]");
    if (Array.isArray(parsed)) checked = parsed;
  } catch { /* ignore invalid localStorage */ }

  const saveChecklist = () => {
    localStorage.setItem(CHECKLIST_KEY, JSON.stringify(checked));
    progressEl.textContent = `${checked.length} of ${DOCUMENT_CHECKLIST_DATA.length} checked`;
  };

  function renderChecklist() {
    docListEl.replaceChildren(...DOCUMENT_CHECKLIST_DATA.map((doc) => {
      const box = el("input", {
        type: "checkbox",
        on: {
          change: () => {
            checked = box.checked ? [...new Set([...checked, doc.id])] : checked.filter((id) => id !== doc.id);
            saveChecklist();
          }
        }
      });
      box.checked = checked.includes(doc.id);
      return el("li", { class: "doc-item" }, el("label", null, box, el("span", null, doc.label)));
    }));
    saveChecklist();
  }

  document.getElementById("reset-checklist").addEventListener("click", () => { checked = []; renderChecklist(); });
  renderChecklist();
})();
