import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const stylesheet = readFileSync(resolve(process.cwd(), 'src/styles/index.css'), 'utf8')
const readSource = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')

describe('global accessibility baseline', () => {
  it('draws a visible keyboard focus outline on interactive controls', () => {
    expect(stylesheet).toMatch(/:where\([^)]*button[^)]*\):focus-visible/)
    expect(stylesheet).toMatch(/outline:\s*2px solid var\(--color-navy-700\)/)
    expect(stylesheet).toMatch(/outline-offset:\s*2px/)
  })

  it('reduces animations and transitions when reduced motion is requested', () => {
    expect(stylesheet).toMatch(/@media \(prefers-reduced-motion: reduce\)/)
    expect(stylesheet).toMatch(/animation-duration:\s*0\.01ms !important/)
    expect(stylesheet).toMatch(/animation-delay:\s*0ms !important/)
    expect(stylesheet).toMatch(/transition-duration:\s*0\.01ms !important/)
  })

  it('keeps public page headings scannable and the landing selector exposed', () => {
    const landing = readSource('src/pages/Landing.tsx')
    expect(landing).toContain('aria-pressed={active}')
    expect(landing).toContain('aria-live="polite"')
    expect(landing).toContain('id="principles-heading"')
    expect(landing).toContain('Pourquoi préparer avec Lègue Facile')

    const legal = readSource('src/pages/Legal.tsx')
    expect(legal.match(/<h1/g)).toHaveLength(1)
    expect(legal).toContain('aria-pressed={active}')

    const header = readSource('src/components/PublicHeader.tsx')
    expect(header).toContain('Aller au contenu')
    expect(header).toContain('aria-controls="public-mobile-menu"')
    expect(header).toContain('menuButtonRef.current?.focus()')
  })

  it('uses a brass focus ring on ink surfaces and keeps nested paper cards dark-ringed', () => {
    expect(stylesheet).toContain(':where(.lf-ink, .lf-focus-light)')
    expect(stylesheet).toContain('.lf-focus-dark :where(a, button')
    expect(stylesheet).not.toMatch(/outline:\s*none/)
  })

  it('avoids invalid double-opacity utilities across source files', () => {
    const walk = (dir: string): string[] =>
      readdirSync(resolve(process.cwd(), dir), { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? walk(`${dir}/${entry.name}`) : entry.name.endsWith('.tsx') ? [`${dir}/${entry.name}`] : [],
      )
    for (const file of walk('src')) {
      expect(readSource(file), file).not.toMatch(/\b(?:border|bg|text|from|via|to|ring|divide|outline)-[a-z]+-[0-9]+\/[0-9]+\/[0-9]+/)
    }
  })
})

describe('form labeling and live status baseline', () => {
  it('associates the patrimony form labels with their fields', () => {
    const patrimony = readSource('src/pages/Patrimony.tsx')
    for (const id of ['patrimony-label', 'patrimony-value', 'patrimony-notes']) {
      expect(patrimony).toContain(`htmlFor="${id}"`)
      expect(patrimony).toContain(`id="${id}"`)
    }
  })

  it('names the admin controls and announces admin status changes', () => {
    const admin = readSource('src/pages/AdminPanel.tsx')
    expect(admin).toContain('htmlFor="admin-temperature"')
    expect(admin).toContain('id="admin-temperature"')
    expect(admin).toContain('htmlFor="admin-system-prompt"')
    expect(admin).toContain('id="admin-system-prompt"')
    expect(admin).toContain('aria-label="Question pour tester l’assistant"')
    expect(admin).toContain('aria-pressed={config.model === model.value}')
    expect(admin).toContain('Configuration sauvegardée')
    expect(admin).toMatch(/role="status"[\s\S]*?Configuration sauvegardée/)
    expect(admin).toMatch(/role="alert"[\s\S]*?\{saveError\}/)
  })

  it('names the simulator other-beneficiary group selector', () => {
    const simulator = readSource('src/pages/Simulator.tsx')
    expect(simulator).toContain('aria-label={`Type de bénéficiaire du groupe ${heirIndex + 1}`}')
  })

  it('exposes the comparator modes with pressed state and labeled inputs', () => {
    const comparator = readSource('src/pages/Comparateur.tsx')
    expect(comparator.match(/<h1/g)).toHaveLength(1)
    expect(comparator).toContain('aria-pressed={active}')
    for (const id of [
      'comparator-amount',
      'comparator-children',
      'comparator-donor-age',
      'comparator-property-value',
      'comparator-capital',
    ]) {
      expect(comparator).toContain(`htmlFor="${id}"`)
      expect(comparator).toContain(`id="${id}"`)
    }
  })

  it('labels the notary appointment preparation fields and exposes its printable brief', () => {
    const page = readSource('src/pages/NotaryAppointment.tsx')
    expect(page.match(/<h1/g)).toHaveLength(1)
    for (const id of [
      'appointment-date',
      'appointment-time',
      'appointment-notary',
      'appointment-place',
      'appointment-participants',
      'new-question',
      'appointment-decisions',
      'appointment-next-steps',
      'appointment-next-date',
    ]) {
      expect(page).toContain(`htmlFor="${id}"`)
      expect(page).toContain(`id="${id}"`)
    }
    expect(page).toContain('role="status" aria-live="polite"')
    expect(page).toContain('lf-no-print')
    expect(page).toContain('id="fiche-rendez-vous"')
    expect(readSource('src/components/Layout.tsx')).toContain("to: '/rendez-vous-notaire'")
    expect(readSource('src/pages/Dashboard.tsx')).toContain("to: '/rendez-vous-notaire'")
    expect(readSource('src/pages/ExportDossier.tsx')).toContain('to="/rendez-vous-notaire"')
  })
})
