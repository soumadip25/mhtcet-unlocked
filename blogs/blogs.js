(() => {
  "use strict";
  const { el } = window.MHTCET;

  const BLOG_CATEGORIES_DATA = [
    { id: "all", label: "All Guides" },
    { id: "admission", label: "Admission Process" },
    { id: "strategy", label: "Exam Strategy" }
  ];

  // Paste a new blog object into BLOGS_DATA below to publish an article without editing HTML.
  const BLOGS_DATA = [
    {
      id: "roadmap-to-admission",
      category: "admission",
      categoryLabel: "Admission Process",
      title: "Roadmap to Admission: From Registration to College Admission",
      readTime: "6 min read",
      summary: "A complete walkthrough of MHT-CET registration, HSC eligibility checks, CAP document verification, merit grievances, option form ordering, and Freeze vs Betterment.",
      sections: [
        {
          heading: "1. Exam registration and HSC eligibility check",
          paragraphs: [
            "Admission begins months before college counseling opens. When filling the MHT-CET form on cetcell.mahacet.org, confirm that your name, date of birth, gender, and category match your Class X and XII documents letter for letter.",
            "Keep track of HSC Board eligibility as well: engineering admissions require Physics and Mathematics plus Chemistry, Biotechnology, Biology, or a Technical Vocational subject above the minimum aggregate threshold published in the CET Cell Information Brochure."
          ]
        },
        {
          heading: "2. Scorecard release does not start CAP automatically",
          paragraphs: [
            "Many students wait for a college call after receiving their MHT-CET percentile. In Maharashtra, you must register separately for the Centralized Admission Process (CAP) on the FE or Pharmacy portal once CET Cell announces the counselling schedule."
          ]
        },
        {
          heading: "3. Document verification and Provisional Merit List",
          paragraphs: [
            "During CAP registration, you submit scanned certificates for E-Scrutiny or visit a Physical Facilitation Center. Watch your dashboard until the status reads Verified.",
            "Next comes the Provisional Merit List. Inspect your State General Merit Rank, Home University status (decided by where you passed Class XII), and reservation tags. If anything looks wrong, file a grievance before the Final Merit List locks."
          ]
        },
        {
          heading: "4. Building a smart Option Form and handling Freeze vs Betterment",
          paragraphs: [
            "List colleges strictly in the order you genuinely want to attend, not in the order you think is safe. An allotment at Preference #1 triggers an Auto-Freeze, ending your participation in later rounds.",
            "If you receive Preference #2 or lower and want to try for higher choices in the next round, select Not Freeze (Betterment) and pay the seat acceptance fee online. Only Freeze and report physically to the college with original documents when you are ready to lock the seat."
          ]
        }
      ]
    },
    {
      id: "prepare-last-2-months",
      category: "strategy",
      categoryLabel: "Exam Strategy",
      title: "How to Prepare for MHT-CET in the Last 2 Months",
      readTime: "7 min read",
      summary: "An actionable 8-week plan balancing Maharashtra State Board textbooks, Class 11 selective revision, timed 90-minute CBT mocks, and zero-negative-marking execution.",
      sections: [
        {
          heading: "Weeks 1 to 3: Lock down HSC Class XII textbook fundamentals",
          paragraphs: [
            "Roughly 80% of MHT-CET questions come from the Class XII Maharashtra State Board syllabus. Do not chase obscure reference books right now. Read Inorganic and Organic Chemistry chapters directly from the HSC textbook, including named reactions, tables, and exceptions.",
            "For Physics and Mathematics, build a single notebook of core formulas and standard result shortcuts so you can revise an entire chapter in 15 minutes."
          ]
        },
        {
          heading: "Weeks 4 to 5: Add high-yield Class XI chapters and topic PYQs",
          paragraphs: [
            "Class XI contributes about 20% of the paper. Instead of trying to master all of Class XI from scratch, prioritize chapters that connect directly to Class XII: Kinematics, Gravitation, Rotational basics, Chemical Bonding, Hydrocarbons, Trigonometry, Straight Lines, and Limits.",
            "Solve past MHT-CET questions (PYQs) topic by topic with a timer. MHT-CET rewards speed and accuracy over ultra-long derivations."
          ]
        },
        {
          heading: "Weeks 6 to 8: Train for the two 90-minute CBT slots",
          paragraphs: [
            "In the real exam, Physics and Chemistry share the first 90 minutes (100 questions), and Mathematics (50 questions) or Biology (100 questions) gets the final 90 minutes. You cannot move unused time from slot one to slot two.",
            "Take at least two full-length mocks per week in that exact 90 + 90 minute split. Aim to finish Chemistry in 30 to 35 minutes so Physics gets 55+ minutes."
          ]
        },
        {
          heading: "Exam-day rule: zero negative marking",
          paragraphs: [
            "MHT-CET has no negative marking. Never leave a question unanswered. Solve sure-shot questions in the first pass, mark lengthy calculations for the second pass, and use the final 4 minutes of each 90-minute slot to eliminate options and fill every remaining bubble."
          ]
        }
      ]
    }
  ];

  const filtersEl = document.getElementById("blog-filters");
  const listEl = document.getElementById("blog-list");
  const emptyEl = document.getElementById("blog-empty");
  const searchInput = document.getElementById("blog-search");
  let activeFilter = "all";

  function openArticle(post, triggerBtn) {
    window.MHTCETDialog?.open({
      category: post.categoryLabel,
      title: post.title,
      meta: `${post.readTime} | MHTCET Unlocked Study Guide`,
      triggerBtn,
      renderContent: (box) => post.sections.forEach((sec) => {
        box.append(el("h3", null, sec.heading), ...sec.paragraphs.map((p) => el("p", null, p)));
      })
    });
  }

  function syncChips() {
    filtersEl?.querySelectorAll(".filter-chip").forEach((c) => {
      const active = c.dataset.filter === activeFilter;
      c.classList.toggle("is-active", active);
      c.setAttribute("aria-pressed", String(active));
    });
  }

  function renderBlogs() {
    const q = searchInput.value.trim().toLowerCase();
    const matches = BLOGS_DATA.filter((p) =>
      (activeFilter === "all" || p.category === activeFilter) &&
      (!q || `${p.title} ${p.summary} ${p.categoryLabel}`.toLowerCase().includes(q))
    );
    emptyEl.hidden = matches.length > 0;
    listEl.replaceChildren(...matches.map((post) => {
      const btn = el("button", { type: "button", class: "btn btn-secondary" }, "Read Full Guide");
      btn.addEventListener("click", () => openArticle(post, btn));
      return el("article", { class: "blog-entry" },
        el("div", null,
          el("div", { class: "blog-meta" }, el("span", null, post.categoryLabel), el("span", null, post.readTime)),
          el("h2", null, post.title),
          el("p", null, post.summary)
        ),
        btn
      );
    }));
  }

  filtersEl?.replaceChildren(...BLOG_CATEGORIES_DATA.map((cat) =>
    el("button", {
      type: "button",
      class: "filter-chip",
      "data-filter": cat.id,
      on: { click: () => { activeFilter = cat.id; syncChips(); renderBlogs(); } }
    }, cat.label)
  ));
  syncChips();

  searchInput.addEventListener("input", renderBlogs);
  document.getElementById("blog-reset").addEventListener("click", () => {
    activeFilter = "all";
    searchInput.value = "";
    syncChips();
    renderBlogs();
  });

  renderBlogs();
})();
