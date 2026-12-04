(() => {
  "use strict";
  const { el, onAuthChange } = window.MHTCET;

  const STREAM_SNAPSHOTS = [
    {
      id: "PCM",
      label: "PCM (Engineering / Tech)",
      summary: "PCM Stream (200 Marks): Physics (50) + Chemistry (50) in Slot 1 (90 min), followed by Mathematics (50 Qs x 2 marks = 100) in Slot 2 (90 min). Zero negative marking."
    },
    {
      id: "PCB",
      label: "PCB (Pharmacy)",
      summary: "PCB Stream (200 Marks): Physics (50) + Chemistry (50) in Slot 1 (90 min), followed by Biology (100 Qs x 1 mark = 100) in Slot 2 (90 min). Zero negative marking."
    }
  ];

  const PORTAL_FEATURE_DATA = {
    tag: "Notes + Question Banks",
    title: "Dual Prep for HSC Boards & MHT-CET",
    description: "About 80% of MHT-CET comes from Class XII Maharashtra State Board textbooks. Visit the About & Notes Library to filter revision notes and question banks by Boards, MHT-CET, and subject.",
    ctaLabel: "Open About & Notes Library",
    href: "about/about.html"
  };

  // Paste a new object here to add another destination card on the home page without touching HTML.
  const PORTAL_CARDS_DATA = [
    {
      title: "Exam Pattern & Syllabus Split",
      description: "Compare PCM vs PCB marks, 90-minute CBT slots, and zero negative marking rules.",
      actionLabel: "View pattern",
      href: "exam-pattern/exam-pattern.html"
    },
    {
      title: "CAP Admission Roadmap",
      description: "Walk through all 5 counselling stages and track your verification documents.",
      actionLabel: "View roadmap",
      href: "roadmap/roadmap.html"
    },
    {
      title: "Score Planner & Cutoff Tiers",
      description: "Diagnose your mock test score balance and browse reference percentile tiers.",
      actionLabel: "Open tools",
      href: "planner/planner.html"
    },
    {
      title: "MHT-CET & Board Exam Blogs",
      description: "Read complete guides on admission steps and last-two-month revision planning.",
      actionLabel: "Read blogs",
      href: "blogs/blogs.html"
    }
  ];

  const switcherEl = document.getElementById("stream-switcher");
  const snapshotEl = document.getElementById("stream-snapshot");

  function selectStream(id) {
    const match = STREAM_SNAPSHOTS.find((s) => s.id === id) || STREAM_SNAPSHOTS[0];
    if (snapshotEl) snapshotEl.textContent = match.summary;
    switcherEl?.querySelectorAll(".stream-chip").forEach((btn) => {
      const active = btn.dataset.stream === match.id;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  if (switcherEl) {
    switcherEl.replaceChildren(...STREAM_SNAPSHOTS.map((s) =>
      el("button", { type: "button", class: "stream-chip", "data-stream": s.id, on: { click: () => selectStream(s.id) } }, s.label)
    ));
    selectStream(STREAM_SNAPSHOTS[0].id);
  }

  document.getElementById("portal-feature")?.replaceChildren(
    el("span", { class: "portal-tag" }, PORTAL_FEATURE_DATA.tag),
    el("h3", null, PORTAL_FEATURE_DATA.title),
    el("p", null, PORTAL_FEATURE_DATA.description),
    el("a", { href: PORTAL_FEATURE_DATA.href, class: "btn btn-primary" }, PORTAL_FEATURE_DATA.ctaLabel)
  );

  document.getElementById("portal-links")?.replaceChildren(...PORTAL_CARDS_DATA.map((c) =>
    el("a", { href: c.href, class: "portal-row" },
      el("div", null, el("h3", null, c.title), el("p", null, c.description)),
      el("span", { class: "portal-go" }, c.actionLabel)
    )
  ));

  const primaryCta = document.getElementById("home-primary-cta");
  const secondaryCta = document.getElementById("home-secondary-cta");
  const authNotice = document.getElementById("home-auth-notice");

  onAuthChange?.((user) => {
    if (!primaryCta || !secondaryCta || !authNotice) return;
    if (user) {
      primaryCta.href = "about/about.html";
      primaryCta.textContent = "Explore Notes & Question Banks";
      secondaryCta.href = "planner/planner.html";
      secondaryCta.textContent = "Open Score & Cutoff Planner";
      const label = (user.displayName && user.displayName.trim()) || user.email || "Student";
      authNotice.replaceChildren(
        document.createTextNode(`Signed in as ${label} — full portal access unlocked.`)
      );
    } else {
      primaryCta.href = "auth/auth.html";
      primaryCta.textContent = "Login to Access Full Portal";
      secondaryCta.href = "about/about.html";
      secondaryCta.textContent = "Explore Notes & Question Banks";
      authNotice.replaceChildren(
        document.createTextNode("Notes, Exam Pattern, CAP Roadmap, Score Planner, and Blogs require a free "),
        el("a", { href: "auth/auth.html" }, "Student Login"),
        document.createTextNode(".")
      );
    }
  });
})();
