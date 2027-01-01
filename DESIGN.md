# Design System — Lègue Facile

## Direction

**French family ledger / notarial study.** The interface should feel like a carefully kept paper dossier prepared before an appointment: deep ink-green surfaces, warm parchment paper, oxidised brass accents, editorial serif headlines, and a restrained sans-serif for forms and dense information. No generic SaaS gradients or dashboard card clutter.

The product promise is **préparer avant de décider**, not "optimise your inheritance". The design stays calm, legible and qualified: estimates are indicative, assumptions stay visible, and the notary remains the final appointment.

## Typography

- **Display / editorial:** `Bodoni Moda` (self-hosted woff2 in `public/fonts`, weights 400–900, italic available). Used for `h1`/`h2`, key figures, brand wordmark, dossier headings. Keep tight tracking (`-0.02em` to `-0.04em`) and medium weights (500–600) rather than heavy bold.
- **Interface / body:** `Hanken Grotesk` (self-hosted variable woff2, 100–900 + italic). Used for body copy, labels, navigation, tables and controls.
- **Eyebrows:** 10–11px, bold, uppercase, wide tracking (`0.16em`–`0.2em`), brass on paper or light brass on ink.
- **Readability:** body copy 14–15px with 1.55–1.75 line-height; legal prose 15px / 1.75. Secondary text uses `navy-600`/`navy-500` on paper (≥4.5:1).

Fonts are loaded through `@font-face` in `src/styles/index.css`; no runtime Google Fonts request.

## Color Tokens

Defined in `@theme` in `src/styles/index.css`:

| Family | Role | Key steps |
| --- | --- | --- |
| `navy` | Ink green: text, dark surfaces, borders | `50 #f7f8f4` → `900 #132922` → `950 #0a1c16` |
| `paper` | Parchment surfaces and sheets | `50 #fbf8f1`, `100 #f5f1e8`, `200 #ebe4d5` |
| `gold` | Oxidised brass accent, primary CTA, rules | `200 #ecdab2`, `300 #dfc17f`, `400 #cfa450`, `700 #7c5727` |
| `seal` | Wax-seal red, sparingly for legal/category marks | `50`, `100`, `200`, `500–700` |

Semantic system colors (red/amber/emerald) remain for validation and status messages. Light surfaces use `paper-50`/`paper-100`; dark surfaces use the `.lf-ink` utility.

## Surfaces & Utilities

- `.lf-ink` — deep ink-green gradient surface with subtle brass/ink glows.
- `.lf-paper` — parchment page background with a faint warm radial wash.
- `.lf-ledger-lines` / `.lf-paper-lines` — faint 72–88px ledger grids for hero and dossier backgrounds; decorative only (`aria-hidden`).
- `.lf-rule` / `.lf-rule-light` — hairline dividers that fade out.
- `.lf-mark` / `.lf-mark--cream` — framed `LF` monogram (see `src/components/BrandMark.tsx`).
- `.lf-seal` — small bordered pill used for dossier stamps/labels.
- `.lf-btn` with `-primary` (brass on ink), `-ink` (ink on paper), `-outline-light`, `-outline-ink`. All buttons are at least 44px tall.
- `.lf-input` — parchment field with ink border and 4px focus ring; global `:focus-visible` outline remains 2px solid `navy-700` on paper. On ink surfaces it switches to `gold-300`; `.lf-focus-dark` resets nested parchment cards (hero sheet, auth card) back to ink.

Radii are intentionally restrained (6–16px, `.lf` sheets up to ~14px) with soft, low-opacity ink shadows rather than heavy drop shadows.

## Components

- `src/components/BrandMark.tsx` — `BrandMark` and `BrandLockup` (ink/cream tones, sm/md/lg).
- `src/components/PublicHeader.tsx` — sticky public navigation with skip link, dark/light tone, mobile menu (Escape closes, `aria-expanded`).
- `src/components/PublicFooter.tsx` — ink footer with brand lockup, preparation/legal links and disclaimer.
- `src/pages/Landing.tsx` — editorial hero built around an illustrative "Dossier de transmission" artifact with interactive four-step preparation sheet, commitment band, tools index, four-step journey, notary dossier summary, trust/data panel, final CTA.
- `src/components/AuthLayout.tsx` — ink frame with brass-bordered parchment card for Auth0 redirects.
- `src/components/Layout.tsx` — authenticated shell: ink sidebar with ledger texture, active item as paper pill, mobile top bar + bottom shortcuts.
- `src/components/ChatMarkdown.tsx` — renders assistant chat messages as GitHub-flavored markdown (tables, code fences, quotes, rules) through the `.prose-chat` layer: serif message headings, brass list markers and links, ink code panels, paper-headed tables. Headings are remapped (`#`/`##` → `h3`, deeper → `h4`) so a message never pollutes the page outline; chat bubbles use `min-w-0`/`break-words` so wide fences and long tokens scroll or break inside the bubble.
- `src/pages/FriseTransmission.tsx` — authenticated 15-year donation timeline: paper cards per child with a visual release rail and accessible slice list, ink-surface « Et si je donnais maintenant ? » simulation panel, editor gift form/list, and jsPDF + print export. App chrome and transient controls carry `.lf-no-print` for the print stylesheet.
- `src/pages/Comparateur.tsx` — public « Et si… ? » scenario comparator: mode selector with `aria-pressed` cards, live inputs, two side-by-side scenario cards (droits, valeur transmise, net transmis, net par bénéficiaire), ink lecture panel with polite live summary, hypotheses/limits block, and public header/footer shell. Engine wrapper lives in `src/lib/scenario-comparator.ts`.
- `src/pages/NotaryAppointment.tsx` — authenticated « Préparer mon rendez-vous notaire » mode: appointment setup card, dossier readiness list linking to fix data, suggestion checkboxes with reasons, custom questions, document-to-bring selection, during/after notes, and a printable « Fiche de rendez-vous » sheet. Print hides the form sections via `.lf-no-print`; jsPDF export mirrors the sheet. Pure data, validation and brief logic live in `src/lib/notary-appointment.ts`; PDF layout in `src/lib/notary-appointment-pdf.ts`. Appointment notes persist per user/family in `localStorage`.
- Public secondary pages (`Blog`, `BlogArticle`, `Legal`, `Simulator`) share the ink/paper header and footer language; `Simulator` uses a compact ink header with the shared `PublicFooter`, skip link and main landmark.

## Motion

- Entrance: `.lf-reveal`, `.lf-reveal-sheet`, `.lf-step-enter` (subtle rise / sheet settle).
- Reduced motion: global media query sets animation/transition duration to `0.01ms` and `animation-delay` to `0ms`, so delayed `.lf-reveal` content never stays hidden.
- No animation is required to understand or operate any content.

## Accessibility Floor

- Visible 2px keyboard focus ring (`outline-offset: 2px`) on links, buttons, inputs, selects, textareas and role controls.
- Touch targets at least 44px (`min-h-11`, icon buttons `min-w-11`) for navigation, forms, retry/error controls and mobile shortcuts.
- Form fields keep explicit labels and `aria-describedby`; errors/status use `role="alert"` or `role="status"`.
- Decorative layers are `aria-hidden` and `pointer-events-none`.
- The landing dossier selector exposes `aria-pressed` and a polite live region for the selected step.

## Evidence & Gaps

Visual verification has been done with desktop (1440px) and mobile (390px) screenshots of the public pages; no horizontal overflow was found. Authenticated screens were updated through shared tokens/shell plus editorial paper/ink cards (patrimony, checklist, documents, invitations, canvas, chat); compile/lint/tests pass, but role-based task sessions with real family users and screen-reader users remain pending (see `docs/PRODUCT-PLAN.md`). Estimates and legal text are unchanged in meaning.
