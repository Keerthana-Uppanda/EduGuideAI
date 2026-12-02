# Architecture

```
Browser (React + Vite, :5173)
   │  /api/*  (Vite proxy in dev)         session cookie + CSRF
   ▼
Django 5.2 + DRF (:8000)
   ├─ api/        URL routing, serializers, permissions, views (views.py core, views_app.py features)
   ├─ core/       models, services
   │    ├─ ai_service.py      only module that talks to Gemini (google-genai); maps errors to stable codes
   │    ├─ rag_service.py     chunking, optional embeddings, retrieval, citations
   │    ├─ resume_service.py  rule-based analysis (+ optional Gemini feedback)
   │    └─ extract.py         file text extraction, SSRF-safe URL fetch
   └─ SQLite (db.sqlite3)
```

## Key decisions
* **Kept** the original stack and folders (React/Vite/Tailwind/Axios, Django/DRF, `api/`, `core/`, `eduguide_backend/`) and session authentication.
* **Replaced ChromaDB** with a SQLite chunk table (`core.SourceChunk`): it installs on Windows without build tools. Cosine similarity runs in Python when embeddings exist, otherwise a keyword (TF-IDF style) score is used - fine for a modest knowledge base, not for millions of chunks.
* **Replaced `google-generativeai`** (legacy) with `google-genai`; model IDs are environment variables.
* **Server-side authorization**: permission classes (`IsStudent`, `IsParent`, `IsAdminRole`, `ReadAuthenticatedWriteAdmin`) plus owner-scoped querysets; the React guards are convenience only.
* **Prompt-injection defence**: retrieved text is wrapped in `<source>` tags with closing tags stripped, and the system prompt marks it untrusted. This reduces, but cannot eliminate, the risk.
* **Privacy**: resume files are parsed in memory and not stored; parents get an explicit consent record with per-category scopes; error logs store short sanitised messages only.
* **Honest data**: catalogue records carry `verification_status`, `last_verified_at`, `is_demo`; only admins can verify.

## Data model (core/models.py)
UserProfile · Document · SourceChunk · ChatSession · ChatMessage · Program · Scholarship · Career · Resource · SavedItem · DecisionWorkspace · Roadmap · Milestone · StudyTask · ParentConsent · ResumeAnalysis · ErrorEvent.

## Frontend
`src/components/ui.jsx` is the design system (tokens in `tailwind.config.js` / `index.css`). `pages/CatalogPages.jsx` renders four record types from one configurable page. `hooks/useFetch.js` standardises loading/error/empty states. Routes are code-split with `React.lazy`. `i18n/` holds English and Hindi strings.

## Known limitations
Rule-based resume scoring is a heuristic. Hindi covers navigation, landing and auth screens plus AI replies; most other screen text is English. No email/push reminders (in-app only). No password reset flow. SQLite only.
