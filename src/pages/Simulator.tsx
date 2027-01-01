import { useState, useMemo, useRef, useEffect, useId } from 'react'
import { BrandLockup } from '../components/BrandMark'
import PublicFooter from '../components/PublicFooter'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Mail,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Landmark,
  Users,
  Loader2,
} from 'lucide-react'
import { assets as assetsApi, family as familyApi, type Asset } from '../lib/api'
import { useAuth } from '../lib/AuthContext'
import { parseSimulatorDraft, type ConjointOption, type OtherHeir, type SimulatorDraft, type SimulatorMode } from '../lib/simulator-draft'
import { markEstimateReviewed } from '../lib/estimate-review'
import {
  computeSuccession,
  computeDonation,
  ABATTEMENTS_SUCCESSION,
  ABATTEMENTS_DONATION,
  BAREME_CONJOINT_DONATION,
  getUsufruitRate,
  type SuccessionInput,
  type SuccessionResult,
  type DonationInput,
  type PriorDonation,
  type HeirType,
  fmtEUR,
  fmtPct,
  fmtNum,
  parseMontant,
  HEIR_LABELS,
  TAX_RULES_VERIFIED_AT,
} from '../lib/tax-engine'
import { analytics } from '../lib/analytics'
import EmailCaptureModal from '../components/EmailCaptureModal'

/* ───────────── TYPES ───────────── */

type SimMode = SimulatorMode

interface HeirResult {
  label: string
  type: HeirType
  part: number
  abattement: number
  abattementHandicap?: number
  donFamilial?: number
  donFamilialA790Bis?: number
  exonereFrereSoeur?: boolean
  assietteTaxable: number
  droits: number
  tauxEffectif: number
  count: number
  droitsTotal: number
  unsupportedReason?: string
}

interface FamilyScenarioSuggestion {
  referencePersonName: string
  spouseNames: string[]
  childNames: string[]
  otherMemberCount: number
}

const OTHER_HEIR_OPTIONS: { value: HeirType; label: string }[] = [
  { value: 'arriere_petit_enfant', label: 'Arrière-petit-enfant' },
  { value: 'frere_soeur', label: 'Frère / Sœur' },
  { value: 'neveu_niece', label: 'Neveu / Nièce' },
  { value: 'autre', label: 'Autre personne' },
]

function localDateInputValue(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function PriorDonationsEditor({ title, history, onChange, dateDon }: {
  title: string
  history: PriorDonation[]
  onChange: (history: PriorDonation[]) => void
  dateDon: string
}) {
  const [expanded, setExpanded] = useState(history.length > 0)
  const historyId = useId()

  return (
    <section className="rounded-xl border border-navy-200/70 bg-navy-50/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[12px] font-semibold text-navy-700">{title} <span className="font-normal text-navy-500">(optionnel)</span></h3>
          {history.length > 0 && <p className="mt-1 text-[11px] text-navy-500">{history.length} don{history.length > 1 ? 's' : ''} saisi{history.length > 1 ? 's' : ''}</p>}
        </div>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={historyId}
          onClick={() => setExpanded(current => !current)}
          className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-navy-200 bg-paper-50 px-3 py-2 text-[11px] font-medium text-navy-700 hover:bg-navy-100"
        >
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          {expanded ? 'Masquer' : history.length > 0 ? 'Voir / modifier' : 'Ajouter des dons antérieurs'}
        </button>
      </div>
      <div id={historyId} hidden={!expanded} className="mt-3 space-y-3">
        <p className="text-[11px] leading-relaxed text-navy-500">Dons faits par le même donateur à ce bénéficiaire. Pour un don mixte, séparez la part exonérée (790 G / 790 A bis) et le reliquat ordinaire.</p>
        {history.length === 0 && <p className="rounded-lg bg-paper-50 px-3 py-2 text-[11px] text-navy-500">Aucun don antérieur saisi.</p>}
        {history.map((donation, index) => <div key={index} className="grid grid-cols-1 gap-2 rounded-lg border border-navy-900/10 bg-paper-50 p-3 sm:grid-cols-[1.2fr_1fr_1fr_1fr_auto]">
          <label className="text-[11px] text-navy-500">Régime
            <select value={donation.regime} onChange={event => onChange(history.map((item, i) => i === index ? { ...item, regime: event.target.value as PriorDonation['regime'] } : item))} className="mt-1 min-h-11 w-full rounded-md border border-navy-200 px-2 py-1.5 text-xs">
              <option value="ordinaire">Ordinaire</option>
              <option value="790G">Exonération 790 G</option>
              <option value="790Abis">Exonération 790 A bis</option>
              <option value="inconnu">Inconnu</option>
            </select>
          </label>
          <label className="text-[11px] text-navy-500">Date
            <input type="date" max={dateDon} value={donation.date} onChange={event => onChange(history.map((item, i) => i === index ? { ...item, date: event.target.value } : item))} className="mt-1 min-h-11 w-full rounded-md border border-navy-200 px-2 py-1.5 text-xs" />
            {donation.regime === '790Abis' && donation.date && (donation.date < '2025-02-15' || donation.date > '2026-12-31') && <span role="status" className="mt-1 block text-[11px] leading-relaxed text-amber-700">Cette date est hors de la période du 15 février 2025 au 31 décembre 2026 : cette ligne ne sera pas retenue comme exonération 790 A bis. Vérifiez le régime déclaré.</span>}
          </label>
          <label className="text-[11px] text-navy-500">Valeur de cette part (€)
            <input type="number" min="1" step="1" value={donation.montant || ''} onChange={event => onChange(history.map((item, i) => i === index ? { ...item, montant: Number(event.target.value) || 0 } : item))} className="mt-1 min-h-11 w-full rounded-md border border-navy-200 px-2 py-1.5 text-xs" />
          </label>
          <label className="text-[11px] text-navy-500">Droits déjà payés (€)
            <input type="number" min="0" step="1" value={donation.droitsPayes ?? ''} onChange={event => onChange(history.map((item, i) => i === index ? { ...item, droitsPayes: event.target.value === '' ? null : Number(event.target.value) } : item))} className="mt-1 min-h-11 w-full rounded-md border border-navy-200 px-2 py-1.5 text-xs" />
          </label>
          <button type="button" aria-label={`Supprimer le don antérieur ${index + 1}`} onClick={() => onChange(history.filter((_, i) => i !== index))} className="inline-flex min-h-11 min-w-11 items-center justify-center self-end rounded-md p-2 text-navy-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
        </div>)}
        <button type="button" onClick={() => onChange([...history, { regime: 'ordinaire', date: '', montant: 0, droitsPayes: null }])} className="flex min-h-11 items-center gap-1.5 rounded-lg border border-navy-200 bg-paper-50 px-3 py-2 text-[11px] font-medium text-navy-700 hover:bg-navy-100">
          <Plus size={13} /> Ajouter un don antérieur
        </button>
        <p className="text-[11px] leading-relaxed text-navy-500">Les dons ordinaires de plus de 15 ans sont ignorés; les lignes 790 G et 790 A bis restent hors rappel ordinaire. Les droits payés sont requis pour chaque don ordinaire saisi.</p>
      </div>
    </section>
  )
}

/* ───────────── ANIMATION HOOK ───────────── */

function useAnimatedNumber(target: number, duration = 600) {
  const [value, setValue] = useState(0)
  const ref = useRef<number | null>(null)
  const startValue = useRef(0)
  const startTime = useRef(0)

  useEffect(() => {
    if (ref.current) cancelAnimationFrame(ref.current)
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target)
      ref.current = null
      return
    }
    startValue.current = value
    startTime.current = performance.now()

    const animate = (now: number) => {
      const elapsed = now - startTime.current
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setValue(startValue.current + (target - startValue.current) * eased)
      if (progress < 1) ref.current = requestAnimationFrame(animate)
    }
    ref.current = requestAnimationFrame(animate)
    return () => { if (ref.current) cancelAnimationFrame(ref.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, duration])

  return Math.round(value)
}

/* ───────────── PALETTE ───────────── */

const COLORS = [
  { bar: '#181b25' },
  { bar: '#636b83' },
  { bar: '#c99a22' },
  { bar: '#8d93a8' },
  { bar: '#ecd06e' },
  { bar: '#c5c9d6' },
]

/* ───────────── COMPONENT ───────────── */

export default function Simulator() {
  const { user, signup } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [mode, setMode] = useState<SimMode>('succession')
  const [amountsRaw, setAmountsRaw] = useState<Record<SimMode, string>>({ succession: '', donation: '' })
  const [hasConjoint, setHasConjoint] = useState(false)
  const [nbEnfants, setNbEnfants] = useState(0)
  const [nbEnfantsHandicapes, setNbEnfantsHandicapes] = useState(0)
  const [donationsAnterieuresEnfants, setDonationsAnterieuresEnfants] = useState<PriorDonation[][]>([])
  const [allChildrenCommon, setAllChildrenCommon] = useState(false)
  const [conjointOption, setConjointOption] = useState<ConjointOption>('pleine_propriete')
  const [conjointAge, setConjointAge] = useState(65)
  const [otherHeirs, setOtherHeirs] = useState<OtherHeir[]>([])
  const [familySuggestion, setFamilySuggestion] = useState<FamilyScenarioSuggestion | null>(null)
  const [familySuggestionLoading, setFamilySuggestionLoading] = useState(false)
  const [familySuggestionError, setFamilySuggestionError] = useState('')
  const [familyReferenceNeedsReview, setFamilyReferenceNeedsReview] = useState(false)
  const [familySuggestionMessage, setFamilySuggestionMessage] = useState('')
  const [showBaremes, setShowBaremes] = useState(false)
  const [computed, setComputed] = useState(false)
  const [emailModalOpen, setEmailModalOpen] = useState(false)

  // Track when a user starts the simulator
  useEffect(() => {
    analytics.simulatorStart({ mode })
  }, [mode])

  // Donation-specific
  const [donationType, setDonationType] = useState<HeirType>('enfant')
  const [donationCount, setDonationCount] = useState(1)
  const [donationsAnterieuresParDonataire, setDonationsAnterieuresParDonataire] = useState<PriorDonation[][]>([[]])
  const [donationDetailsOpen, setDonationDetailsOpen] = useState(false)
  const [donataireHandicape, setDonataireHandicape] = useState(false)
  const [donataireAbattementHandicapDejaUtilise, setDonataireAbattementHandicapDejaUtilise] = useState(0)
  const [donFamilialEligible, setDonFamilialEligible] = useState(false)
  const [donFamilialDejaUtilise, setDonFamilialDejaUtilise] = useState(0)
  const [donFamilialDonateurAge, setDonFamilialDonateurAge] = useState(65)
  const [donFamilialAgePlusJeuneDonataire, setDonFamilialAgePlusJeuneDonataire] = useState(0)
  const [donFamilialMineursEmancipes, setDonFamilialMineursEmancipes] = useState(false)
  const [donFamilialDonateurSansDescendance, setDonFamilialDonateurSansDescendance] = useState(false)
  const [donA790BisEligible, setDonA790BisEligible] = useState(false)
  const [dateDon, setDateDon] = useState(() => localDateInputValue())
  const [dateReferenceSuccession, setDateReferenceSuccession] = useState(() => localDateInputValue())
  const [donA790BisMontantAffecte, setDonA790BisMontantAffecte] = useState(0)
  const [donA790BisDejaUtiliseAvecDonateur, setDonA790BisDejaUtiliseAvecDonateur] = useState(0)
  const [donA790BisDejaUtilisePourDonataire, setDonA790BisDejaUtilisePourDonataire] = useState(0)
  const [successionDetailsOpen, setSuccessionDetailsOpen] = useState(false)
  const [resumedDraft, setResumedDraft] = useState(false)
  const [draftSaveError, setDraftSaveError] = useState('')
  // Patrimoine link
  const [patrimoineLoaded, setPatrimoineLoaded] = useState(false)
  const [loadingPatrimoine, setLoadingPatrimoine] = useState(false)
  const [patrimoineMessage, setPatrimoineMessage] = useState('')

  const resultsRef = useRef<HTMLDivElement>(null)
  const montantRaw = amountsRaw[mode]
  const setMontantRaw = (value: string) => setAmountsRaw(current => ({ ...current, [mode]: value }))
  const montant = parseMontant(montantRaw)

  useEffect(() => {
    if (searchParams.get('reprendre') !== '1') return

    try {
      const rawDraft = sessionStorage.getItem('transmission_simulator_draft')
      if (!rawDraft) throw new Error('Brouillon absent')
      const draft = parseSimulatorDraft(rawDraft)
      if (!draft) throw new Error('Brouillon invalide')

      setMode(draft.mode)
      setAmountsRaw(current => ({ ...current, [draft.mode]: draft.montantRaw }))
      setHasConjoint(draft.hasConjoint)
      setNbEnfants(draft.nbEnfants)
      setNbEnfantsHandicapes(draft.nbEnfantsHandicapes)
      setDonationsAnterieuresEnfants(draft.donationsAnterieuresEnfants)
      setAllChildrenCommon(draft.allChildrenCommon)
      setConjointOption(draft.conjointOption)
      setConjointAge(draft.conjointAge)
      setOtherHeirs(draft.otherHeirs)
      setDonationType(draft.donationType)
      setDonationCount(draft.donationCount)
      setDonationsAnterieuresParDonataire(draft.donationsAnterieuresParDonataire)
      setDonataireHandicape(draft.donataireHandicape)
      setDonataireAbattementHandicapDejaUtilise(draft.donataireAbattementHandicapDejaUtilise)
      setDonFamilialEligible(draft.donFamilialEligible)
      setDonFamilialDejaUtilise(draft.donFamilialDejaUtilise)
      setDonFamilialDonateurAge(draft.donFamilialDonateurAge)
      setDonFamilialAgePlusJeuneDonataire(draft.donFamilialAgePlusJeuneDonataire)
      setDonFamilialMineursEmancipes(draft.donFamilialMineursEmancipes)
      setDonFamilialDonateurSansDescendance(draft.donFamilialDonateurSansDescendance)
      setDonA790BisEligible(draft.donA790BisEligible)
      setDateDon(draft.dateDon)
      setDateReferenceSuccession(draft.dateReferenceSuccession)
      setDonA790BisMontantAffecte(draft.donA790BisMontantAffecte)
      setDonA790BisDejaUtiliseAvecDonateur(draft.donA790BisDejaUtiliseAvecDonateur)
      setDonA790BisDejaUtilisePourDonataire(draft.donA790BisDejaUtilisePourDonataire)
      setDonationDetailsOpen(
        draft.donationsAnterieuresParDonataire.some((history) => history.length > 0)
        || draft.donataireHandicape
        || draft.donataireAbattementHandicapDejaUtilise > 0
        || draft.donFamilialEligible
        || draft.donFamilialDejaUtilise > 0
        || draft.donA790BisEligible
        || draft.donA790BisMontantAffecte > 0
        || draft.donA790BisDejaUtiliseAvecDonateur > 0
        || draft.donA790BisDejaUtilisePourDonataire > 0,
      )
      setSuccessionDetailsOpen(
        draft.dateReferenceSuccession !== localDateInputValue()
        || draft.donationsAnterieuresEnfants.some((history) => history.length > 0)
        || draft.otherHeirs.some((heir) => heir.nbHandicapes > 0 || (heir.donationsAnterieuresParPersonne ?? []).some((history) => history.length > 0))
        || draft.nbEnfantsHandicapes > 0,
      )
      setComputed(true)
      setResumedDraft(true)
      try { sessionStorage.removeItem('transmission_simulator_draft') } catch { /* Storage may be disabled. */ }
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150)
    } catch {
      try { sessionStorage.removeItem('transmission_simulator_draft') } catch { /* Storage may be disabled. */ }
    } finally {
      navigate('/simulateur', { replace: true })
    }
  }, [navigate, searchParams])

  // Load patrimoine total from user's assets
  const loadPatrimoine = async () => {
    setPatrimoineMessage('')
    setLoadingPatrimoine(true)
    try {
      const data = await assetsApi.list()
      if (data.length === 0) {
        setPatrimoineLoaded(false)
        setPatrimoineMessage('Aucun bien ou dette n’est enregistré dans cet espace. Vous pouvez saisir un montant manuellement.')
        return
      }
      const actif = data.filter((a: Asset) => a.category !== 'dette')
      const passif = data.filter((a: Asset) => a.category === 'dette')
      const totalActif = actif.reduce((s: number, a: Asset) => s + Number(a.value), 0)
      const totalPassif = passif.reduce((s: number, a: Asset) => s + Number(a.value), 0)
      const total = totalActif - totalPassif
      if (total > 0) {
        setAmountsRaw(current => ({ ...current, succession: fmtNum(total) }))
        setPatrimoineLoaded(true)
        setPatrimoineMessage(`Patrimoine importé : ${fmtNum(total)} € nets, dettes déduites. Vérifiez le montant avant le calcul.`)
        setComputed(false)
      } else {
        setPatrimoineLoaded(false)
        setPatrimoineMessage('Le patrimoine net enregistré est nul ou négatif. Vérifiez les biens et dettes, ou saisissez un autre montant.')
      }
    } catch {
      setPatrimoineLoaded(false)
      setPatrimoineMessage('Impossible de charger le patrimoine enregistré. Votre saisie manuelle reste disponible; réessayez plus tard.')
    } finally {
      setLoadingPatrimoine(false)
    }
  }

  const inspectFamilyForScenario = async () => {
    setFamilySuggestionLoading(true)
    setFamilySuggestionError('')
    setFamilyReferenceNeedsReview(false)
    setFamilySuggestionMessage('')
    try {
      const [members, referencePerson] = await Promise.all([
        familyApi.listMembers(),
        familyApi.getReferencePerson(),
      ])
      if (referencePerson.needsReview) {
        setFamilyReferenceNeedsReview(true)
        setFamilySuggestionError('La personne de référence ou certains liens familiaux doivent être relus avant de reprendre les membres dans une estimation.')
        setFamilySuggestion(null)
        return
      }
      if (members.length === 0) {
        setFamilySuggestion(null)
        setFamilySuggestionError('Aucune personne n’est enregistrée dans l’arbre familial. Ajoutez les proches concernés avant de les importer.')
        return
      }

      setFamilySuggestion({
        referencePersonName: referencePerson.name,
        spouseNames: members.filter(member => member.relationship === 'conjoint').map(member => member.name),
        childNames: members.filter(member => ['fils', 'fille'].includes(member.relationship)).map(member => member.name),
        otherMemberCount: members.filter(member => !['conjoint', 'fils', 'fille'].includes(member.relationship)).length,
      })
    } catch {
      setFamilySuggestion(null)
      setFamilySuggestionError('Impossible de charger l’arbre familial. Votre saisie manuelle reste disponible; réessayez plus tard.')
    } finally {
      setFamilySuggestionLoading(false)
    }
  }

  const applyFamilySuggestion = () => {
    if (!familySuggestion) return
    const detectedChildCount = familySuggestion.childNames.length
    const historiesWouldBeReplaced = detectedChildCount > 0
      && detectedChildCount !== nbEnfants
      && donationsAnterieuresEnfants.some(history => history.length > 0)
    if (historiesWouldBeReplaced) {
      setFamilySuggestionMessage('Le nombre d’enfants diffère, mais les historiques de donations saisis sont conservés. Ajustez manuellement ce nombre pour éviter de perdre ces lignes.')
      return
    }

    const spouseCount = familySuggestion.spouseNames.length
    if (spouseCount === 1) setHasConjoint(true)
    if (detectedChildCount > 0) {
      if (detectedChildCount !== nbEnfants) {
        setNbEnfantsHandicapes(0)
        setDonationsAnterieuresEnfants(Array.from({ length: detectedChildCount }, () => []))
        setAllChildrenCommon(false)
        setConjointOption('pleine_propriete')
      }
      setNbEnfants(detectedChildCount)
    }
    setComputed(false)

    const spouseNote = spouseCount > 1
      ? `${spouseCount} personnes sont marquées comme conjoint; choisissez manuellement le conjoint à simuler.`
      : spouseCount === 1
        ? '1 conjoint détecté.'
        : 'Aucun conjoint à importer.'
    const childrenNote = detectedChildCount > 0
      ? `${detectedChildCount} enfant${detectedChildCount === 1 ? '' : 's'} détecté${detectedChildCount === 1 ? '' : 's'}.`
      : 'Aucun enfant à importer; le nombre saisi reste inchangé.'
    const otherNote = familySuggestion.otherMemberCount > 0
      ? ` ${familySuggestion.otherMemberCount} autre${familySuggestion.otherMemberCount === 1 ? '' : 's'} membre${familySuggestion.otherMemberCount === 1 ? '' : 's'} reste${familySuggestion.otherMemberCount === 1 ? '' : 'nt'} à examiner manuellement.`
      : ''
    setFamilySuggestionMessage(`${spouseNote} ${childrenNote}${otherNote} Vérifiez les liens et les options avant de calculer.`)
  }

  function addOtherHeir() {
    setOtherHeirs(prev => [...prev, { id: crypto.randomUUID(), type: 'frere_soeur', count: 1, nbHandicapes: 0, frereSoeurExoneration: 'incertain', donationsAnterieuresParPersonne: [[]] }])
  }
  function removeOtherHeir(id: string) {
    setOtherHeirs(prev => prev.filter(h => h.id !== id))
  }
  function updateOtherHeir(id: string, field: 'type' | 'count' | 'nbHandicapes' | 'frereSoeurExoneration', value: string | number) {
    setOtherHeirs(prev => prev.map(h => h.id === id ? { ...h, [field]: value } : h))
  }
  function resizeOtherHeirGroup(id: string, count: number) {
    setOtherHeirs(prev => prev.map(h => h.id === id ? {
      ...h,
      count,
      nbHandicapes: Math.min(h.nbHandicapes, count),
      donationsAnterieuresParPersonne: Array.from({ length: count }, (_, index) => h.donationsAnterieuresParPersonne?.[index] ?? []),
    } : h))
  }
  function setOtherHeirHistory(id: string, index: number, history: PriorDonation[]) {
    setOtherHeirs(prev => prev.map(h => h.id === id ? {
      ...h,
      donationsAnterieuresParPersonne: Array.from({ length: h.count }, (_, personIndex) => personIndex === index
        ? history
        : h.donationsAnterieuresParPersonne?.[personIndex] ?? []),
    } : h))
  }
  function handlePatrimoineBlur() {
    const val = parseMontant(montantRaw)
    if (val > 0) setMontantRaw(fmtNum(val))
  }

  /* ── compute results ── */
  const successionResult = useMemo<SuccessionResult | null>(() => {
    if (!computed || montant <= 0 || mode !== 'succession') return null

    const input: SuccessionInput = {
      montant,
      hasConjoint,
      nbEnfants,
      allChildrenCommon,
      conjointOption,
      conjointAge,
      nbEnfantsHandicapes,
      dateReference: dateReferenceSuccession,
      donationsAnterieuresEnfants: donationsAnterieuresEnfants.slice(0, nbEnfants),
      enfantsHandicapes: Array.from({ length: nbEnfants }, (_, index) => index < nbEnfantsHandicapes),
      otherHeirs: otherHeirs.map(h => ({ type: h.type, count: h.count, nbHandicapes: h.nbHandicapes, frereSoeurExoneration: h.frereSoeurExoneration, donationsAnterieuresParPersonne: h.donationsAnterieuresParPersonne?.slice(0, h.count) })),
    }

    return computeSuccession(input)
  }, [computed, montant, mode, hasConjoint, nbEnfants, nbEnfantsHandicapes, donationsAnterieuresEnfants, dateReferenceSuccession, allChildrenCommon, conjointOption, conjointAge, otherHeirs])

  const results = useMemo<HeirResult[]>(() => {
    return (successionResult?.heirs || []).map(h => ({
      label: h.label,
      type: h.type,
      part: h.partBrute,
      abattement: h.abattement,
      abattementHandicap: h.abattementHandicap,
      assietteTaxable: h.assietteTaxable,
      droits: h.droits,
      tauxEffectif: h.tauxEffectif,
      count: h.count,
      droitsTotal: h.droitsTotal,
      exonereFrereSoeur: h.exonereFrereSoeur,
    }))
  }, [successionResult])

  /* ── donation results ── */
  const donationResults = useMemo<HeirResult[]>(() => {
    if (!computed || montant <= 0 || mode !== 'donation' || donationCount <= 0) return []
    return Array.from({ length: donationCount }, (_, index) => {
      const history = donationsAnterieuresParDonataire[index] ?? []
      const ordinaryUsed = history.reduce((total, donation) => {
        if (donation.regime !== 'ordinaire') return total
        const cutoff = new Date(`${dateDon}T00:00:00.000Z`)
        cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 15)
        return donation.date > cutoff.toISOString().slice(0, 10) && donation.date < dateDon
          ? total + Math.min(donation.montant, ABATTEMENTS_DONATION[donationType])
          : total
      }, 0)
      const recallCutoff = new Date(`${dateDon}T00:00:00.000Z`)
      recallCutoff.setUTCFullYear(recallCutoff.getUTCFullYear() - 15)
      const cutoffDate = recallCutoff.toISOString().slice(0, 10)
      const prior790G = history.filter(gift => gift.regime === '790G' && gift.date > cutoffDate && gift.date < dateDon).reduce((total, gift) => total + gift.montant, 0)
      const prior790ABis = history.filter(gift => gift.regime === '790Abis' && gift.date >= '2025-02-15' && gift.date <= '2026-12-31').reduce((total, gift) => total + gift.montant, 0)
      const input: DonationInput = {
        montant: montant / donationCount,
        type: donationType,
        count: 1,
        donataireHandicape,
        abattementHandicapDejaUtilise: donataireAbattementHandicapDejaUtilise,
        abattementOrdinaireDejaUtilise: ordinaryUsed,
        donFamilialEligible: donFamilialEligible
          && donFamilialDonateurAge < 80
          && (donFamilialAgePlusJeuneDonataire >= 18 || donFamilialMineursEmancipes),
        donFamilialDejaUtilise: donFamilialDejaUtilise + prior790G,
        donFamilialSansDescendance: donFamilialDonateurSansDescendance,
        donFamilialA790BisEligible: donA790BisEligible,
        donFamilialA790BisMontantAffecte: donA790BisMontantAffecte,
        donFamilialA790BisDejaUtiliseAvecDonateur: donA790BisDejaUtiliseAvecDonateur + prior790ABis,
        donFamilialA790BisDejaUtilisePourDonataire: donA790BisDejaUtilisePourDonataire + prior790ABis,
        dateDon,
        donationsAnterieures: history,
      }
      const result = computeDonation(input)
      return {
        label: donationCount === 1 ? HEIR_LABELS[donationType] : `${HEIR_LABELS[donationType]} ${index + 1}`,
        type: donationType,
        part: montant / donationCount,
        abattement: result.abattement,
        abattementHandicap: result.abattementHandicap,
        donFamilial: result.donFamilialExonere,
        donFamilialA790Bis: result.donFamilialA790BisExonere,
        assietteTaxable: result.assietteTaxable,
        droits: result.droits,
        tauxEffectif: result.tauxEffectif,
        count: 1,
        droitsTotal: result.droitsTotal,
        unsupportedReason: result.unsupportedReason,
      }
    })
  }, [computed, montant, mode, donationType, donationCount, donationsAnterieuresParDonataire, donataireHandicape, donataireAbattementHandicapDejaUtilise, donFamilialEligible, donFamilialDejaUtilise, donFamilialDonateurAge, donFamilialAgePlusJeuneDonataire, donFamilialMineursEmancipes, donFamilialDonateurSansDescendance, donA790BisEligible, dateDon, donA790BisMontantAffecte, donA790BisDejaUtiliseAvecDonateur, donA790BisDejaUtilisePourDonataire])

  const activeResults = mode === 'succession' ? results : donationResults
  const hasUnsupportedResult = activeResults.some(result => result.unsupportedReason)
  const hasDonationDetails = donationsAnterieuresParDonataire.some((history) => history.length > 0)
    || donataireHandicape
    || donFamilialEligible
    || donA790BisEligible
  const totalDroits = activeResults.reduce((s, r) => s + r.droitsTotal, 0)
  const netTransmis = montant - totalDroits
  const tauxEffectifGlobal = montant > 0 ? (totalDroits / montant) * 100 : 0
  const familyImportWouldReplaceGiftHistory = Boolean(familySuggestion
    && familySuggestion.childNames.length > 0
    && familySuggestion.childNames.length !== nbEnfants
    && donationsAnterieuresEnfants.some(history => history.length > 0))
  const hasImportableFamilyMembers = Boolean(familySuggestion
    && (familySuggestion.spouseNames.length === 1 || familySuggestion.childNames.length > 0))
  const hasAnyHeirs = mode === 'donation' ? donationCount > 0 : (hasConjoint || nbEnfants > 0 || otherHeirs.length > 0)

  const animatedDroits = useAnimatedNumber(computed ? totalDroits : 0)
  const animatedNet = useAnimatedNumber(computed ? netTransmis : 0)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (montant > 0 && hasAnyHeirs) markEstimateReviewed(user?.id)
    setComputed(true)
    analytics.simulatorComplete({
      mode,
      montant,
      droits_total: totalDroits,
      net_transmis: netTransmis,
    })
    setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100)
  }

  async function continueWithAccount() {
    const draft: SimulatorDraft = {
      version: 1,
      mode,
      montantRaw,
      hasConjoint,
      nbEnfants,
      nbEnfantsHandicapes,
      donationsAnterieuresEnfants,
      allChildrenCommon,
      conjointOption,
      conjointAge,
      otherHeirs,
      donationType,
      donationCount,
      donationsAnterieuresParDonataire,
      donataireHandicape,
      donataireAbattementHandicapDejaUtilise,
      donFamilialEligible,
      donFamilialDejaUtilise,
      donFamilialDonateurAge,
      donFamilialAgePlusJeuneDonataire,
      donFamilialMineursEmancipes,
      donFamilialDonateurSansDescendance,
      donA790BisEligible,
      dateDon,
      dateReferenceSuccession,
      donA790BisMontantAffecte,
      donA790BisDejaUtiliseAvecDonateur,
      donA790BisDejaUtilisePourDonataire,
    }

    try {
      sessionStorage.setItem('transmission_simulator_draft', JSON.stringify(draft))
      setDraftSaveError('')
    } catch {
      setDraftSaveError('Impossible de conserver cette simulation dans l’onglet. Vous pouvez continuer sans créer de compte.')
      return
    }

    try {
      await signup('/simulateur?reprendre=1')
    } catch {
      setDraftSaveError('L’inscription n’a pas pu démarrer. Votre simulation reste dans cet onglet; réessayez quand vous le souhaitez.')
    }
  }

  /* ────────────────────────────────────────────── */

  return (
    <div className="lf-paper min-h-screen">
      {/* ── Nav ── */}
      <nav className="lf-focus-light sticky top-0 z-50 border-b border-paper-50/10 bg-navy-950/95 text-paper-50 backdrop-blur-xl">
        <a
          href="#contenu"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-paper-50 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-navy-950"
        >
          Aller au contenu
        </a>
        <div className="max-w-3xl mx-auto px-5 sm:px-8">
          <div className="flex items-center justify-between h-[68px]">
            <BrandLockup to="/" tone="cream" size="sm" subtitle="Simulateur indicatif" />
            <div className="flex items-center gap-4">
              <Link
                to="/comparateur"
                className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-medium text-paper-100/70 transition-colors duration-200 hover:text-paper-50"
              >
                Comparateur
              </Link>
              <Link
                to="/"
                className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-medium text-paper-100/70 transition-colors duration-200 hover:text-paper-50"
              >
                <ArrowLeft size={14} aria-hidden="true" />
                Accueil
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <main id="contenu" className="max-w-3xl mx-auto px-5 sm:px-8 pt-14 pb-24">
        {/* ── Hero ── */}
        <div className="mb-10 text-center">
          <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-gold-700">Estimation sans compte</p>
          <h1 className="mb-4 font-serif text-[2.4rem] font-medium leading-[1.05] tracking-[-0.035em] text-navy-950 sm:text-[3.2rem]">
            {mode === 'succession' ? 'Simulateur de succession' : 'Simulateur de donation'}
          </h1>
          <p className="mx-auto max-w-md text-[15px] leading-relaxed text-navy-600">
            {mode === 'succession'
              ? 'Estimez les droits de succession selon votre situation familiale.'
              : 'Calculez les droits de donation pour anticiper votre transmission.'}
          </p>
        </div>

        {resumedDraft && (
          <div className="mb-8 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900" role="status">
            Votre simulation et ses réglages ont été repris dans cet onglet.
          </div>
        )}

        {/* ── Mode toggle ── */}
        <div role="group" aria-label="Type de simulation" className="relative flex bg-navy-100/70 rounded-xl p-[3px] mb-12 max-w-md mx-auto">
          <div
            className="absolute top-[3px] bottom-[3px] rounded-[9px] bg-paper-50 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_0.5px_1px_rgba(0,0,0,0.04)] transition-all duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]"
            style={{
              width: 'calc(50% - 3px)',
              left: mode === 'succession' ? '3px' : 'calc(50%)',
            }}
          />
          <button
            type="button"
            aria-pressed={mode === 'succession'}
            onClick={() => { setMode('succession'); setComputed(false) }}
            className={`relative z-10 min-h-11 flex-1 py-2.5 text-[13px] font-medium rounded-[9px] transition-colors duration-200 ${
              mode === 'succession' ? 'text-navy-900' : 'text-navy-500'
            }`}
          >
            Succession
          </button>
          <button
            type="button"
            aria-pressed={mode === 'donation'}
            onClick={() => { setMode('donation'); setComputed(false) }}
            className={`relative z-10 min-h-11 flex-1 py-2.5 text-[13px] font-medium rounded-[9px] transition-colors duration-200 ${
              mode === 'donation' ? 'text-navy-900' : 'text-navy-500'
            }`}
          >
            Donation
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* ── Patrimoine ── */}
          <section className="mb-12">
            <label htmlFor="simulator-amount" className="block text-[11px] font-medium text-navy-500 uppercase tracking-[0.1em] mb-3">
              {mode === 'succession' ? 'Montant net estimé de la succession' : 'Montant du don envisagé'}
            </label>
            <div className="relative">
              <input
                id="simulator-amount"
                type="text"
                inputMode="numeric"
                value={montantRaw}
                onChange={(e) => {
                  setMontantRaw(e.target.value)
                  if (mode === 'succession') {
                    setPatrimoineLoaded(false)
                    setPatrimoineMessage('')
                  }
                  setComputed(false)
                }}
                onBlur={handlePatrimoineBlur}
                placeholder="Ex. 500 000"
                className="w-full h-16 pl-6 pr-14 bg-navy-50/60 rounded-2xl text-[1.5rem] font-medium text-navy-900 placeholder:text-navy-500 border border-navy-200/60 focus:border-navy-400/80 focus:bg-paper-50 focus:shadow-[0_0_0_4px_rgba(24,27,37,0.04)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 transition-all duration-300"
              />
                <span className="absolute right-6 top-1/2 -translate-y-1/2 text-navy-600 text-base font-medium">€</span>
            </div>
            <div className="flex items-center gap-3 mt-2.5">
              <p className="text-[12px] text-navy-600 flex-1">
                {mode === 'succession'
                  ? 'Valeur estimée des biens concernés, après déduction des dettes. Le simulateur ne calcule pas la part du défunt selon le régime matrimonial.'
                  : 'Montant total que vous souhaitez donner'}
              </p>
              {user && mode === 'succession' && (
                <button
                  type="button"
                  onClick={() => void loadPatrimoine()}
                  disabled={loadingPatrimoine}
                  className="flex min-h-11 flex-shrink-0 items-center gap-1.5 rounded-lg bg-navy-50 px-3 py-1.5 text-[12px] text-navy-600 transition-all duration-200 hover:bg-navy-100 hover:text-navy-800 disabled:opacity-50"
                >
                  <Landmark size={12} />
                  {loadingPatrimoine ? 'Chargement…' : patrimoineLoaded ? 'Actualiser mon patrimoine' : 'Utiliser mon patrimoine'}
                </button>
              )}
            </div>
            {!user && <p className="mt-2 text-[11px] leading-relaxed text-navy-500">Le chargement des biens de l’espace est disponible après connexion. Vous pouvez saisir le montant manuellement.</p>}
            {mode === 'donation' && <p className="mt-2 text-[11px] leading-relaxed text-navy-500">Saisissez le montant que vous envisagez de donner. Le patrimoine total de l’espace n’est pas repris pour une donation.</p>}
            {patrimoineMessage && mode === 'succession' && <p className={`mt-2 text-[11px] leading-relaxed ${patrimoineLoaded ? 'text-emerald-700' : 'text-amber-800'}`} role="status">{patrimoineMessage}</p>}
          </section>

          {/* ── Héritiers / Donataires ── */}
          <section className="bg-paper-50 rounded-3xl border border-navy-200/50 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_16px_rgba(0,0,0,0.04)] p-7 sm:p-9 mb-10">
            <h2 className="text-[11px] font-semibold text-navy-500 uppercase tracking-[0.1em] mb-8">
              {mode === 'succession' ? 'Héritiers' : 'Donataires'}
            </h2>

            {user && mode === 'succession' && (
              <section className="mb-5 rounded-xl border border-gold-200/70 bg-gold-50/50 p-4" aria-labelledby="family-simulator-import-title">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="max-w-xl">
                    <h3 id="family-simulator-import-title" className="text-sm font-semibold text-navy-800">Préremplir depuis l’arbre familial</h3>
                    <p className="mt-1 text-xs leading-relaxed text-navy-600">Vous choisissez les personnes à reprendre. Seuls le conjoint et les enfants déclarés sont proposés; les autres proches restent à examiner manuellement. Les champs sans personne détectée restent inchangés. Le lien enregistré ne confirme pas à lui seul la qualité d’héritier ni les parts légales.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void inspectFamilyForScenario()}
                    disabled={familySuggestionLoading}
                    className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-gold-300/60 bg-paper-50 px-3 py-2 text-xs font-medium text-navy-700 transition-colors hover:bg-gold-50 disabled:opacity-60"
                  >
                    {familySuggestionLoading ? <Loader2 size={14} className="animate-spin" /> : <Users size={14} />}
                    {familySuggestionLoading ? 'Lecture de l’arbre…' : familySuggestion ? 'Actualiser les personnes' : 'Repérer les personnes'}
                  </button>
                </div>
                {familySuggestionError && (
                  <div className="mt-3 rounded-lg border border-amber-200 bg-paper-50 px-3 py-2 text-xs text-amber-900" role="alert">
                    <p>{familySuggestionError}</p>
                    {familyReferenceNeedsReview && <Link to="/arbre-familial" className="mt-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-2">Relire l’arbre familial</Link>}
                  </div>
                )}
                {familySuggestion && (
                  <div className="mt-3 rounded-lg border border-gold-200/70 bg-paper-50 p-3">
                    <p className="text-xs font-medium text-navy-700">Vérifiez les membres détectés</p>
                    <p className="mt-1 text-xs leading-relaxed text-navy-600">Les liens affichés dans l’arbre sont relatifs à {familySuggestion.referencePersonName}.</p>
                    <ul className="mt-2 space-y-1 text-xs leading-relaxed text-navy-600">
                      <li>Conjoint : {familySuggestion.spouseNames.length > 0 ? familySuggestion.spouseNames.join(', ') : 'aucun enregistré'}</li>
                      <li>Enfants : {familySuggestion.childNames.length > 0 ? familySuggestion.childNames.join(', ') : 'aucun enregistré'}</li>
                      {familySuggestion.otherMemberCount > 0 && <li>{familySuggestion.otherMemberCount} autre{familySuggestion.otherMemberCount === 1 ? '' : 's'} membre{familySuggestion.otherMemberCount === 1 ? '' : 's'} à examiner manuellement</li>}
                    </ul>
                    {familyImportWouldReplaceGiftHistory && (
                      <p className="mt-2 text-xs leading-relaxed text-amber-800" role="alert">Le nombre d’enfants détecté modifierait les historiques de donations déjà saisis. Ajustez manuellement le nombre pour les conserver.</p>
                    )}
                    {familySuggestion.spouseNames.length > 1 && (
                      <p className="mt-2 text-xs leading-relaxed text-amber-800" role="status">Plusieurs personnes sont marquées comme conjoint. Choisissez manuellement le conjoint à simuler.</p>
                    )}
                    {!hasImportableFamilyMembers && (
                      <p className="mt-2 text-xs leading-relaxed text-navy-600" role="status">Aucun conjoint unique ni enfant détecté à préremplir.</p>
                    )}
                    <button
                      type="button"
                      onClick={applyFamilySuggestion}
                      disabled={familySuggestionLoading || familyImportWouldReplaceGiftHistory || !hasImportableFamilyMembers}
                      className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg bg-navy-800 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Préremplir les champs compatibles
                    </button>
                  </div>
                )}
                {familySuggestionMessage && <p className="mt-3 text-xs leading-relaxed text-navy-700" role="status">{familySuggestionMessage}</p>}
              </section>
            )}

            {/* ── DONATION MODE ── */}
            {mode === 'donation' && (
              <div className="space-y-5">
                <div>
                  <label htmlFor="simulator-donation-type" className="mb-3 block text-[13px] text-navy-500">À qui donnez-vous ?</label>
                  <select
                    id="simulator-donation-type"
                    value={donationType}
                    onChange={e => { setDonationType(e.target.value as HeirType); setComputed(false) }}
                    className="w-full h-12 px-4 bg-navy-50/60 rounded-xl text-[14px] text-navy-700 border border-navy-200/60 focus:border-navy-400/80 focus:bg-paper-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 transition-all duration-200 appearance-none cursor-pointer"
                  >
                    <option value="enfant">Enfant(s)</option>
                    <option value="petit_enfant">Petit-enfant(s)</option>
                    <option value="arriere_petit_enfant">Arrière-petit-enfant(s)</option>
                    <option value="conjoint">Conjoint / Partenaire PACS</option>
                    <option value="frere_soeur">Frère / Sœur</option>
                    <option value="neveu_niece">Neveu / Nièce</option>
                    <option value="autre">Autre personne</option>
                  </select>
                </div>
                <div className="flex items-center justify-between py-4">
                  <div>
                    <div className="text-[15px] font-medium text-navy-900">Nombre de donataires</div>
                    <div className="text-[12px] text-navy-600 mt-1">
                      Abattement : {fmtNum(ABATTEMENTS_DONATION[donationType])} € par personne
                      {(donationType === 'enfant' || donationType === 'petit_enfant' || donationType === 'arriere_petit_enfant') && ' (par donateur et donataire, rappel fiscal de 15 ans)'}
                    </div>
                  </div>
                  <div role="group" aria-label="Nombre de donataires" className="flex items-center gap-3">
                    <button type="button" aria-label="Retirer un donataire" onClick={() => { const next = Math.max(1, donationCount - 1); setDonationCount(next); setDonationsAnterieuresParDonataire(items => items.slice(0, next)); setComputed(false) }} disabled={donationCount <= 1}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-navy-200/80 text-navy-500 transition-all duration-150 hover:border-navy-300 active:scale-[0.92] disabled:pointer-events-none disabled:opacity-25">
                      <span className="text-lg leading-none">−</span>
                    </button>
                    <span aria-live="polite" className="w-6 text-center text-[17px] font-semibold text-navy-900 tabular-nums select-none">{donationCount}</span>
                    <button type="button" aria-label="Ajouter un donataire" onClick={() => { setDonationCount(donationCount + 1); setDonationsAnterieuresParDonataire(items => [...items, []]); setComputed(false) }}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-navy-200/80 text-navy-500 transition-all duration-150 hover:border-navy-300 active:scale-[0.92]">
                      <span className="text-lg leading-none">+</span>
                    </button>
                  </div>
                </div>
                <details
                  open={donationDetailsOpen}
                  onToggle={(event) => setDonationDetailsOpen(event.currentTarget.open)}
                  className="group rounded-xl border border-navy-200/70 bg-navy-50/40 p-4"
                >
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg text-sm font-semibold text-navy-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700">
                    <span>
                      Préciser l’estimation
                      <span className="mt-1 block text-xs font-normal leading-relaxed text-navy-500">Dons antérieurs, abattement handicap et exonérations spécifiques</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-2 text-xs font-medium text-navy-600">
                      {hasDonationDetails ? 'Détails saisis' : 'Facultatif'}
                      <ChevronDown size={16} className="transition-transform group-open:rotate-180" aria-hidden="true" />
                    </span>
                  </summary>
                  <div className="mt-4 space-y-5">
                {Array.from({ length: donationCount }, (_, index) => <PriorDonationsEditor
                  key={index}
                  title={`Historique du donataire ${index + 1}`}
                  history={donationsAnterieuresParDonataire[index] ?? []}
                  dateDon={dateDon}
                  onChange={history => {
                    setDonationsAnterieuresParDonataire(items => items.map((item, i) => i === index ? history : item))
                    setComputed(false)
                  }}
                />)}
                <label className="flex items-start gap-3 rounded-xl border border-amber-200/70 bg-amber-50/60 p-4 text-[12px] text-amber-950">
                  <input
                    type="checkbox"
                    checked={donataireHandicape}
                    onChange={(event) => { setDonataireHandicape(event.target.checked); setComputed(false) }}
                    className="mt-0.5 h-4 w-4 accent-navy-700"
                  />
                  <span>
                    Chaque donataire remplit les conditions de l’abattement handicap (CGI, art. 779 II)
                    <span className="block mt-1 text-[11px] leading-relaxed text-amber-900">Abattement supplémentaire jusqu’à 159 325 €, cumulable avec l’abattement personnel. Il concerne une personne incapable de travailler dans des conditions normales de rentabilité en raison d’une infirmité physique ou mentale, congénitale ou acquise. Si seuls certains donataires remplissent ces conditions, simulez-les séparément; les justificatifs ne sont pas vérifiés ici.</span>
                  </span>
                </label>
                {donataireHandicape && (
                  <label className="block text-[12px] text-navy-600">
                    Abattement handicap déjà utilisé auprès de ce donataire par ce donateur hors historique ci-dessus (€)
                    <input
                      type="number"
                      min="0"
                      max="159325"
                      step="1"
                      value={donataireAbattementHandicapDejaUtilise}
                      onChange={(event) => { setDonataireAbattementHandicapDejaUtilise(Math.max(0, Math.min(159_325, Number(event.target.value) || 0))); setComputed(false) }}
                      className="mt-1.5 min-h-11 w-full rounded-lg border border-navy-200 bg-paper-50 px-3 py-2 text-sm tabular-nums"
                    />
                    <span className="block mt-1 text-[11px] text-navy-500">Même montant supposé pour chaque donataire; simulez-les séparément si leur historique diffère.</span>
                  </label>
                )}
                {(donationType === 'enfant' || donationType === 'petit_enfant' || donationType === 'arriere_petit_enfant' || donationType === 'neveu_niece') && (
                  <div className="rounded-xl border border-gold-200/70 bg-gold-50/60 p-4">
                    <label className="flex items-start gap-3 text-[13px] text-navy-700">
                      <input
                        type="checkbox"
                        checked={donFamilialEligible}
                        onChange={(event) => { setDonFamilialEligible(event.target.checked); setComputed(false) }}
                        className="mt-0.5 h-4 w-4 accent-navy-700"
                      />
                      <span>
                        Inclure l’exonération du don familial de somme d’argent (article 790 G)
                        <span className="block mt-1 text-[12px] leading-relaxed text-navy-500">
                          Cochez pour déclarer que le don est une somme d’argent en pleine propriété. Le donateur doit avoir moins de 80 ans et chaque donataire doit être majeur ou émancipé. Pour un neveu ou une nièce, le donateur doit ne pas avoir de descendant. Ce scénario suppose un seul donateur et la même utilisation antérieure pour chaque donataire; sinon, simulez chacun séparément.
                        </span>
                      </span>
                    </label>
                    {donFamilialEligible && (
                      <div className="mt-3 space-y-3">
                        <label className="block text-[12px] text-navy-600">
                          Âge du donateur au jour du don
                          <input
                            type="number"
                            min="0"
                            max="120"
                            step="1"
                            value={donFamilialDonateurAge}
                            onChange={(event) => { setDonFamilialDonateurAge(event.target.value === '' ? 120 : Math.max(0, Math.min(120, Number(event.target.value)))); setComputed(false) }}
                            className="mt-1.5 min-h-11 w-full rounded-lg border border-navy-200 bg-paper-50 px-3 py-2 text-sm tabular-nums"
                          />
                        </label>
                        <label className="block text-[12px] text-navy-600">
                          Âge du plus jeune donataire au jour du don
                          <input
                            type="number"
                            min="0"
                            max="120"
                            step="1"
                            value={donFamilialAgePlusJeuneDonataire}
                            onChange={(event) => { setDonFamilialAgePlusJeuneDonataire(event.target.value === '' ? 0 : Math.max(0, Math.min(120, Number(event.target.value)))); setComputed(false) }}
                            className="mt-1.5 min-h-11 w-full rounded-lg border border-navy-200 bg-paper-50 px-3 py-2 text-sm tabular-nums"
                          />
                        </label>
                        {donFamilialAgePlusJeuneDonataire < 18 && (
                          <label className="flex min-h-11 items-start gap-2 py-1.5 text-[12px] text-navy-600">
                            <input
                              type="checkbox"
                              checked={donFamilialMineursEmancipes}
                              onChange={(event) => { setDonFamilialMineursEmancipes(event.target.checked); setComputed(false) }}
                              className="mt-0.5 h-4 w-4 accent-navy-700"
                            />
                            Tout donataire de moins de 18 ans est juridiquement émancipé
                          </label>
                        )}
                        {donationType === 'neveu_niece' && (
                          <label className="flex min-h-11 items-start gap-2 py-1.5 text-[12px] text-navy-600">
                            <input
                              type="checkbox"
                              checked={donFamilialDonateurSansDescendance}
                              onChange={(event) => { setDonFamilialDonateurSansDescendance(event.target.checked); setComputed(false) }}
                              className="mt-0.5 h-4 w-4 accent-navy-700"
                            />
                            Le donateur n’a pas de descendant
                          </label>
                        )}
                        <label className="block text-[12px] text-navy-600">
                          Exonération 790 G déjà utilisée avec ce donataire (hors lignes de l’historique ci-dessus, €)
                          <input
                            type="number"
                            min="0"
                            max="31865"
                            step="1"
                            value={donFamilialDejaUtilise}
                            onChange={(event) => { setDonFamilialDejaUtilise(Math.max(0, Math.min(31_865, Number(event.target.value) || 0))); setComputed(false) }}
                            className="mt-1.5 min-h-11 w-full rounded-lg border border-navy-200 bg-paper-50 px-3 py-2 text-sm tabular-nums"
                          />
                          <span className="block mt-1 text-[11px] text-navy-500">Plafond légal : 31 865 € par couple donateur-donataire sur 15 ans.</span>
                        </label>
                        {donFamilialDonateurAge >= 80 && <p className="text-[12px] text-red-700">Le donateur doit avoir moins de 80 ans : l’exonération 790 G n’est pas appliquée.</p>}
                        {donFamilialAgePlusJeuneDonataire < 18 && !donFamilialMineursEmancipes && <p className="text-[12px] text-red-700">Chaque donataire doit être majeur ou émancipé pour appliquer l’exonération 790 G.</p>}
                        {donationType === 'neveu_niece' && !donFamilialDonateurSansDescendance && <p className="text-[12px] text-red-700">Pour un neveu ou une nièce, le donateur doit ne pas avoir de descendant.</p>}
                      </div>
                    )}
                    {donFamilialEligible && <p className="mt-2 text-[11px] leading-relaxed text-navy-500">Le donataire doit déclarer le don dans le mois, en ligne sauf exceptions. Le montant ordinaire déjà consommé doit être saisi ci-dessus. L’historique complet des dons et leur effet sur les tranches du barème ne sont pas recalculés.</p>}
                  </div>
                )}
                {(donationType === 'enfant' || donationType === 'petit_enfant' || donationType === 'arriere_petit_enfant' || donationType === 'neveu_niece') && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                    <label className="flex items-start gap-3 text-[13px] text-amber-950">
                      <input
                        type="checkbox"
                        checked={donA790BisEligible}
                        onChange={(event) => { setDonA790BisEligible(event.target.checked); setComputed(false) }}
                        className="mt-0.5 h-4 w-4 accent-navy-700"
                      />
                      <span>
                        Inclure l’exonération temporaire de l’article 790 A bis
                        <span className="mt-1 block text-[12px] leading-relaxed text-amber-900">
                          Réservée à certains dons d’argent en pleine propriété effectués du 15 février 2025 au 31 décembre 2026. Les fonds doivent être affectés dans les six mois à l’une de ces opérations :
                          <ul className="mt-1 list-disc space-y-1 pl-4">
                            <li>Achat d’un logement neuf ou en VEFA, conservé comme résidence principale du donataire ou loué comme résidence principale pendant cinq ans à partir de l’acquisition ou de l’achèvement si celui-ci est postérieur.</li>
                            <li>Travaux éligibles à MaPrimeRénov dans un logement dont le donataire est propriétaire et qu’il affecte à sa résidence principale pendant cinq ans après la fin des travaux.</li>
                            <li>Les mêmes dépenses ne doivent pas bénéficier de MaPrimeRénov, d’une déduction de charges ou du crédit d’impôt pour l’emploi d’un salarié à domicile.</li>
                          </ul>
                          Elle se cumule avec les abattements ordinaires et le 790 G. La déclaration de ce régime temporaire se fait sur le formulaire 2735. Le simulateur ne vérifie ni les conditions, ni les justificatifs.
                        </span>
                      </span>
                    </label>
                    <p className="mt-2 text-[11px] leading-relaxed text-amber-900">
                      Sources officielles :{' '}
                      <a className="font-medium underline underline-offset-2" href="https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000051203670" target="_blank" rel="noreferrer">article 790 A bis du CGI</a>
                      {' · '}
                      <a className="font-medium underline underline-offset-2" href="https://bofip.impots.gouv.fr/bofip/3362-PGP.html/identifiant%3DBOI-ENR-DMTG-20-20-20-20250904" target="_blank" rel="noreferrer">BOFiP — conditions d’application</a>.
                    </p>
                    {donA790BisEligible && (
                      <div className="mt-3 space-y-3">
                        <p className="text-[11px] leading-relaxed text-amber-900">Les champs de plafonds supposent le même historique pour tous les donataires. Si les historiques diffèrent, simulez chaque donataire séparément.</p>
                        <label className="block text-[12px] text-amber-950">
                          Date du don
                          <input
                            type="date"
                            min="2025-02-15"
                            max="2026-12-31"
                            value={dateDon}
                            onChange={(event) => { setDateDon(event.target.value); setComputed(false) }}
                            className="mt-1.5 min-h-11 w-full rounded-lg border border-amber-300 bg-paper-50 px-3 py-2 text-sm"
                          />
                        </label>
                        {dateDon && (dateDon < '2025-02-15' || dateDon > '2026-12-31') && (
                          <p role="status" className="rounded-lg border border-amber-300 bg-paper-50 px-3 py-2 text-[12px] leading-relaxed text-amber-950">
                            Cette date est hors de la période du 15 février 2025 au 31 décembre 2026 : l’exonération 790 A bis ne sera pas appliquée. Si vous déclarez un don antérieur, choisissez sa date effective dans cette période.
                          </p>
                        )}
                        <label className="block text-[12px] text-amber-950">
                          Montant de ce don affecté à l’opération éligible, par donataire (€)
                          <input
                            type="number"
                            min="0"
                            max={Math.floor(montant / Math.max(1, donationCount))}
                            step="1"
                            value={donA790BisMontantAffecte}
                            onChange={(event) => { setDonA790BisMontantAffecte(Math.max(0, Number(event.target.value) || 0)); setComputed(false) }}
                            className="mt-1.5 min-h-11 w-full rounded-lg border border-amber-300 bg-paper-50 px-3 py-2 text-sm tabular-nums"
                          />
                        </label>
                        <label className="block text-[12px] text-amber-950">
                          790 A bis déjà utilisé avec ce donateur (hors lignes de l’historique ci-dessus, €)
                          <input
                            type="number"
                            min="0"
                            max="100000"
                            step="1"
                            value={donA790BisDejaUtiliseAvecDonateur}
                            onChange={(event) => { setDonA790BisDejaUtiliseAvecDonateur(Math.max(0, Math.min(100_000, Number(event.target.value) || 0))); setComputed(false) }}
                            className="mt-1.5 min-h-11 w-full rounded-lg border border-amber-300 bg-paper-50 px-3 py-2 text-sm tabular-nums"
                          />
                        </label>
                        <label className="block text-[12px] text-amber-950">
                          790 A bis déjà utilisé par chaque donataire avec les autres donateurs (hors lignes de l’historique ci-dessus, €)
                          <input
                            type="number"
                            min="0"
                            max="300000"
                            step="1"
                            value={donA790BisDejaUtilisePourDonataire}
                            onChange={(event) => { setDonA790BisDejaUtilisePourDonataire(Math.max(0, Math.min(300_000, Number(event.target.value) || 0))); setComputed(false) }}
                            className="mt-1.5 min-h-11 w-full rounded-lg border border-amber-300 bg-paper-50 px-3 py-2 text-sm tabular-nums"
                          />
                          <span className="block mt-1 text-[11px] text-amber-800">Plafonds : 100 000 € par couple donateur-donataire et 300 000 € par donataire tous donateurs confondus.</span>
                        </label>
                        {donationType === 'neveu_niece' && (
                          <label className="flex min-h-11 items-start gap-2 py-1.5 text-[12px] text-amber-950">
                            <input
                              type="checkbox"
                              checked={donFamilialDonateurSansDescendance}
                              onChange={(event) => { setDonFamilialDonateurSansDescendance(event.target.checked); setComputed(false) }}
                              className="mt-0.5 h-4 w-4 accent-navy-700"
                            />
                            Le donateur n’a pas de descendant
                          </label>
                        )}
                        {(dateDon < '2025-02-15' || dateDon > '2026-12-31' || dateDon === '') && <p className="text-[12px] text-red-700">La date doit être comprise entre le 15 février 2025 et le 31 décembre 2026 : l’exonération 790 A bis ne sera pas appliquée.</p>}
                        {donA790BisMontantAffecte <= 0 && <p className="text-[12px] text-red-700">Indiquez le montant affecté à l’opération éligible pour calculer l’exonération.</p>}
                        {donationType === 'neveu_niece' && !donFamilialDonateurSansDescendance && <p className="text-[12px] text-red-700">Pour un neveu ou une nièce, le donateur doit ne pas avoir de descendant.</p>}
                      </div>
                    )}
                  </div>
                )}
                {donationType === 'enfant' && donationCount > 0 && montant > 0 && (
                  <div className="bg-emerald-50/60 rounded-xl border border-emerald-200/40 p-4 text-[13px] text-emerald-700">
                    <Lightbulb size={14} className="inline mr-1.5 text-emerald-500" />
                    L’abattement ordinaire est de <strong>{fmtNum(100_000)}&nbsp;€ par enfant et par donateur</strong> sur la période fiscale de 15 ans. Les historiques distincts sont saisis pour chaque donataire et pris en compte dans le rappel fiscal.
                  </div>
                )}
                  </div>
                </details>
              </div>
            )}

            {/* ── SUCCESSION MODE ── */}
            {mode === 'succession' && (<>
            {/* Conjoint */}
            <div className="flex items-center justify-between py-5 border-b border-navy-900/10">
              <div>
                <div className="text-[15px] font-medium text-navy-900">Conjoint marié</div>
                {hasConjoint && (
                  <div className="text-[12px] text-emerald-600 font-medium mt-1">
                    Exonéré de droits de succession
                  </div>
                )}
              </div>
              <button
                type="button"
                role="switch"
                aria-label="Conjoint marié dans le scénario de succession"
                aria-checked={hasConjoint}
                onClick={() => { setHasConjoint(!hasConjoint); setComputed(false) }}
                className="relative inline-flex h-11 w-[51px] shrink-0 items-center rounded-full"
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-1/2 h-[31px] -translate-y-1/2 rounded-full transition-colors duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                    hasConjoint ? 'bg-emerald-500' : 'bg-navy-200'
                  }`}
                >
                  <span
                    className={`absolute top-[2px] left-[2px] h-[27px] w-[27px] rounded-full bg-paper-50 shadow-[0_1px_3px_rgba(0,0,0,0.12),0_0.5px_1px_rgba(0,0,0,0.06)] transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                      hasConjoint ? 'translate-x-[20px]' : ''
                    }`}
                  />
                </span>
              </button>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-navy-500">
              Un partenaire PACS n’hérite pas automatiquement. Cette simulation ne calcule pas les legs prévus par testament.
            </p>

            {/* Conjoint option */}
            {hasConjoint && nbEnfants > 0 && (
              <div className="py-6 border-b border-navy-900/10">
                <div className="text-[13px] text-navy-500 mb-3">Tous les enfants sont-ils issus de vous et de votre conjoint ?</div>
                <div role="group" aria-label="Enfants issus du couple" className="grid grid-cols-2 gap-2 mb-5">
                  <button
                    type="button"
                    aria-pressed={allChildrenCommon}
                    onClick={() => { setAllChildrenCommon(true); setComputed(false) }}
                    className={`min-h-11 rounded-lg border px-3 py-2 text-sm transition-colors ${allChildrenCommon ? 'border-navy-700 bg-navy-50 text-navy-800' : 'border-navy-900/10 text-navy-500'}`}
                  >Oui, tous</button>
                  <button
                    type="button"
                    aria-pressed={!allChildrenCommon}
                    onClick={() => { setAllChildrenCommon(false); setConjointOption('pleine_propriete'); setComputed(false) }}
                    className={`min-h-11 rounded-lg border px-3 py-2 text-sm transition-colors ${!allChildrenCommon ? 'border-navy-700 bg-navy-50 text-navy-800' : 'border-navy-900/10 text-navy-500'}`}
                  >Non ou incertain</button>
                </div>
                {!allChildrenCommon && (
                  <p className="mb-4 text-xs leading-relaxed text-amber-700">
                    Dans ce cas, le scénario légal simplifié retient un quart en pleine propriété pour le conjoint; l’option usufruit n’est pas proposée.
                  </p>
                )}
                <div className="text-[13px] text-navy-500 mb-3">Option du conjoint survivant</div>
                <div role="group" aria-label="Option de succession du conjoint survivant" className="relative flex bg-navy-100/70 rounded-xl p-[3px]">
                  <div
                    className="absolute top-[3px] bottom-[3px] rounded-[9px] bg-paper-50 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_0.5px_1px_rgba(0,0,0,0.04)] transition-all duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]"
                    style={{
                      width: 'calc(50% - 3px)',
                      left: conjointOption === 'pleine_propriete' ? '3px' : 'calc(50%)',
                    }}
                  />
                  <button
                    type="button"
                    aria-pressed={conjointOption === 'pleine_propriete'}
                    onClick={() => { setConjointOption('pleine_propriete'); setComputed(false) }}
                    className={`relative z-10 min-h-11 flex-1 py-2.5 text-[13px] font-medium rounded-[9px] transition-colors duration-200 ${
                      conjointOption === 'pleine_propriete' ? 'text-navy-900' : 'text-navy-500'
                    }`}
                  >
                    ¼ pleine propriété
                  </button>
                  <button
                    type="button"
                    aria-pressed={conjointOption === 'usufruit'}
                    onClick={() => { setConjointOption('usufruit'); setComputed(false) }}
                    disabled={!allChildrenCommon}
                    className={`relative z-10 min-h-11 flex-1 py-2.5 text-[13px] font-medium rounded-[9px] transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${
                      conjointOption === 'usufruit' ? 'text-navy-900' : 'text-navy-500'
                    }`}
                  >
                    100% usufruit
                  </button>
                </div>
                {conjointOption === 'pleine_propriete' ? (
                  <p className="mt-3 text-[12px] text-navy-600 leading-relaxed">
                    Le conjoint reçoit 25% en pleine propriété, les enfants se partagent 75%.
                  </p>
                ) : (
                  <div className="mt-5">
                    <div className="flex items-center justify-between mb-2.5">
                      <label htmlFor="simulator-spouse-age" className="text-[13px] text-navy-500">Âge du conjoint</label>
                      <span className="text-[13px] font-semibold text-navy-900 tabular-nums">
                        {conjointAge} ans
                      </span>
                    </div>
                    <input
                      id="simulator-spouse-age"
                      type="range"
                      min="20"
                      max="95"
                      value={conjointAge}
                      onChange={(e) => { setConjointAge(parseInt(e.target.value)); setComputed(false) }}
                      className="w-full h-[3px] bg-navy-200/80 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-[18px] [&::-webkit-slider-thumb]:h-[18px] [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-paper-50 [&::-webkit-slider-thumb]:shadow-[0_0_0_1px_rgba(0,0,0,0.06),0_1px_4px_rgba(0,0,0,0.12)] [&::-webkit-slider-thumb]:transition-shadow [&::-webkit-slider-thumb]:hover:shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_2px_6px_rgba(0,0,0,0.16)]"
                    />
                    <div className="flex justify-between mt-2">
                      <span className="text-[11px] text-navy-600">
                        Usufruit : {(getUsufruitRate(conjointAge) * 100).toFixed(0)}%
                      </span>
                      <span className="text-[11px] text-navy-600">
                        Nue-propriété : {((1 - getUsufruitRate(conjointAge)) * 100).toFixed(0)}%
                      </span>
                    </div>
                    <p className="mt-3 text-[12px] leading-relaxed text-navy-500">
                      L’option civile porte sur l’usufruit de la totalité des biens existants. Les pourcentages ci-dessus servent à estimer la valeur fiscale de l’usufruit et de la nue-propriété (article 669 CGI); ils ne décrivent pas un partage en pleine propriété. L’âge retenu doit être celui du conjoint au jour du décès.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Enfants */}
            <div className="flex items-center justify-between py-5 border-b border-navy-900/10">
              <div>
                <div className="text-[15px] font-medium text-navy-900">Enfants</div>
                {nbEnfants > 0 && (
                  <div className="text-[12px] text-navy-600 mt-1">
                    Abattement {fmtNum(100_000)} € par enfant
                  </div>
                )}
              </div>
              <div role="group" aria-label="Nombre d’enfants" className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Retirer un enfant"
                  onClick={() => { const nextCount = Math.max(0, nbEnfants - 1); setNbEnfants(nextCount); setNbEnfantsHandicapes(Math.min(nbEnfantsHandicapes, nextCount)); setDonationsAnterieuresEnfants(items => items.slice(0, nextCount)); setComputed(false) }}
                  disabled={nbEnfants === 0}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-navy-200/80 text-navy-500 transition-all duration-150 hover:border-navy-300 active:scale-[0.92] disabled:pointer-events-none disabled:opacity-25"
                >
                  <span className="text-lg leading-none">−</span>
                </button>
                <span aria-live="polite" className="w-6 text-center text-[17px] font-semibold text-navy-900 tabular-nums select-none">
                  {nbEnfants}
                </span>
                <button
                  type="button"
                  aria-label="Ajouter un enfant"
                  onClick={() => { setNbEnfants(nbEnfants + 1); setDonationsAnterieuresEnfants(items => [...items, []]); setComputed(false) }}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-navy-200/80 text-navy-500 transition-all duration-150 hover:border-navy-300 active:scale-[0.92]"
                >
                  <span className="text-lg leading-none">+</span>
                </button>
              </div>
            </div>
            <details
              open={successionDetailsOpen}
              onToggle={(event) => setSuccessionDetailsOpen(event.currentTarget.open)}
              className="group mt-5 rounded-xl border border-navy-200/70 bg-navy-50/40 p-4"
            >
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg text-sm font-semibold text-navy-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700">
                <span>
                  Préciser l’estimation <span className="mt-1 block text-xs font-normal leading-relaxed text-navy-500">Date de référence, dons antérieurs et abattement handicap</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-2 text-xs font-medium text-navy-600">
                  {successionDetailsOpen ? 'Détails' : 'Facultatif'}
                  <ChevronDown size={16} className="transition-transform group-open:rotate-180" aria-hidden="true" />
                </span>
              </summary>
              <div className="mt-4 space-y-4">
                <label className="block rounded-xl border border-gold-200/70 bg-gold-50/60 p-4 text-[12px] text-navy-700">
                  Date de référence du décès pour le rappel fiscal
                  <input type="date" max={localDateInputValue()} value={dateReferenceSuccession} onChange={event => { setDateReferenceSuccession(event.target.value); setComputed(false) }} className="mt-1.5 min-h-11 w-full rounded-lg border border-gold-200 bg-paper-50 px-3 py-2 text-sm" />
                  <span className="mt-1.5 block text-[11px] leading-relaxed text-navy-500">Les donations ordinaires faites dans les 15 ans précédant cette date sont rappelées. Pour une succession hypothétique, modifiez la date selon votre scénario.</span>
                </label>
            {nbEnfants > 0 && (
              <label className="block mb-4 rounded-xl border border-amber-200/70 bg-amber-50/60 p-4 text-[12px] text-amber-950">
                Nombre d’enfants remplissant les conditions de l’abattement handicap
                <input
                  type="number"
                  min="0"
                  max={nbEnfants}
                  step="1"
                  value={nbEnfantsHandicapes}
                  onChange={(event) => { setNbEnfantsHandicapes(Math.max(0, Math.min(nbEnfants, Number(event.target.value) || 0))); setComputed(false) }}
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-amber-300 bg-paper-50 px-3 py-2 text-sm tabular-nums"
                />
                <span className="block mt-1.5 text-[11px] leading-relaxed text-amber-900">L’abattement supplémentaire de 159 325 € vise une personne incapable de travailler dans des conditions normales de rentabilité en raison d’une infirmité physique ou mentale, congénitale ou acquise (CGI, art. 779 II). Ce calcul repose sur votre confirmation et ne vérifie pas les justificatifs.</span>
              </label>
            )}
            {Array.from({ length: nbEnfants }, (_, index) => <PriorDonationsEditor
              key={index}
              title={`Historique des donations pour l’enfant ${index + 1}`}
              history={donationsAnterieuresEnfants[index] ?? []}
              dateDon={dateReferenceSuccession}
              onChange={history => {
                setDonationsAnterieuresEnfants(items => Array.from({ length: nbEnfants }, (_, childIndex) => childIndex === index ? history : items[childIndex] ?? []))
                setComputed(false)
              }}
            />)}
              </div>
            </details>

            {/* Other heirs */}
            <div className="pt-5">
              <div className="text-[15px] font-medium text-navy-900 mb-1.5">Autres héritiers</div>
              {nbEnfants > 0 && otherHeirs.length === 0 && (
                <p className="text-[12px] text-navy-600 leading-relaxed mb-3">
                  Dans ce scénario simplifié, seuls le conjoint et les enfants sont répartis. Les legs testamentaires ne sont pas simulés.
                </p>
              )}
              {nbEnfants === 0 && hasConjoint && (
                <p className="text-[12px] text-amber-700 leading-relaxed mb-3">
                  Le partage n’est pas calculé sans connaître les ascendants survivants et les dispositions applicables. L’ajout d’autres bénéficiaires ne détermine pas leurs parts légales.
                </p>
              )}
              {nbEnfants === 0 && !hasConjoint && otherHeirs.length > 0 && (
                <p className="text-[12px] text-amber-700 leading-relaxed mb-3">
                  Scénario hypothétique réparti à parts égales entre les bénéficiaires saisis; il ne détermine pas les héritiers légaux.
                </p>
              )}

              {otherHeirs.map((heir, heirIndex) => (
                <div key={heir.id}>
                <div className="flex items-center gap-2.5 mt-3">
                  <select
                    aria-label={`Type de bénéficiaire du groupe ${heirIndex + 1}`}
                    value={heir.type}
                    onChange={(e) => { updateOtherHeir(heir.id, 'type', e.target.value as HeirType); setComputed(false) }}
                    className="h-11 flex-1 cursor-pointer appearance-none rounded-xl border border-navy-200/60 bg-navy-50/60 px-3 text-[13px] text-navy-700 transition-all duration-200 focus:border-navy-400/80 focus:bg-paper-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
                  >
                    {OTHER_HEIR_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Retirer une personne du groupe ${OTHER_HEIR_OPTIONS.find(option => option.value === heir.type)?.label ?? 'autre'}`}
                      onClick={() => { resizeOtherHeirGroup(heir.id, Math.max(1, heir.count - 1)); setComputed(false) }}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-navy-200/80 text-navy-500 transition-all duration-150 hover:border-navy-300 active:scale-[0.90] disabled:opacity-25"
                      disabled={heir.count <= 1}
                    >
                      <span className="text-sm">−</span>
                    </button>
                    <span className="w-5 text-center text-[14px] font-medium text-navy-900 tabular-nums">{heir.count}</span>
                    <button
                      type="button"
                      aria-label={`Ajouter une personne au groupe ${OTHER_HEIR_OPTIONS.find(option => option.value === heir.type)?.label ?? 'autre'}`}
                      onClick={() => { resizeOtherHeirGroup(heir.id, heir.count + 1); setComputed(false) }}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-navy-200/80 text-navy-500 transition-all duration-150 hover:border-navy-300 active:scale-[0.90]"
                    >
                      <span className="text-sm">+</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    aria-label={`Supprimer ce groupe d’héritiers (${OTHER_HEIR_OPTIONS.find(option => option.value === heir.type)?.label ?? 'autre'})`}
                    onClick={() => { removeOtherHeir(heir.id); setComputed(false) }}
                    className="flex min-h-11 min-w-11 items-center justify-center rounded-full text-navy-600 transition-all duration-150 hover:bg-red-50 hover:text-red-500 active:scale-[0.90]"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <label className="mt-2 block rounded-xl border border-amber-200/70 bg-amber-50/60 p-3 text-[12px] text-amber-950">
                  Nombre de personnes de ce groupe remplissant les conditions de l’abattement handicap
                  <input
                    type="number"
                    min="0"
                    max={heir.count}
                    step="1"
                    value={heir.nbHandicapes}
                    onChange={(event) => { updateOtherHeir(heir.id, 'nbHandicapes', Math.max(0, Math.min(heir.count, Number(event.target.value) || 0))); setComputed(false) }}
                    className="mt-1.5 min-h-11 w-full rounded-lg border border-amber-300 bg-paper-50 px-3 py-2 text-sm tabular-nums"
                  />
                  <span className="block mt-1 text-[11px] leading-relaxed text-amber-900">1 personne éligible : abattement supplémentaire jusqu’à 159 325 € (CGI, art. 779 II). Conditions légales et justificatifs à vérifier.</span>
                </label>
                {Array.from({ length: heir.count }, (_, personIndex) => <PriorDonationsEditor
                  key={`${heir.id}-history-${personIndex}`}
                  title={`Historique — ${OTHER_HEIR_OPTIONS.find(option => option.value === heir.type)?.label ?? 'Héritier'} ${personIndex + 1}`}
                  history={heir.donationsAnterieuresParPersonne?.[personIndex] ?? []}
                  dateDon={dateReferenceSuccession}
                  onChange={history => { setOtherHeirHistory(heir.id, personIndex, history); setComputed(false) }}
                />)}
                {heir.type === 'frere_soeur' && nbEnfants === 0 && !hasConjoint && (
                  <div className="mt-2 rounded-xl bg-amber-50/70 border border-amber-200/70 p-3">
                    <label className="block text-[12px] font-medium text-amber-950">
                      Exonération totale du frère ou de la sœur (article 796-0 ter CGI)
                      <select
                        value={heir.frereSoeurExoneration}
                        onChange={(event) => { updateOtherHeir(heir.id, 'frereSoeurExoneration', event.target.value); setComputed(false) }}
                        className="mt-1.5 h-11 w-full rounded-lg border border-amber-300 bg-paper-50 px-3 text-[13px]"
                      >
                        <option value="incertain">À vérifier avant calcul</option>
                        <option value="oui">Oui, les trois conditions sont remplies</option>
                        <option value="non">Non, au moins une condition ne l’est pas</option>
                      </select>
                    </label>
                    <p className="mt-2 text-[11px] leading-relaxed text-amber-900">
                      Les trois conditions cumulatives : le frère/la sœur est célibataire, veuf, divorcé ou séparé de corps au décès; il/elle a plus de 50 ans ou une infirmité l’empêchant de subvenir à ses besoins; il/elle a vécu sans interruption avec le défunt pendant les cinq années précédant le décès. Ce choix s’applique à tout le groupe : séparez les personnes dont la situation diffère.
                    </p>
                  </div>
                )}
                </div>
              ))}

              <button
                type="button"
                onClick={addOtherHeir}
                className="mt-4 flex min-h-11 items-center gap-1.5 text-[13px] text-navy-500 transition-all duration-150 hover:text-navy-600 active:scale-[0.97]"
              >
                <Plus size={14} />
                Ajouter un héritier
              </button>
            </div>
            </>)}
          </section>

          {/* ── CTA ── */}
          <div className="sticky bottom-0 z-30 -mx-5 border-t border-navy-900/10 bg-paper-50/95 px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.06)] backdrop-blur sm:-mx-8 sm:px-8 md:static md:mx-0 md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none">
            <button
              type="submit"
              disabled={montant <= 0 || !hasAnyHeirs}
              className="w-full h-14 bg-navy-900 text-white rounded-2xl text-[14px] font-semibold tracking-[0.01em] flex items-center justify-center gap-2 hover:bg-navy-800 active:scale-[0.99] transition-all duration-200 disabled:cursor-not-allowed disabled:bg-navy-400 disabled:opacity-70 shadow-[0_1px_2px_rgba(0,0,0,0.08),0_4px_12px_rgba(24,27,37,0.12)]"
            >
              {montant <= 0
                ? 'Saisir un montant pour calculer'
                : !hasAnyHeirs
                  ? 'Ajouter un bénéficiaire pour calculer'
                  : mode === 'succession' ? 'Calculer les droits de succession' : 'Calculer les droits de donation'}
              <ArrowRight size={15} />
            </button>
          </div>
        </form>

        {computed && successionResult?.unsupportedReason && (
          <div ref={resultsRef} role="status" className="mt-12 rounded-2xl border border-amber-200 bg-amber-50 p-6 sm:p-8">
            <h2 className="font-serif text-xl font-semibold text-navy-900">Cette situation demande une analyse personnalisée</h2>
            <p className="mt-2 text-sm leading-relaxed text-navy-700">{successionResult.unsupportedReason}</p>
            <p className="mt-3 text-sm text-navy-600">Aucun montant de droits ni partage n’est calculé pour éviter de présenter une répartition juridique incertaine comme une estimation.</p>
            <p className="mt-3 text-sm font-medium text-navy-700">Demandez à un notaire de vérifier la dévolution selon les ascendants survivants, le régime matrimonial, les donations entre époux et les dispositions testamentaires.</p>
          </div>
        )}

        {/* ══════════════ RESULTS ══════════════ */}
        {computed && activeResults.length > 0 && (
          <div ref={resultsRef} className="mt-16">
            {/* Hero numbers */}
            <div className="text-center mb-12">
              <div className="text-[11px] font-medium text-navy-500 uppercase tracking-[0.1em] mb-3">
                {mode === 'succession' ? 'Total des droits de succession' : 'Total des droits de donation'}
              </div>
              <div className="font-serif text-[3rem] sm:text-[4rem] text-navy-900 tracking-[-0.03em] leading-none tabular-nums">
                {hasUnsupportedResult ? 'À vérifier' : fmtNum(animatedDroits)}
                {!hasUnsupportedResult && <span className="text-[1.75rem] sm:text-[2.25rem] text-navy-500 ml-1.5">€</span>}
              </div>
              <div className="flex items-center justify-center gap-8 mt-5 text-[13px]">
                <div>
                  <span className="text-navy-500">Net transmis </span>
                  <span className="font-semibold text-navy-700 tabular-nums">{hasUnsupportedResult ? '—' : `${fmtNum(animatedNet)} €`}</span>
                </div>
                <div className="w-px h-4 bg-navy-200" />
                <div>
                  <span className="text-navy-500">Taux effectif </span>
                  <span className="font-semibold text-navy-700 tabular-nums">{hasUnsupportedResult ? '—' : fmtPct(tauxEffectifGlobal)}</span>
                </div>
              </div>
            </div>

            {computed && !hasUnsupportedResult && (
              <button
                onClick={() => setEmailModalOpen(true)}
                className="mt-8 lf-btn lf-btn-outline-ink min-h-11 px-5"
              >
                <Mail size={18} className="mr-2" />
                Recevoir cette estimation par email
              </button>
            )}

            {/* Distribution bar */}
            <div className="bg-paper-50 rounded-2xl border border-navy-200/40 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_16px_rgba(0,0,0,0.04)] p-6 sm:p-8 mb-3">
              <div className="text-[11px] font-medium text-navy-500 uppercase tracking-[0.1em] mb-4">
                Répartition
              </div>
              <div className="flex rounded-lg overflow-hidden h-2.5 bg-navy-100">
                {activeResults.filter(r => r.part * r.count > 0).map((r, i) => {
                  const pct = ((r.part * r.count) / montant) * 100
                  return (
                    <div
                      key={i}
                      className="transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]"
                      style={{
                        width: `${pct}%`,
                        minWidth: pct > 0.5 ? '4px' : '0',
                        backgroundColor: COLORS[i % COLORS.length].bar,
                      }}
                    />
                  )
                })}
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1.5 mt-4">
                {activeResults.filter(r => r.part * r.count > 0).map((r, i) => {
                  const pct = ((r.part * r.count) / montant) * 100
                  return (
                    <div key={i} className="flex items-center gap-2 text-[12px] text-navy-500">
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: COLORS[i % COLORS.length].bar }}
                      />
                      {r.label.split(' (')[0]} · {pct.toFixed(0)}%
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Detail cards */}
            {activeResults.map((r, i) => (
              <div
                key={i}
                className="bg-paper-50 rounded-2xl border border-navy-200/40 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_16px_rgba(0,0,0,0.04)] p-6 sm:p-8 mb-3"
              >
                {r.unsupportedReason && <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{r.unsupportedReason}</div>}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: COLORS[i % COLORS.length].bar }}
                    />
                    <span className="text-[15px] font-medium text-navy-900">{r.label}</span>
                  </div>
                    <span className="text-[15px] font-semibold text-navy-900 tabular-nums">
                      {fmtEUR(r.part * r.count)}
                    </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-3 gap-x-6 ml-5">
                  <div>
                    <div className="text-[11px] text-navy-600 mb-1">Abattement</div>
                        <div className="text-[13px] font-medium tabular-nums">
                          {mode === 'succession' && r.type === 'conjoint' ? (
                            <span className="text-emerald-600">Exonéré</span>
                          ) : r.exonereFrereSoeur ? (
                            <span className="text-emerald-600">Exonéré sous conditions</span>
                          ) : (
                            <span className="text-navy-600">{fmtEUR(r.abattement)}</span>
                          )}
                        </div>
                  </div>
                  {(r.donFamilial || 0) > 0 && (
                    <div className="col-span-2 sm:col-span-4 rounded-lg bg-gold-50 px-3 py-2 text-[12px] text-gold-800">
                      Dont exonération du don familial : {fmtEUR(r.donFamilial || 0)} par donataire (article 790 G CGI)
                    </div>
                  )}
                  {(r.donFamilialA790Bis || 0) > 0 && (
                    <div className="col-span-2 sm:col-span-4 rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-900">
                      Dont exonération temporaire : {fmtEUR(r.donFamilialA790Bis || 0)} par donataire (article 790 A bis CGI)
                    </div>
                  )}
                  <div>
                    <div className="text-[11px] text-navy-600 mb-1">Assiette taxable</div>
                    <div className="text-[13px] font-medium text-navy-600 tabular-nums">{fmtEUR(r.assietteTaxable)}</div>
                  </div>
                  {(r.abattementHandicap || 0) > 0 && (
                    <div className="col-span-2 sm:col-span-4 rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-900">
                      Abattement handicap appliqué : {fmtEUR(r.abattementHandicap || 0)} par bénéficiaire (article 779 II CGI)
                    </div>
                  )}
                  <div>
                    <div className="text-[11px] text-navy-600 mb-1">
                      Droits{r.count > 1 ? ' (unitaire)' : ''}
                    </div>
                    <div className="text-[13px] font-medium text-red-600 tabular-nums">{fmtEUR(r.droits)}</div>
                  </div>
                  {r.count > 1 ? (
                    <div>
                      <div className="text-[11px] text-navy-600 mb-1">Total ×{r.count}</div>
                      <div className="text-[13px] font-semibold text-red-600 tabular-nums">{fmtEUR(r.droitsTotal)}</div>
                    </div>
                  ) : (
                    <div>
                      <div className="text-[11px] text-navy-600 mb-1">Taux effectif</div>
                      <div className="text-[13px] font-medium text-navy-600 tabular-nums">{fmtPct(r.tauxEffectif)}</div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {user && !hasUnsupportedResult && activeResults.length > 0 && (
              <section className="mx-auto mt-6 max-w-2xl rounded-2xl border border-navy-200 bg-navy-50/70 p-5 sm:p-6" aria-labelledby="continue-dossier-title">
                <h2 id="continue-dossier-title" className="font-serif text-xl font-semibold text-navy-900">Poursuivre avec le dossier de préparation</h2>
                <p className="mt-2 text-sm leading-relaxed text-navy-600">
                  Le dossier rassemble les éléments de famille, de patrimoine, du Canvas et des documents enregistrés dans votre espace. Il utilise ses propres hypothèses; cette simulation n’y est pas reprise automatiquement.
                </p>
                <Link to="/dossier" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900">
                  Continuer vers mon dossier <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </section>
            )}

            {!user && !hasUnsupportedResult && activeResults.length > 0 && (
              <section className="mt-6 rounded-2xl border border-navy-200 bg-navy-50/70 p-5 sm:p-6" aria-labelledby="resume-account-title">
                <h2 id="resume-account-title" className="font-serif text-xl font-semibold text-navy-900">Gardez cette simulation en avançant</h2>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-navy-600">
                  Créez votre espace famille pour reprendre ces réglages après l’inscription. Ils restent temporairement dans cet onglet pendant la redirection.
                </p>
                <button
                  type="button"
                  onClick={continueWithAccount}
                  className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900"
                >
                  Créer mon espace et reprendre
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
                {draftSaveError && <p className="mt-3 text-sm text-red-700" role="alert">{draftSaveError}</p>}
              </section>
            )}

            {/* Barèmes toggle */}
            <button
              type="button"
              onClick={() => setShowBaremes(!showBaremes)}
              className="mb-3 flex min-h-11 w-full items-center justify-between rounded-2xl border border-navy-200/40 bg-paper-50 px-6 py-4 text-[13px] font-medium text-navy-500 shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-colors duration-200 hover:text-navy-700"
            >
              Barèmes et abattements appliqués
              {showBaremes ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {showBaremes && (
              <div className="bg-paper-50 rounded-2xl border border-navy-200/40 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_16px_rgba(0,0,0,0.04)] p-6 sm:p-8 mb-3 space-y-8">
                <div>
                  <div className="text-[11px] font-medium text-navy-500 uppercase tracking-[0.1em] mb-4">
                    Abattements
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {(mode === 'succession'
                      ? [
                          ['Conjoint / PACS', 'Exonéré'],
                          ['Enfant', fmtNum(ABATTEMENTS_SUCCESSION.enfant) + ' €'],
                          ['Petit-enfant', fmtNum(ABATTEMENTS_SUCCESSION.petit_enfant) + ' €'],
                          ['Arrière-petit-enfant', fmtNum(ABATTEMENTS_SUCCESSION.arriere_petit_enfant) + ' €'],
                          ['Frère / Sœur', fmtNum(ABATTEMENTS_SUCCESSION.frere_soeur) + ' €'],
                          ['Neveu / Nièce', fmtNum(ABATTEMENTS_SUCCESSION.neveu_niece) + ' €'],
                          ['Autre', fmtNum(ABATTEMENTS_SUCCESSION.autre) + ' €'],
                        ]
                      : [
                          ['Conjoint / PACS', fmtNum(ABATTEMENTS_DONATION.conjoint) + ' €'],
                          ['Enfant', fmtNum(ABATTEMENTS_DONATION.enfant) + ' €'],
                          ['Petit-enfant', fmtNum(ABATTEMENTS_DONATION.petit_enfant) + ' €'],
                          ['Arrière-petit-enfant', fmtNum(ABATTEMENTS_DONATION.arriere_petit_enfant) + ' €'],
                          ['Frère / Sœur', fmtNum(ABATTEMENTS_DONATION.frere_soeur) + ' €'],
                          ['Neveu / Nièce', fmtNum(ABATTEMENTS_DONATION.neveu_niece) + ' €'],
                          ['Autre', fmtNum(ABATTEMENTS_DONATION.autre) + ' €'],
                        ])
                      .map(([label, val]) => (
                      <div key={label} className="bg-navy-50/80 rounded-xl p-3.5">
                        <div className="text-[12px] text-navy-500 mb-0.5">{label}</div>
                        <div className={`text-[14px] font-semibold ${val === 'Exonéré' ? 'text-emerald-600' : 'text-navy-800'}`}>
                          {val}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                {mode === 'donation' && (
                  <div>
                    <div className="text-[11px] font-medium text-navy-500 uppercase tracking-[0.1em] mb-4">
                      Entre époux et partenaires PACS
                    </div>
                    <p className="mb-3 text-xs leading-relaxed text-navy-600">
                      Après l’abattement de {fmtNum(ABATTEMENTS_DONATION.conjoint)} €, la part taxable suit ce barème spécifique.
                    </p>
                    <div className="space-y-0 text-[13px]">
                      {BAREME_CONJOINT_DONATION.map(({ seuil, taux }, index) => {
                        const precedingThreshold = index === 0 ? 0 : BAREME_CONJOINT_DONATION[index - 1].seuil
                        const range = seuil === Infinity
                          ? `Au-delà de ${fmtNum(precedingThreshold)} €`
                          : index === 0
                            ? `Jusqu’à ${fmtNum(seuil)} €`
                            : `${fmtNum(precedingThreshold)} à ${fmtNum(seuil)} €`
                        return (
                          <div key={range} className="flex justify-between gap-4 py-2 border-b border-navy-900/10 last:border-0">
                            <span className="text-navy-500">{range}</span>
                            <span className="font-medium text-navy-800 tabular-nums">{fmtNum(taux * 100)} %</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
                <div>
                  <div className="text-[11px] font-medium text-navy-500 uppercase tracking-[0.1em] mb-4">
                    {mode === 'succession' ? 'Ligne directe (enfants)' : 'Ligne directe (descendants)'}
                  </div>
                  <div className="space-y-0 text-[13px]">
                    {[
                      [`Jusqu'à ${fmtNum(8_072)} €`, '5 %'],
                      [`${fmtNum(8_072)} à ${fmtNum(12_109)} €`, '10 %'],
                      [`${fmtNum(12_109)} à ${fmtNum(15_932)} €`, '15 %'],
                      [`${fmtNum(15_932)} à ${fmtNum(552_324)} €`, '20 %'],
                      [`${fmtNum(552_324)} à ${fmtNum(902_838)} €`, '30 %'],
                      [`${fmtNum(902_838)} à ${fmtNum(1_805_677)} €`, '40 %'],
                      [`Au-delà de ${fmtNum(1_805_677)} €`, '45 %'],
                    ].map(([range, rate]) => (
                      <div key={range} className="flex justify-between py-2 border-b border-navy-900/10 last:border-0">
                        <span className="text-navy-500">{range}</span>
                        <span className="font-medium text-navy-800 tabular-nums">{rate}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-navy-500 uppercase tracking-[0.1em] mb-4">
                    {mode === 'succession' ? 'Autres héritiers' : 'Autres donataires'}
                  </div>
                  <div className="space-y-0 text-[13px]">
                    {[
                      [`Frères / Sœurs — jusqu'à ${fmtNum(24_430)} €`, '35 %'],
                      [`Frères / Sœurs — au-delà`, '45 %'],
                      [`Neveux / Nièces`, '55 %'],
                      [`Autres personnes`, '60 %'],
                    ].map(([label, rate]) => (
                      <div key={label} className="flex justify-between py-2 border-b border-navy-900/10 last:border-0">
                        <span className="text-navy-500">{label}</span>
                        <span className="font-medium text-navy-800 tabular-nums">{rate}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Questions for professional review */}
            <div className="bg-gold-50/60 rounded-2xl border border-gold-200/40 p-6 sm:p-8 mb-3">
              <div className="flex items-center gap-2 mb-4">
                <Lightbulb size={15} className="text-gold-500" />
                <h2 className="text-[11px] font-semibold text-gold-700 uppercase tracking-[0.1em]">Questions à vérifier avec un notaire</h2>
              </div>
              <ul className="list-disc space-y-3 pl-5 text-[13px] leading-relaxed text-navy-700">
                {mode === 'donation' ? (
                  <>
                    <li>Les dates, montants, régimes et droits payés des dons antérieurs correspondent-ils aux justificatifs disponibles ?</li>
                    <li>Les exonérations déclarées et les montants déjà utilisés sont-ils applicables à chaque donataire dans votre situation ?</li>
                    <li>Quelles conséquences civiles et familiales faut-il examiner avant de choisir la forme ou le calendrier d’une donation ?</li>
                  </>
                ) : (
                  <>
                    <li>La composition familiale, les dispositions testamentaires et le régime matrimonial ont-ils été pris en compte pour établir les parts civiles ?</li>
                    <li>Les dons antérieurs saisis sont-ils complets et correctement qualifiés au regard des actes et justificatifs ?</li>
                    <li>Les actifs non modélisés ici, comme certains contrats d’assurance-vie ou biens professionnels, nécessitent-ils un traitement séparé ?</li>
                  </>
                )}
              </ul>
              <p className="mt-4 text-[11px] leading-relaxed text-navy-600">Ces questions servent à préparer l’échange; elles ne constituent pas une recommandation fiscale ou juridique.</p>
            </div>

            {/* Disclaimer */}
            <p className="text-center text-[11px] text-navy-500 leading-relaxed mt-8 max-w-2xl mx-auto">
              Estimation brute simplifiée : les donations ordinaires antérieures saisies pour chaque bénéficiaire sont rappelées sur 15 ans à partir de la date de référence choisie pour la succession; les droits antérieurs payés sont déduits. Les dons 790 G et 790 A bis restent hors rappel ordinaire. Les montants, régimes et droits payés sont déclaratifs. Elle ne modélise pas la représentation, les dispositions testamentaires, la liquidation du régime matrimonial ni toutes les règles de partage entre héritiers. L’abattement handicap repose sur votre confirmation et les justificatifs ne sont pas vérifiés.
              Les parts affichées reposent sur les options saisies. Vérifiez votre situation avec un notaire.
              Ce résultat ne constitue pas un conseil fiscal ou juridique. Barème vérifié le {TAX_RULES_VERIFIED_AT} selon les informations publiées par{' '}
              <a className="underline" href="https://www.impots.gouv.fr/particulier/questions/comment-dois-je-calculer-les-droits-de-succession" target="_blank" rel="noreferrer">impots.gouv.fr</a> et{' '}
              <a className="underline" href="https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006431087" target="_blank" rel="noreferrer">l’article 757 du Code civil</a> pour le conjoint avec enfants.
            </p>

            <details className="mx-auto mt-3 max-w-2xl rounded-xl border border-navy-900/10 bg-paper-50 px-4 py-3 text-sm text-navy-700">
              <summary className="flex min-h-11 cursor-pointer items-center font-medium">Consulter les sources fiscales</summary>
              <p className="mt-2 text-xs leading-relaxed text-navy-500">
                Références utilisées pour les règles générales et le rappel des donations. Elles ne couvrent pas chaque situation familiale ni chaque exception.
              </p>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-relaxed">
                <li><a className="underline underline-offset-2" href="https://www.impots.gouv.fr/particulier/questions/comment-dois-je-calculer-les-droits-de-succession" target="_blank" rel="noreferrer">Impots.gouv.fr — calcul des droits de succession</a></li>
                <li><a className="underline underline-offset-2" href="https://bofip.impots.gouv.fr/bofip/1767-PGP.html/identifiant%3DBOI-ENR-DMTG-10-50-50-20230711" target="_blank" rel="noreferrer">BOFiP — transmissions successives et rappel fiscal</a></li>
                <li><a className="underline underline-offset-2" href="https://bofip.impots.gouv.fr/bofip/3362-PGP.html/identifiant%3DBOI-ENR-DMTG-20-20-20-20250904" target="_blank" rel="noreferrer">BOFiP — exonérations applicables aux donations, dont le 790 A bis</a></li>
                <li><a className="underline underline-offset-2" href="https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000051203670" target="_blank" rel="noreferrer">Légifrance — article 790 A bis du CGI</a></li>
                <li><a className="underline underline-offset-2" href="https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006431087" target="_blank" rel="noreferrer">Légifrance — article 757 du Code civil</a></li>
              </ul>
            </details>

          </div>
        )}

        {/* Email capture modal — shown after a result is computed */}
        <EmailCaptureModal
          isOpen={emailModalOpen && computed}
          onClose={() => setEmailModalOpen(false)}
          montant={montant}
          droitsTotal={totalDroits}
          netTransmis={netTransmis}
          mode={mode}
        />

      </main>
      <PublicFooter />
    </div>
  )
}
