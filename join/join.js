(() => {
  "use strict";
  const { el, getFirebase, onAuthChange, getCurrentUser } = window.MHTCET;
  // Edit contact topics, categories, and direct channels in JOIN_DATA without touching join.html.
  const JOIN_DATA = {
    targetEmail: "ssoumadip2@gmail.com",
    topics: [
      {
        value: "General Question",
        label: "General Question",
        title: "Exam & Admission Questions",
        description: "Ask about MHT-CET eligibility, HSC Board overlap, CAP verification steps, or using the score planner."
      },
      {
        value: "Notes & Question Bank Request",
        label: "Notes & Question Bank Request",
        title: "Notes & Question Bank Requests",
        description: "Request specific HSC Board or MHT-CET chapter notes, question banks, or flag syllabus corrections."
      },
      {
        value: "Feedback / Complaint",
        label: "Feedback / Complaint",
        title: "Feedback & Issue Reports",
        description: "Report broken links, formula typos, cutoff discrepancies, or share suggestions to improve the website."
      }
    ],
    extraCategories: [
      { value: "CAP Roadmap / Cutoff Correction", label: "CAP Roadmap / Cutoff Correction" }
    ],
    // TODO: Set your public contact email and Instagram profile URL in channels below.
    channels: [
      { label: "Email", display: "mhtcetunlocked@gmail.com", href: "mhtcetunlocked@gmail.com" },
      { label: "Instagram", display: "INSTAGRAM", href: "https://www.instagram.com/mhtcetunlocked?bqrl=MXQ3YzR6ZTZpNWVqeA==", external: true }
    ]
  };

  const TARGET_EMAIL = JOIN_DATA.targetEmail;
  const FEEDBACK_TOPICS_DATA = JOIN_DATA.topics;
  const EXTRA_CATEGORIES = JOIN_DATA.extraCategories;
  const CONTACT_CHANNELS_DATA = JOIN_DATA.channels;

  document.getElementById("feedback-topics-list")?.replaceChildren(...FEEDBACK_TOPICS_DATA.map((t) =>
    el("article", { class: "role-item" }, el("h3", null, t.title), el("p", null, t.description))
  ));

  document.getElementById("contact-channels-list")?.replaceChildren(...CONTACT_CHANNELS_DATA.map((c) =>
    el("li", null, `${c.label}: `,
      c.href
        ? el("a", { href: c.href, ...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {}) }, c.display)
        : el("code", null, c.display)
    )
  ));

  const fieldType = document.getElementById("submission-type");
  fieldType?.replaceChildren(...[...FEEDBACK_TOPICS_DATA, ...EXTRA_CATEGORIES].map((o) =>
    el("option", { value: o.value }, o.label)
  ));

  const form = document.getElementById("feedback-form");
  const errorSummary = document.getElementById("feedback-error-summary");
  const successBox = document.getElementById("feedback-success");
  const mailtoLink = document.getElementById("mailto-fallback-link");
  const copyStatus = document.getElementById("copy-status");
  const fieldName = document.getElementById("sender-name");
  const fieldEmail = document.getElementById("sender-email");
  const fieldSection = document.getElementById("affected-section");
  const fieldMessage = document.getElementById("sender-message");
  const submitBtn = document.getElementById("feedback-submit-btn");
  let formattedMsg = "";

  onAuthChange((user) => {
    if (!user) return;
    if (!fieldName.value.trim() && user.displayName) fieldName.value = user.displayName;
    if (!fieldEmail.value.trim() && user.email) fieldEmail.value = user.email;
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nameVal = fieldName.value.trim();
    const emailVal = fieldEmail.value.trim();
    const sectionVal = fieldSection.value.trim();
    const messageVal = fieldMessage.value.trim();
    const typeVal = fieldType.value;

    const checks = [
      [fieldName, nameVal.length >= 2, "Enter your full name (at least 2 characters)."],
      [fieldEmail, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal), "Enter a valid email address (for example, email@example.com)."],
      [fieldMessage, messageVal.length >= 10, "Describe your feedback or complaint in at least 10 characters."]
    ];
    const errors = checks.filter(([f, ok]) => { f.setAttribute("aria-invalid", String(!ok)); return !ok; }).map(([, , msg]) => msg);

    if (errors.length > 0) {
      errorSummary.hidden = false;
      errorSummary.replaceChildren(
        el("strong", null, "Please fix the following before sending:"),
        el("ul", null, ...errors.map((m) => el("li", null, m)))
      );
      errorSummary.focus();
      return;
    }

    errorSummary.hidden = true;
    const subject = `[MHTCET Unlocked] ${typeVal} from ${nameVal}`;
    formattedMsg = [
      `MHTCET Unlocked: ${typeVal}`,
      `From: ${nameVal} (${emailVal})`,
      `Affected Page / Topic: ${sectionVal || "Not specified"}`,
      "",
      "Details:",
      messageVal
    ].join("\n");

    const href = `mailto:${TARGET_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(formattedMsg)}`;
    mailtoLink.href = href;

    submitBtn.disabled = true;
    submitBtn.textContent = "Saving submission...";
    submitBtn.setAttribute("aria-busy", "true");

    try {
      const fb = await getFirebase();
      const user = fb.auth.currentUser || getCurrentUser();
      if (!user) {
        throw Object.assign(new Error("Authentication required"), { code: "unauthenticated" });
      }
      const docRef = await fb.firestoreSdk.addDoc(
        fb.firestoreSdk.collection(fb.db, "submissions"),
        {
          name: nameVal,
          email: emailVal,
          topic: typeVal,
          section: sectionVal,
          message: messageVal,
          uid: user.uid,
          createdAt: fb.firestoreSdk.serverTimestamp()
        }
      );

      form.hidden = true;
      successBox.hidden = false;
      document.getElementById("feedback-success-text").textContent =
        `Your ${typeVal.toLowerCase()} from ${nameVal} has been saved (Reference ID: ${docRef.id}). You can copy the message or open your email app below if needed.`;
      copyStatus.textContent = "";
      successBox.focus();
    } catch (err) {
      errorSummary.hidden = false;
      errorSummary.replaceChildren(
        el("strong", null, "Could not save your submission right now."),
        el("p", null, err?.code === "unauthenticated"
          ? "You must be signed in to submit this form. Please log in and try again."
          : err?.code === "permission-denied"
            ? "Database permission was denied. Please check your Firestore rules or sign in and try again."
            : "Please check your internet connection and try again.")
      );
      errorSummary.focus();
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Send Message";
      submitBtn.removeAttribute("aria-busy");
    }
  });

  document.getElementById("copy-feedback").addEventListener("click", async () => {
    if (!formattedMsg) return;
    try {
      await navigator.clipboard.writeText(formattedMsg);
      copyStatus.textContent = "Message copied to clipboard.";
    } catch {
      copyStatus.textContent = "Clipboard access unavailable in this browser context.";
    }
  });

  document.getElementById("reset-feedback").addEventListener("click", () => {
    form.reset();
    [fieldName, fieldEmail, fieldMessage].forEach((f) => f.removeAttribute("aria-invalid"));
    successBox.hidden = true;
    form.hidden = false;
    fieldName.focus();
  });
})();
