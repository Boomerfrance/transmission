import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ChatMarkdown from '../../src/components/ChatMarkdown'

const render = (markdown: string) => renderToStaticMarkup(createElement(ChatMarkdown, { content: markdown }))

describe('chat markdown rendering', () => {
  it('formats emphasis and never leaks raw markdown syntax', () => {
    const html = render("Les **droits** sont *indicatifs* et ~~obsolètes~~ vérifiés.")
    expect(html).toContain('<strong>')
    expect(html).toContain('<em>')
    expect(html).toContain('<del>')
    expect(html).not.toContain('**')
    expect(html).not.toContain('~~')
  })

  it('renders GFM tables as real table markup', () => {
    const html = render(
      [
        '| Lien | Abattement |',
        '| --- | --- |',
        '| Enfant | 100 000 € |',
        '| Petit-enfant | 31 865 € |',
      ].join('\n'),
    )
    expect(html).toContain('<table>')
    expect(html).toContain('<th>')
    expect(html).toContain('<td>')
    expect(html).not.toContain('| ---')
  })

  it('renders headings as message-local levels inside the prose wrapper', () => {
    const html = render('# Titre\n\n## Sous-titre\n\n### Détail')
    expect(html).toContain('class="prose-chat"')
    expect(html.match(/<h3>/g)).toHaveLength(2)
    expect(html).toContain('<h4>')
    expect(html).not.toContain('<h1')
    expect(html).not.toContain('<h2')
  })

  it('renders code fences as pre blocks without the inline pill styling', () => {
    const html = render('Voici un exemple :\n\n```js\nconst x = 1\n```')
    expect(html).toMatch(/<pre><code[^>]*>const x = 1\s*<\/code><\/pre>/)
  })

  it('opens links safely in a new tab', () => {
    const html = render('[impots.gouv.fr](https://www.impots.gouv.fr)')
    expect(html).toContain('href="https://www.impots.gouv.fr"')
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noreferrer noopener"')
  })

  it('renders lists with markers and nested levels', () => {
    const html = render('- Premier\n- Deuxième\n  - Détail\n\n1. Étape\n2. Étape')
    expect(html).toContain('<ul>')
    expect(html).toContain('<ol>')
    expect(html.match(/<li>/g)?.length).toBe(5)
  })

  it('renders quotes, rules and images', () => {
    const html = render('> Citation\n\n---\n\n![schéma](https://example.com/a.png)')
    expect(html).toContain('<blockquote>')
    expect(html).toContain('<hr/>')
    expect(html).toContain('<img src="https://example.com/a.png"')
  })
})
