# Transmission product and reliability plan

## Goal
Make Transmission a trustworthy, guided preparation workspace for French families planning a patrimonial transmission. Keep legal and tax outputs clearly qualified as estimates and make source dates and assumptions visible.

## Work order

### 1. Close trust and access gaps
- Scope every API read and mutation to a family the authenticated user can access.
- Apply role checks to family edits, invitations, documents, and assets.
- Replace unsafe blog HTML rendering with safe Markdown rendering.
- Confirm family-scoped endpoints behave consistently for owners and invited members.

**Done when:** a user cannot read or alter another family’s records by changing an object ID; article content cannot inject executable markup.

### 2. Make tax calculations defensible
- Reconcile the browser and server tax engines so there is one source of truth.
- Verify inheritance and gift allowances, rates, family-share assumptions, and usufruct valuation against current official French sources.
- Model only cases the tool can calculate reliably; ask for missing details or clearly mark simplified assumptions.
- Show a dated source note and explain that results are estimates, not personalized advice.

**Done when:** representative cases match official rules and unsupported scenarios are surfaced rather than silently miscalculated.

### 3. Guide families through a useful journey
- Shape the existing dashboard into a clear sequence: family structure, assets, documents, estimate, dossier.
- Add situation-aware prompts for blended families, prior gifts, property, and business assets where current data supports them.
- Show progress, missing information, and what to prepare next.

**Done when:** a new user can tell where to start, what is incomplete, and what the next action is.

### 4. Improve the notary preparation pack
- Make the export summarize family structure, assets, document checklist, open questions, and the simulator assumptions.
- Keep provenance and user-entered values clear; avoid presenting estimates as legal conclusions.

**Done when:** the exported dossier is coherent, readable, and useful as preparation for a professional appointment.

### 5. Productize trust and collaboration
- Clarify family roles and access, record meaningful changes, and provide export/deletion controls.
- Explain document storage and privacy in plain French.
- Refresh product documentation so it describes actual routes and behavior.

**Done when:** users can understand who sees their information, collaborate safely, and manage their data.

## Execution notes
- Complete items 1 and 2 before expanding tax or collaboration features.
- Review existing uncommitted changes before touching overlapping files.
- Verify each implementation slice with typecheck/build and focused checks where available.

## Execution status

- **Access and rendering:** implemented family-scoped access for shared APIs, owner/editor mutation checks, invitation action scoping, and safe Markdown rendering. Build verified.
- **Tax estimates:** browser and server calculations now share `src/lib/tax-engine.ts`; `api/_lib/tax-engine.ts` is a compatibility re-export, so tax formulas have one source. The expert's review and case-by-case answers are recorded in `docs/REPONSES-REVUE-FISCALE-FR.md`. The simulator distinguishes succession allowances from donation allowances for grandchildren and great-grandchildren. It clarifies civil usufruct vs. tax valuation, gathers ages for CGI 790 G, and supports 790 G for a niece/nephew only when the donor has no descendants. After checking the official 2026 tax FAQ, it also calculates the temporary CGI 790 A bis exemption separately, including the qualifying gift date, eligible-use amount, both caps, and prior-use inputs. The interface now makes the ownership, eligible-renovation, non-cumulative aid, and five-year occupancy conditions explicit and links directly to the CGI article and BOFiP guidance; the app does not verify eligibility documents. 790 A bis is treated as cumulative with ordinary allowances and 790 G. The simulator applies the additional €159,325 disability allowance to explicitly identified beneficiaries; the PDF now asks for qualifying children and includes their allowance in its estimate. Full gift-history recalculation, testamentary shares, matrimonial-property liquidation, and complete legal allocation remain outside the calculator and are disclosed. Sibling exemption now requires all three conditions to be confirmed; the result is withheld while eligibility is unknown. The expert response's temporary-relief timing was corrected from three to six months based on the official source.
- **Guided journey:** dashboard leads through family structure, assets, Canvas, documents, checklist, an indicative estimate, and the dossier. Each milestone now shows a live status or item count, alongside the overall completion percentage, so partial progress and remaining steps are visible; every milestone links directly to its workspace. The succession simulator can prefill the recorded spouse and children after the user reviews the detected names; other relatives and legal status remain for the user to confirm. Signed-in users can continue from a calculated estimate directly to the preparation dossier, with a clear note that the simulator result is not automatically transferred into the dossier’s separate estimate. The estimate step is recorded per signed-in user in browser storage after they calculate a scenario; it does not store simulation values. Situation prompts use explicit Canvas answers and asset categories to flag special situations, blended-family questions, a priority to keep the spouse in the main residence, a wish to protect one child in particular, prior donations, property, business assets, and financial assets labeled as assurance-vie; the latter prompt directs users to gather the contract details for a notary or insurer because the simulator does not model them. Succession and donation estimates retain separate amount inputs, and the family-inventory import is limited to succession. Mobile shortcuts now lead to dashboard, family, assets, and documents. Canvas save feedback now distinguishes pending, successful, and failed saves; users can retry a failed batch with the existing save-all action. The Canvas identifies when the current shared answer was last updated and by which account; it does not imply that one answer captures every relative’s view. Editors can open the invitation flow directly from the Canvas to invite another perspective, with a reminder that personal contributions are optional and do not replace the shared answer. After accepting an invitation, a new member gets a direct, optional next step into the Canvas to read shared answers and add a personal perspective.
- **Mobile simulator action:** the calculation button stays at the bottom of the screen while visitors scroll the long input form. Its disabled label tells them whether to enter a positive amount or add a beneficiary; desktop keeps the regular end-of-form button.
- **Dashboard partial failures:** independent family, asset, Canvas, document, and checklist requests no longer hide all progress when one service is unavailable. Affected milestones are labeled unavailable and offer a retry; missing data is not shown as a completed or empty section.
- **Dashboard situation prompts:** sort the highest-impact items first (prior gifts, blended-family questions, and a stated wish to protect one child), show three initially, and provide an accessible expand/collapse control for additional points. Complex cases stay scannable without dropping actions.
- **Temporary 790 A bis date:** when a selected gift date falls outside 15 February 2025–31 December 2026, the simulator now explains that the temporary exemption will not apply and lets users enter a valid historical gift date.
- **Document upload status:** attaching a file now visibly prefills “Obtenu”; removing the attachment reverses that automatic choice, while a status the user changes manually is preserved. The form states supported file formats and the 2 Mo limit before selection.
- **Document applicability:** optional or situation-dependent documents can be marked “Non concerné.” The Documents page explains that this closes tracking without claiming a file was obtained. These are distinct from obtained files, count as a resolved tracking choice in document progress, and no longer appear as missing items in notary questions.
- **Document filter recovery:** when category and status filters hide all documents, users can clear both filters with one visible action.
- **Checklist document links:** linked document counts now distinguish obtained pieces from those marked non concerné, so an excluded optional document is not presented as an uncollected file.
- **Document form keyboard flow:** adding or editing a document focuses its name field; Escape, Cancel, and saving return focus to the control that opened the form. Successful saves are announced.
- **Notary dossier:** added declared family structure and explicit simulation limitations to the PDF preparation pack. The exported estimate includes the same shared source-check date shown in the simulator. Numbered content-page footers keep multi-page printouts identifiable. The preview and PDF now turn declared open Canvas points, special situations, a stated priority for the spouse to remain in the main residence, a wish to protect one child in particular, prior gifts, property, assurance-vie contracts, business assets, relatives outside the estimate’s modeled categories, and missing documents into questions to bring to the notary. Each shared Canvas answer carries its last-updated date and submitting account in the PDF. Up to five recent saved succession scenarios are included as dated historical snapshots, with their recorded beneficiaries and results clearly separated from the current estimate.
- **Dossier pre-export review:** the preview now summarizes declared family members, inventoried assets and net value, obtained documents, and checked preparation steps, with direct links back to each workspace. The reminder keeps incomplete preparation distinct from legal validation; users can still export and the PDF carries remaining points to verify.
- **Canvas correction loop:** the dossier’s family-discussion summary links directly back to the Canvas so users can review shared answers and discussion statuses before exporting.
- **Scenario sharing feedback:** each family-shared succession snapshot shows its creator and tax-rule review date in the visible card summary; reference dates use French long-date formatting in the cards and PDF. Saving and deleting a snapshot produces a visible, assistive-technology announcement that names the affected scenario. Deleting a snapshot uses an inline confirmation that explains it disappears for other family members too. At the 20-snapshot limit, the save control explains that one must be deleted before another can be added. Comparisons are withheld when family membership, declared relationships, net estate, or tax-rule review dates do not match; settings reuse remains available only when family membership and declared relationships match.
- **Product trust:** refreshed README and added a code-backed privacy note. The Documents page explains that files are visible to family-space members and are not encrypted end to end by the application before upload. Assistant family context is off by default and requires an explicit opt-in; messages and conversation history are still sent to the configured model provider. Existing pages now load by route, keeping the initial JavaScript entry below the Vite 500 kB warning threshold. Added `/compte` with a JSON export, exact-email confirmation, password/Auth0 reauthentication, and deletion safeguards. Collaborators can leave while shared information is retained; owners can transfer an active family space to an existing collaborator and retain editor access. JSON export includes metadata but excludes document attachments, which users download separately. The dossier remains a preparation summary rather than a complete data export. Added a generic family activity timeline for core family, asset, document, checklist, questionnaire, and invitation changes. Account deletion anonymizes attribution; family deletion removes events.
- **Assistant entry point:** the dashboard now describes the assistant as general information and discloses that prompts and conversation history are sent to OpenRouter and stored in the account. It explains that family context is opt-in and links to the privacy details before chat starts.
- **Landing-page trust:** visitors can open the data-sharing and privacy details directly beside the first simulator and family-workspace actions.
- **Role-aware dashboard:** read-only family members now see invitation guidance that matches their access level instead of an invite action that only owners and editors can use.
- **Navigation hierarchy:** the sidebar and full mobile menu group the seven preparation destinations separately from supporting resources and account links; all routes remain visible and keyboard reachable.
- **Checklist keyboard flow:** opening the custom-step form focuses its title field; Escape, Cancel, and successful submission return focus to the add-step control. A saved step announces its category after the form closes.
- **Delete confirmation flow:** deleting a family member, shared document, checklist step, or personal assistant conversation now opens an in-page confirmation with item-specific consequences and explicit Cancel/Delete actions. Escape cancels, failed deletions remain available to retry, and shared-data effects are stated before the action.
- **Dossier handoff:** direct visits and dashboard “Relire mon dossier” links load the dossier preview automatically. The page describes the PDF as a preparation summary with remaining points to verify, and loads the PDF generation library only when the user requests a download. The preview stays lighter; export shows a pending state and a recovery message on failure.
- **Notification reliability and access:** the notification panel shows loading, empty, retry, and action-error states; failed mark-read requests are handled without unhandled rejections. Both notification controls expose their expanded state to assistive technology. Keyboard focus moves into the panel, stays within it while open, and returns to the bell when it closes.
- **Notification control:** users can dismiss a notification from the panel without opening its destination. Successful deletion removes it from the list and updates the unread badge; failures remain visible and retryable.
- **Continuous build checks:** GitHub Actions now runs the existing lint and production-build commands on pull requests and pushes to `main`. The workflow uses a read-only repository permission and does not run the test suite.
- **Invitation permissions:** the invitations API reports whether the signed-in user can invite; read-only collaborators now see an explanation instead of invitation and cancellation controls that the API would reject.
- **Invitation consent:** invitees see a plain-language summary of member versus editor access before accepting; inviters see the same permission summary while choosing a role.
- **Invitation delivery recovery:** invitation emails explain the selected role and access to shared family information. The invitation page distinguishes a created invitation from an email accepted by the sending service, and authorized editors can retry delivery without exposing the bearer token.
- **Invitation data minimization:** the invitation list omits bearer tokens entirely and hides sent-invitation details from read-only members; they only receive invitations addressed to their own verified account email.
- **Invitation deep link and email proof:** email links open and focus the matching pending invitation. Acceptance requires the emailed invitation token or a verified Auth0 identity that matches the account email; tokenless legacy links remain usable for verified Auth0 accounts.
- **Invitation token exposure:** the page removes the bearer token from browser history after reading it, and invitation-list requests send only the invitation ID. The token is sent in the accept or decline request body when needed.
- **Chat ownership guard:** conversation replies now return not found for conversations the signed-in user does not own, and the database update includes both conversation ID and owner ID.
- **Family-tree relationship guard:** parent links are validated against the current family; self-links, cross-family parents, and ancestry cycles are rejected by the API.
- **Family-tree feedback:** adding, editing, and removing a member announces the completed action after the tree refreshes.
- **Family-tree relationship accuracy:** the graphical view now renders the saved parent links used by the list view. Each person still shows their declared relationship to the account holder; adding a member from a card attaches the new person to that specific member. The form distinguishes relationship to the account holder from the parent link, and does not preselect a misleading « Fils » relationship when adding under another relative. The view toggle exposes its selected state to assistive technology.
- **Role awareness:** authenticated responses now include the authoritative family role. The app shell labels owners, editors, and read-only members accurately, shows members a read-only banner, and refreshes access immediately after invitation acceptance or ownership transfer.
- **Read-only workspace:** family members can review the family tree, assets, documents, Canvas, checklist, and saved dossier scenarios without edit controls that would fail server authorization. Document statuses use read-only labels; Canvas fields cannot be changed and checklist actions are disabled.
- **Estimate transparency:** the result view keeps its dated qualification and now offers an expandable list of official tax and civil-law references, including BOFiP guidance for successive transfers and donation exemptions.
- **Content discovery:** the public Blog & FAQ page distinguishes a failed content request from a genuinely empty library, offers retry for service failures, and lets visitors recover from an empty category filter or move on to the simulator and account setup.
- **Public journey clarity:** the landing page describes the Canvas as a place to share entered answers and identify discussion points, rather than promising to align each relative's views. Its four-step overview now follows the in-app preparation order: family structure, assets, shared questions, then appointment preparation.
- **Public first impression:** the landing hero shows the preparation sequence as a concrete four-step workspace, gives visitors two clear entry paths, and puts the indicative-estimate limitation next to the first action. Feature copy describes the app’s actual preparation scope without promising that it covers everything a family needs. Header sign-in and signup controls have larger mobile tap targets and visible keyboard focus.
- **Direct next steps:** dashboard prompts for prior donations and real estate now open and load the dossier at the matching donation-history or notary-question section. Professional-asset prompts open the Patrimoine document category, and new documents inherit that category. The donation section explains when no classifiable beneficiaries are present in the family tree.
- **Authentication recovery:** failed Auth0 login and registration redirects now show a clear retry state. Landing-page signup calls the retryable registration route; reset-password routes use the same accessible error and recovery screen.
- **Authentication continuity:** protected routes now preserve their path, query, and hash through sign-in so users return to the workspace or section they originally opened.
- **Authentication secret safety:** custom session and password-reset JWTs require a configured secret of at least 32 bytes; missing or too-short values fail closed with an authentication service error, with generation guidance in the environment example and README.
- **Deletion clarity:** the account page distinguishes deleting active app data from provider-managed backup retention and no longer promises definitive or immediate erasure.
- **Checklist document links:** default document tasks now show the relevant category count and ask users to verify document titles; they no longer infer a match from filename keywords.
- **Mobile menu keyboard access:** the closed off-screen sidebar is removed from the mobile accessibility tree and tab order. Opening the drawer moves focus into it, keeps keyboard focus there, and makes the page behind it inert; closing returns focus to the menu button.

## Remaining release work

- Task-based family usability sessions are still pending. The facilitator guide includes a resettable demo-data checklist, participant mix, timed format, parent-link graph/list comparison, scenario author/comparison/PDF flow, optional-document applicability, collaboration permissions, and an accessible keyboard/assistive-technology task. It now has an observation sheet, impact scale, and measurable exit thresholds in `docs/USABILITY-SESSION-GUIDE.md`; participant findings still need to be collected.
- Provider retention pages were reviewed and summarized in `docs/PRIVACY.md`; account-specific settings, agreements, and provider regions still need verification because local environment values do not confirm the deployed provider settings.
- Professional review responses and implementation notes are in `docs/REPONSES-REVUE-FISCALE-FR.md`. Keep complex and unsupported cases clearly qualified. CGI 790 A bis only applies to gifts in its statutory 15 February 2025–31 December 2026 period; its calculator inputs and results must remain date-gated.
- The database configured in the local `.env` was checked read-only during this continuation: `canvas_responses` and its unique family/question/respondent index are present. This confirms the configured database schema only; its identity with the deployed database is still unverified.
- Approve product retention windows and deletion procedures after reviewing actual provider backup controls; the in-app account deletion operation does not control provider backup retention.

## Completed phase — disability allowance

- Apply the additional €159,325 allowance for qualifying disabled heirs and donees; it is cumulative with the relationship-based allowance.
- Collect the number of qualifying beneficiaries in succession groups and confirm whether all donees in a donation scenario qualify.
- Keep eligibility explicit: the legal test concerns inability to work under normal conditions due to a qualifying physical or mental impairment; a disability label alone is insufficient.
- Extend the notary PDF intake to record the qualifying status and assumptions.

**Done when:** eligible and non-eligible members in one family group receive separate correct bases and totals, donation and succession both apply the extra allowance, and the PDF carries the user’s declaration and limitation.

## Completed phase — prior-gift history

- **Completed for supported calculator scenarios:** captures dated, regime-tagged gifts and rights paid separately for each donation beneficiary and succession heir. Ordinary same-pair gifts from within 15 years affect the allowance and cumulative tax; rights paid are deducted. The succession UI/PDF use a selectable reference date. 790 G and 790 A bis use their separate caps and remain outside ordinary recall. Incomplete/unknown entries block the estimate/export. Matched the official 150,000 € then 100,000 € direct-line example (20,000 € due on the later gift).
- **Scope note:** the notary PDF collects per-person history for children and for other explicitly selected, classifiable beneficiaries (grandchildren, siblings, nieces/nephews, and other persons). Sibling exemption conditions are declared per person. The PDF still uses simplified shares and does not determine legal heir status, representation, or testamentary allocation; unsupported relations remain outside its numeric scenario.
- **Date entry guidance:** prior-gift rows labeled 790 A bis flag dates outside the statutory period (15 February 2025–31 December 2026) in the donation simulator and notary dossier; the exported PDF preserves the warning so it remains visible when shared.

**Done when:** users can enter a clear, dated history per beneficiary; donation and succession estimates use legally relevant same-pair records; the PDF presents the history it uses; unsupported or incomplete records are explicitly flagged rather than silently treated as complete.
