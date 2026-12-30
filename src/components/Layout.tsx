import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  Landmark,
  FileText,
  CheckSquare,
  FileDown,
  Settings,
  LogOut,
  Menu,
  X,
  BookOpen,
  MessageSquare,
  UserPlus,
  Bell,
  TreePine,
  Trash2,
  Loader2,
} from 'lucide-react'
import { useState, useEffect, useCallback, useRef } from 'react'
import { useAuth } from '../lib/AuthContext'
import { notifications as notifApi, type Notification } from '../lib/api'

const nav = [
  { to: '/tableau-de-bord', label: 'Tableau de bord', icon: LayoutDashboard, group: 'preparation' },
  { to: '/arbre-familial', label: 'Structure familiale', icon: TreePine, group: 'preparation' },
  { to: '/patrimoine', label: 'Patrimoine', icon: Landmark, group: 'preparation' },
  { to: '/canvas-familial', label: 'Canvas familial', icon: Users, group: 'preparation' },
  { to: '/documents', label: 'Documents', icon: FileText, group: 'preparation' },
  { to: '/checklist', label: 'Checklist', icon: CheckSquare, group: 'preparation' },
  { to: '/dossier', label: 'Dossier Notaire', icon: FileDown, group: 'preparation' },
  { to: '/assistant', label: 'Assistant IA', icon: MessageSquare, group: 'resources' },
  { to: '/invitations', label: 'Invitations', icon: UserPlus, group: 'resources' },
  { to: '/compte', label: 'Compte et données', icon: Settings, group: 'resources' },
  { to: '/blog', label: 'Blog & FAQ', icon: BookOpen, group: 'resources' },
  { to: '/admin', label: 'Administration', icon: Settings, group: 'resources', adminOnly: true },
]

const mobileNav = [
  { to: '/tableau-de-bord', label: 'Accueil', icon: LayoutDashboard },
  { to: '/arbre-familial', label: 'Famille', icon: TreePine },
  { to: '/patrimoine', label: 'Patrimoine', icon: Landmark },
  { to: '/documents', label: 'Documents', icon: FileText },
]

export default function Layout() {
  const { pathname } = useLocation()
  const { user, familyRole, logout } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [desktopViewport, setDesktopViewport] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches)
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null)
  const notificationPanelRef = useRef<HTMLElement>(null)
  const notificationTriggerRef = useRef<HTMLButtonElement>(null)
  const sidebarRef = useRef<HTMLElement>(null)
  const mainRef = useRef<HTMLElement>(null)
  const mobileMenuWasOpen = useRef(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [showNotifs, setShowNotifs] = useState(false)
  const [notifs, setNotifs] = useState<Notification[]>([])
  const [notifsLoading, setNotifsLoading] = useState(false)
  const [notifsError, setNotifsError] = useState(false)
  const [notifActionError, setNotifActionError] = useState(false)
  const [notifDeleteError, setNotifDeleteError] = useState(false)
  const [unreadError, setUnreadError] = useState(false)
  const [markingAllRead, setMarkingAllRead] = useState(false)
  const [markingReadId, setMarkingReadId] = useState<string | null>(null)
  const [deletingNotificationId, setDeletingNotificationId] = useState<string | null>(null)

  const initials = user?.name
    ? user.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
    : '??'
  const visibleNav = nav.filter((item) => !('adminOnly' in item && item.adminOnly) || user?.role === 'admin')
  const navGroups = [
    { id: 'preparation', label: 'Préparer la transmission' },
    { id: 'resources', label: 'Ressources et compte' },
  ].map((group) => ({
    ...group,
    items: visibleNav.filter((item) => item.group === group.id),
  }))

  const handleLogout = () => {
    logout()
    navigate('/connexion')
  }

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)')
    const updateViewport = () => setDesktopViewport(media.matches)
    updateViewport()
    media.addEventListener('change', updateViewport)
    return () => media.removeEventListener('change', updateViewport)
  }, [])

  useEffect(() => {
    if (desktopViewport) return

    if (mobileOpen) {
      mobileMenuWasOpen.current = true
      sidebarRef.current?.querySelector<HTMLElement>('nav a')?.focus()
    } else if (mobileMenuWasOpen.current) {
      mobileMenuWasOpen.current = false
      mobileMenuButtonRef.current?.focus()
    }
  }, [desktopViewport, mobileOpen])

  const handleMobileMenuKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (desktopViewport || !mobileOpen || event.key !== 'Tab' || !sidebarRef.current) return
    const focusable = Array.from(sidebarRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'))
      .filter((element) => element.getClientRects().length > 0)
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (!first || !last) return

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  const loadUnread = useCallback(async () => {
    try {
      const data = await notifApi.unreadCount()
      setUnreadCount(data.count)
      setUnreadError(false)
    } catch { setUnreadError(true) }
  }, [])

  const loadNotifs = useCallback(async () => {
    setNotifsLoading(true)
    setNotifsError(false)
    try {
      const data = await notifApi.list()
      setNotifs(data)
    } catch { setNotifsError(true) }
    finally { setNotifsLoading(false) }
  }, [])

  useEffect(() => {
    loadUnread()
    const interval = setInterval(loadUnread, 30000)
    return () => clearInterval(interval)
  }, [loadUnread])

  useEffect(() => {
    if (!mobileOpen) return

    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [mobileOpen])

  useEffect(() => {
    if (!showNotifs) return

    const panel = notificationPanelRef.current
    const focusableInPanel = () => Array.from(panel?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])') ?? [])
    const initialFocus = focusableInPanel()[0]
    if (initialFocus) initialFocus.focus()
    else panel?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowNotifs(false)
        notificationTriggerRef.current?.focus()
        return
      }
      if (event.key !== 'Tab' || !panel) return
      const focusable = focusableInPanel()
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!first || !last) {
        event.preventDefault()
        panel.focus()
      } else if (document.activeElement === panel) {
        event.preventDefault()
        const destination = event.shiftKey ? last : first
        destination.focus()
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showNotifs])

  const openNotifs = async (trigger: HTMLButtonElement) => {
    const opening = !showNotifs
    notificationTriggerRef.current = trigger
    setShowNotifs(opening)
    setNotifActionError(false)
    setNotifDeleteError(false)
    if (opening) {
      await loadNotifs()
    } else {
      trigger.focus()
    }
  }

  const markAllRead = async () => {
    if (markingAllRead) return
    setMarkingAllRead(true)
    setNotifActionError(false)
    try {
      await notifApi.markAllRead()
      setUnreadCount(0)
      setNotifs(prev => prev.map(n => ({ ...n, isRead: true })))
      setNotifActionError(false)
    } catch { setNotifActionError(true) }
    finally { setMarkingAllRead(false) }
  }

  const handleNotifClick = async (notif: Notification) => {
    if (markingReadId || markingAllRead) return
    let markedRead = notif.isRead
    if (!notif.isRead) {
      setMarkingReadId(notif.id)
      setNotifActionError(false)
      try {
        await notifApi.markRead(notif.id)
        setUnreadCount(prev => Math.max(0, prev - 1))
        setNotifs(prev => prev.map(n => n.id === notif.id ? { ...n, isRead: true } : n))
        setNotifActionError(false)
        markedRead = true
      } catch { setNotifActionError(true) }
      finally { setMarkingReadId(null) }
    }
    if (notif.linkTo && markedRead) {
      navigate(notif.linkTo)
      setShowNotifs(false)
    }
  }

  const handleDeleteNotification = async (notif: Notification) => {
    if (deletingNotificationId || markingReadId || markingAllRead) return
    setDeletingNotificationId(notif.id)
    setNotifDeleteError(false)
    try {
      await notifApi.delete(notif.id)
      setNotifs(prev => prev.filter(item => item.id !== notif.id))
      if (!notif.isRead) setUnreadCount(prev => Math.max(0, prev - 1))
      window.requestAnimationFrame(() => notificationPanelRef.current?.focus())
    } catch {
      setNotifDeleteError(true)
    } finally {
      setDeletingNotificationId(null)
    }
  }

  return (
    <div className="min-h-screen bg-navy-50/40">
      {/* Mobile header */}
      <div className="lg:hidden flex items-center justify-between px-4 py-3 bg-white border-b border-navy-100">
        <Link to="/" className="flex min-h-11 items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-navy-900 flex items-center justify-center">
            <span className="text-white text-[11px] font-semibold tracking-tight">LF</span>
          </div>
          <span className="font-serif text-navy-800">Lègue Facile</span>
        </Link>
        <div className="flex items-center gap-2">
          {/* Mobile notification bell */}
          <button onClick={(event) => openNotifs(event.currentTarget)} aria-label={`Notifications${unreadCount ? `, ${unreadCount} non lue${unreadCount > 1 ? 's' : ''}` : ''}`} aria-expanded={showNotifs} aria-controls="notifications-panel" className="relative inline-flex min-h-11 min-w-11 items-center justify-center p-2 text-navy-600">
            <Bell size={20} />
            {unreadCount > 0 && (
              <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
          <button
            ref={mobileMenuButtonRef}
            onClick={() => {
              setShowNotifs(false)
              setMobileOpen(!mobileOpen)
            }}
            aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileOpen}
            aria-controls="primary-navigation"
            className="inline-flex min-h-11 min-w-11 items-center justify-center p-2 text-navy-600"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      <div className="flex">
        {/* Sidebar */}
        <aside
          ref={sidebarRef}
          id="primary-navigation"
          role={desktopViewport ? undefined : 'dialog'}
          aria-modal={!desktopViewport && mobileOpen ? true : undefined}
          aria-label="Navigation principale"
          aria-hidden={!desktopViewport && !mobileOpen}
          inert={!desktopViewport && !mobileOpen}
          onKeyDown={handleMobileMenuKeyDown}
          className={`
            fixed inset-y-0 left-0 z-30 w-64 bg-white border-r border-navy-100 transform transition-transform lg:translate-x-0 lg:static lg:z-auto
            ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
          `}
        >
          <div className="flex flex-col h-full">
            {/* Logo */}
            <div className="hidden lg:flex items-center justify-between px-6 py-5 border-b border-navy-100">
              <Link to="/" className="flex min-h-11 items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-navy-900 flex items-center justify-center shadow-sm">
                  <span className="text-white font-serif">LF</span>
                </div>
                <div>
                  <div className="font-serif text-navy-800 text-lg leading-tight">Lègue Facile</div>
                  <div className="text-[11px] text-navy-500 tracking-wide uppercase">Gouvernance familiale</div>
                </div>
              </Link>
              {/* Desktop notification bell */}
              <button onClick={(event) => openNotifs(event.currentTarget)} aria-label={`Notifications${unreadCount ? `, ${unreadCount} non lue${unreadCount > 1 ? 's' : ''}` : ''}`} aria-expanded={showNotifs} aria-controls="notifications-panel" className="relative inline-flex min-h-11 min-w-11 items-center justify-center p-2 text-navy-500 hover:text-navy-600 transition-colors">
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
            </div>

            {/* Nav */}
            <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-3 py-4">
              {navGroups.map(({ id, label, items }) => (
                <section key={id} className="mb-5 last:mb-0" aria-labelledby={`navigation-${id}`}>
                  <h2 id={`navigation-${id}`} className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-navy-500">{label}</h2>
                  <div className="space-y-1">
                    {items.map(({ to, label: itemLabel, icon: Icon }) => {
                      const active = pathname === to
                      return (
                        <Link
                          key={to}
                          to={to}
                          onClick={() => setMobileOpen(false)}
                          aria-current={active ? 'page' : undefined}
                          className={`
                            flex min-h-11 items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors
                            ${active
                              ? 'bg-navy-800 text-white shadow-sm'
                              : 'text-navy-600 hover:bg-navy-50 hover:text-navy-800'
                            }
                          `}
                        >
                          <Icon size={18} />
                          {itemLabel}
                        </Link>
                      )
                    })}
                  </div>
                </section>
              ))}
            </nav>

            {/* Bottom */}
            <div className="px-3 py-4 border-t border-navy-100">
              <div className="flex items-center gap-3 px-3 py-2">
                <div className="w-8 h-8 rounded-full bg-navy-100 flex items-center justify-center">
                  <span className="text-sm font-medium text-navy-600">{initials}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-navy-800 truncate">{user?.name || 'Utilisateur'}</div>
                  <div className="text-xs text-navy-500">
                    {user?.role === 'admin' ? 'Administrateur' : familyRole === 'owner' ? 'Propriétaire' : familyRole === 'editor' ? 'Éditeur' : familyRole === 'member' ? 'Membre' : 'Compte personnel'}
                  </div>
                </div>
                <button type="button" onClick={handleLogout} aria-label="Se déconnecter" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-navy-500 transition-colors hover:bg-navy-100 hover:text-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700">
                  <LogOut size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* Overlay */}
        {mobileOpen && (
          <div
            className="fixed inset-0 bg-black/20 z-20 lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Notification dropdown */}
        {showNotifs && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => {
              setShowNotifs(false)
              notificationTriggerRef.current?.focus()
            }} />
            <section ref={notificationPanelRef} id="notifications-panel" role="dialog" aria-modal="true" aria-label="Notifications" tabIndex={-1} className="fixed top-14 right-4 lg:left-52 lg:top-14 lg:right-auto z-50 w-80 max-h-96 bg-white rounded-2xl border border-navy-100 shadow-xl overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b border-navy-100">
                <h3 className="font-semibold text-navy-800 text-sm flex items-center gap-2">
                  <Bell size={16} className="text-gold-500" />
                  Notifications
                </h3>
                {unreadCount > 0 && (
                  <button type="button" onClick={markAllRead} disabled={markingAllRead || markingReadId !== null} className="inline-flex min-h-11 items-center rounded px-2 text-xs text-navy-600 hover:bg-navy-50 hover:text-navy-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 disabled:cursor-wait disabled:opacity-60">
                    {markingAllRead ? 'Mise à jour…' : 'Tout marquer lu'}
                  </button>
                )}
              </div>
              {(unreadError || notifActionError || notifDeleteError) && (
                <p role="alert" className="px-4 py-2 text-xs text-red-700 bg-red-50">
                  {notifDeleteError ? 'Impossible de supprimer la notification. Réessayez.' : notifActionError ? 'Impossible de mettre à jour la notification. Réessayez.' : <>Le nombre de notifications non lues est indisponible. <button type="button" onClick={loadUnread} className="inline-flex min-h-11 items-center rounded px-2 font-medium underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700">Réessayer</button></>}
                </p>
              )}
              <div className="overflow-y-auto max-h-72">
                {notifsLoading ? (
                  <div role="status" className="text-center py-8 text-sm text-navy-500">Chargement des notifications…</div>
                ) : notifsError ? (
                  <div className="text-center py-6 px-4 text-sm text-navy-500">
                    <p>Impossible de charger les notifications.</p>
                    <button type="button" onClick={loadNotifs} className="mt-3 inline-flex min-h-11 items-center rounded px-3 text-navy-700 underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700">Réessayer</button>
                  </div>
                ) : notifs.length === 0 ? (
                  <div className="text-center py-8 text-sm text-navy-500">
                    Aucune notification
                  </div>
                ) : (
                  notifs.map(notif => (
                    <div key={notif.id} className={`flex items-stretch border-b border-navy-50 ${!notif.isRead ? 'bg-blue-50/30' : ''}`}>
                      <button
                        onClick={() => void handleNotifClick(notif)}
                        disabled={markingAllRead || markingReadId !== null || deletingNotificationId !== null}
                        aria-busy={markingReadId === notif.id}
                        className="min-h-11 min-w-0 flex-1 p-3 text-left transition-colors hover:bg-navy-50/50 disabled:cursor-wait disabled:opacity-60"
                      >
                        <div className="flex items-start gap-2.5">
                          {!notif.isRead && <div className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full bg-blue-500" aria-hidden="true" />}
                          <div className={!notif.isRead ? '' : 'pl-4'}>
                            <p className="text-sm font-medium text-navy-800">{notif.title}</p>
                            <p className="mt-0.5 text-xs text-navy-500">{notif.message}</p>
                            <p className="mt-1 text-xs text-navy-500">
                              {new Date(notif.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteNotification(notif)}
                        disabled={markingAllRead || markingReadId !== null || deletingNotificationId !== null}
                        aria-label={`Supprimer la notification : ${notif.title}`}
                        aria-busy={deletingNotificationId === notif.id}
                        className="m-1 inline-flex min-h-11 min-w-11 items-center justify-center self-center rounded-lg p-2 text-navy-500 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy-500 disabled:cursor-wait disabled:opacity-50"
                      >
                        {deletingNotificationId === notif.id ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Trash2 size={16} aria-hidden="true" />}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          </>
        )}

        {/* Main */}
        <main ref={mainRef} inert={!desktopViewport && mobileOpen} className="flex-1 min-h-screen lg:min-h-0">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:py-8">
            {familyRole === 'member' && (
              <p className="mb-5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm leading-relaxed text-blue-900" role="status">
                Accès membre : vous pouvez consulter les informations partagées et ajouter votre point de vue personnel au Canvas. Les réponses communes et les autres données de la famille restent non modifiables; seuls le propriétaire et les éditeurs peuvent inviter des proches.
              </p>
            )}
            <Outlet />
          </div>
        </main>
      </div>

      {!mobileOpen && (
        <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-navy-200/80 bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(15,23,42,0.06)] backdrop-blur lg:hidden" aria-label="Raccourcis de navigation">
          {mobileNav.map(({ to, label, icon: Icon }) => {
            const active = pathname === to
            return (
              <Link
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-navy-500 ${active ? 'text-navy-900' : 'text-navy-500 hover:text-navy-700'}`}
              >
                {active && <span className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-gold-500" aria-hidden="true" />}
                <Icon size={19} strokeWidth={active ? 2.4 : 1.8} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            )
          })}
        </nav>
      )}
    </div>
  )
}
