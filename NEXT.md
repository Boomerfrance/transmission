# Next Strategic Additions for Transmission

*Decision log from conversation — see conversation checkpoint for full reasoning*

---

## Core Insight

Success won't come from more forms. It comes from **distribution + a deadline-driven reason to return**.

French succession law gives us both for free:
1. **6-month declaration deadline** — penalties (interest + 40%) if missed. Most urgent date-driven event in French family finance. The app currently has *no date in it*.
2. **15-year abattement renewal** — turns one-time visit into lifelong account ("vous pouvez redonner 100 000 € à chacun à partir du 14/03/2031").
3. **High search volume** — "droits de succession petit-fils", "donation à son enfant fiscalité" — engine already computes the truth.

---

## Ranked Additions

| # | Addition | Why It Moves the Needle | Effort |
|---|----------|------------------------|--------|
| 1 | **Analytics + funnel instrumentation** (Plausible/Umami + custom events) | Zero data today. Need: simulator starts → completed → signup → invite sent. | Small | DONE |
| 2 | **Échéancier fiscal / deadline tracker** (date of décès → countdown, per-member reminders, email digests "2 documents manquants, J-47") | Retention loop + most shareable feature ("la déclaration est dans 2 mois") | Medium | DONE |
| 3 | **Programmatic SEO pages** off tax engine — one indexable page per scenario (donation petit-enfant, 790 G, assurance-vie, frère/sœur…) with live barème, disclaimers, "calculez votre cas" CTA | Cheapest acquisition; engine already computes the truth | DONE |
| 4 | **Assurance-vie & démembrement scenarios** in engine | #1 French asset (152 500 € abattement, hors succession). #1 "this doesn't know my situation" objection. Already flagged as unmodeled in PRODUCT.md/simulator. | Large, high value | DONE |
| 5 | **Email capture on simulator result** ("recevez cette estimation en PDF") | Converts anonymous users → nurture channel; feeds #2 | Small | DONE |
| 6 | **Notary-facing share link** — read-only, unguessable URL of dossier | Phase 4 exists; making it a *link* turns notaries into distribution channel | Medium | DONE |
| 7 | **One-shot paid "Dossier complet"** (≈49–79 €) rather than subscription | Succession is episodic; subscription fights product's nature. One-shot per dossier is right shape. Needs pricing claims removed once real. | Medium | DONE |

---

## Compound Growth Loop

```
SEO pages (#3)
    → Simulator
        → Email capture (#5)
            → Échéancier workspace (#2)
                → Family invites
                    → Paid dossier (#7)
                        → Notary share link (#6)
                            → Notary recommends to next client → back to SEO
```

Each step feeds the next.

---

## Non-Feature Gates (Must Land First)

- **Phase 5 real task-based usability sessions** (families, screen-reader users) — still pending
- **Authenticated production smoke test** — blocked by Auth0 callback URL mismatch on localhost

A big acquisition push before these amplifies whatever is broken.

---

## Deliberately *Not* On the List

- Tax-optimization advice / savings guarantees
- Violates trust position: **"préparer, pas optimiser"** — this is the real differentiator vs. spammy competitors

---

## Immediate Next (Growth Pack)

User selected: **Analytics + SEO scenario pages + email capture on simulator result** — the acquisition loop.

Will start with:
1. Privacy-friendly analytics + custom events (simulator_start, simulator_complete, signup, invite_sent)
2. Static route generation from tax engine: one `.astro`/page per scenario with live barème + CTA
3. Email capture modal on simulator result → PDF + échéancier opt-in