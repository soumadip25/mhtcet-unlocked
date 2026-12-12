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
  const loginLockoutMsg = document.getElementById("login-lockout-msg");
  const resendWrap = document.getElementById("resend-verification-wrap");
  const resendBtn = document.getElementById("resend-verification-btn");
  const forgotPasswordBtn = document.getElementById("forgot-password-btn");

  const registerName = document.getElementById("register-name");
  const registerEmail = document.getElementById("register-email");
  const registerPassword = document.getElementById("register-password");
  const registerSubmit = document.getElementById("register-submit");

  const googleBtn = document.getElementById("google-signin-btn");
  const profileLogoutBtn = document.getElementById("profile-logout-btn");

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const DISPOSABLE_EMAIL_DOMAINS = new Set([
    "mailinator.com",
    "tempmail.com",
    "10minutemail.com",
    "guerrillamail.com",
    "yopmail.com",
    "trashmail.com",
    "throwawaymail.com",
    "fakeinbox.com",
    "getnada.com",
    "sharklasers.com"
  ]);
  const LOGIN_GUARD_KEY = "mhtcet_auth_rate_limit_v1";
  const RESET_GUARD_KEY = "mhtcet_reset_cooldown_v1";
  const MAX_FAILED_ATTEMPTS = 5;
  const FIRST_LOCKOUT_MS = 60 * 1000;
  const ESCALATED_LOCKOUT_MS = 5 * 60 * 1000;
  const RESET_COOLDOWN_MS = 60 * 1000;
  const MIN_SUBMIT_INTERVAL_MS = 1500;

  let authInFlight = false;
  let lastAuthSubmitAt = 0;
  let lockoutTimerId = null;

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

  function isDisposableEmail(email) {
    const parts = normalizeEmail(email).split("@");
    const domain = parts[1] || "";
    if (!domain) return false;
    if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return true;
    for (const blocked of DISPOSABLE_EMAIL_DOMAINS) {
      if (domain.endsWith(`.${blocked}`)) return true;
    }
    return false;
  }

  function mapAuthError(err) {
    const code = err?.code || "";
    const map = {
      "auth/invalid-email": "Enter a valid email address.",
      "auth/user-disabled": "This account has been disabled.",
      "auth/user-not-found": "Invalid email or password.",
      "auth/wrong-password": "Invalid email or password.",
      "auth/invalid-credential": "Invalid email or password.",
      "auth/email-already-in-use": "An account with this email already exists. Try logging in instead.",
      "auth/weak-password": "Password must be at least 6 characters long.",
      "auth/popup-closed-by-user": "Google sign-in was cancelled before completion.",
      "auth/popup-blocked": "Popup was blocked by your browser. Allow popups and try again.",
      "auth/unauthorized-domain": "This domain is not authorized in Firebase Authentication settings.",
      "auth/operation-not-allowed": "This sign-in provider is not enabled in Firebase Authentication.",
      "auth/too-many-requests": "Too many failed login attempts. Account login is temporarily locked for 5 minutes.",
      "auth/network-request-failed": "Network error. Check your internet connection and try again."
    };
    return map[code] || err?.message || "Authentication failed. Please try again.";
  }

  function normalizeEmail(email) {
    return (email || "").trim().toLowerCase();
  }

  function readGuardMap() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOGIN_GUARD_KEY) || "{}");
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeGuardMap(map) {
    try {
      localStorage.setItem(LOGIN_GUARD_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota / private mode restrictions.
    }
  }

  function getEntry(email) {
    const key = normalizeEmail(email);
    if (!key) return { count: 0, lockouts: 0, lockoutUntil: 0 };
    const map = readGuardMap();
    const rec = map[key];
    if (!rec || typeof rec !== "object") return { count: 0, lockouts: 0, lockoutUntil: 0 };
    return {
      count: Number.isFinite(rec.count) ? rec.count : 0,
      lockouts: Number.isFinite(rec.lockouts) ? rec.lockouts : 0,
      lockoutUntil: Number.isFinite(rec.lockoutUntil) ? rec.lockoutUntil : 0
    };
  }

  function getLockoutRemainingMs(email) {
    const entry = getEntry(email);
    return Math.max(0, entry.lockoutUntil - Date.now());
  }

  function formatCountdown(ms) {
    const totalSec = Math.max(1, Math.ceil(ms / 1000));
    if (totalSec < 60) return `${totalSec}s`;
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  }

  function stopLockoutTimer() {
    if (lockoutTimerId !== null) {
      window.clearInterval(lockoutTimerId);
      lockoutTimerId = null;
    }
  }

  function syncLockoutUi(email = loginEmail.value) {
    const remaining = getLockoutRemainingMs(email);
    if (remaining > 0) {
      loginLockoutMsg.hidden = false;
      loginLockoutMsg.textContent = `Too many failed attempts. Try again in ${formatCountdown(remaining)}.`;
      loginSubmit.disabled = true;
      if (lockoutTimerId === null) {
        lockoutTimerId = window.setInterval(() => {
          const left = getLockoutRemainingMs(loginEmail.value);
          if (left <= 0) {
            stopLockoutTimer();
            loginLockoutMsg.hidden = true;
            loginLockoutMsg.textContent = "";
            if (!authInFlight) loginSubmit.disabled = false;
          } else {
            loginLockoutMsg.textContent = `Too many failed attempts. Try again in ${formatCountdown(left)}.`;
            loginSubmit.disabled = true;
          }
        }, 1000);
      }
      return true;
    }

    stopLockoutTimer();
    loginLockoutMsg.hidden = true;
    loginLockoutMsg.textContent = "";
    if (!authInFlight) loginSubmit.disabled = false;
    return false;
  }

  function recordFailedLoginAttempt(email, forceFiveMinutes = false) {
    const key = normalizeEmail(email);
    if (!key) return;
    const map = readGuardMap();
    const prev = getEntry(key);
    const nextCount = prev.count + 1;
    let nextLockouts = prev.lockouts;
    let nextLockoutUntil = prev.lockoutUntil;

    if (forceFiveMinutes) {
      nextLockouts = Math.max(1, prev.lockouts + 1);
      nextLockoutUntil = Date.now() + ESCALATED_LOCKOUT_MS;
    } else if (nextCount >= MAX_FAILED_ATTEMPTS) {
      const duration = prev.lockouts >= 1 ? ESCALATED_LOCKOUT_MS : FIRST_LOCKOUT_MS;
      nextLockouts = prev.lockouts + 1;
      nextLockoutUntil = Date.now() + duration;
    }

    map[key] = {
      count: nextCount,
      lockouts: nextLockouts,
      lockoutUntil: nextLockoutUntil
    };
    writeGuardMap(map);
    syncLockoutUi(key);
  }

  function resetLoginAttempts(email) {
    const key = normalizeEmail(email);
    if (!key) return;
    const map = readGuardMap();
    if (key in map) {
      delete map[key];
      writeGuardMap(map);
    }
    syncLockoutUi(key);
  }

  function getResetRemainingMs(email) {
    const key = normalizeEmail(email);
    if (!key) return 0;
    try {
      const parsed = JSON.parse(localStorage.getItem(RESET_GUARD_KEY) || "{}");
      const until = Number(parsed?.[key] || 0);
      return Number.isFinite(until) ? Math.max(0, until - Date.now()) : 0;
    } catch {
      return 0;
    }
  }

  function setResetCooldown(email) {
    const key = normalizeEmail(email);
    if (!key) return;
    try {
      const parsed = JSON.parse(localStorage.getItem(RESET_GUARD_KEY) || "{}");
      const map = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
      map[key] = Date.now() + RESET_COOLDOWN_MS;
      localStorage.setItem(RESET_GUARD_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota / private mode restrictions.
    }
  }

  function switchAuthTab(key) {
    clearAlerts();
    if (resendWrap) resendWrap.hidden = true;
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
    authInFlight = busy;
    [registerSubmit, googleBtn, resendBtn, forgotPasswordBtn].forEach((b) => {
      if (b) b.disabled = busy;
    });
    if (loginSubmit) {
      loginSubmit.disabled = busy || getLockoutRemainingMs(loginEmail.value) > 0;
    }
    loginSubmit.textContent = busy && activeLabel === "login" ? "Signing in..." : "Login to Account";
    registerSubmit.textContent = busy && activeLabel === "register" ? "Creating account..." : "Create Account";
    googleBtn.querySelector("span").textContent = busy && activeLabel === "google" ? "Connecting to Google..." : "Continue with Google";
    if (resendBtn) {
      resendBtn.textContent = busy && activeLabel === "resend" ? "Sending link..." : "Resend verification link";
    }
    if (forgotPasswordBtn) {
      forgotPasswordBtn.textContent = busy && activeLabel === "reset" ? "Sending reset..." : "Forgot password?";
    }
  }

  async function ensureUserProfile(fb, user, explicitName) {
    const { db, firestoreSdk } = fb;
    const userRef = firestoreSdk.doc(db, "users", user.uid);
    const snap = await firestoreSdk.getDoc(userRef);
    const fallbackName = (explicitName || user.displayName || "Student").trim();
    if (!snap.exists()) {
      await firestoreSdk.setDoc(
        userRef,
        {
          name: fallbackName,
          email: user.email || "",
          targetExam: "MHT-CET",
          createdAt: firestoreSdk.serverTimestamp()
        },
        { merge: true }
      );
      return;
    }

    const existing = snap.data() || {};
    await firestoreSdk.setDoc(
      userRef,
      {
        name: existing.name || fallbackName,
        email: existing.email || user.email || "",
        targetExam: existing.targetExam || "MHT-CET",
        ...(existing.createdAt ? {} : { createdAt: firestoreSdk.serverTimestamp() })
      },
      { merge: true }
    );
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
    if (user && user.emailVerified && !redirectPending) {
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
    } else if (!user || !user.emailVerified) {
      signedInBox.hidden = true;
      formsWrap.hidden = false;
    }
  }

  loginEmail.addEventListener("input", () => {
    syncLockoutUi(loginEmail.value);
    if (resendWrap) resendWrap.hidden = true;
  });
  loginEmail.addEventListener("change", () => syncLockoutUi(loginEmail.value));

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlerts();
    if (resendWrap) resendWrap.hidden = true;
    if (authInFlight) return;

    const email = loginEmail.value.trim();
    const password = loginPassword.value;

    if (syncLockoutUi(email)) {
      showError("Login is temporarily locked due to repeated failed attempts. Please wait for the timer to expire.");
      return;
    }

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

    const now = Date.now();
    if (now - lastAuthSubmitAt < MIN_SUBMIT_INTERVAL_MS) {
      showError("Please wait a moment before trying again.");
      return;
    }
    lastAuthSubmitAt = now;

    setBusy(true, "login");
    window.MHTCET.setAuthTransactionActive?.(true);
    let fbRef = null;
    try {
      const fb = await getFirebase();
      fbRef = fb;
      const cred = await fb.authSdk.signInWithEmailAndPassword(fb.auth, email, password);
      if (typeof cred.user.reload === "function") {
        await cred.user.reload();
      }
      if (!cred.user.emailVerified) {
        await fb.authSdk.signOut(fb.auth);
        window.MHTCET.clearSessionCookie?.();
        window.MHTCET.refreshAuthUI?.();
        showError("Email not verified yet. Please click the verification link sent to your inbox.");
        if (resendWrap) resendWrap.hidden = false;
        return;
      }
      await cred.user.getIdToken(true);
      try {
        await ensureUserProfile(fb, cred.user, cred.user.displayName);
      } catch {
        // Non-blocking: profile check shouldn't block verified sign-in.
      }
      resetLoginAttempts(email);
      showSuccess("Signed in successfully. Redirecting...");
      await completeAuthRedirect(cred.user);
    } catch (err) {
      const code = err?.code || "";
      if (code === "auth/too-many-requests") {
        recordFailedLoginAttempt(email, true);
      } else if (
        code === "auth/invalid-credential" ||
        code === "auth/wrong-password" ||
        code === "auth/user-not-found"
      ) {
        recordFailedLoginAttempt(email, false);
      }
      showError(mapAuthError(err));
    } finally {
      if (fbRef?.auth?.currentUser && !fbRef.auth.currentUser.emailVerified) {
        try { await fbRef.authSdk.signOut(fbRef.auth); } catch { /* ignore */ }
        window.MHTCET.clearSessionCookie?.();
      }
      window.MHTCET.setAuthTransactionActive?.(false);
      lastAuthSubmitAt = Date.now();
      setBusy(false, null);
      syncLockoutUi(email);
    }
  });

  forgotPasswordBtn?.addEventListener("click", async () => {
    clearAlerts();
    if (authInFlight) return;

    const email = loginEmail.value.trim();
    if (!email) {
      loginEmail.setAttribute("aria-invalid", "true");
      showError("Enter your email address above first, then click Forgot password.");
      loginEmail.focus();
      return;
    }
    if (!EMAIL_RE.test(email)) {
      loginEmail.setAttribute("aria-invalid", "true");
      showError("Enter a valid email address.");
      loginEmail.focus();
      return;
    }
    loginEmail.removeAttribute("aria-invalid");

    const remainingMs = getResetRemainingMs(email);
    if (remainingMs > 0) {
      const secs = Math.max(1, Math.ceil(remainingMs / 1000));
      showError(`Please wait ${secs}s before requesting another password reset email.`);
      return;
    }

    const now = Date.now();
    if (now - lastAuthSubmitAt < MIN_SUBMIT_INTERVAL_MS) {
      showError("Please wait a moment before trying again.");
      return;
    }
    lastAuthSubmitAt = now;

    setBusy(true, "reset");
    try {
      const fb = await getFirebase();
      await fb.authSdk.sendPasswordResetEmail(fb.auth, email);
      setResetCooldown(email);
      showSuccess("If an account exists for this email, a password reset link has been sent. Check your inbox and Spam folder.");
    } catch (err) {
      const code = err?.code || "";
      if (code === "auth/user-not-found") {
        setResetCooldown(email);
        showSuccess("If an account exists for this email, a password reset link has been sent. Check your inbox and Spam folder.");
      } else if (code === "auth/too-many-requests") {
        setResetCooldown(email);
        showError("Too many reset requests. Please try again later.");
      } else {
        showError(mapAuthError(err));
      }
    } finally {
      lastAuthSubmitAt = Date.now();
      setBusy(false, null);
    }
  });

  resendBtn?.addEventListener("click", async () => {
    clearAlerts();
    if (authInFlight) return;

    const email = loginEmail.value.trim();
    const password = loginPassword.value;
    if (!EMAIL_RE.test(email) || !password) {
      showError("Enter your registered email and password above, then click Resend verification link.");
      return;
    }
    if (syncLockoutUi(email)) {
      showError("Login is temporarily locked due to repeated failed attempts. Please wait for the timer to expire.");
      return;
    }

    const now = Date.now();
    if (now - lastAuthSubmitAt < MIN_SUBMIT_INTERVAL_MS) {
      showError("Please wait a moment before trying again.");
      return;
    }
    lastAuthSubmitAt = now;

    setBusy(true, "resend");
    window.MHTCET.setAuthTransactionActive?.(true);
    let fbRef = null;
    try {
      const fb = await getFirebase();
      fbRef = fb;
      const cred = await fb.authSdk.signInWithEmailAndPassword(fb.auth, email, password);
      if (typeof cred.user.reload === "function") {
        await cred.user.reload();
      }
      if (cred.user.emailVerified) {
        await cred.user.getIdToken(true);
        try {
          await ensureUserProfile(fb, cred.user, cred.user.displayName);
        } catch {
          // Non-blocking on login.
        }
        resetLoginAttempts(email);
        if (resendWrap) resendWrap.hidden = true;
        showSuccess("Your email is already verified! Signing you in...");
        await completeAuthRedirect(cred.user);
        return;
      }
      if (typeof fb.authSdk.sendEmailVerification === "function") {
        await fb.authSdk.sendEmailVerification(cred.user);
      }
      await fb.authSdk.signOut(fb.auth);
      window.MHTCET.clearSessionCookie?.();
      window.MHTCET.refreshAuthUI?.();
      if (resendWrap) resendWrap.hidden = true;
      showSuccess("Verification link re-sent to your email! Open your inbox (and Spam folder) and click the link before logging in.");
    } catch (err) {
      const code = err?.code || "";
      if (code === "auth/too-many-requests") {
        recordFailedLoginAttempt(email, true);
      }
      showError(mapAuthError(err));
    } finally {
      if (fbRef?.auth?.currentUser && !fbRef.auth.currentUser.emailVerified) {
        try { await fbRef.authSdk.signOut(fbRef.auth); } catch { /* ignore */ }
        window.MHTCET.clearSessionCookie?.();
      }
      window.MHTCET.setAuthTransactionActive?.(false);
      lastAuthSubmitAt = Date.now();
      setBusy(false, null);
      syncLockoutUi(email);
    }
  });

  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlerts();
    if (authInFlight) return;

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

    if (isDisposableEmail(email)) {
      registerEmail.setAttribute("aria-invalid", "true");
      showError("Disposable or temporary email addresses are not allowed. Please use a valid personal email.");
      registerEmail.focus();
      return;
    }

    const now = Date.now();
    if (now - lastAuthSubmitAt < MIN_SUBMIT_INTERVAL_MS) {
      showError("Please wait a moment before trying again.");
      return;
    }
    lastAuthSubmitAt = now;

    setBusy(true, "register");
    window.MHTCET.setAuthTransactionActive?.(true);
    let fbRef = null;
    try {
      const fb = await getFirebase();
      fbRef = fb;
      const cred = await fb.authSdk.createUserWithEmailAndPassword(fb.auth, email, password);
      await fb.authSdk.updateProfile(cred.user, { displayName: name });
      if (typeof fb.authSdk.sendEmailVerification === "function") {
        await fb.authSdk.sendEmailVerification(cred.user);
      }
      try {
        await ensureUserProfile(fb, cred.user, name);
      } catch {
        // Non-blocking: profile will be created/merged on verified login.
      }
      await fb.authSdk.signOut(fb.auth);
      window.MHTCET.clearSessionCookie?.();
      window.MHTCET.refreshAuthUI?.();
      registerForm.reset();
      switchAuthTab("login");
      loginEmail.value = email;
      if (resendWrap) resendWrap.hidden = true;
      showSuccess("Verification link sent! Check your inbox (and Spam folder), click the link, and then log in.");
    } catch (err) {
      showError(mapAuthError(err));
    } finally {
      if (fbRef?.auth?.currentUser && !fbRef.auth.currentUser.emailVerified) {
        try { await fbRef.authSdk.signOut(fbRef.auth); } catch { /* ignore */ }
        window.MHTCET.clearSessionCookie?.();
      }
      window.MHTCET.setAuthTransactionActive?.(false);
      lastAuthSubmitAt = Date.now();
      setBusy(false, null);
      syncLockoutUi(loginEmail.value);
    }
  });

  googleBtn.addEventListener("click", async () => {
    clearAlerts();
    if (authInFlight) return;
    const now = Date.now();
    if (now - lastAuthSubmitAt < MIN_SUBMIT_INTERVAL_MS) {
      showError("Please wait a moment before trying again.");
      return;
    }
    lastAuthSubmitAt = now;
    setBusy(true, "google");
    try {
      const fb = await getFirebase();
      const provider = new fb.authSdk.GoogleAuthProvider();
      const cred = await fb.authSdk.signInWithPopup(fb.auth, provider);
      if (!cred.user.emailVerified) {
        await fb.authSdk.signOut(fb.auth);
        window.MHTCET.clearSessionCookie?.();
        showError("Your Google account email must be verified before signing in.");
        return;
      }
      await cred.user.getIdToken(true);
      try {
        await ensureUserProfile(fb, cred.user, cred.user.displayName);
      } catch {
        // Non-blocking: verified Google session can proceed.
      }
      showSuccess("Signed in with Google. Redirecting...");
      await completeAuthRedirect(cred.user);
    } catch (err) {
      showError(mapAuthError(err));
    } finally {
      lastAuthSubmitAt = Date.now();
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
  syncLockoutUi(loginEmail.value);

  loadingBox.hidden = false;
  formsWrap.hidden = true;
  onAuthChange((user) => renderProfile(user));
  getFirebase().catch(() => {
    loadingBox.hidden = true;
    formsWrap.hidden = false;
    showError("Firebase configuration is unavailable. Verify static/js/firebase-config.js and serve the site over HTTP(S).");
  });
})();
