import { useState, useEffect, useRef, useCallback } from 'react'
import { MessageSquare, Plus, Send, ArrowLeft, Bot, User, Loader2, ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { chat as chatApi, type Conversation, type ConversationFull } from '../lib/api'
import ConfirmDeleteAction from '../components/ConfirmDeleteAction'

function formatDate(dateStr: string) {
  const d = new Date(dateStr)
  const now = new Date()
  const diff = now.getTime() - d.getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return "À l'instant"
  if (mins < 60) return `Il y a ${mins} min`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `Il y a ${hours}h`
  const days = Math.floor(hours / 24)
  if (days < 7) return `Il y a ${days}j`
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

export default function ChatHistory() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConv, setActiveConv] = useState<ConversationFull | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [conversationLoading, setConversationLoading] = useState(false)
  const [conversationError, setConversationError] = useState('')
  const [actionError, setActionError] = useState('')
  const [sendError, setSendError] = useState('')
  const [includeFamilyContext, setIncludeFamilyContext] = useState(false)
  const [showSidebar, setShowSidebar] = useState(true)
  const messagesEnd = useRef<HTMLDivElement>(null)
  const conversationsHeading = useRef<HTMLHeadingElement>(null)
  const chatHeading = useRef<HTMLHeadingElement>(null)
  const previousSidebarState = useRef(showSidebar)

  const loadConversations = useCallback(async () => {
    setLoading(true)
    try {
      const data = await chatApi.list()
      setConversations(data)
      setLoadError(false)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadConversations() }, [loadConversations])

  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeConv?.messages])

  useEffect(() => {
    if (previousSidebarState.current === showSidebar) return
    previousSidebarState.current = showSidebar
    const destination = showSidebar ? conversationsHeading : chatHeading
    destination.current?.focus()
  }, [showSidebar])

  const openConversation = async (id: string) => {
    setActiveId(id)
    setShowSidebar(false)
    setActiveConv(null)
    setConversationError('')
    setConversationLoading(true)
    try {
      const conv = await chatApi.get(id)
      setActiveConv(conv)
    } catch {
      setConversationError('Cette conversation n’a pas pu être chargée.')
    } finally {
      setConversationLoading(false)
    }
  }

  const startNew = () => {
    setActiveId(null)
    setActiveConv(null)
    setShowSidebar(false)
    setMessage('')
    setConversationError('')
    setSendError('')
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!message.trim() || sending || conversationLoading || conversationError) return

    const userMsg = message.trim()
    setMessage('')
    setSendError('')
    setSending(true)
    const previousConv = activeConv

    // Optimistic update
    const now = new Date().toISOString()
    setActiveConv(prev => ({
      id: prev?.id || 'new',
      title: prev?.title || userMsg.slice(0, 60),
      createdAt: prev?.createdAt || now,
      updatedAt: now,
      messages: [...(prev?.messages || []), { role: 'user' as const, content: userMsg, timestamp: now }],
    }))

    try {
      const response = await chatApi.send(userMsg, activeId || undefined, includeFamilyContext)
      
      setActiveId(response.conversationId)
      setActiveConv(prev => prev ? {
        ...prev,
        id: response.conversationId,
        messages: [...prev.messages, { role: 'assistant' as const, content: response.reply, timestamp: new Date().toISOString() }],
      } : null)

      // Refresh sidebar
      await loadConversations()
    } catch (err) {
      console.error(err)
      setActiveConv(previousConv)
      setMessage(userMsg)
      setSendError(err instanceof Error ? err.message : 'Le message n’a pas pu être envoyé. Réessayez.')
    } finally {
      setSending(false)
    }
  }

  const deleteConversation = async (id: string): Promise<boolean> => {
    setActionError('')
    try {
      await chatApi.delete(id)
      if (activeId === id) {
        setActiveConv(null)
        setActiveId(null)
      }
      await loadConversations()
      return true
    } catch {
      setActionError('Impossible de supprimer cette conversation. Réessayez.')
      return false
    }
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] -mx-4 sm:-mx-6 lg:-mx-8 -my-6 lg:-my-8">
      {/* Sidebar */}
      <aside
        id="chat-conversations-sidebar"
        aria-labelledby="chat-conversations-heading"
        className={`
        ${showSidebar ? 'flex' : 'hidden lg:flex'}
        flex-col w-full lg:w-80 border-r border-navy-900/10 bg-paper-50
      `}
      >
        <div className="flex items-center justify-between p-4 border-b border-navy-900/10">
          <h2
            id="chat-conversations-heading"
            ref={conversationsHeading}
            tabIndex={-1}
            className="rounded-sm font-semibold text-navy-800 flex items-center gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
          >
            <MessageSquare size={20} className="text-gold-500" />
            Conversations
          </h2>
          <button
            type="button"
            onClick={startNew}
            aria-label="Nouvelle conversation"
            disabled={sending || conversationLoading}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-navy-800 p-2 text-white transition-colors hover:bg-navy-700 disabled:cursor-not-allowed disabled:opacity-50"
            title="Nouvelle conversation"
          >
            <Plus size={18} />
          </button>
        </div>

        {actionError && <p className="mx-3 mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">{actionError}</p>}

        <div className="flex-1 overflow-y-auto">
          {loading && !loadError ? (
            <div className="text-center py-8 text-navy-500">Chargement...</div>
          ) : loadError ? (
            <div className="px-4 py-8 text-center" role="alert" aria-busy={loading}>
              <p className="text-sm text-navy-600">L’historique n’a pas pu être chargé.</p>
              {loading && <p className="mt-2 text-sm text-navy-600" role="status">Nouvelle tentative en cours…</p>}
              <button type="button" onClick={() => { if (!loading) void loadConversations() }} aria-disabled={loading} className="mt-3 inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-navy-800 underline aria-disabled:cursor-wait aria-disabled:opacity-60">{loading ? 'Nouvelle tentative…' : 'Réessayer'}</button>
            </div>
          ) : conversations.length === 0 ? (
            <div className="text-center py-8 px-4">
              <MessageSquare className="mx-auto text-navy-200 mb-3" size={32} />
              <p className="text-sm text-navy-500">Aucune conversation</p>
              <p className="text-xs text-navy-500 mt-1">Commencez une nouvelle discussion avec l'IA</p>
            </div>
          ) : (
            conversations.map(conv => (
              <div
                key={conv.id}
                className={`flex items-start border-b border-navy-50 hover:bg-navy-50/50 ${activeId === conv.id ? 'bg-navy-50 border-l-3 border-l-navy-800' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => void openConversation(conv.id)}
                  disabled={sending || conversationLoading}
                  aria-pressed={activeId === conv.id}
                  className="min-w-0 flex-1 p-4 text-left disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-navy-800 truncate">{conv.title}</p>
                    <p className="text-xs text-navy-500 mt-1">{formatDate(conv.updatedAt)}</p>
                  </div>
                </button>
                <ConfirmDeleteAction
                  itemName={conv.title}
                  description="Cette conversation sera supprimée de votre compte."
                  onConfirm={() => deleteConversation(conv.id)}
                  disabled={sending || conversationLoading}
                  className="m-3"
                />
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Chat area */}
      <div className={`
        ${!showSidebar ? 'flex' : 'hidden lg:flex'}
        flex-col flex-1 bg-navy-50/30
      `}>
        {/* Chat header */}
        <div className="flex items-center gap-3 p-4 bg-paper-50 border-b border-navy-900/10">
          <button
            type="button"
            onClick={() => setShowSidebar(true)}
            aria-label="Retour aux conversations"
            aria-controls="chat-conversations-sidebar"
            className="lg:hidden inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-navy-600 hover:bg-navy-50 hover:text-navy-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
          >
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-gold-400 to-gold-600 flex items-center justify-center">
            <Bot size={18} className="text-white" />
          </div>
          <div>
            <h3
              ref={chatHeading}
              tabIndex={-1}
              className="rounded-sm font-semibold text-navy-800 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
            >
              {activeConv?.title || 'Nouvelle conversation'}
            </h3>
            <p className="text-xs text-navy-500">Assistant IA Lègue Facile</p>
          </div>
        </div>

        <div className="mx-4 mt-3 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-3 text-xs leading-relaxed text-amber-950">
          <div className="flex items-start gap-2">
            <ShieldAlert size={16} className="mt-0.5 shrink-0 text-amber-700" />
            <p>
              Votre message et l’historique de cette conversation sont transmis à OpenRouter et enregistrés dans votre compte. Le contexte familial n’est ajouté que si vous activez l’option ci-dessous. Évitez les détails sensibles inutiles.{' '}
              <Link to="/mentions-legales?tab=rgpd" className="font-semibold underline underline-offset-2">Détails</Link>
            </p>
          </div>
        </div>
        <label className="mx-4 mt-2 flex cursor-pointer items-start gap-2 rounded-lg border border-navy-900/10 bg-paper-50 px-3 py-2.5 text-xs text-navy-700">
          <input
            type="checkbox"
            checked={includeFamilyContext}
            onChange={(event) => setIncludeFamilyContext(event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-navy-800"
          />
          <span>
            <span className="font-semibold">Inclure le contexte familial dans les prochaines requêtes</span>
            <span className="mt-0.5 block leading-relaxed text-navy-500">Votre nom et celui de l’espace, les noms et liens des membres, leurs années de naissance, les libellés et valeurs des biens, ainsi que les réponses du Canvas seront transmis au modèle choisi.</span>
          </span>
        </label>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {conversationLoading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-navy-500" role="status"><Loader2 size={17} className="animate-spin" /> Chargement de la conversation…</div>
          ) : conversationError ? (
            <div className="mx-auto mt-8 max-w-md rounded-xl border border-amber-200 bg-paper-50 p-5 text-center" role="alert">
              <p className="text-sm text-navy-700">{conversationError}</p>
              <button type="button" onClick={() => activeId && void openConversation(activeId)} className="mt-3 inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-navy-800 underline">Réessayer</button>
            </div>
          ) : (!activeConv || activeConv.messages.length === 0) && (
            <div className="text-center py-12">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-gold-400 to-gold-600 flex items-center justify-center mx-auto mb-4 shadow-lg">
                <Bot size={32} className="text-white" />
              </div>
              <h3 className="text-lg font-semibold text-navy-800 mb-2">Assistant Lègue Facile</h3>
              <p className="text-sm text-navy-500 max-w-md mx-auto">
                Posez-moi vos questions sur la transmission patrimoniale, la fiscalité successorale,
                ou la préparation de votre dossier notaire.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-lg mx-auto mt-6">
                {[
                  'Quels sont les abattements en ligne directe ?',
                  'Quelles questions poser au notaire avant une donation ?',
                  'Quels documents préparer pour le notaire ?',
                  'Donation vs succession : quelles différences ?',
                ].map(q => (
                  <button
                    key={q}
                    onClick={() => setMessage(q)}
                    className="flex min-h-11 items-center text-left text-xs p-3 bg-paper-50 rounded-xl border border-navy-900/10 text-navy-600 hover:border-navy-300 hover:shadow-sm transition-all"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeConv?.messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex items-start gap-2.5 max-w-[80%] ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${
                  msg.role === 'user'
                    ? 'bg-navy-800'
                    : 'bg-gradient-to-br from-gold-400 to-gold-600'
                }`}>
                  {msg.role === 'user' ? <User size={14} className="text-white" /> : <Bot size={14} className="text-white" />}
                </div>
                <div className={`rounded-2xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'bg-navy-800 text-white'
                    : 'bg-paper-50 border border-navy-900/10 text-navy-800 shadow-sm'
                }`}>
                  {msg.role === 'user' ? (
                    <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                  ) : (
                    <div className="text-sm leading-relaxed prose-chat">
                      <ReactMarkdown
                        components={{
                          p: ({ children }) => <p className="my-2 first:mt-0 last:mb-0">{children}</p>,
                          strong: ({ children }) => <strong className="font-semibold text-navy-900">{children}</strong>,
                          ul: ({ children }) => <ul className="list-disc ml-4 my-2 space-y-1">{children}</ul>,
                          ol: ({ children }) => <ol className="list-decimal ml-4 my-2 space-y-1">{children}</ol>,
                          li: ({ children }) => <li className="text-navy-700">{children}</li>,
                          h1: ({ children }) => <h3 className="font-semibold text-navy-900 mt-3 mb-1 text-base">{children}</h3>,
                          h2: ({ children }) => <h3 className="font-semibold text-navy-900 mt-3 mb-1 text-base">{children}</h3>,
                          h3: ({ children }) => <h3 className="font-semibold text-navy-900 mt-2 mb-1 text-sm">{children}</h3>,
                          blockquote: ({ children }) => <blockquote className="border-l-3 border-navy-200 pl-3 my-2 text-navy-600 italic">{children}</blockquote>,
                          code: ({ children }) => <code className="bg-navy-50 text-navy-800 px-1.5 py-0.5 rounded text-xs">{children}</code>,
                          table: ({ children }) => <div className="overflow-x-auto my-2"><table className="text-xs border-collapse w-full">{children}</table></div>,
                          th: ({ children }) => <th className="border border-navy-200 px-2 py-1 bg-navy-50 font-medium text-left">{children}</th>,
                          td: ({ children }) => <td className="border border-navy-200 px-2 py-1">{children}</td>,
                        }}
                      >
                        {msg.content}
                      </ReactMarkdown>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex justify-start">
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-gold-400 to-gold-600 flex items-center justify-center">
                  <Bot size={14} className="text-white" />
                </div>
                <div className="bg-paper-50 border border-navy-900/10 rounded-2xl px-4 py-3 shadow-sm">
                  <Loader2 size={18} className="text-navy-500 animate-spin" />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEnd} />
        </div>

        {/* Input */}
        <div className="p-4 bg-paper-50 border-t border-navy-900/10">
          {sendError && <p className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{sendError} Votre message reste dans le champ pour réessayer.</p>}
          <form onSubmit={handleSend} className="flex gap-2">
            <input
              type="text"
              value={message}
              onChange={e => { setMessage(e.target.value); setSendError('') }}
              placeholder="Posez votre question..."
              disabled={sending || conversationLoading || Boolean(conversationError)}
              aria-label="Votre message"
              className="flex-1 px-4 py-3 border border-navy-200 rounded-xl focus:ring-2 focus:ring-navy-300 focus:border-navy-400 outline-none text-sm text-navy-800 disabled:opacity-50"
            />
            <button
              type="submit"
              aria-label="Envoyer le message"
              disabled={!message.trim() || sending || conversationLoading || Boolean(conversationError)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-navy-800 p-3 text-white transition-colors hover:bg-navy-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send size={18} />
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
