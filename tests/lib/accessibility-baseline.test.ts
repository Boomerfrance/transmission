import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const stylesheet = readFileSync(resolve(process.cwd(), 'src/styles/index.css'), 'utf8')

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
