# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are French families preparing an inheritance or donation question before a notary appointment. A family space has three roles: owner, editor and member. Owners and editors manage shared family information; members contribute only their own personal perspectives on the shared Canvas questionnaire. Notaries and other professionals are the appointment audience for the preparation dossier, not app users.

## Product Purpose

Transmission, published as Lègue Facile, helps a family gather its information, get indicative succession and donation estimates, compare each person's perspective on the questions that matter, and prepare a notary-ready dossier. Success means a family can start without an account, share the work in a family space, and arrive at the notary with organized facts, explicit assumptions and open questions. The product provides general information and estimates only; it is not legal, tax or financial advice.

## Positioning

A public no-account French inheritance/donation simulator that continues into a shared family workspace where each member records a personal perspective separately from the shared family answer, and where disagreements and open questions carry forward into a preparation dossier. Estimates are explicitly bounded: unsupported or incomplete cases are flagged or blocked rather than presented as confident amounts.

## Operating Context

Used by families before a notary or professional appointment, on phones and desktops, in a French-language interface. A visitor can run a public estimate without an account, then create or join a family workspace to organize family structure, patrimony, documents, checklist steps, Canvas perspectives, conversations with the assistant, and the notary preparation dossier. Invited collaborators are assigned owner, editor or member access. Usability sessions with real families and family collaborators are planned but not yet run.

## Capabilities and Constraints

- Public pages: landing, no-account succession/donation simulator, blog/FAQ, legal notices.
- Connected workspace: dashboard, family Canvas questionnaire (shared family answer kept separate from each member's personal perspective), family tree with a named persistent reference person, patrimony inventory, document tracking and uploads, preparation checklist, AI assistant, family invitations, notary preparation dossier with PDF export, account/data page, admin panel.
- Authentication and data: Vite/React frontend, Vercel serverless API, Neon PostgreSQL with Drizzle ORM, app JWT and optional Auth0, Resend email and OpenRouter assistant when configured.
- Documents: uploaded files are stored base64 in the database, limited to roughly 2 MB per file. Account JSON export excludes attachments, which remain separately downloadable.
- Assistant: family context is sent to OpenRouter only when enabled; personal Canvas responses are excluded. The request fails closed if family context cannot load.
- Tax estimates are simplified and show their assumptions: prior gifts within the 15-year recall window, spouse/PACS donation versus succession schedules, usufruct option limited to declared common children, simplified hypothetical shares for non-child beneficiaries, and explicit blocking of incomplete or unsupported entries. PACS alone does not confer inheritance; testamentary legacies and matrimonial liquidation are not modeled.
- Open decisions and known limits: external professional review of the tax calculator is still pending; production authenticated smoke testing has not been recorded; retention periods and supplier settings for Neon, Vercel, Auth0, Resend and OpenRouter are not finalized in a public privacy policy.

## Brand Commitments

Product name: Lègue Facile (repository name: Transmission). Interface and copy in French. Positioning line: « préparer avant de décider ». Accessibility convention confirmed as binding: at least 44px touch targets, visible keyboard focus, reduced-motion support, meaningful accessible names and status announcements, and explicit form labels.

## Evidence on Hand

- `README.md` — features, routes, stack, data handling, deployment and tax-estimate limits.
- `docs/PRODUCT-PLAN.md` and `PRODUCT-PLAN.md` — roadmap phases, implementation status and verification notes.
- `docs/TAX-PROFESSIONAL-REVIEW.md` — simulated scope, reproducible test cases, questions for a professional reviewer and official sources.
- `docs/PRIVACY.md` — data-handling facts and provider-retention notes as of 24 December 2026.
- `docs/USABILITY-SESSION-GUIDE.md` and `docs/USABILITY-SESSION-WORKSHEET.md` — planned task-based usability sessions.
- `docs/DEMANDE-REVUE-FISCALE-FR.md` and `docs/REPONSES-REVUE-FISCALE*.md` — professional review request and responses.

Absent and not to be fabricated: real usability-session observations, external professional validation, user testimonials, case studies, press mentions, pricing claims or deployment behavior smoke-tested with authenticated accounts.

## Product Principles

1. Preparation, not advice: present estimates and summaries as indicative, show the assumptions and tell people to have their situation validated by a notary or qualified professional.
2. Start without an account, continue as a family: the public simulator gives a first useful result before signup; the saved family workspace organizes the shared work.
3. Never infer agreement: each member's personal Canvas response stays distinct from the shared family answer, silence is not consent, and differing views remain visible as questions for the notary.
4. Make gaps visible: incomplete inputs, unsupported situations and unresolved questions are surfaced explicitly rather than hidden behind a confident-looking amount.
5. Accessibility is part of the product: 44px touch targets, visible keyboard focus, reduced-motion support, meaningful names and announced status messages.

## Accessibility & Inclusion

Confirmed accessibility convention: minimum 44px touch targets, visible keyboard focus, reduced-motion support, meaningful accessible names, explicit form labels, and status/alert announcements. Code-level accessibility checks exist across the app; real keyboard, screen-reader and mobile-device validation with users remains pending. The interface is French-only.
