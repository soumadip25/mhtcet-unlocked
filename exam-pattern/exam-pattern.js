(() => {
  "use strict";
  const { el } = window.MHTCET;

  // Update exam rules, table columns/rows, and slot strategies in EXAM_PATTERN_DATA without editing exam-pattern.html.
  const EXAM_PATTERN_DATA = {
    rules: [
      { label: "Syllabus weightage", detail: "Approximately 20% from Class XI and 80% from Class XII Maharashtra State Board textbooks." },
      { label: "Negative marking", detail: "None. Zero marks are deducted for incorrect answers, so attempt every question." },
      { label: "Exam duration", detail: "180 minutes total, split into two mandatory 90-minute sections without switching back." },
      { label: "Language options", detail: "English, Marathi, or Urdu (selected during application form submission; Mathematics is English-only)." }
    ],
    breakdownColumns: ["Subject", "Class XI Qs", "Class XII Qs", "Marks / Q", "Total Marks"],
    paperBreakdown: [
      { subject: "Physics (PCM & PCB)", xiQs: 10, xiiQs: 40, marksPerQ: 1, totalMarks: 50 },
      { subject: "Chemistry (PCM & PCB)", xiQs: 10, xiiQs: 40, marksPerQ: 1, totalMarks: 50 },
      { subject: "Mathematics (PCM)", xiQs: 10, xiiQs: 40, marksPerQ: 2, totalMarks: 100 },
      { subject: "Biology (PCB)", xiQs: 20, xiiQs: 80, marksPerQ: 1, totalMarks: 100 }
    ],
    slots: {
      PCM: {
        label: "PCM Group",
        cards: [
          {
            badge: "Minutes 0 to 90 (Slot 1)",
            title: "Physics + Chemistry (100 Questions | 100 Marks)",
            points: [
              "50 Physics questions (1 mark each) + 50 Chemistry questions (1 mark each).",
              "Target pace: finish Chemistry in 30 to 35 minutes so Physics gets 55+ minutes.",
              "Locked after 90 minutes: unused minutes do not carry over to Mathematics."
            ]
          },
          {
            badge: "Minutes 90 to 180 (Slot 2)",
            title: "Mathematics (50 Questions | 100 Marks)",
            points: [
              "10 questions from Class XI + 40 questions from Class XII (2 marks each).",
              "Average budget: roughly 1.6 to 1.8 minutes per question.",
              "Zero negative marking: use the final 4 minutes to eliminate options on unattempted items."
            ]
          }
        ]
      },
      PCB: {
        label: "PCB Group",
        cards: [
          {
            badge: "Minutes 0 to 90 (Slot 1)",
            title: "Physics + Chemistry (100 Questions | 100 Marks)",
            points: [
              "50 Physics questions + 50 Chemistry questions (1 mark each).",
              "Textbook-direct Chemistry MCQs save time for Physics calculations.",
              "Slot submits automatically at the 90-minute mark."
            ]
          },
          {
            badge: "Minutes 90 to 180 (Slot 2)",
            title: "Biology (100 Questions | 100 Marks)",
            points: [
              "20 questions from Class XI + 80 questions from Class XII (1 mark each).",
              "Target pace: under 50 seconds per question so you can review flagged questions.",
              "Attempt all 100 questions since no marks are deducted for wrong guesses."
            ]
          }
        ]
      }
    }
  };

  const EXAM_RULES_DATA = EXAM_PATTERN_DATA.rules;
  const PAPER_BREAKDOWN_DATA = EXAM_PATTERN_DATA.paperBreakdown;
  const SLOT_STRATEGY_DATA = EXAM_PATTERN_DATA.slots;

  document.getElementById("paper-breakdown-thead")?.replaceChildren(
    el("tr", null, ...EXAM_PATTERN_DATA.breakdownColumns.map((col) => el("th", { scope: "col" }, col)))
  );

  document.getElementById("exam-rules-list")?.replaceChildren(...EXAM_RULES_DATA.map((r) =>
    el("div", { class: "fact-row" }, el("dt", null, r.label), el("dd", null, r.detail))
  ));

  document.getElementById("paper-breakdown-tbody")?.replaceChildren(...PAPER_BREAKDOWN_DATA.map((r) =>
    el("tr", null,
      el("th", { scope: "row" }, r.subject),
      el("td", null, String(r.xiQs)),
      el("td", null, String(r.xiiQs)),
      el("td", null, String(r.marksPerQ)),
      el("td", null, String(r.totalMarks))
    )
  ));

  const slotTabsEl = document.getElementById("slot-tabs");
  const slotGridEl = document.getElementById("slot-grid");

  function renderSlots(key) {
    const group = SLOT_STRATEGY_DATA[key] || SLOT_STRATEGY_DATA.PCM;
    slotTabsEl?.querySelectorAll(".slot-btn").forEach((b) => {
      const active = b.dataset.group === key;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    slotGridEl?.replaceChildren(...group.cards.map((c) =>
      el("article", { class: "slot-card" },
        el("span", { class: "slot-label" }, c.badge),
        el("h3", null, c.title),
        el("ul", null, ...c.points.map((pt) => el("li", null, pt)))
      )
    ));
  }

  if (slotTabsEl) {
    slotTabsEl.replaceChildren(...Object.entries(SLOT_STRATEGY_DATA).map(([key, v]) =>
      el("button", { type: "button", class: "slot-btn", "data-group": key, on: { click: () => renderSlots(key) } }, v.label)
    ));
    renderSlots("PCM");
  }
})();
