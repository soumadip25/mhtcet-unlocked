# MHTCET Unlocked Website

Zero-build, data-driven multi-page static website for **MHTCET Unlocked**, organized into a modular folder-per-page architecture.

## Directory Layout
```text
mhtcet-unlocked/
├── index.html                  (Main landing page)
├── static/
│   ├── css/
│   │   ├── common.css          (Shared navbar, footer, theme variables, typography)
│   │   └── home.css            (Landing page layout)
│   ├── js/
│   │   ├── common.js           (Shared navbar/footer injection, theme toggle, mobile menu, dialog)
│   │   └── home.js             (Landing page data & rendering)
│   └── assets/
│       └── hero-roadmap-diagram.svg
├── about/                      (About MHTCET Unlocked + Notes & Question Bank Library)
│   ├── about.html
│   ├── about.css
│   └── about.js
├── blogs/                      (Study Guides & MHT-CET / Board Exam Blogs)
│   ├── blogs.html
│   ├── blogs.css
│   └── blogs.js
├── exam-pattern/               (Exam Structure, Weightage & 90+90 Slot Breakdown)
│   ├── exam-pattern.html
│   ├── exam-pattern.css
│   └── exam-pattern.js
├── join/                       (Feedback & Complaints Form -> ssoumadip2@gmail.com)
│   ├── join.html
│   ├── join.css
│   └── join.js
├── planner/                    (Score & Percentile Band Planner + Cutoff Explorer)
│   ├── planner.html
│   ├── planner.css
│   └── planner.js
└── roadmap/                    (5-Stage CAP Roadmap & Document Readiness Tracker)
    ├── roadmap.html
    ├── roadmap.css
    └── roadmap.js
```

## Updating Content Without Editing HTML
All repeatable content lives in structured JavaScript arrays at the top of each module's `.js` file:
- **Navigation & Footer:** `NAV_ITEMS` in `static/js/common.js`
- **Home Cards & Stream Snapshots:** `STREAM_SNAPSHOTS` and `PORTAL_CARDS_DATA` in `static/js/home.js`
- **Notes & Question Banks (Boards & MHT-CET):** `ABOUT_PILLARS_DATA` and `STUDY_RESOURCES_DATA` in `about/about.js`
- **Blogs:** `BLOG_CATEGORIES_DATA` and `BLOGS_DATA` in `blogs/blogs.js`
- **Exam Rules & Paper Breakdown:** `EXAM_RULES_DATA`, `PAPER_BREAKDOWN_DATA`, `SLOT_STRATEGY_DATA` in `exam-pattern/exam-pattern.js`
- **CAP Stages & Documents:** `ROADMAP_STEPS_DATA` and `DOCUMENT_CHECKLIST_DATA` in `roadmap/roadmap.js`
- **Percentile Bands & Cutoffs:** `PERCENTILE_BANDS_DATA` and `CUTOFF_TIERS_DATA` in `planner/planner.js`
- **Feedback & Complaints:** `FEEDBACK_TOPICS_DATA` and `TARGET_EMAIL` in `join/join.js`

## Deploy & Host (Zero Build Step)
Deploy the entire `mhtcet-unlocked/` folder directly to Netlify Drop, GitHub Pages, Vercel (`Other`, no build command), or Cloudflare Pages.
