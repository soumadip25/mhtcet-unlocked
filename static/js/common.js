(() => {
  "use strict";

  // Add or reorder site navigation links here; every page renders header & footer from this list.
  const NAV_ITEMS = [
    { id: "home", label: "Home", href: "index.html" },
    { id: "about", label: "About & Notes", href: "about/about.html" },
    { id: "exam-pattern", label: "Exam Pattern", href: "exam-pattern/exam-pattern.html" },
    { id: "roadmap", label: "CAP Roadmap", href: "roadmap/roadmap.html" },
    { id: "planner", label: "Score Planner", href: "planner/planner.html" },
    { id: "blogs", label: "Blogs", href: "blogs/blogs.html" },
    { id: "join", label: "Contact Us", href: "join/join.html", cta: true }
  ];

  const { root: basePath = ".", page: currentPage = "home" } = document.documentElement.dataset;
  const resolve = (p) => `${basePath}/${p}`;

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (k === "class") node.className = v;
        else if (k === "on") Object.entries(v).forEach(([ev, fn]) => node.addEventListener(ev, fn));
        else if (v !== undefined && v !== null) node.setAttribute(k, String(v));
      }
    }
    for (const c of children) {
      if (c !== undefined && c !== null) node.append(typeof c === "string" ? document.createTextNode(c) : c);
    }
    return node;
  }

  const LOGO_URL = resolve("static/assets/logo.png");
  if (!document.querySelector('link[rel="icon"]')) {
    document.head.appendChild(el("link", { rel: "icon", type: "image/png", href: LOGO_URL }));
  }

  const header = document.getElementById("site-header");
  if (header) {
    const menuBtn = el("button", { type: "button", id: "menu-toggle", class: "menu-toggle", "aria-expanded": "false", "aria-controls": "primary-nav" },
      el("span", { class: "menu-bars", "aria-hidden": "true" }),
      el("span", { class: "menu-label" }, "Menu")
    );
    const nav = el("nav", { id: "primary-nav", class: "primary-nav", "aria-label": "Primary" },
      el("ul", { class: "nav-list" },
        ...NAV_ITEMS.map((i) => el("li", null,
          el("a", {
            href: resolve(i.href),
            class: i.cta ? "nav-link nav-link-cta" : "nav-link",
            "aria-current": i.id === currentPage ? "page" : null
          }, i.label)
        ))
      )
    );
    header.replaceChildren(el("div", { class: "container header-inner" },
      el("a", { href: resolve("index.html"), class: "brand", "aria-label": "MHTCET Unlocked home" },
        el("img", { src: LOGO_URL, alt: "MHTCET Unlocked logo", width: 40, height: 40, class: "brand-logo" }),
        el("span", { class: "brand-text" }, "MHTCET ", el("span", { class: "brand-accent" }, "Unlocked"))
      ),
      el("div", { class: "header-controls" }, menuBtn),
      nav
    ));

    const toggleMenu = (open) => {
      nav.classList.toggle("is-open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
    };
    menuBtn.addEventListener("click", () => toggleMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
    nav.addEventListener("click", (e) => { if (e.target.matches("a.nav-link") && window.innerWidth < 980) toggleMenu(false); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && nav.classList.contains("is-open")) { toggleMenu(false); menuBtn.focus(); }
    });
  }

  const footer = document.getElementById("site-footer");
  if (footer) {
    footer.replaceChildren(
      el("div", { class: "container footer-inner" },
        el("div", { class: "footer-brand" },
          el("strong", null, "MHTCET Unlocked"),
          el("p", null, "Notes, question banks, and CAP guidance for Maharashtra students. Verify official schedules at ",
            el("a", { href: "https://cetcell.mahacet.org/", target: "_blank", rel: "noopener noreferrer" }, "cetcell.mahacet.org"), "."
          )
        ),
        el("nav", { class: "footer-nav", "aria-label": "Footer navigation" },
          ...NAV_ITEMS.filter((i) => i.id !== currentPage).map((i) => el("a", { href: resolve(i.href) }, i.label))
        )
      ),
      el("div", { class: "container footer-logo-bar" },
        el("a", { href: resolve("index.html"), class: "footer-logo-link", "aria-label": "MHTCET Unlocked home" },
          el("img", { src: LOGO_URL, alt: "MHTCET Unlocked logo", width: 64, height: 64, class: "footer-logo" })
        )
      )
    );
  }

  const dialog = document.getElementById("reader-dialog");
  let dialogApi = null;
  if (dialog) {
    const closeBtn = document.getElementById("dialog-close");
    let lastTrigger = null;
    const close = () => {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
      if (lastTrigger) lastTrigger.focus();
    };
    closeBtn?.addEventListener("click", close);
    dialog.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
    dialog.addEventListener("click", (e) => { if (e.target === dialog) close(); });

    dialogApi = {
      open({ category, title, meta, renderContent, triggerBtn }) {
        lastTrigger = triggerBtn;
        document.getElementById("dialog-category").textContent = category;
        document.getElementById("dialog-title").textContent = title;
        document.getElementById("dialog-meta").textContent = meta;
        const body = document.getElementById("dialog-body");
        body.replaceChildren();
        renderContent(body);
        if (typeof dialog.showModal === "function") dialog.showModal();
        else dialog.setAttribute("open", "");
        closeBtn?.focus();
      },
      close
    };
  }

  window.MHTCET = { el };
  if (dialogApi) window.MHTCETDialog = dialogApi;
})();
