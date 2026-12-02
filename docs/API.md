# API reference

Base URL (dev): `http://localhost:5173/api/` (proxied) or `http://127.0.0.1:8000/api/`.
Auth: Django session cookie. For non-GET requests send header `X-CSRFToken` = value of the `csrftoken` cookie (the React client does this). Errors are JSON: `{"detail": "...", "code": "..."}`; validation errors are `{"field": ["message"]}`.
Lists use pagination `{count, next, previous, results}` (`?page=`, `?page_size=` max 50) except where noted.

Roles: **S** student, **P** parent, **A** admin, **any** = signed in.

## Health & auth
| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/health/` | public | status, database, `gemini_configured`, model, retrieval mode. No secrets. |
| POST | `/auth/register/` | public | `username,email,password,role(student\|parent),first_name,last_name`. Admin cannot be self-registered. Validates password strength + unique email. |
| POST | `/auth/login/` `/auth/logout/` | public / any | |
| GET | `/auth/me/` | any | sets CSRF cookie |
| GET PATCH | `/auth/profile/` | any | onboarding fields: stage, field, percentage, interests, skills `[{name,level 0-5}]`, locations, goals, language `en\|hi`, `onboarding_complete` |

## Assistant
| Method | Path | Who | Notes |
|---|---|---|---|
| GET POST | `/chat/sessions/` | any | own sessions only |
| GET DELETE | `/chat/sessions/<id>/` | owner | 404 for other users |
| POST | `/chat/sessions/<id>/message/` | owner | body `{message (<=4000), category_filter?, language?}`. 201 -> `{user_message, assistant_message, citations[], grounded, model}`. Errors: `ai_not_configured` 503, `invalid_key` 502, `rate_limited` 429, `model_unavailable` 502, `timeout` 504, `network` 502, `empty_response` 502. Nothing is saved on failure. |

## Sources (RAG)
| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/documents/` | any | `content` shown to admins only |
| POST | `/documents/` | A | JSON `{title,content,...}`, or JSON `{title,source_url,ingest_url:true}`, or multipart `file` (.txt/.md/.pdf/.docx, 5 MB). Always starts `unverified`; indexed immediately. |
| GET PATCH DELETE | `/documents/<id>/` | any / A / A | |
| POST | `/documents/<id>/index/` | A | re-ingest |
| POST | `/documents/<id>/verify/` | A | `{status: verified\|unverified\|rejected}`; rejected sources are excluded from answers |
| GET | `/rag/stats/` | any | |

## Catalogue (`programs`, `scholarships`, `careers`, `resources`)
`GET /<kind>/` (any) with `q`, `ordering`, `verification_status`, `demo=0|1` plus per-kind filters:
programs `subject, degree_level, location, max_fee, max_duration, eligible=1`; scholarships `subject, provider, eligible=1, upcoming=1`; careers `field`; resources `subject, resource_type, difficulty, topic`.
Also: `GET /<kind>/<id>/`, `GET /<kind>/facets/`, `GET /programs|careers/compare/?ids=1,2,3` (2-4 ids), `GET /careers/<id>/skill-gap/` (S; uses profile skills).
Admin only: `POST /<kind>/`, `PATCH|DELETE /<kind>/<id>/`, `POST /<kind>/<id>/verify/ {status}`.
Each record includes `verification_status`, `last_verified_at`, `source_url/name`, `is_demo`, `saved_id`, and `eligibility_indicator` (`eligible|below_minimum|unknown`, compares the profile percentage with the listed minimum only).

## Student workspace (S only)
`GET /dashboard/` - `GET POST /saved/` (`?kind=`; POST `{kind,object_id}`; idempotent), `PATCH|DELETE /saved/<id>/` (`notes, app_status, checklist_done[], documents_done[]`) - `GET PATCH /workspace/` (`criteria, open_questions, summary`) - `GET /workspace/report/` (Markdown).
Planner: `/tasks/` (`status, from, to` filters; `title, description, priority, status, due_date, milestone`), `/roadmaps/` (+ `POST /roadmaps/from-career/ {career_id, target_date?}`), `/milestones/`. Responses include `is_overdue` and roadmap `progress`.
Resume: `POST /resume/` multipart `file (pdf|docx), target_role` -> analysis; `GET /resume/`; `GET|DELETE /resume/<id>/`. Raw text/file are not stored.

## Parent / consent
| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/consents/request/` | P | `{student: username\|email}`; identical response whether or not the student exists |
| GET | `/consents/` | S, P | own links |
| POST | `/consents/<id>/respond/` | S | `{accept, share_goals, share_progress, share_saved}` |
| PATCH | `/consents/<id>/update/` | S | change scopes |
| POST | `/consents/<id>/revoke/` | S or P of that link | immediate |
| GET | `/parent/students/<id>/` | P | only ticked categories; 403 unless the link is active |

## Admin (A only)
`GET /admin/users/?q=`, `PATCH /admin/users/<id>/ {role,is_active}` (cannot change yourself), `GET /admin/stats/`, `GET /admin/ai-health/?live=1`, `GET /admin/errors/`, `GET /admin/evaluation/`.
