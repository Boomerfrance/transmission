# Product plan: make Transmission useful, trustworthy, and easy to finish

## Product promise

Help a French family turn a complex transmission question into a clear, shared preparation for a notary meeting. The app should give useful value before asking for extensive data, guide the family to one meaningful next step, and keep estimates honest about their assumptions.

## Product principles

1. **Earn trust with accurate states and claims.** Never present a loading failure as an empty account or describe the service as fully confidential while it sends selected assistant context to an external model provider.
2. **Give one clear next action.** A family should know what to do next without navigating a list of unrelated modules.
3. **Let users start small.** Public simulation is already available; build a path from a simple first result into a saved family workspace.
4. **Make assumptions visible at the moment they matter.** Especially for tax estimates, collaboration, and AI data sharing.
5. **Support the notary handoff.** The product succeeds when a family arrives with a coherent, reviewable dossier, not when every form is filled.

## Roadmap

### Phase 1 — Reliable first sessions and return visits (complete)

- Distinguish loading, empty, ready, and failed states in the dashboard.
- Show a data-backed next action only after all dashboard requests succeed; use that action as the first-session guide instead of stacking a separate onboarding tour.
- Make retries visible and preserve the user's sense that existing information has not vanished.
- Audit public claims against actual data flows, explain the assistant's external data flow at the point of use, and remove unsupported privacy promises.

**Exit checks:** a failed dashboard request never shows onboarding or zero-valued progress as confirmed data; retry reloads all dashboard sources; an empty account sees the family setup as its first step; an account with contributed data sees its next incomplete milestone.

**Exit evidence:** unavailable preparation groups are labeled and route users to a dashboard refresh; full outages show an explicit error state; empty and returning account journeys are covered by the dashboard journey checks. Dashboard retries now start assets, Canvas, Canvas responses, documents, checklist, family, family-reference, activity, and invitation requests together, including during a full outage. The public-claims and assistant data-sharing passes below are complete.

**Reliability refinement:** the recent-contributions panel now distinguishes an unavailable activity request from a genuinely empty history and offers a retry.

Dashboard loading now treats all six preparation groups as a full outage only when every group is unavailable. If one through five groups fail, the dashboard keeps loaded information visible, marks the affected steps unavailable, and offers a full reload.

Canvas now also blocks its editable blank state when saved answers cannot be loaded, preventing users from mistaking a load failure for an empty Canvas before making changes.

Family Tree and Invitations now use explicit load-failure states with retry instead of showing empty family or invitation lists. Family member deletion failures are reported in the page.

On the dashboard, family tree, invitations, chat history, and Blog & FAQ, a retry keeps the failure context visible, remains keyboard-focusable, and announces when the request is pending instead of replacing the focused control with a separate loading screen.

Patrimoine now keeps a failed asset request out of the empty-inventory state and offers a retry before users can edit the list. The retry stays in context, remains keyboard-focusable while pending, and announces its state.

Documents now keeps a failed document request out of its zero-progress and empty-list states, with a retry before the tracking summary is shown. The retry stays in context, remains keyboard-focusable while pending, and announces its state.

Checklist now keeps a failed task request out of its zero-progress and empty-list states, with a retry before task counts or edit controls are shown. The retry stays in context, remains keyboard-focusable while pending, and announces its state. Document-tracking availability remains a separate state.

Received invitations now identify the family space and inviter, and their decision controls wrap on narrow screens so the user can make an informed choice on mobile.

The invitation form now has associated field labels and screen-reader status announcements. Accept, decline, and cancel actions show pending state and cannot be submitted twice while processing.

Chat History now distinguishes unavailable history and conversations from empty states, reports deletion failures, and keeps a failed message in the composer instead of inserting a fake assistant reply. Conversation selection and deletion are separate controls, removing nested buttons. Thread navigation and message sending are locked while a conversation loads or a reply is in flight so messages cannot land in a different thread; icon-only controls have accessible names.

**Landing page trust pass:** removed three unsourced inheritance statistics, including a broad tax-rate claim. Replaced them with concrete product outcomes and clarified that the simulator gives an indicative estimate for later review with a notary.

**Assistant trust pass:** changed a suggested prompt that invited tax optimization advice into a question users can take to their notary, consistent with the assistant's existing external-data notice and advice boundary. When someone enables family context, a database load failure now prevents the request from being sent without that context; the message stays available in the composer for retry.

**Simulator trust pass:** replaced unreviewed tax and estate-planning recommendations after results with scenario-specific questions users can take to a notary. The calculator still presents its indicative result and limitations.

**Tax schedule correction:** the donation simulator now applies the separate article 777 tariff for gifts between spouses and PACS partners, and displays its 80,724 € allowance and bracket schedule instead of the succession exemption and child tariff. Other descendant allowances are now shown distinctly in the expanded schedule. Verified against the [current article 777](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000030061736/2026-11-12), [article 790 E](https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI000026292592/2026-02-22), and the [official donation allowance guidance](https://www.impots.gouv.fr/particulier/calcul-et-paiement-des-droits). Regression tests cover the spouse/PACS donation tariff, the direct-line descendant tariff, prior spouse gift recall, and the continuing succession exemption for a surviving spouse.

### Phase 2 — Reach a useful first result quickly

- Shape the public simulator as the primary first-use path and keep it available without registration.
- Explain required inputs in plain language and progressively disclose advanced tax history.
- Let a user carry a completed scenario into account creation without entering it again.
- Show a clear boundary between an indicative estimate and a notary-validated result.

**Implemented slice:** an unauthenticated user can keep the full succession or donation form in the current browser tab, complete Auth0 signup, and return to the simulator with the inputs restored. Scenario details are not placed in the URL or sent with the signup request. Optional prior-gift histories now stay collapsed until requested, and open automatically when a resumed scenario already contains history.

After the beneficiary breakdown, guests now see the account-and-resume action and signed-in users see the dossier action before the optional tax tables, notary questions, and source notes. This puts the next step beside the result while preserving the explicit boundary that the dossier uses its own assumptions and does not import the simulator automatically.

Guests are told that loading assets requires login and can still enter an amount manually. Signed-in users get a clear empty, nonpositive, or failed-load message when they try to reuse their saved assets.

The landing page's browser title and description now explain the preparation task in familiar terms. The final calls to action meet the same touch-target and visible-focus standard as the hero actions.

The landing-page header now sends its primary action to the no-account simulator, with a short mobile label and a clear “Essayer sans compte” label on larger screens; signup remains available as the secondary family-workspace path.

In the public simulator, the first amount field now says its pale example is a hint, and the labels and explanatory text use stronger contrast against the light cards.

The succession amount field now uses a plain-language label and states beside the input that the estimate does not determine the deceased person's share under the matrimonial regime.

In donation mode, the first estimate path keeps the recipient and gift amount visible while grouping prior gifts, disability declarations, and special exemptions in an optional disclosure. Resumed scenarios reopen that section when it contains saved details, and the collapsed summary identifies when details remain active.

In succession mode, the basic path keeps the estate amount, spouse choice, and child count visible. The reference date, disability allowance, and child prior-gift histories are grouped under “Préciser l’estimation”; resumed scenarios reopen the section when those details contain saved values.

The public comparator (« Et si… ? ») puts two scenarios side by side using the shared tax engine: donation now or succession later, pleine propriété or démembrement, and assurance-vie primes before or after 70. It shows droits, net transmitted and net per beneficiary, plus plain-French trade-offs and limits, without recommending an “optimal” choice.

The authenticated notary appointment mode (`/rendez-vous-notaire`, « Préparer mon rendez-vous notaire ») turns the existing dossier into a practical meeting brief. It derives readiness checks (family structure, patrimoine, documents, Canvas discussions/differences, checklist) with links back to fix gaps, reuses the dossier question logic as selectable suggestions with reasons, supports custom questions and document-to-bring selection, and records answers, decisions and next steps. The printable / PDF « Fiche de rendez-vous » carries the selected questions, notes, documents, family and patrimony summary, and states that notes stay in this browser and that the document is preparation, not legal advice. It complements the notary-facing dossier export without changing its wording.

**Exit checks:** a new visitor can reach a first estimate without creating an account; after signup, the estimate can be resumed or saved without re-entry; unsupported scenarios explain what information is missing.

### Phase 3 — Turn the workspace into a guided family workbench (in progress)

- Replace generic module completion with a ranked next action based on the family's actual state.
- Group family, assets, decisions, documents, and estimate into a short preparation path.
- Show who contributed, what changed, and what still needs agreement.
- Improve mobile navigation and long-form data entry for the main household flows.

**Implemented slice:** the dashboard ranks observable preparation milestones, presents one primary next step, keeps the simulator as an optional exploration link, and shows recent contributors against the current records they changed. It also shows pending collaborator invitations. Canvas sections, prompts, dashboard labels, and question count share one questionnaire definition. Canvas responses can be marked “à discuter” or “accord signalé”; an open marker or a difference between the shared answer and personal views keeps Canvas in the dashboard's next step. Dossier readiness no longer counts as complete merely because inputs exist. When every tracked milestone is checked, the dashboard now describes the app's tracked steps as filled in and directs the family to review the dossier with a notary, without calling the succession preparation complete. Mobile layouts now expose four primary destinations, keep the full menu keyboard-dismissible, wrap the Canvas scale controls, and open the family tree in its more usable list view by default. Patrimony entry now validates positive euro values with French separators, gives save errors in the form, and keeps the editor usable on small screens with keyboard focus management and touch-sized controls. Document tracking now reports failed loads and edits, validates file selection, provides clear retry feedback, and keeps its status and file actions usable on mobile. Checklist document tasks now show matching tracked-piece status and open Documents with the relevant category selected; checklist updates surface failures and avoid claiming legal readiness from checked boxes alone.

The dashboard's Canvas next step now distinguishes family-shared answers from a member's optional personal perspective and states that members cannot edit the shared answers. Owners and editors are told that personal perspectives remain separate from the shared note.

The dashboard now chooses member next steps from actions they can take, labels family work that requires an owner or editor, and keeps dossier review available after a member's accessible steps are done. The empty family tree now offers one primary add action with a short explanation of the reference-person relationship; empty zero-count summary cards are hidden.

Patrimony entries now require confirmation before deletion and explain that saved estimate snapshots remain unchanged. Asset edit and delete controls, plus empty-inventory actions, meet the 44px touch-target and visible-focus standard.

Canvas section navigation now exposes the current step to assistive technology and gives each section and personal-response action a 44px touch target with visible keyboard focus, including the invitation shortcut and delete-confirmation controls.

Remaining primary actions across the simulator, dossier, family tree, checklist, chat history, navigation, authentication, admin, and public pages now use 44px touch targets, including the simulator steppers and spouse switch, the family-tree view toggle, and prior-donation fields. A shared keyboard-focus baseline draws a visible outline on interactive controls, and the stylesheet honors `prefers-reduced-motion` by minimizing animations and transitions. These are code-level checks; task-based usability validation with participants remains pending.

**Current boundary:** Canvas agreement markers are self-reported. They record who last changed the marker, but the app does not collect each person's separate vote or verify consensus. The interface calls these “accords signalés” and identifies the person who entered the marker.

The family-tree add form now requires a deliberate relationship choice for each new person. The separate parent field continues to control the tree connection, so a spouse, parent, or child is not saved under an assumed “Fils” label. A named family reference person anchors relationships across owner, editor, and member views. The reference stays stable through ownership transfers, and the simulator import, dossier PDF, and saved scenario metadata preserve the same context. Owners and editors can correct the reference name; changing it reopens relationship review and keeps the simulator prefill and dossier estimate withheld until they confirm the review. The dashboard prioritizes this review and links directly to the tree. Recorded transfers or edits by another account from before the anchor existed are also flagged for review. The form and API share one supported relationship list, and the API rejects unsupported values on create and update.

**Exit checks:** the dashboard has one primary action and a useful progress summary; collaborators can tell what they can edit and which items are unresolved; core flows work at mobile widths.

### Phase 4 — Make the notary handoff dependable

- Improve the dossier preview before PDF export, including missing inputs and assumptions.
- Add scenario comparison and saved snapshots only where the underlying tax rules support them.
- Keep professional review cases linked to calculations and display their validation state.
- Make the PDF readable, navigable, and explicit about unsupported legal situations.

**Implemented slice:** the dossier preview and PDF now carry Canvas discussion markers forward, with the self-reported nature of those markers stated beside them. The Canvas question labels in the PDF match the current questionnaire. The PDF supports separately declared prior gifts for selected non-child beneficiaries, while describing their shares as hypothetical. The on-screen dossier now previews the same indicative tax result or explains why it cannot calculate one, and explicitly says the estimate has not been validated by a tax professional. Manual gift histories and disability declarations stay attached to each child by member ID when the dossier is refreshed. The PDF replaces unreviewed optimization tips with neutral questions for a notary, and identifies life insurance and professional-asset regimes as outside the estimate; its freshness reminder covers each dossier section. Families can save up to 20 immutable, family-shared snapshots of supported estimates, review their beneficiaries and assumptions, compare the saved estimate with the current one, and reuse snapshot settings when family membership still matches. Reuse recalculates with current patrimony and states that difference. Account data export includes these snapshots, and the privacy notice describes the stored scenario data. The PDF now adds a bookmark for each included section so readers can jump directly to the summary, inventory, family situation, estimate, saved scenarios, Canvas, checklist, or document status.

**Exit checks:** a family can review the dossier before export; saved scenarios preserve their input date and assumptions; no unsupported case produces a confident-looking amount.

### Phase 5 — Validate with families and refine

- Run short, task-based usability sessions with first-time users and family collaborators.
- Prioritize observed confusion, abandonment, and repeated data entry over feature volume.
- Add accessibility checks for keyboard use, contrast, status announcements, and form errors.
- Review privacy wording and data handling with the responsible professional before making definitive public claims.

**Exit checks:** observed users can complete the first estimate, invite a collaborator, and produce a notary-ready draft without coaching; no high-severity accessibility or trust issue remains open.

**Accessibility slice:** connected visible names to family-tree and document form fields, checklist entry fields, and the simulator's first-use amount and beneficiary inputs. The simulator now announces mode, spouse options, beneficiary counts, and count controls; checklist categories expose expanded state to assistive technology. This is a focused code review improvement; it does not replace keyboard and screen-reader sessions with users.
The simulator's animated result totals now appear immediately when the device requests reduced motion.
The landing page's three benefit cards now use a labeled section and real subheadings, so assistive-technology users can scan that part of the public journey by heading without changing its visual layout. Its Canvas description correctly says each family-space member may add a separate personal perspective. The account page explains that the tree's named reference person remains stable during an ownership transfer and links directly to that context after success.

Secondary text across the app now uses the darker navy text color on light surfaces. The selected color measures at least 4.7:1 against the white and pale neutral surfaces used by the interface; it does not replace keyboard, screen-reader, or real-device contrast sessions.

Account export, dossier, deletion, and ownership-transfer controls now use 44px minimum touch targets and visible keyboard focus, matching the rest of the mobile workspace.

Invitation message dismissal is named for assistive technology, and resend/cancel controls now meet the 44px touch-target and visible-focus standard.

Shared delete actions across the family tree, documents, checklist, and chat now use 44px targets and visible focus for the trigger, cancel, and confirm controls.

Document status controls, filters, suggested-piece chips, file actions, and empty-list actions now meet the 44px touch-target standard and expose visible keyboard focus.

The global sign-out action now has an accessible name and 44px target; notification actions and retry controls have matching touch targets and visible focus.

Dashboard situation links, invitation actions, and recovery controls now meet the 44px touch-target standard and expose visible keyboard focus.

Patrimony form fields, the admin AI configuration controls, and the simulator's other-beneficiary group selector now have associated accessible labels. The admin model buttons expose their selected state, and admin save/test feedback plus dossier load failures are announced as status or alert messages. These are code-level checks; task-based validation with users using assistive technology remains pending.

### Phase 6 — Make family collaboration represent each person's view (in progress)

The Canvas keeps one shared answer per question and now stores each contributor's personal response separately. Its discussion and agreement markers remain shared, single-person signals; they do not prove that every relative agrees.

- Let each authorized family member record their own response to a Canvas question without replacing another member's response.
- Keep a clearly identified shared family note separate from individual responses; never infer agreement from a single response or a missing response.
- Show which invited members have contributed, which questions have differing answers, and who last changed a shared status.
- Give each member an optional action to jump to their first unanswered personal question, without making all Canvas responses a completion requirement.
- Preserve existing owner/editor control over shared family data. Any current family member may create, update, and delete only their own personal Canvas response; a member cannot change shared answers, assets, documents, checklist items, invitations, or another person's response. Let members understand who in the family space can see their response before they submit it.
- Carry attributed responses and unresolved differences into the dossier as family-declared information and questions for the notary, not as verified facts or legal conclusions.
- Define retention, export, and account-deletion behavior for individual responses before rollout.

**Exit checks:** two or more members, including a member-role account, can answer the same question independently; neither answer overwrites the other; member-role users can change only their own personal responses and cannot edit shared or other family data; differences and missing responses remain distinct from agreement; the dossier attributes responses and preserves unresolved questions; deletion and export behavior match the privacy notice.

**First slice — data and permission model:** keep `canvas_answers` as the existing family-shared answer/note and add a separate `canvas_responses` record keyed by `(family_id, question_id, respondent_user_id)`. Each response carries its own answer and timestamps. Any current family member can create, update, or delete only their own response; all current family members can read responses, matching the existing Canvas visibility. A submitted response must not overwrite the shared answer or another member's response. Display the shared answer, the signed-in person's response, and other attributed responses as distinct content. Do not derive an “agreed” state by counting answers or treating silence as assent. Keep the existing shared discussion marker separate and label it as a family-entered marker, not verified consensus.

Response text remains part of the shared family record when its author leaves. Account deletion anonymizes the author while retaining the response for the family, matching existing Canvas answer behavior; deleting the family removes its responses. Include a member's responses in their JSON account export. Explain family-wide visibility and retention beside the response form before submission. Keep individual responses out of assistant context, even when shared Canvas context is enabled, until a separate per-response consent control exists. Use an additive schema change; rollback after real responses exist requires a deliberate data-retention decision and must not silently drop submitted content.

**Implemented slice:** added separate family-scoped responses with family-role checks: owners, editors, and members can write only their own personal response, while shared-answer edits remain owner/editor-only. The Canvas lets a contributor enter their own point of view before expanding other members' responses, offers a direct jump to the first unanswered personal question, and labels differences between personal responses and the shared answer. The jump skips empty saved responses and opens an existing response for review when all questions have been answered; focused unit tests cover both states. API tests cover owner, editor, and member writes, family-scoped reads and deletes, role-less access, and blank-response rejection. Separate shared-Canvas endpoint tests verify that members can read family answers but only owners and editors can change them. The dashboard keeps questions with differing views in the next step, and now opens the first unresolved Canvas question directly from that action so a member can review the topic without needing shared-answer edit access. The dossier carries differing questions forward for notary review. A participation overview now shows each account member's contribution count, labels each count as a personal response distinct from the shared answer, and states that responding is optional and silence is not agreement. It exposes names and response counts only, without email addresses. The shared answer and its discussion marker remain separate. The landing page and role-aware dashboard now describe the separate-response workflow without promising consensus. Individual responses are included in the dossier and account JSON export, retained with family data after account deletion with author attribution anonymized, and excluded from assistant context. The interface states visibility and retention beside the feature. The additive schema was applied to the production database configured in `.env`; read-only verification confirmed the response table, its family/question/respondent uniqueness constraint, and the family reference-person columns. Task-based validation remains pending.

Inside each question, family members' personal responses are now labeled as personal perspectives, separate from the shared family answer. This avoids presenting a personal response visible to the family as if it were the shared answer itself.

Both Canvas write endpoints now reject question IDs that do not match the shared questionnaire. The shared-answer endpoint also validates selected options and scale values against that same definition.

The failed Vercel TypeScript build exposed a Drizzle query that spread a table object into its selected fields. The Canvas list now selects each answer column explicitly. A direct TypeScript check across all API handlers passes alongside the application build, lint, and test suite. The production database confirmed by the user has `canvas_responses` and its unique family/question/respondent index. Its family reference-person columns were missing, so the existing additive migration was applied after confirming its required tables and columns. Read-only verification confirms both non-null columns and defaults are present, with no blank reference names.

**Deployment reliability:** the Hobby deployment limit rejected the 13 API entrypoints. The endpoints now live in private underscore-prefixed modules behind one `api/router.ts` function, with `/api/*` rewrites carrying the endpoint path to that dispatcher. Existing endpoint URLs and query parameters remain the client contract. Lint and production build pass; all 79 tests across 16 files pass, including Canvas role permissions and router dispatch. Vercel reported the Production deployment for commit `6e0c5ec` as successful. Direct requests to its generated URL are redirected by deployment protection, so API runtime behavior still needs an authenticated check or an unprotected preview URL. The Vercel CLI account in this workspace sees an unrelated project and cannot inspect this deployment.

**Latest production deployment:** GitHub's Vercel status for commit `cce0b95` reports “Deployment has completed”; the linked deployment page identifies its target environment as `production`. This confirms that the `Boomerfrance/transmission` `main` push reached a completed production deployment. It does not verify authenticated application or API behavior after deployment.

**Next:** verify the Canvas workflow with owner, editor, and member-role accounts. Reuse Phase 5 participant sessions to check whether people distinguish their own answer, the shared note, and the state of agreement.

## First implementation slice

The dashboard previously caught each API failure and substituted an empty list, which could show zero counts and launch the new-user guide while the user's data was merely unavailable. Phase 1 made dashboard loading atomic and recoverable, detected existing contributions across all loaded sections, and added a focused retry state. Phase 2 now preserves public simulator input through signup. Phase 3 is replacing generic completion labels with an explicit, data-backed next step and preparation progress.

**Visual elevation (design system & public experience):** the interface now uses a French family-ledger direction documented in `DESIGN.md`: self-hosted Bodoni Moda + Hanken Grotesk, ink-green/parchment/brass tokens, shared brand lockup, public header/footer, and an editorial landing page built around an interactive illustrative "Dossier de transmission" artifact. Public simulator, blog, legal and auth-redirect surfaces were restyled onto the same system; authenticated shells, dashboard and page headings were updated to the new tokens. All copy facts, legal text, estimates and disclaimers are preserved, and the 88-test suite, lint and production build pass. Visual checks covered desktop and mobile screenshots of public pages with no horizontal overflow. No real participant or authenticated-production validation was performed in this slice.
