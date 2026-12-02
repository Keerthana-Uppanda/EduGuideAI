# Test report

Environment used for verification: Linux sandbox, Python 3.12.3, Node (npm) with Vite 6, Django 5.2.18. **Not Windows.** Date: 22 Oct 2026.

## Passed (actually executed)

| Check | Result |
|---|---|
| `manage.py check` | no issues |
| `makemigrations --check` | no pending model changes |
| Migrations on a clean SQLite DB (original 0001 -> 0003) | applied |
| Backend automated tests (`manage.py test api`, Gemini mocked) | **51 / 51 passed** |
| Frontend tests (`vitest`) | **22 / 22 passed** |
| Frontend production build (`vite build`) | succeeded, route-level code splitting |
| Fresh extraction of the final ZIP -> `init_env.py` -> migrate -> `seed_demo` -> Django start -> health check -> backend tests -> `npm ci` -> frontend tests -> build | all succeeded |
| ZIP integrity (`unzip -t`) and contents scan (no `.env`, database, `node_modules`, venv, `.git`) | clean |
| Secret scan of source and git history (key patterns) | none found |
| Live integration through the Vite dev proxy with real Django + curl: health, register, session cookie, authenticated catalogue filter, save item, chat with no key (clean `ai_not_configured` message), CSRF rejection without token (403), student blocked from admin API (403), `/` notice page | behaved as expected |

### What the backend tests cover
Health endpoint (public, no secrets); registration roles (admin cannot be self-registered), weak password and duplicate email; login/logout/unauthenticated access; profile validation; chat: missing key, validation, success with citations/grounding, no-source answers flagged, Gemini failures mapped (invalid key, rate limit, model not found, timeout, empty reply) and nothing saved on failure, no leakage of error details, per-user session isolation; sources: admin-only writes, content hidden from non-admins, upload validation (type, magic bytes, empty, too large), SSRF blocking (loopback/private/file URLs), verify/re-index/delete, keyword ranking, rejected sources excluded, embedding failure falling back to keyword indexing, embedding-based retrieval, prompt-injection tag escaping; catalogue: login required, search/filter/sort/pagination, sample-data flags, eligibility indicator, admin-only writes and verification, compare, facets, skill-gap, idempotent seed; workspace: saved-item isolation and uniqueness, scholarship checklists, report export, tasks (overdue, completion, isolation), roadmaps from careers, milestone ownership, dashboard, parent/admin blocked from student endpoints; consent: no access before acceptance, no account enumeration, scoped sharing never exposing chats/resumes/task titles/email, narrowing and revocation, third parties blocked; resume: rule-based analysis without Gemini, AI feedback and graceful AI failure, corrupt files, ownership, deletion, raw text not stored; admin: endpoints forbidden to non-admins, role/activation management, live AI check mocked, error log and stats.

## Failed
None in the checks above. (During development, a failed first run of the frontend test files was caused by my own shell command being killed, not by the code; they were re-created and pass.)

## Not executed - please verify manually
* **Real browser behaviour and visual design.** No browser was available; layouts, colours, responsive breakpoints (mobile/tablet/laptop), keyboard navigation, focus rings and reduced-motion handling are implemented but were **not seen or tested** visually. Component tests check semantics only (roles, labels, aria).
* **Live Gemini calls** (generation and embeddings) with a real key. The default model IDs `gemini-3.5-flash` and `gemini-embedding-2` are unverified; use `test_gemini.bat --list-models`. Mocks cover failure handling only.
* **Real PDF text extraction.** DOCX parsing and corrupt/fake PDFs are tested; a genuine text PDF was not available in the test run.
* **Windows `.bat` scripts** (written with CRLF endings but never run on Windows). `scripts/init_env.py`, which they call, was run.
* **URL ingestion of a live website** (only the blocking rules were tested; the sandbox has no general internet access).
* **Replit** import and run (see `replit.md`; unverified).
* Load, accessibility audit with assistive technology, cross-browser and security penetration testing.
* Frontend page-level tests exist for login/register and the UI kit only; dashboard, planner, catalogue, admin and parent pages are covered by build + backend API tests, not by component tests.

## Manual checks still recommended
1. Register a student and a parent; link them; accept with different scopes; revoke; confirm the parent view updates.
2. Add a source as admin, ask the assistant a question it covers, and check the citation and verified badge.
3. Upload a real PDF and DOCX resume.
4. Resize the browser to phone width and tab through every page with the keyboard.
5. Try the Hindi language switch on every screen (many inner screens remain English).
