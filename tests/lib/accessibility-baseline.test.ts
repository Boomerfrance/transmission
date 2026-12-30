import { readFileSync } from 'node:fs'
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
    expect(stylesheet).toMatch(/transition-duration:\s*0\.01ms !important/)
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
})
