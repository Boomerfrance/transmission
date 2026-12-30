import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

/**
 * Renders an assistant message as styled markdown inside a chat bubble.
 *
 * Styling lives in the `.prose-chat` layer of `src/styles/index.css` so every
 * element the model can emit (tables, code fences, quotes, rules, images) is
 * covered, including elements the component mapping does not remap.
 *
 * Heading levels are remapped (`#`/`##` → h3, deeper → h4) so a message never
 * pollutes the document outline of the page it appears in.
 */
export default function ChatMarkdown({ content }: { content: string }) {
  return (
    <div className="prose-chat">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noreferrer noopener">
              {children}
            </a>
          ),
          h1: ({ children }) => <h3>{children}</h3>,
          h2: ({ children }) => <h3>{children}</h3>,
          h3: ({ children }) => <h4>{children}</h4>,
          h4: ({ children }) => <h4>{children}</h4>,
          h5: ({ children }) => <h4>{children}</h4>,
          h6: ({ children }) => <h4>{children}</h4>,
          table: ({ children }) => (
            <div className="chat-table">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
