import { useState, useEffect, useCallback, useRef } from 'react'
import { Users, Plus, Edit3, X, ChevronDown, ChevronRight, UserPlus, GitBranch, List } from 'lucide-react'
import { family as familyApi, type FamilyMember } from '../lib/api'
import { useAuth } from '../lib/AuthContext'
import { FAMILY_RELATIONSHIPS } from '../lib/family-relationships'
import ConfirmDeleteAction from '../components/ConfirmDeleteAction'

const RELATIONSHIPS = FAMILY_RELATIONSHIPS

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
  onDelete: (id: string) => Promise<boolean>
  onAddChild: (parentId: string) => void
  canEdit: boolean
  depth?: number
}) {
  const [expanded, setExpanded] = useState(true)
  const relLabel = RELATIONSHIPS.find(r => r.value === node.relationship)?.label || node.relationship
  const colorClass = REL_COLORS[node.relationship] || 'bg-gray-100 text-gray-700 border-gray-200'

  return (
    <div className={depth > 0 ? 'ml-6 border-l-2 border-navy-900/10 pl-4' : ''}>
      <div className="group flex items-start gap-3 py-2">
        {node.children.length > 0 && (
          <button
            onClick={() => setExpanded(!expanded)}
            aria-label={`${expanded ? 'Réduire' : 'Développer'} la branche de ${node.name}`}
            aria-expanded={expanded}
            className="mt-1.5 min-h-11 min-w-11 text-navy-500 hover:text-navy-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy-500"
          >
            {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
        )}
        {node.children.length === 0 && <div className="w-4" />}

        <div className="flex-1 bg-paper-50 rounded-xl border border-navy-900/10 p-4 shadow-sm hover:shadow-md transition-shadow">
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
                    <span className="text-xs text-navy-500">né(e) en {node.birthYear}</span>
                  )}
                </div>
              </div>
            </div>
            {canEdit && <div className="flex items-center gap-1 self-end opacity-100 transition-opacity focus-within:opacity-100 sm:self-auto sm:opacity-0 sm:group-hover:opacity-100">
              <button
                onClick={() => onAddChild(node.id)}
                title="Ajouter un enfant"
                aria-label={`Ajouter un enfant à ${node.name}`}
                className="min-h-11 min-w-11 rounded-lg p-2 text-navy-500 transition-colors hover:bg-green-50 hover:text-green-600"
              >
                <UserPlus size={16} />
              </button>
              <button
                onClick={() => onEdit(node)}
                aria-label={`Modifier ${node.name}`}
                className="min-h-11 min-w-11 rounded-lg p-2 text-navy-500 transition-colors hover:bg-navy-50 hover:text-navy-600"
              >
                <Edit3 size={16} />
              </button>
              <ConfirmDeleteAction
                itemName={node.name}
                description="La fiche sera retirée de l’arbre familial partagé. Les rattachements des membres enregistrés sous cette personne seront également supprimés."
                onConfirm={() => onDelete(node.id)}
              />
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

function FamilyGraphBranch({ node, canEdit, onEdit, onDelete, onAddChild }: {
  node: TreeNode
  canEdit: boolean
  onEdit: (member: FamilyMember) => void
  onDelete: (id: string) => Promise<boolean>
  onAddChild: (parentId: string) => void
}) {
  const relLabel = RELATIONSHIPS.find(r => r.value === node.relationship)?.label || node.relationship
  const colorClass = REL_COLORS[node.relationship] || 'bg-gray-100 text-gray-700 border-gray-200'
  const card = (
    <div className="w-44 rounded-xl border border-navy-900/10 bg-paper-50 p-3 text-center shadow-sm">
      <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full border-2 text-sm font-bold ${colorClass}`}>
        {node.name.split(' ').map(word => word[0]).join('').slice(0, 2).toUpperCase()}
      </div>
      <p className="mt-2 break-words text-sm font-semibold text-navy-900">{node.name}</p>
      <span className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${colorClass}`}>{relLabel}</span>
      {node.birthYear && <p className="mt-1 text-[11px] text-navy-500">né(e) en {node.birthYear}</p>}
    </div>
  )

  return (
    <li className="flex min-w-0 flex-col items-center">
      {canEdit ? (
        <button type="button" onClick={() => onEdit(node)} aria-label={`Modifier ${node.name}, ${relLabel}`} className="rounded-xl text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-500">
          {card}
        </button>
      ) : card}
      {canEdit && (
        <div className="mt-1 flex gap-1">
          <button type="button" onClick={() => onAddChild(node.id)} aria-label={`Rattacher un membre à ${node.name}`} className="min-h-11 min-w-11 rounded-lg p-2 text-navy-500 hover:bg-green-50 hover:text-green-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy-500">
            <UserPlus size={16} />
          </button>
          <ConfirmDeleteAction
            itemName={node.name}
            description="La fiche sera retirée de l’arbre familial partagé. Les rattachements des membres enregistrés sous cette personne seront également supprimés."
            onConfirm={() => onDelete(node.id)}
          />
        </div>
      )}
      {node.children.length > 0 && (
        <>
          <div className="h-5 w-px bg-navy-300" aria-hidden="true" />
          <ul aria-label={`Membres rattachés à ${node.name}`} className="flex items-start gap-5 border-t border-navy-300 px-3">
            {node.children.map(child => <FamilyGraphBranch key={child.id} node={child} canEdit={canEdit} onEdit={onEdit} onDelete={onDelete} onAddChild={onAddChild} />)}
          </ul>
        </>
      )}
    </li>
  )
}

export default function FamilyTree() {
  const { canEditFamily } = useAuth()
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [referencePersonName, setReferencePersonName] = useState('')
  const [referencePersonNeedsReview, setReferencePersonNeedsReview] = useState(false)
  const [editingReferencePerson, setEditingReferencePerson] = useState(false)
  const [referencePersonDraft, setReferencePersonDraft] = useState('')
  const [savingReferencePerson, setSavingReferencePerson] = useState(false)
  const [confirmingReferenceReview, setConfirmingReferenceReview] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<FamilyMember | null>(null)
  const [form, setForm] = useState({ name: '', relationship: '', birthYear: '', notes: '', parentId: '' })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')
  const [actionStatus, setActionStatus] = useState('')
  const [viewMode, setViewMode] = useState<'graph' | 'list'>(() => window.matchMedia('(max-width: 767px)').matches ? 'list' : 'graph')
  const formDialogRef = useRef<HTMLDivElement>(null)
  const formOpenerRef = useRef<HTMLElement | null>(null)
  const referencePersonTriggerRef = useRef<HTMLButtonElement>(null)
  const wasEditingReferencePersonRef = useRef(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [data, referencePerson] = await Promise.all([
        familyApi.listMembers(),
        familyApi.getReferencePerson(),
      ])
      setMembers(data)
      setReferencePersonName(referencePerson.name)
      setReferencePersonDraft(referencePerson.name)
      setReferencePersonNeedsReview(referencePerson.needsReview)
      setLoadError(false)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (wasEditingReferencePersonRef.current && !editingReferencePerson) {
      referencePersonTriggerRef.current?.focus()
    }
    wasEditingReferencePersonRef.current = editingReferencePerson
  }, [editingReferencePerson])

  const confirmReferenceReview = async () => {
    setConfirmingReferenceReview(true)
    setActionError('')
    setActionStatus('')
    try {
      await familyApi.confirmReferenceReview()
      setReferencePersonNeedsReview(false)
      setActionStatus('La personne de référence et les liens familiaux ont été confirmés après relecture.')
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Impossible d’enregistrer la relecture. Réessayez.')
    } finally {
      setConfirmingReferenceReview(false)
    }
  }

  const saveReferencePersonName = async () => {
    const name = referencePersonDraft.trim()
    if (!name || name.length > 255) return
    setSavingReferencePerson(true)
    setActionError('')
    setActionStatus('')
    try {
      const updated = await familyApi.updateReferencePersonName(name)
      setReferencePersonName(updated.name)
      setReferencePersonDraft(updated.name)
      setReferencePersonNeedsReview(updated.needsReview)
      setEditingReferencePerson(false)
      setActionStatus(updated.needsReview
        ? 'Nom mis à jour. Relisez les liens de parenté avant de confirmer.'
        : 'Nom de la personne de référence mis à jour.')
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Impossible de modifier la personne de référence. Réessayez.')
    } finally {
      setSavingReferencePerson(false)
    }
  }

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
    setActionError('')
    setActionStatus('')
    setEditing(null)
    setForm({ name: '', relationship: '', birthYear: '', notes: '', parentId: parentId || '' })
    setShowForm(true)
  }

  const openEdit = (m: FamilyMember) => {
    formOpenerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setFormError(null)
    setActionError('')
    setActionStatus('')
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
        setActionStatus('Modifications du membre enregistrées.')
      } else {
        await familyApi.addMember(data)
        setActionStatus('Membre ajouté à l’arbre familial.')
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

  const handleDelete = async (id: string): Promise<boolean> => {
    setActionError('')
    setActionStatus('')
    try {
      await familyApi.deleteMember(id)
      await load()
      setActionStatus('Membre supprimé de l’arbre familial.')
      return true
    } catch {
      setActionError('Impossible de supprimer ce membre. Réessayez.')
      return false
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

  if (loading && !loadError) {
    return <div className="py-12 text-center text-navy-500" role="status">Chargement de l’arbre familial…</div>
  }

  if (loadError) {
    return (
      <section className="mx-auto mt-8 max-w-2xl rounded-2xl border border-amber-200 bg-paper-50 p-6 shadow-sm sm:p-8" role="alert" aria-busy={loading}>
        <h1 className="mb-2 font-serif text-2xl font-semibold tracking-[-0.02em] text-navy-950">Arbre familial indisponible</h1>
        <p className="mb-5 text-sm leading-relaxed text-navy-600">Les membres enregistrés n’ont pas pu être chargés. Réessayez avant de modifier l’arbre; nous ne pouvons pas confirmer son état pour le moment.</p>
        {loading && <p className="mb-4 text-sm text-navy-600" role="status">Nouvelle tentative en cours…</p>}
        <button type="button" onClick={() => { if (!loading) void load() }} aria-disabled={loading} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-700 aria-disabled:cursor-wait aria-disabled:opacity-50">{loading ? 'Nouvelle tentative…' : 'Réessayer'}</button>
      </section>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-[2rem] sm:text-[2.5rem] font-medium leading-tight tracking-[-0.03em] text-navy-950 flex items-center gap-3">
            <Users className="text-gold-500" size={28} />
            Arbre Familial
          </h1>
          <p className="text-navy-500 mt-1">{canEditFamily ? 'Visualisez et gérez les membres de votre famille' : 'Consultez la structure familiale partagée'}</p>
        </div>
        {canEditFamily && members.length > 0 && <button
          onClick={() => openAdd()}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy-800 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-navy-700 sm:w-auto"
        >
          <Plus size={18} />
          Ajouter
        </button>}
      </div>

      {actionError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{actionError}</p>}
      {actionStatus && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800" role="status">{actionStatus}</p>}
      {referencePersonNeedsReview && (
        <section className="rounded-xl border border-amber-300 bg-amber-50 p-4" aria-labelledby="reference-review-heading">
          <h2 id="reference-review-heading" className="text-sm font-semibold text-amber-950">Liens familiaux à relire</h2>
          <p className="mt-1 text-sm leading-relaxed text-amber-900">La personne de référence ou l’historique de l’arbre a changé. Relisez son nom et les liens de parenté pour vérifier que les catégories décrivent toujours la même situation.</p>
          {canEditFamily && (
            <button
              type="button"
              onClick={() => void confirmReferenceReview()}
              disabled={confirmingReferenceReview}
              className="mt-3 min-h-11 rounded-lg border border-amber-400 bg-paper-50 px-3 text-sm font-semibold text-amber-950 hover:bg-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-800 disabled:opacity-60"
            >
              {confirmingReferenceReview ? 'Enregistrement…' : 'Confirmer après relecture'}
            </button>
          )}
        </section>
      )}

      {/* View toggle */}
      {members.length > 0 && (
        <div className="flex gap-1 bg-navy-100/60 p-1 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setViewMode('graph')}
            aria-pressed={viewMode === 'graph'}
            className={`flex min-h-11 items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${viewMode === 'graph' ? 'bg-paper-50 text-navy-800 shadow-sm' : 'text-navy-500 hover:text-navy-700'}`}
          >
            <GitBranch size={14} /> Graphique
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            aria-pressed={viewMode === 'list'}
            className={`flex min-h-11 items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${viewMode === 'list' ? 'bg-paper-50 text-navy-800 shadow-sm' : 'text-navy-500 hover:text-navy-700'}`}
          >
            <List size={14} /> Liste
          </button>
        </div>
      )}

      {/* Stats */}
      {members.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-navy-900/10 bg-paper-50 p-4 text-center">
            <div className="text-2xl font-bold text-navy-800">{members.length}</div>
            <div className="text-sm text-navy-500">Membres</div>
          </div>
          <div className="rounded-xl border border-navy-900/10 bg-paper-50 p-4 text-center">
            <div className="text-2xl font-bold text-navy-800">{generations.size}</div>
            <div className="text-sm text-navy-500">Générations</div>
          </div>
          <div className="rounded-xl border border-navy-900/10 bg-paper-50 p-4 text-center">
            <div className="text-2xl font-bold text-navy-800">{members.filter(m => ['fils', 'fille'].includes(m.relationship)).length}</div>
            <div className="text-sm text-navy-500">Enfants</div>
          </div>
          <div className="rounded-xl border border-navy-900/10 bg-paper-50 p-4 text-center">
            <div className="text-2xl font-bold text-navy-800">{members.filter(m => ['petit-fils', 'petite-fille'].includes(m.relationship)).length}</div>
            <div className="text-sm text-navy-500">Petits-enfants</div>
          </div>
        </div>
      )}

      {members.length > 0 && (
        <p className="text-sm leading-relaxed text-navy-600">
          Les badges indiquent le lien déclaré avec {referencePersonName}. Le champ « Rattaché à » organise les personnes dans l’arbre.
        </p>
      )}

      {canEditFamily && (
        <section className="rounded-xl border border-navy-900/10 bg-paper-50 p-4" aria-labelledby="reference-person-settings-heading">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="reference-person-settings-heading" className="text-sm font-semibold text-navy-800">Personne de référence de l’arbre</h2>
              <p className="mt-1 text-sm text-navy-600">{referencePersonName}</p>
            </div>
            {!editingReferencePerson && (
              <button
                type="button"
                ref={referencePersonTriggerRef}
                onClick={() => { setReferencePersonDraft(referencePersonName); setEditingReferencePerson(true) }}
                className="min-h-11 rounded-lg border border-navy-200 px-3 text-sm font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
              >
                Modifier le nom
              </button>
            )}
          </div>
          {editingReferencePerson && (
            <div className="mt-3 border-t border-navy-900/10 pt-3">
              <label htmlFor="reference-person-name" className="block text-sm font-medium text-navy-700">Nom de la personne de référence</label>
              <p id="reference-person-help" className="mt-1 text-xs leading-relaxed text-navy-500">Modifier ce nom relance la relecture des liens avant toute estimation successorale.</p>
              <input
                id="reference-person-name"
                aria-describedby="reference-person-help"
                value={referencePersonDraft}
                onChange={(event) => setReferencePersonDraft(event.target.value)}
                maxLength={255}
                autoFocus
                className="mt-2 min-h-11 w-full rounded-lg border border-navy-200 px-3 py-2 text-sm text-navy-800 focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-500/20 sm:max-w-md"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void saveReferencePersonName()}
                  disabled={savingReferencePerson || !referencePersonDraft.trim() || referencePersonDraft.trim() === referencePersonName}
                  className="inline-flex min-h-11 items-center rounded-lg bg-navy-800 px-4 text-sm font-semibold text-white hover:bg-navy-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingReferencePerson ? 'Enregistrement…' : 'Enregistrer et relire les liens'}
                </button>
                <button
                  type="button"
                  onClick={() => { setReferencePersonDraft(referencePersonName); setEditingReferencePerson(false) }}
                  disabled={savingReferencePerson}
                  className="min-h-11 rounded-lg px-3 text-sm font-medium text-navy-600 underline underline-offset-2 disabled:opacity-50"
                >
                  Annuler
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Tree */}
      {members.length === 0 ? (
        <section className="rounded-2xl border border-navy-900/10 bg-paper-50 px-5 py-8 text-center sm:px-8 sm:py-10" aria-labelledby="family-empty-title">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-50 text-navy-500" aria-hidden="true">
            <Users size={27} />
          </div>
          <h2 id="family-empty-title" className="font-serif text-xl font-semibold text-navy-900">
            {canEditFamily ? 'Commencez par une personne' : 'Votre famille n’a pas encore ajouté de membre'}
          </h2>
          <p className="mx-auto mb-6 mt-2 max-w-lg text-sm leading-relaxed text-navy-600">
            {canEditFamily
              ? <>Ajoutez une première personne concernée. Son lien sera décrit par rapport à {referencePersonName}. Vous pourrez compléter l’arbre au fur et à mesure.</>
              : 'Les propriétaires et les éditeurs peuvent ajouter les personnes concernées à cet espace familial.'}
          </p>
          {canEditFamily && <button
            type="button"
            onClick={() => openAdd()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
          >
            <Plus size={17} aria-hidden="true" />
            Ajouter une personne
          </button>}
        </section>
      ) : viewMode === 'graph' ? (
        <div className="overflow-x-auto rounded-2xl border border-navy-900/10 bg-paper-50 p-5 sm:p-6">
          <div className="mb-5 max-w-2xl">
            <h2 className="font-semibold text-navy-900">Liens familiaux déclarés</h2>
            <p className="mt-1 text-sm leading-relaxed text-navy-500">Les traits représentent les rattachements déclarés entre les personnes.</p>
          </div>
          <div className="flex min-w-max flex-col items-center">
            <div className="flex min-h-12 min-w-32 flex-col items-center justify-center rounded-xl bg-navy-800 px-3 py-2 text-center leading-tight text-white">
              <span className="text-[10px] font-medium text-navy-200">Personne de référence</span>
              <span className="text-xs font-semibold">{referencePersonName}</span>
            </div>
            {tree.length > 0 && <div className="h-5 w-px bg-navy-300" aria-hidden="true" />}
          </div>
          <ul aria-label="Arbre familial déclaré" className="flex min-w-max items-start justify-center gap-6">
            {tree.map(node => <FamilyGraphBranch key={node.id} node={node} canEdit={canEditFamily} onEdit={openEdit} onDelete={handleDelete} onAddChild={openAdd} />)}
          </ul>
        </div>
      ) : (
        <div className="bg-paper-50 rounded-2xl border border-navy-900/10 p-6">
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
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl bg-paper-50 shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-navy-900/10 bg-paper-50 px-4 py-4 sm:px-6">
              <h2 id="family-member-form-title" className="text-lg font-semibold text-navy-800">
                {editing ? 'Modifier le membre' : 'Ajouter un membre'}
              </h2>
              <button onClick={() => setShowForm(false)} aria-label="Fermer le formulaire" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-navy-500 hover:bg-navy-50 hover:text-navy-600">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:p-6">
              {formError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{formError}</p>}
              <div>
                <label htmlFor="family-member-name" className="block text-sm font-medium text-navy-700 mb-1">Nom complet *</label>
                <input
                  id="family-member-name"
                  type="text"
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  required
                  className="min-h-11 w-full rounded-xl border border-navy-200 px-4 py-2.5 text-navy-800 outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-300"
                  placeholder="Prénom Nom"
                />
              </div>
              <div>
                <label htmlFor="family-member-relationship" className="block text-sm font-medium text-navy-700 mb-1">Lien avec {referencePersonName} *</label>
                <select
                  id="family-member-relationship"
                  value={form.relationship}
                  onChange={e => setForm({ ...form, relationship: e.target.value })}
                  required
                  className="min-h-11 w-full rounded-xl border border-navy-200 px-4 py-2.5 text-navy-800 outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-300"
                >
                  <option value="" disabled>Choisir un lien de parenté</option>
                  {RELATIONSHIPS.map(r => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
                <p className="mt-1 text-xs leading-relaxed text-navy-500">Cette personne de référence reste la même si la propriété de l’espace est transférée. « Rattaché à » décrit le parent représenté dans l’arbre.</p>
              </div>
              <div>
                <label htmlFor="family-member-birth-year" className="block text-sm font-medium text-navy-700 mb-1">Année de naissance</label>
                <input
                  id="family-member-birth-year"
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
                <label htmlFor="family-member-parent" className="block text-sm font-medium text-navy-700 mb-1">Rattaché à</label>
                <select
                  id="family-member-parent"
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
                <label htmlFor="family-member-notes" className="block text-sm font-medium text-navy-700 mb-1">Notes</label>
                <textarea
                  id="family-member-notes"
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
