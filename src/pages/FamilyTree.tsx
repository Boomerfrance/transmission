import { useState, useEffect, useCallback, useRef } from 'react'
import { Users, Plus, Edit3, Trash2, X, ChevronDown, ChevronRight, UserPlus, GitBranch, List } from 'lucide-react'
import { family as familyApi, type FamilyMember } from '../lib/api'
import { useAuth } from '../lib/AuthContext'

const RELATIONSHIPS = [
  { value: 'conjoint', label: 'Conjoint(e)' },
  { value: 'fils', label: 'Fils' },
  { value: 'fille', label: 'Fille' },
  { value: 'pere', label: 'Père' },
  { value: 'mere', label: 'Mère' },
  { value: 'frere', label: 'Frère' },
  { value: 'soeur', label: 'Sœur' },
  { value: 'petit-fils', label: 'Petit-fils' },
  { value: 'petite-fille', label: 'Petite-fille' },
  { value: 'oncle', label: 'Oncle' },
  { value: 'tante', label: 'Tante' },
  { value: 'neveu', label: 'Neveu' },
  { value: 'niece', label: 'Nièce' },
  { value: 'autre', label: 'Autre' },
]

const REL_COLORS: Record<string, string> = {
  conjoint: 'bg-rose-100 text-rose-700 border-rose-200',
  fils: 'bg-blue-100 text-blue-700 border-blue-200',
  fille: 'bg-purple-100 text-purple-700 border-purple-200',
  pere: 'bg-amber-100 text-amber-700 border-amber-200',
  mere: 'bg-amber-100 text-amber-700 border-amber-200',
  frere: 'bg-teal-100 text-teal-700 border-teal-200',
  soeur: 'bg-teal-100 text-teal-700 border-teal-200',
  'petit-fils': 'bg-indigo-100 text-indigo-700 border-indigo-200',
  'petite-fille': 'bg-indigo-100 text-indigo-700 border-indigo-200',
}

interface TreeNode extends FamilyMember {
  children: TreeNode[]
}

function buildTree(members: FamilyMember[]): TreeNode[] {
  const nodeMap = new Map<string, TreeNode>()
  const roots: TreeNode[] = []

  // Create nodes
  members.forEach(m => nodeMap.set(m.id, { ...m, children: [] }))

  // Build hierarchy
  members.forEach(m => {
    const node = nodeMap.get(m.id)!
    if (m.parentId && nodeMap.has(m.parentId)) {
      nodeMap.get(m.parentId)!.children.push(node)
    } else {
      roots.push(node)
    }
  })

  return roots
}

function TreeNodeCard({ node, members, onEdit, onDelete, onAddChild, canEdit, depth = 0 }: {
  node: TreeNode
  members: FamilyMember[]
  onEdit: (m: FamilyMember) => void
  onDelete: (id: string) => void
  onAddChild: (parentId: string) => void
  canEdit: boolean
  depth?: number
}) {
  const [expanded, setExpanded] = useState(true)
  const relLabel = RELATIONSHIPS.find(r => r.value === node.relationship)?.label || node.relationship
  const colorClass = REL_COLORS[node.relationship] || 'bg-gray-100 text-gray-700 border-gray-200'

  return (
    <div className={depth > 0 ? 'ml-6 border-l-2 border-navy-100 pl-4' : ''}>
      <div className="group flex items-start gap-3 py-2">
        {node.children.length > 0 && (
          <button
            onClick={() => setExpanded(!expanded)}
            aria-label={`${expanded ? 'Réduire' : 'Développer'} la branche de ${node.name}`}
            aria-expanded={expanded}
            className="mt-1.5 min-h-10 min-w-10 text-navy-400 hover:text-navy-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy-500"
          >
            {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
        )}
        {node.children.length === 0 && <div className="w-4" />}

        <div className="flex-1 bg-white rounded-xl border border-navy-100 p-4 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-navy-700 to-navy-500 flex items-center justify-center shadow-sm">
                <span className="text-white font-semibold text-sm">
                  {node.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)}
                </span>
              </div>
              <div>
                <h3 className="break-words font-semibold text-navy-800 text-lg">{node.name}</h3>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${colorClass}`}>
                    {relLabel}
                  </span>
                  {node.birthYear && (
                    <span className="text-xs text-navy-400">né(e) en {node.birthYear}</span>
                  )}
                </div>
              </div>
            </div>
            {canEdit && <div className="flex items-center gap-1 self-end opacity-100 transition-opacity focus-within:opacity-100 sm:self-auto sm:opacity-0 sm:group-hover:opacity-100">
              <button
                onClick={() => onAddChild(node.id)}
                title="Ajouter un enfant"
                aria-label={`Ajouter un enfant à ${node.name}`}
                className="min-h-10 min-w-10 rounded-lg p-2 text-navy-400 transition-colors hover:bg-green-50 hover:text-green-600"
              >
                <UserPlus size={16} />
              </button>
              <button
                onClick={() => onEdit(node)}
                aria-label={`Modifier ${node.name}`}
                className="min-h-10 min-w-10 rounded-lg p-2 text-navy-400 transition-colors hover:bg-navy-50 hover:text-navy-600"
              >
                <Edit3 size={16} />
              </button>
              <button
                onClick={() => onDelete(node.id)}
                aria-label={`Supprimer ${node.name}`}
                className="min-h-10 min-w-10 rounded-lg p-2 text-navy-400 transition-colors hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 size={16} />
              </button>
            </div>}
          </div>
          {node.notes && (
            <p className="text-sm text-navy-500 mt-2 pl-13">{node.notes}</p>
          )}
        </div>
      </div>

      {expanded && node.children.length > 0 && (
        <div className="space-y-1">
          {node.children.map(child => (
            <TreeNodeCard
              key={child.id}
              node={child}
              members={members}
              onEdit={onEdit}
              onDelete={onDelete}
              onAddChild={onAddChild}
              canEdit={canEdit}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default function FamilyTree() {
  const { canEditFamily } = useAuth()
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<FamilyMember | null>(null)
  const [form, setForm] = useState({ name: '', relationship: 'fils', birthYear: '', notes: '', parentId: '' })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')
  const [viewMode, setViewMode] = useState<'graph' | 'list'>(() => window.matchMedia('(max-width: 767px)').matches ? 'list' : 'graph')
  const formDialogRef = useRef<HTMLDivElement>(null)
  const formOpenerRef = useRef<HTMLElement | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(false)
    try {
      const data = await familyApi.listMembers()
      setMembers(data)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!showForm) return

    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowForm(false)
        return
      }
      if (event.key !== 'Tab') return

      const dialog = formDialogRef.current
      const focusable = dialog?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
      if (!focusable?.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.body.style.overflow = 'hidden'
    formDialogRef.current?.querySelector<HTMLInputElement>('input')?.focus()
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
      formOpenerRef.current?.focus()
    }
  }, [showForm])

  const openAdd = (parentId?: string) => {
    formOpenerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setFormError(null)
    setEditing(null)
    setForm({ name: '', relationship: 'fils', birthYear: '', notes: '', parentId: parentId || '' })
    setShowForm(true)
  }

  const openEdit = (m: FamilyMember) => {
    formOpenerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setFormError(null)
    setEditing(m)
    setForm({
      name: m.name,
      relationship: m.relationship,
      birthYear: m.birthYear?.toString() || '',
      notes: m.notes || '',
      parentId: m.parentId || '',
    })
    setShowForm(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setSaving(true)
    try {
      const data = {
        name: form.name,
        relationship: form.relationship,
        birthYear: form.birthYear ? parseInt(form.birthYear) : undefined,
        notes: form.notes || undefined,
        parentId: form.parentId || undefined,
      }

      if (editing) {
        await familyApi.updateMember({ id: editing.id, ...data })
      } else {
        await familyApi.addMember(data)
      }
      setShowForm(false)
      await load()
    } catch (err) {
      console.error(err)
      setFormError(err instanceof Error ? err.message : 'Impossible d’enregistrer ce membre. Réessayez.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer ce membre ?')) return
    setActionError('')
    try {
      await familyApi.deleteMember(id)
      await load()
    } catch {
      setActionError('Impossible de supprimer ce membre. Réessayez.')
    }
  }

  const tree = buildTree(members)

  // Stats
  const generations = new Set<string>()
  members.forEach(m => {
    if (['pere', 'mere'].includes(m.relationship)) generations.add('parents')
    else if (['conjoint'].includes(m.relationship)) generations.add('self')
    else if (['fils', 'fille'].includes(m.relationship)) generations.add('children')
    else if (['petit-fils', 'petite-fille'].includes(m.relationship)) generations.add('grandchildren')
    else generations.add('other')
  })

  if (loading) {
    return <div className="py-12 text-center text-navy-400" role="status">Chargement de l’arbre familial…</div>
  }

  if (loadError) {
    return (
      <section className="mx-auto mt-8 max-w-2xl rounded-2xl border border-amber-200 bg-white p-6 shadow-sm sm:p-8" role="alert">
        <h1 className="mb-2 font-serif text-2xl font-bold text-navy-900">Arbre familial indisponible</h1>
        <p className="mb-5 text-sm leading-relaxed text-navy-600">Les membres enregistrés n’ont pas pu être chargés. Réessayez avant de modifier l’arbre; nous ne pouvons pas confirmer son état pour le moment.</p>
        <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-700 disabled:opacity-50">Réessayer</button>
      </section>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif text-navy-800 flex items-center gap-3">
            <Users className="text-gold-500" size={28} />
            Arbre Familial
          </h1>
          <p className="text-navy-500 mt-1">{canEditFamily ? 'Visualisez et gérez les membres de votre famille' : 'Consultez la structure familiale partagée'}</p>
        </div>
        {canEditFamily && <button
          onClick={() => openAdd()}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy-800 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-navy-700 sm:w-auto"
        >
          <Plus size={18} />
          Ajouter
        </button>}
      </div>

      {actionError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{actionError}</p>}

      {/* View toggle */}
      {members.length > 0 && (
        <div className="flex gap-1 bg-navy-100/60 p-1 rounded-xl w-fit">
          <button
            onClick={() => setViewMode('graph')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${viewMode === 'graph' ? 'bg-white text-navy-800 shadow-sm' : 'text-navy-500 hover:text-navy-700'}`}
          >
            <GitBranch size={14} /> Graphique
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${viewMode === 'list' ? 'bg-white text-navy-800 shadow-sm' : 'text-navy-500 hover:text-navy-700'}`}
          >
            <List size={14} /> Liste
          </button>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-navy-100 p-4 text-center">
          <div className="text-2xl font-bold text-navy-800">{members.length}</div>
          <div className="text-sm text-navy-500">Membres</div>
        </div>
        <div className="bg-white rounded-xl border border-navy-100 p-4 text-center">
          <div className="text-2xl font-bold text-navy-800">{generations.size}</div>
          <div className="text-sm text-navy-500">Générations</div>
        </div>
        <div className="bg-white rounded-xl border border-navy-100 p-4 text-center">
          <div className="text-2xl font-bold text-navy-800">{members.filter(m => ['fils', 'fille'].includes(m.relationship)).length}</div>
          <div className="text-sm text-navy-500">Enfants</div>
        </div>
        <div className="bg-white rounded-xl border border-navy-100 p-4 text-center">
          <div className="text-2xl font-bold text-navy-800">{members.filter(m => ['petit-fils', 'petite-fille'].includes(m.relationship)).length}</div>
          <div className="text-sm text-navy-500">Petits-enfants</div>
        </div>
      </div>

      {/* Tree */}
      {members.length === 0 ? (
        <div className="bg-white rounded-2xl border border-navy-100 p-12 text-center">
          <Users className="mx-auto text-navy-200 mb-4" size={48} />
          <h3 className="text-lg font-semibold text-navy-800 mb-2">Aucun membre ajouté</h3>
          <p className="text-navy-500 mb-6">{canEditFamily ? 'Ajoutez les personnes concernées pour construire votre arbre.' : 'Aucun membre n’a encore été ajouté à cet espace familial.'}</p>
          {canEditFamily && <button
            onClick={() => openAdd()}
            className="bg-navy-800 text-white px-6 py-2.5 rounded-xl hover:bg-navy-700 transition-colors text-sm font-medium"
          >
            <Plus size={16} className="inline mr-2" />
            Ajouter le premier membre
          </button>}
        </div>
      ) : viewMode === 'graph' ? (
        /* Graphical tree view */
        <div className="bg-white rounded-2xl border border-navy-100 p-6 overflow-x-auto">
          <div className="flex flex-col items-center min-w-fit">
            {(() => {
              // Group by generation
              const conjoint = members.find(m => m.relationship === 'conjoint')
              const parents = members.filter(m => ['pere', 'mere'].includes(m.relationship))
              const children = members.filter(m => ['fils', 'fille'].includes(m.relationship))
              const grandchildren = members.filter(m => ['petit-fils', 'petite-fille'].includes(m.relationship))
              const siblings = members.filter(m => ['frere', 'soeur'].includes(m.relationship))
              const others = members.filter(m =>
                !['conjoint', 'pere', 'mere', 'fils', 'fille', 'petit-fils', 'petite-fille', 'frere', 'soeur'].includes(m.relationship)
              )

              const NodeCard = ({ m, size = 'md' }: { m: FamilyMember; size?: 'sm' | 'md' }) => {
                const rel = RELATIONSHIPS.find(r => r.value === m.relationship)
                const colors = REL_COLORS[m.relationship] || 'bg-gray-100 text-gray-700 border-gray-200'
                const initials = m.name.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase()
                const cardContent = (
                  <>
                    <div className={`${size === 'sm' ? 'w-12 h-12 text-sm' : 'w-16 h-16 text-lg'} rounded-full ${colors} border-2 flex items-center justify-center font-bold`}>
                      {initials}
                    </div>
                    <p className={`mt-1.5 font-medium text-navy-800 text-center leading-tight ${size === 'sm' ? 'text-[10px]' : 'text-xs'}`}>{m.name}</p>
                    <span className={`${size === 'sm' ? 'text-[9px]' : 'text-[10px]'} text-navy-400`}>
                      {rel?.label || m.relationship}{m.birthYear ? ` (${m.birthYear})` : ''}
                    </span>
                  </>
                )
                if (!canEditFamily) return <div className={`flex flex-col items-center rounded-lg ${size === 'sm' ? 'w-20' : 'w-28'}`}>{cardContent}</div>
                return (
                  <button
                    type="button"
                    aria-label={`Modifier ${m.name}, ${rel?.label || m.relationship}`}
                    className={`group flex flex-col items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-500 ${size === 'sm' ? 'w-20' : 'w-28'}`}
                    onClick={() => openEdit(m)}
                  >
                    {cardContent}
                  </button>
                )
              }

              return (
                <>
                  {/* Parents generation */}
                  {parents.length > 0 && (
                    <>
                      <div className="flex gap-6 justify-center mb-2">
                        {parents.map(p => <NodeCard key={p.id} m={p} />)}
                      </div>
                      <div className="w-0.5 h-6 bg-navy-200" />
                    </>
                  )}

                  {/* Self + Conjoint */}
                  <div className="flex items-center gap-4 mb-2">
                    <div className="flex flex-col items-center w-28">
                      <div className="w-16 h-16 rounded-full bg-navy-800 text-white flex items-center justify-center text-lg font-bold">
                        Moi
                      </div>
                      <p className="mt-1.5 font-medium text-navy-800 text-xs">Vous</p>
                    </div>
                    {conjoint && (
                      <>
                        <div className="flex items-center gap-1">
                          <div className="w-8 h-0.5 bg-rose-300" />
                          <span className="text-rose-400 text-xs">♥</span>
                          <div className="w-8 h-0.5 bg-rose-300" />
                        </div>
                        <NodeCard m={conjoint} />
                      </>
                    )}
                  </div>

                  {/* Siblings */}
                  {siblings.length > 0 && (
                    <div className="flex items-start gap-4 mb-2">
                      <div className="text-[10px] text-navy-400 font-medium uppercase tracking-wide mt-2">Fratrie</div>
                      <div className="flex gap-4">
                        {siblings.map(s => <NodeCard key={s.id} m={s} size="sm" />)}
                      </div>
                    </div>
                  )}

                  {/* Children */}
                  {children.length > 0 && (
                    <>
                      <div className="w-0.5 h-6 bg-navy-200" />
                      {children.length > 1 && (
                        <div className="flex items-center">
                          {children.map((_, i) => (
                            <div key={i} className={`${i === 0 ? '' : 'border-t-2 border-navy-200'} ${i === 0 ? 'w-0' : 'flex-1'}`} style={{ minWidth: i > 0 ? '60px' : 0 }} />
                          ))}
                        </div>
                      )}
                      <div className="flex gap-6 justify-center mb-2">
                        {children.map(c => (
                          <div key={c.id} className="flex flex-col items-center">
                            <div className="w-0.5 h-4 bg-navy-200" />
                            <NodeCard m={c} />
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {/* Grandchildren */}
                  {grandchildren.length > 0 && (
                    <>
                      <div className="w-0.5 h-4 bg-navy-200" />
                      <div className="flex gap-4 justify-center">
                        {grandchildren.map(gc => (
                          <div key={gc.id} className="flex flex-col items-center">
                            <div className="w-0.5 h-4 bg-navy-200" />
                            <NodeCard m={gc} size="sm" />
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {/* Others */}
                  {others.length > 0 && (
                    <div className="mt-6 pt-4 border-t border-navy-100 w-full">
                      <p className="text-xs text-navy-400 font-medium mb-3 text-center uppercase tracking-wide">Autres membres</p>
                      <div className="flex gap-4 justify-center flex-wrap">
                        {others.map(o => <NodeCard key={o.id} m={o} size="sm" />)}
                      </div>
                    </div>
                  )}
                </>
              )
            })()}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-navy-100 p-6">
          <div className="space-y-1">
            {tree.map(node => (
              <TreeNodeCard
                key={node.id}
                node={node}
                members={members}
                onEdit={openEdit}
                onDelete={handleDelete}
                onAddChild={(parentId) => openAdd(parentId)}
                canEdit={canEditFamily}
              />
            ))}
          </div>
        </div>
      )}

      {/* Form Modal */}
      {canEditFamily && showForm && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/40 p-4"
          ref={formDialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="family-member-form-title"
          onClick={(event) => { if (event.target === event.currentTarget) setShowForm(false) }}
        >
          <div className="flex min-h-full items-start justify-center sm:items-center">
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-navy-100 bg-white px-4 py-4 sm:px-6">
              <h2 id="family-member-form-title" className="text-lg font-semibold text-navy-800">
                {editing ? 'Modifier le membre' : 'Ajouter un membre'}
              </h2>
              <button onClick={() => setShowForm(false)} aria-label="Fermer le formulaire" className="min-h-11 min-w-11 rounded-lg text-navy-400 hover:bg-navy-50 hover:text-navy-600">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:p-6">
              {formError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{formError}</p>}
              <div>
                <label className="block text-sm font-medium text-navy-700 mb-1">Nom complet *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  required
                  className="min-h-11 w-full rounded-xl border border-navy-200 px-4 py-2.5 text-navy-800 outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-300"
                  placeholder="Prénom Nom"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-navy-700 mb-1">Lien de parenté *</label>
                <select
                  value={form.relationship}
                  onChange={e => setForm({ ...form, relationship: e.target.value })}
                  className="min-h-11 w-full rounded-xl border border-navy-200 px-4 py-2.5 text-navy-800 outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-300"
                >
                  {RELATIONSHIPS.map(r => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-navy-700 mb-1">Année de naissance</label>
                <input
                  type="number"
                  value={form.birthYear}
                  onChange={e => setForm({ ...form, birthYear: e.target.value })}
                  min="1900"
                  max={new Date().getFullYear()}
                  className="min-h-11 w-full rounded-xl border border-navy-200 px-4 py-2.5 text-navy-800 outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-300"
                  placeholder="1965"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-navy-700 mb-1">Rattaché à</label>
                <select
                  value={form.parentId}
                  onChange={e => setForm({ ...form, parentId: e.target.value })}
                  className="min-h-11 w-full rounded-xl border border-navy-200 px-4 py-2.5 text-navy-800 outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-300"
                >
                  <option value="">— Racine de l'arbre —</option>
                  {members.filter(m => m.id !== editing?.id).map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({RELATIONSHIPS.find(r => r.value === m.relationship)?.label})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-navy-700 mb-1">Notes</label>
                <textarea
                  value={form.notes}
                  onChange={e => setForm({ ...form, notes: e.target.value })}
                  rows={2}
                  className="min-h-20 w-full resize-y rounded-xl border border-navy-200 px-4 py-2.5 text-navy-800 outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-300"
                  placeholder="Informations complémentaires..."
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="min-h-11 flex-1 rounded-xl border border-navy-200 py-2.5 text-sm font-medium text-navy-600 transition-colors hover:bg-navy-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-11 flex-1 rounded-xl bg-navy-800 py-2.5 text-sm font-medium text-white transition-colors hover:bg-navy-700 disabled:opacity-50"
                >
                  {saving ? 'Enregistrement...' : (editing ? 'Modifier' : 'Ajouter')}
                </button>
              </div>
            </form>
          </div>
          </div>
        </div>
      )}
    </div>
  )
}
