(() => {
  "use strict";

  // Edit shared navigation, footer, and home contact strip content in SITE_SHARED_DATA without touching HTML.
  const SITE_SHARED_DATA = {
    brand: {
      name: "MHTCET",
      accent: "Unlocked",
      fullName: "MHTCET Unlocked",
      footerSummary: "Notes, question banks, and CAP guidance for Maharashtra students. Verify official schedules at ",
      officialSiteLabel: "cetcell.mahacet.org",
      officialSiteUrl: "https://cetcell.mahacet.org/"
    },
    navItems: [
      { id: "home", label: "Home", href: "index.html" },
      { id: "about", label: "About & Notes", href: "about/about.html" },
      { id: "exam-pattern", label: "Exam Pattern", href: "exam-pattern/exam-pattern.html" },
      { id: "roadmap", label: "CAP Roadmap", href: "roadmap/roadmap.html" },
      { id: "planner", label: "Score Planner", href: "planner/planner.html" },
      { id: "blogs", label: "Blogs", href: "blogs/blogs.html" },
      { id: "join", label: "Contact Us", href: "join/join.html", cta: true }
    ],
    homeContact: {
      heading: "Contact us",
      description: "Questions about HSC Board or MHT-CET notes, CAP roadmaps, cutoff bands, or site issues? Reach out to our team directly.",
      ctaLabel: "Contact Us",
      ctaHref: "join/join.html"
    }
  };
  const NAV_ITEMS = SITE_SHARED_DATA.navItems;

  const { root: basePath = ".", page: currentPage = "home" } = document.documentElement.dataset;
  const resolve = (p) => `${basePath}/${p}`;
  const SESSION_COOKIE_NAME = "__session";

  function isPublicRoute() {
    if (document.documentElement.dataset.protected === "true") return false;
    const p = window.location.pathname;
    return (
      p === "/" ||
      p === "/index.html" ||
      p === "/auth/auth.html" ||
      p === "/auth" ||
      p === "/auth/" ||
      currentPage === "home" ||
      currentPage === "auth"
    );
  }

  function setSessionCookie(token) {
    if (!token) return;
    const secureAttr = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; SameSite=Lax${secureAttr}`;
  }

  function clearSessionCookie() {
    const secureAttr = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${secureAttr}`;
  }

  async function syncFreshTokenOrLogout(fb, user) {
    if (!user || !user.emailVerified) {
      clearSessionCookie();
      return false;
    }
    try {
      const tokenResult = await user.getIdTokenResult();
      const expMs = Date.parse(tokenResult.expirationTime);
      const token = Number.isFinite(expMs) && expMs <= Date.now() + 30000
        ? await user.getIdToken(true)
        : tokenResult.token;
      setSessionCookie(token);
      return true;
    } catch {
      clearSessionCookie();
      try { await fb.authSdk.signOut(fb.auth); } catch { /* ignore */ }
      return false;
    }
  }

  function redirectToLogin() {
    const authUrl = new URL(resolve("auth/auth.html"), window.location.href);
    authUrl.searchParams.set("redirect", window.location.pathname + window.location.search);
    window.location.replace(authUrl.href);
  }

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

  let firebasePromise = null;
  let currentUser = null;
  let authInitialized = false;
  let authTransactionActive = false;
  const authListeners = new Set();

  function getFirebase() {
    if (!firebasePromise) {
      const configUrl = new URL(resolve("static/js/firebase-config.js"), window.location.href).href;
      firebasePromise = import(configUrl).then((fb) => {
        if (typeof fb.authSdk.onIdTokenChanged === "function") {
          fb.authSdk.onIdTokenChanged(fb.auth, async (user) => {
            await syncFreshTokenOrLogout(fb, user);
          });
        }

        fb.authSdk.onAuthStateChanged(fb.auth, async (user) => {
          if (user && !user.emailVerified) {
            clearSessionCookie();
            currentUser = null;
            authInitialized = true;
            if (!authTransactionActive) {
              try { await fb.authSdk.signOut(fb.auth); } catch { /* ignore */ }
            }
            renderNavAuth(null);
            authListeners.forEach((cb) => {
              try { cb(null); } catch { /* listener error isolated */ }
            });
            if (!isPublicRoute()) {
              redirectToLogin();
              return;
            }
            document.documentElement.style.visibility = "visible";
            return;
          }

          const validSession = user ? await syncFreshTokenOrLogout(fb, user) : false;
          currentUser = validSession ? user : null;
          authInitialized = true;

          if (currentUser) {
            document.documentElement.style.visibility = "visible";
          } else {
            clearSessionCookie();
            if (!isPublicRoute()) {
              redirectToLogin();
              return;
            }
            document.documentElement.style.visibility = "visible";
          }

          renderNavAuth(currentUser);
          authListeners.forEach((cb) => {
            try { cb(currentUser); } catch { /* listener error isolated */ }
          });
        });

        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible" && fb.auth.currentUser) {
            syncFreshTokenOrLogout(fb, fb.auth.currentUser);
          }
        });
        return fb;
      });
    }
    return firebasePromise;
  }

  function onAuthChange(cb) {
    authListeners.add(cb);
    if (authInitialized) cb(currentUser);
    return () => authListeners.delete(cb);
  }

  function getDisplayLabel(user) {
    if (!user) return "";
    if (user.displayName && user.displayName.trim()) return user.displayName.trim();
    if (user.email) return user.email;
    return "Student";
  }

  const navAuthSlot = el("li", { id: "nav-auth-slot", class: "nav-auth-slot" });

  function renderNavAuth(user) {
    if (!navAuthSlot) return;
    if (user) {
      const label = getDisplayLabel(user);
      const initial = label.charAt(0).toUpperCase() || "S";
      const logoutBtn = el("button", {
        type: "button",
        class: "nav-auth-logout",
        on: {
          click: async () => {
            logoutBtn.disabled = true;
            logoutBtn.textContent = "Logging out...";
            clearSessionCookie();
            try {
              const { auth, authSdk } = await getFirebase();
              await authSdk.signOut(auth);
            } catch (err) {
              console.error("Logout failed:", err?.code || "unknown");
              logoutBtn.disabled = false;
              logoutBtn.textContent = "Logout";
            }
          }
        }
      }, "Logout");

      navAuthSlot.replaceChildren(
        el("div", { class: "nav-auth-user" },
          el("a", {
            href: resolve("auth/auth.html"),
            class: "nav-user-badge",
            title: user.email ? `Signed in as ${user.email}` : label,
            "aria-current": currentPage === "auth" ? "page" : null
          },
            el("span", { class: "nav-user-avatar", "aria-hidden": "true" }, initial),
            el("span", { class: "nav-user-name" }, label)
          ),
          logoutBtn
        )
      );
      return;
    }

    navAuthSlot.replaceChildren(
      el("a", {
        href: resolve("auth/auth.html"),
        class: "nav-link nav-auth-login",
        "aria-current": currentPage === "auth" ? "page" : null
      }, "Student Login")
    );
  }

  renderNavAuth(null);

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
        )),
        navAuthSlot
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
    nav.addEventListener("click", (e) => {
      if (e.target.closest("a.nav-link, a.nav-user-badge, button.nav-auth-logout") && window.innerWidth < 980) {
        toggleMenu(false);
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && nav.classList.contains("is-open")) { toggleMenu(false); menuBtn.focus(); }
    });
  }

  const footer = document.getElementById("site-footer");
  if (footer) {
    footer.replaceChildren(
      el("div", { class: "container footer-inner" },
        el("div", { class: "footer-brand" },
          el("strong", null, SITE_SHARED_DATA.brand.fullName),
          el("p", null, SITE_SHARED_DATA.brand.footerSummary,
            el("a", { href: SITE_SHARED_DATA.brand.officialSiteUrl, target: "_blank", rel: "noopener noreferrer" }, SITE_SHARED_DATA.brand.officialSiteLabel), "."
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

  const homeContactStrip = document.getElementById("home-contact-strip");
  if (homeContactStrip) {
    const hc = SITE_SHARED_DATA.homeContact;
    homeContactStrip.replaceChildren(
      el("div", null,
        el("h2", null, hc.heading),
        el("p", null, hc.description)
      ),
      el("a", { href: resolve(hc.ctaHref), class: "btn btn-primary" }, hc.ctaLabel)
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

  window.MHTCET = {
    el,
    resolve,
    getFirebase,
    onAuthChange,
    setSessionCookie,
    clearSessionCookie,
    setAuthTransactionActive: (active) => { authTransactionActive = Boolean(active); },
    refreshAuthUI: () => renderNavAuth(currentUser),
    getCurrentUser: () => currentUser
  };
  if (dialogApi) window.MHTCETDialog = dialogApi;

  // Kick off shared Firebase Auth state listener across all pages.
  getFirebase().catch((err) => {
    console.warn("Firebase initialization skipped:", err?.code || "unavailable");
    if (!isPublicRoute()) {
      clearSessionCookie();
      redirectToLogin();
    }
  });
})();
