(() => {
  "use strict";
  const { el } = window.MHTCET;

  // Edit About story copy, pillars, filter options, and study resources in ABOUT_DATA without touching about.html.
  const ABOUT_DATA = {
    story: {
      heading: "Why we cover Boards and MHT-CET together",
      paragraphs: [
        "Approximately 80% of the MHT-CET syllabus comes directly from Class XII Maharashtra State Board textbooks, with the remaining 20% drawn from core Class XI concepts. Treating Board preparation and CET preparation as separate workloads causes burnout and duplicate revision.",
        "MHTCET Unlocked pairs Board-aligned theory and derivation notes with MHT-CET objective question banks so students build strong conceptual depth once and apply it to both descriptive Board papers and timed CBT exams."
      ]
    },
    pillars: [
      {
        title: "HSC Board Notes & Question Banks",
        description: "Chapter summaries, Board derivations, textbook definitions, and long/short-answer practice banks aligned with HSC marking schemes."
      },
      {
        title: "MHT-CET Notes & MCQ Question Banks",
        description: "Formula sheets, Class XI and XII quick-revision notes, and timed MCQ sets designed for 90-minute CBT speed."
      },
      {
        title: "CAP Counselling & Prep Guides",
        description: "Practical admission roadmaps, document checklists, score planning tools, and focused revision timelines."
      }
    ],
    filters: {
      exam: [
        { value: "ALL", label: "Boards & MHT-CET" },
        { value: "Boards", label: "HSC Boards" },
        { value: "MHT-CET", label: "MHT-CET" }
      ],
      type: [
        { value: "ALL", label: "Notes & Question Banks" },
        { value: "Notes", label: "Notes" },
        { value: "Question Bank", label: "Question Bank" }
      ],
      subject: [
        { value: "ALL", label: "All subjects" },
        { value: "Physics", label: "Physics" },
        { value: "Chemistry", label: "Chemistry" },
        { value: "Mathematics", label: "Mathematics" },
        { value: "Biology", label: "Biology" }
      ]
    },
    // TODO: Add a hosted PDF or Google Drive link to `url` when files are uploaded.
    resources: [
      {
        id: "phy-board-notes",
        exam: "Boards",
        type: "Notes",
        subject: "Physics",
        title: "HSC Class XII Physics Derivations & Formula Notes",
        summary: "Concise definitions, ray diagrams, circuit derivations, and Board marking-scheme highlights.",
        url: "",
        chapters: [
          "Rotational Dynamics & Mechanical Properties of Fluids",
          "Kinetic Theory of Gases & Thermodynamics",
          "Oscillations, Superposition of Waves & Wave Optics",
          "Electrostatics, Current Electricity & Magnetic Materials",
          "Electromagnetic Induction, AC Circuits & Dual Nature"
        ]
      },
      {
        id: "phy-cet-qb",
        exam: "MHT-CET",
        type: "Question Bank",
        subject: "Physics",
        title: "MHT-CET Physics Speed & PYQ Question Bank",
        summary: "Timed MCQ sets blending Class XI core chapters (20%) and Class XII State Board topics (80%).",
        url: "",
        chapters: [
          "Class XI Core: Motion in a Plane, Laws of Motion, Gravitation",
          "Class XII Mechanics & Thermal Physics MCQ Drill",
          "Optics, Electrostatics & Current Electricity Practice Sets",
          "Magnetism, EMI & Semiconductors Timed Chapter Tests"
        ]
      },
      {
        id: "chem-both-notes",
        exam: "Boards",
        type: "Notes",
        subject: "Chemistry",
        title: "HSC State Board Chemistry Reactions & Textbook Notes",
        summary: "Line-by-line HSC textbook summaries, named organic reactions, and numerical formulas useful for Boards and MHT-CET.",
        url: "",
        chapters: [
          "Solid State, Solutions & Ionic Equilibria",
          "Chemical Thermodynamics & Electrochemistry",
          "Chemical Kinetics & Elements of Groups 16, 17, 18",
          "Transition & Inner Transition Elements, Coordination Compounds",
          "Halogen Derivatives, Alcohols, Aldehydes, Amines & Biomolecules"
        ]
      },
      {
        id: "chem-cet-qb",
        exam: "MHT-CET",
        type: "Question Bank",
        subject: "Chemistry",
        title: "MHT-CET Chemistry Textbook-Line MCQ Bank",
        summary: "Objective questions built from HSC textbook tables, IUPAC naming, numericals, and reaction mechanisms.",
        url: "",
        chapters: [
          "Physical Chemistry Numericals (Mole Concept to Electrochemistry)",
          "Inorganic Trends & Coordination Compound MCQs",
          "Organic Conversions, Reagents & Named Reactions Bank",
          "Class XI Foundation: Structure of Atom, Chemical Bonding, Hydrocarbons"
        ]
      },
      {
        id: "math-cet-qb",
        exam: "MHT-CET",
        type: "Question Bank",
        subject: "Mathematics",
        title: "MHT-CET Mathematics 2-Mark Problem Bank",
        summary: "Chapter-wise high-weightage MCQs designed for the 90-minute, 50-question Mathematics slot.",
        url: "",
        chapters: [
          "Mathematical Logic, Matrices & Trigonometric Functions",
          "Pair of Straight Lines, Vectors & Line/Plane in 3D",
          "Differentiation, Applications of Derivatives & Integration",
          "Definite Integration, Differential Equations & Probability Distribution"
        ]
      },
      {
        id: "math-board-notes",
        exam: "Boards",
        type: "Notes",
        subject: "Mathematics",
        title: "HSC Class XII Mathematics Theorem & Formula Notes",
        summary: "Stepwise Board theorem proofs and standard results sheet for Class XII HSC exam preparation.",
        url: "",
        chapters: [
          "All HSC Paper 1 Proofs (Logic, Matrices, Trigonometry, Vectors)",
          "All HSC Paper 2 Theorems (Derivatives, Integration, Differential Equations)",
          "Quick-revision formula sheet shared across Boards and MHT-CET"
        ]
      },
      {
        id: "bio-both-notes",
        exam: "Boards",
        type: "Notes",
        subject: "Biology",
        title: "HSC & MHT-CET Biology Diagram & Line-by-Line Notes",
        summary: "Structured State Board textbook notes covering plant physiology, genetics, and human systems for PCB students.",
        url: "",
        chapters: [
          "Reproduction in Lower and Higher Plants & Animals",
          "Inheritance, Variation & Molecular Basis of Inheritance",
          "Plant Water Relations, Growth & Respiration / Circulation",
          "Control and Coordination, Human Health & Biotechnology"
        ]
      },
      {
        id: "bio-cet-qb",
        exam: "MHT-CET",
        type: "Question Bank",
        subject: "Biology",
        title: "MHT-CET Biology 100-Question Speed Bank",
        summary: "Rapid-recall MCQs tailored to complete 100 Biology questions cleanly inside the 90-minute PCB slot.",
        url: "",
        chapters: [
          "Class XI Core: Biomolecules, Cell Division, Plant Kingdom",
          "Genetics, Molecular Biology & Biotechnology MCQs",
          "Human Physiology & Immunity Chapter Drills",
          "Ecology, Biodiversity & Environmental Issues"
        ]
      }
    ]
  };

  const ABOUT_PILLARS_DATA = ABOUT_DATA.pillars;
  const STUDY_RESOURCES_DATA = ABOUT_DATA.resources;

  document.getElementById("about-story")?.replaceChildren(
    el("h2", null, ABOUT_DATA.story.heading),
    ...ABOUT_DATA.story.paragraphs.map((p) => el("p", null, p))
  );

  document.getElementById("about-pillars")?.replaceChildren(...ABOUT_PILLARS_DATA.map((p) =>
    el("div", { class: "pillar-row" }, el("dt", null, p.title), el("dd", null, p.description))
  ));

  const resExam = document.getElementById("res-exam");
  const resType = document.getElementById("res-type");
  const resSubject = document.getElementById("res-subject");

  resExam?.replaceChildren(...ABOUT_DATA.filters.exam.map((o) => el("option", { value: o.value }, o.label)));
  resType?.replaceChildren(...ABOUT_DATA.filters.type.map((o) => el("option", { value: o.value }, o.label)));
  resSubject?.replaceChildren(...ABOUT_DATA.filters.subject.map((o) => el("option", { value: o.value }, o.label)));
  const grid = document.getElementById("resource-grid");
  const emptyBox = document.getElementById("resource-empty");
  document.getElementById("resource-loading").hidden = true;

  function openPreview(item, triggerBtn) {
    window.MHTCETDialog?.open({
      category: `${item.exam} | ${item.type} | ${item.subject}`,
      title: item.title,
      meta: item.url ? "Syllabus Coverage & Download" : "Syllabus Coverage Preview | PDF link pending upload",
      triggerBtn,
      renderContent: (box) => {
        box.append(
          el("p", null, item.summary),
          el("h3", null, "Included chapters and units"),
          el("ul", null, ...item.chapters.map((c) => el("li", null, c))),
          el("h3", null, "Download status"),
          item.url
            ? el("a", { href: item.url, target: "_blank", rel: "noopener noreferrer", class: "btn btn-primary" }, "Open Resource PDF")
            : el("p", null, "Resource link placeholder: set the `url` for the notes.")
        );
      }
    });
  }

  function renderResources() {
    const matches = STUDY_RESOURCES_DATA.filter((item) =>
      (resExam.value === "ALL" || item.exam === resExam.value) &&
      (resType.value === "ALL" || item.type === resType.value) &&
      (resSubject.value === "ALL" || item.subject === resSubject.value)
    );
    emptyBox.hidden = matches.length > 0;
    grid.hidden = matches.length === 0;
    grid.replaceChildren(...matches.map((item) => {
      const btn = el("button", { type: "button", class: "btn btn-secondary" }, "Preview Chapters");
      btn.addEventListener("click", () => openPreview(item, btn));
      return el("article", { class: "resource-item" },
        el("div", null,
          el("div", { class: "resource-meta" },
            el("span", { class: "resource-tag resource-tag-exam" }, item.exam),
            el("span", { class: "resource-tag" }, item.type),
            el("span", { class: "resource-tag" }, item.subject)
          ),
          el("h3", null, item.title),
          el("p", null, item.summary)
        ),
        el("div", { class: "resource-actions" },
          el("span", { class: "resource-status" }, item.url ? "PDF ready" : "PDF link: Coming soon"),
          btn
        )
      );
    }));
  }

  [resExam, resType, resSubject].forEach((s) => s.addEventListener("change", renderResources));
  document.getElementById("resource-reset").addEventListener("click", () => {
    resExam.value = resType.value = resSubject.value = "ALL";
    renderResources();
  });

  renderResources();
})();
