(() => {
  "use strict";
  const { el, resolve, getFirebase, onAuthChange } = window.MHTCET;

  const tabs = Array.from(document.querySelectorAll(".auth-tab"));
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");
  const formsWrap = document.getElementById("auth-forms-wrap");
  const signedInBox = document.getElementById("auth-signed-in");
  const loadingBox = document.getElementById("auth-loading");
  const errorBox = document.getElementById("auth-error");
  const successBox = document.getElementById("auth-success");

  const loginEmail = document.getElementById("login-email");
  const loginPassword = document.getElementById("login-password");
  const loginSubmit = document.getElementById("login-submit");

  const registerName = document.getElementById("register-name");
  const registerEmail = document.getElementById("register-email");
  const registerPassword = document.getElementById("register-password");
  const registerSubmit = document.getElementById("register-submit");

  const googleBtn = document.getElementById("google-signin-btn");
  const profileLogoutBtn = document.getElementById("profile-logout-btn");

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function showError(messages) {
    successBox.hidden = true;
    const list = Array.isArray(messages) ? messages : [messages];
    errorBox.hidden = false;
    if (list.length === 1) {
      errorBox.textContent = list[0];
    } else {
      errorBox.replaceChildren(
        el("strong", null, "Please fix the following:"),
        el("ul", null, ...list.map((m) => el("li", null, m)))
      );
    }
    errorBox.focus();
  }

  function showSuccess(message) {
    errorBox.hidden = true;
    successBox.hidden = false;
    successBox.textContent = message;
  }

  function clearAlerts() {
    errorBox.hidden = true;
    successBox.hidden = true;
  }

  function mapAuthError(err) {
    const code = err?.code || "";
    const map = {
      "auth/invalid-email": "Enter a valid email address.",
      "auth/user-disabled": "This account has been disabled.",
      "auth/user-not-found": "Incorrect email or password. Please check and try again.",
      "auth/wrong-password": "Incorrect email or password. Please check and try again.",
      "auth/invalid-credential": "Incorrect email or password. Please check and try again.",
      "auth/email-already-in-use": "An account with this email already exists. Try logging in instead.",
      "auth/weak-password": "Password must be at least 6 characters long.",
      "auth/popup-closed-by-user": "Google sign-in was cancelled before completion.",
      "auth/popup-blocked": "Popup was blocked by your browser. Allow popups and try again.",
      "auth/unauthorized-domain": "This domain is not authorized in Firebase Authentication settings.",
      "auth/operation-not-allowed": "This sign-in provider is not enabled in Firebase Authentication.",
      "auth/too-many-requests": "Too many unsuccessful attempts. Please wait a few minutes before trying again.",
      "auth/network-request-failed": "Network error. Check your internet connection and try again."
    };
    return map[code] || err?.message || "Authentication failed. Please try again.";
  }

  function switchAuthTab(key) {
    clearAlerts();
    tabs.forEach((tab) => {
      const active = tab.dataset.authTab === key;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
      tab.setAttribute("tabindex", active ? "0" : "-1");
    });
    loginForm.hidden = key !== "login";
    registerForm.hidden = key !== "register";
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => switchAuthTab(tab.dataset.authTab));
    tab.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      const next = tabs[(idx + 1) % tabs.length];
      switchAuthTab(next.dataset.authTab);
      next.focus();
    });
  });

  document.querySelectorAll(".password-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.toggleFor);
      if (!target) return;
      const reveal = target.type === "password";
      target.type = reveal ? "text" : "password";
      btn.textContent = reveal ? "Hide" : "Show";
      btn.setAttribute("aria-pressed", String(reveal));
      btn.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
    });
  });

  function setBusy(busy, activeLabel) {
    [loginSubmit, registerSubmit, googleBtn].forEach((b) => {
      if (b) b.disabled = busy;
    });
    loginSubmit.textContent = busy && activeLabel === "login" ? "Signing in..." : "Login to Account";
    registerSubmit.textContent = busy && activeLabel === "register" ? "Creating account..." : "Create Account";
    googleBtn.querySelector("span").textContent = busy && activeLabel === "google" ? "Connecting to Google..." : "Continue with Google";
  }

  async function saveUserProfileIfNew(fb, user, explicitName) {
    const { db, firestoreSdk } = fb;
    const userRef = firestoreSdk.doc(db, "users", user.uid);
    const snap = await firestoreSdk.getDoc(userRef);
    if (!snap.exists()) {
      await firestoreSdk.setDoc(userRef, {
        name: (explicitName || user.displayName || "Student").trim(),
        email: user.email || "",
        targetExam: "MHT-CET",
        createdAt: firestoreSdk.serverTimestamp()
      });
    }
  }

  function getSafeRedirectTarget() {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("redirect");
    if (!raw || raw.startsWith("//") || /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(raw)) return null;
    try {
      const target = new URL(raw, window.location.href);
      if (target.origin !== window.location.origin) return null;
      if (target.pathname === "/auth/auth.html" || target.pathname === "/auth") return null;
      return target.href;
    } catch {
      return null;
    }
  }

  let redirectPending = false;
  async function completeAuthRedirect(user) {
    if (user) {
      const token = await user.getIdToken();
      window.MHTCET.setSessionCookie?.(token);
    }
    const target = getSafeRedirectTarget() || new URL(resolve("index.html"), window.location.href).href;
    redirectPending = true;
    window.location.replace(target);
  }

  function renderProfile(user) {
    loadingBox.hidden = true;
    if (user && !redirectPending) {
      const explicitRedirect = getSafeRedirectTarget();
      if (explicitRedirect) {
        user.getIdToken().then((token) => {
          window.MHTCET.setSessionCookie?.(token);
          redirectPending = true;
          window.location.replace(explicitRedirect);
        }).catch(() => {});
        return;
      }
      formsWrap.hidden = true;
      signedInBox.hidden = false;
      const displayName = (user.displayName && user.displayName.trim()) || user.email || "Student";
      document.getElementById("profile-avatar").textContent = displayName.charAt(0).toUpperCase() || "S";
      document.getElementById("profile-name").textContent = displayName;
      document.getElementById("profile-email").textContent = user.email || "";
      document.getElementById("profile-exam").textContent = "MHT-CET";

      getFirebase().then(async ({ db, firestoreSdk }) => {
        try {
          const snap = await firestoreSdk.getDoc(firestoreSdk.doc(db, "users", user.uid));
          if (snap.exists()) {
            const data = snap.data();
            if (data.name) document.getElementById("profile-name").textContent = data.name;
            if (data.targetExam) document.getElementById("profile-exam").textContent = data.targetExam;
          }
        } catch {
          // Keep Auth profile fields if Firestore read is unavailable.
        }
      }).catch(() => {});
    } else if (!user) {
      signedInBox.hidden = true;
      formsWrap.hidden = false;
    }
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlerts();
    const email = loginEmail.value.trim();
    const password = loginPassword.value;

    const checks = [
      [loginEmail, EMAIL_RE.test(email), "Enter a valid email address."],
      [loginPassword, password.length > 0, "Enter your password."]
    ];
    const errors = checks.filter(([f, ok]) => { f.setAttribute("aria-invalid", String(!ok)); return !ok; }).map(([, , msg]) => msg);
    if (errors.length > 0) {
      showError(errors);
      checks.find(([, ok]) => !ok)?.[0].focus();
      return;
    }

    setBusy(true, "login");
    try {
      const fb = await getFirebase();
      const cred = await fb.authSdk.signInWithEmailAndPassword(fb.auth, email, password);
      showSuccess("Signed in successfully. Redirecting...");
      await completeAuthRedirect(cred.user);
    } catch (err) {
      showError(mapAuthError(err));
    } finally {
      setBusy(false, null);
    }
  });

  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlerts();
    const name = registerName.value.trim();
    const email = registerEmail.value.trim();
    const password = registerPassword.value;

    const checks = [
      [registerName, name.length >= 2, "Enter your full name (at least 2 characters)."],
      [registerEmail, EMAIL_RE.test(email), "Enter a valid email address."],
      [registerPassword, password.length >= 6, "Password must be at least 6 characters."]
    ];
    const errors = checks.filter(([f, ok]) => { f.setAttribute("aria-invalid", String(!ok)); return !ok; }).map(([, , msg]) => msg);
    if (errors.length > 0) {
      showError(errors);
      checks.find(([, ok]) => !ok)?.[0].focus();
      return;
    }

    setBusy(true, "register");
    try {
      const fb = await getFirebase();
      const cred = await fb.authSdk.createUserWithEmailAndPassword(fb.auth, email, password);
      await fb.authSdk.updateProfile(cred.user, { displayName: name });
      await saveUserProfileIfNew(fb, cred.user, name);
      if (typeof fb.authSdk.sendEmailVerification === "function") {
        fb.authSdk.sendEmailVerification(cred.user).catch(() => {});
      }
      window.MHTCET.refreshAuthUI?.();
      showSuccess("Account created! We sent an optional verification link to your email. Redirecting...");
      await completeAuthRedirect(cred.user);
    } catch (err) {
      showError(mapAuthError(err));
    } finally {
      setBusy(false, null);
    }
  });

  googleBtn.addEventListener("click", async () => {
    clearAlerts();
    setBusy(true, "google");
    try {
      const fb = await getFirebase();
      const provider = new fb.authSdk.GoogleAuthProvider();
      const cred = await fb.authSdk.signInWithPopup(fb.auth, provider);
      await saveUserProfileIfNew(fb, cred.user, cred.user.displayName);
      showSuccess("Signed in with Google. Redirecting...");
      await completeAuthRedirect(cred.user);
    } catch (err) {
      showError(mapAuthError(err));
    } finally {
      setBusy(false, null);
    }
  });

  profileLogoutBtn.addEventListener("click", async () => {
    profileLogoutBtn.disabled = true;
    profileLogoutBtn.textContent = "Logging out...";
    window.MHTCET.clearSessionCookie?.();
    try {
      const { auth, authSdk } = await getFirebase();
      await authSdk.signOut(auth);
    } catch (err) {
      showError(mapAuthError(err));
    } finally {
      profileLogoutBtn.disabled = false;
      profileLogoutBtn.textContent = "Logout";
    }
  });

  if (window.location.hash === "#register") switchAuthTab("register");

  loadingBox.hidden = false;
  formsWrap.hidden = true;
  onAuthChange((user) => renderProfile(user));
  getFirebase().catch(() => {
    loadingBox.hidden = true;
    formsWrap.hidden = false;
    showError("Firebase configuration is unavailable. Verify static/js/firebase-config.js and serve the site over HTTP(S).");
  });
})();
