/**
 * Frise de transmission — 15-year donation abattement timeline.
 *
 * Shows, per child, the available €100,000 donation allowance today, when each
 * ordinary gift leaves the 15-year recall window, and simulates "Et si je
 * donnais maintenant ?". All tax calculations reuse the shared tax engine.
 *
 * Route: /frise-transmission (authenticated, editor+ for mutations)
 */

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Download,
  Edit2,
  Info,
  Loader2,
  Milestone,
  Plus,
  Printer,
} from 'lucide-react'
import ConfirmDeleteAction from '../components/ConfirmDeleteAction'
import { family as familyApi, friseTransmission, type TransmissionGiftRecord } from '../lib/api'
import { useAuth } from '../lib/AuthContext'
import { analytics } from '../lib/analytics'
import { fmtEUR, fmtPct } from '../lib/tax-engine'
import {
  addYearsIso,
  buildTransmissionTimeline,
  DONATION_RECALL_YEARS,
  getTodayIso,
  simulateWhatIfGift,
  type BeneficiaryTimeline,
  type TimelineGift,
} from '../lib/transmission-timeline'

interface GiftFormState {
  beneficiaryName: string
  giftDate: string
  montant: string
  droitsPayes: string
}

const EMPTY_FORM: GiftFormState = {
  beneficiaryName: '',
  giftDate: '',
  montant: '',
  droitsPayes: '0',
}

const LONG_DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const SHORT_DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

function parseIsoDay(iso: string): number {
  return Date.parse(`${iso}T00:00:00Z`)
}

function formatDateFR(iso: string): string {
  const time = parseIsoDay(iso)
  return Number.isNaN(time) ? iso : LONG_DATE_FORMAT.format(new Date(time))
}

function formatDateShort(iso: string): string {
  const time = parseIsoDay(iso)
  return Number.isNaN(time) ? iso : SHORT_DATE_FORMAT.format(new Date(time))
}

function formatDurationUntil(targetIso: string, asOf: string): string {
  const start = parseIsoDay(asOf)
  const target = parseIsoDay(targetIso)
  if (Number.isNaN(start) || Number.isNaN(target)) return ''
  const days = Math.round((target - start) / 86_400_000)
  if (days <= 0) return 'aujourd’hui'
  if (days < 60) return `dans ${days} jour${days > 1 ? 's' : ''}`
  const months = Math.round(days / 30.4375)
  if (months < 24) return `dans ${months} mois`
  const years = Math.floor(months / 12)
  const remainder = months % 12
  return remainder > 0 ? `dans ${years} ans et ${remainder} mois` : `dans ${years} ans`
}

function releasePositionPercent(releaseDate: string, asOf: string): number {
  const start = parseIsoDay(asOf)
  const end = parseIsoDay(addYearsIso(asOf, DONATION_RECALL_YEARS))
  const target = parseIsoDay(releaseDate)
  if (![start, end, target].every(Number.isFinite) || end <= start) return 0
  return Math.min(100, Math.max(0, ((target - start) / (end - start)) * 100))
}

export default function FriseTransmission() {
  const { canEditFamily } = useAuth()
  const today = useMemo(() => getTodayIso(), [])

  const [gifts, setGifts] = useState<TransmissionGiftRecord[]>([])
  const [familyChildren, setFamilyChildren] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [form, setForm] = useState<GiftFormState>(EMPTY_FORM)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [actionMessage, setActionMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const [whatIfBeneficiary, setWhatIfBeneficiary] = useState('')
  const [whatIfAmount, setWhatIfAmount] = useState(50_000)

  const [generatingPdf, setGeneratingPdf] = useState(false)
  const [pdfError, setPdfError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const [giftsResult, membersResult] = await Promise.allSettled([
      friseTransmission.list(),
      familyApi.listMembers(),
    ])

    if (giftsResult.status === 'fulfilled') {
      setGifts(giftsResult.value.gifts)
    } else {
      setError('Impossible de charger la frise de transmission. Réessayez plus tard.')
    }

    if (membersResult.status === 'fulfilled') {
      const childNames = membersResult.value
        .filter((member) => member.relationship === 'fils' || member.relationship === 'fille')
        .map((member) => member.name.trim())
        .filter(Boolean)
      setFamilyChildren(Array.from(new Set(childNames)))
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const timelineGifts = useMemo<TimelineGift[]>(
    () => gifts.map((gift) => ({
      id: gift.id,
      beneficiaryName: gift.beneficiaryName,
      giftDate: gift.giftDate,
      montant: gift.montant,
      droitsPayes: gift.droitsPayes,
      regime: 'ordinaire',
    })),
    [gifts],
  )

  const timeline = useMemo(
    () => buildTransmissionTimeline(timelineGifts, {
      asOf: today,
      beneficiaryNames: familyChildren,
    }),
    [timelineGifts, familyChildren, today],
  )

  const beneficiaryNames = useMemo(
    () => timeline.beneficiaries.map((lane) => lane.beneficiaryName),
    [timeline],
  )

  useEffect(() => {
    setWhatIfBeneficiary((previous) => (
      previous && beneficiaryNames.includes(previous) ? previous : beneficiaryNames[0] ?? ''
    ))
  }, [beneficiaryNames])

  const selectedLane = useMemo(
    () => timeline.beneficiaries.find((lane) => lane.beneficiaryName === whatIfBeneficiary) ?? null,
    [timeline, whatIfBeneficiary],
  )

  const whatIf = useMemo(() => {
    if (!whatIfBeneficiary) return null
    return simulateWhatIfGift(timelineGifts, {
      beneficiaryName: whatIfBeneficiary,
      montant: whatIfAmount,
      asOf: today,
    })
  }, [timelineGifts, whatIfBeneficiary, whatIfAmount, today])

  const sortedGifts = useMemo(
    () => [...gifts].sort((a, b) =>
      b.giftDate.localeCompare(a.giftDate) || b.createdAt.localeCompare(a.createdAt)),
    [gifts],
  )

  const childSuggestions = useMemo(() => {
    const names = [...familyChildren, ...gifts.map((gift) => gift.beneficiaryName)]
    const unique = new Map<string, string>()
    for (const name of names) {
      const trimmed = name.trim()
      if (!trimmed) continue
      const key = trimmed.toLocaleLowerCase('fr-FR')
      if (!unique.has(key)) unique.set(key, trimmed)
    }
    return [...unique.values()].sort((a, b) => a.localeCompare(b, 'fr'))
  }, [familyChildren, gifts])

  function resetForm() {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setFormError('')
  }

  function startEdit(gift: TransmissionGiftRecord) {
    setEditingId(gift.id)
    setForm({
      beneficiaryName: gift.beneficiaryName,
      giftDate: gift.giftDate,
      montant: String(gift.montant),
      droitsPayes: String(gift.droitsPayes),
    })
    setFormError('')
    setActionError('')
    setActionMessage('')
    window.requestAnimationFrame(() => {
      document.getElementById('frise-gift-beneficiary')?.focus()
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')
    setActionError('')
    setActionMessage('')

    const beneficiaryName = form.beneficiaryName.trim()
    if (!beneficiaryName) {
      setFormError('Merci d’indiquer le bénéficiaire du don.')
      return
    }
    if (!form.giftDate) {
      setFormError('Merci de renseigner la date du don.')
      return
    }
    if (form.giftDate > today) {
      setFormError('La date du don ne peut pas être dans le futur.')
      return
    }
    const montant = Number(form.montant)
    if (!Number.isInteger(montant) || montant <= 0) {
      setFormError('Le montant doit être un nombre entier positif (en euros).')
      return
    }
    const droitsPayes = form.droitsPayes.trim() === '' ? 0 : Number(form.droitsPayes)
    if (!Number.isInteger(droitsPayes) || droitsPayes < 0) {
      setFormError('Les droits payés doivent être un nombre entier positif ou nul.')
      return
    }

    setSaving(true)
    try {
      if (editingId) {
        const { gift } = await friseTransmission.update(editingId, {
          beneficiaryName,
          giftDate: form.giftDate,
          montant,
          droitsPayes,
        })
        setGifts((previous) => previous.map((item) => (item.id === gift.id ? gift : item)))
        setActionMessage('Don modifié dans la frise.')
      } else {
        const { gift } = await friseTransmission.create({
          beneficiaryName,
          giftDate: form.giftDate,
          montant,
          droitsPayes,
        })
        setGifts((previous) => [...previous, gift])
        setActionMessage('Don enregistré dans la frise.')
      }
      analytics.friseGiftSaved({ editing: Boolean(editingId) })
      resetForm()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Impossible d’enregistrer ce don. Réessayez plus tard.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(gift: TransmissionGiftRecord): Promise<boolean> {
    setDeletingId(gift.id)
    setActionError('')
    setActionMessage('')
    try {
      await friseTransmission.delete(gift.id)
      setGifts((previous) => previous.filter((item) => item.id !== gift.id))
      if (editingId === gift.id) resetForm()
      setActionMessage(`Don supprimé pour ${gift.beneficiaryName}.`)
      return true
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Impossible de supprimer ce don. Réessayez plus tard.')
      return false
    } finally {
      setDeletingId(null)
    }
  }

  function buildPDF(JsPDF: typeof import('jspdf').jsPDF) {
    const doc = new JsPDF('p', 'mm', 'a4')
    const pageWidth = 210
    const pageHeight = 297
    const margin = 18
    const contentWidth = pageWidth - 2 * margin
    let y = 0

    doc.setFillColor(10, 28, 22)
    doc.rect(0, 0, pageWidth, 48, 'F')
    doc.setTextColor(207, 164, 80)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.text('FRISE DE TRANSMISSION', margin, 14)
    doc.setTextColor(251, 248, 241)
    doc.setFont('times', 'bold')
    doc.setFontSize(24)
    doc.text('Abattements et dons sur 15 ans', margin, 26)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.text(`Édité le ${formatDateFR(today)}`, margin, 36)
    doc.text('Document préparatoire — ne constitue pas un conseil fiscal.', margin, 42)

    y = 58
    doc.setTextColor(19, 41, 34)

    const addPage = () => {
      doc.addPage()
      y = 22
    }

    const ensureSpace = (needed: number) => {
      if (y + needed > pageHeight - 24) addPage()
    }

    const writeParagraph = (
      text: string,
      size = 10,
      style: 'normal' | 'bold' | 'italic' = 'normal',
      color: [number, number, number] = [19, 41, 34],
    ) => {
      doc.setFont('helvetica', style)
      doc.setFontSize(size)
      doc.setTextColor(color[0], color[1], color[2])
      const lines = doc.splitTextToSize(text, contentWidth) as string[]
      for (const line of lines) {
        ensureSpace(6)
        doc.text(line, margin, y)
        y += 5.4
      }
    }

    const writeSectionTitle = (title: string) => {
      ensureSpace(14)
      y += 4
      doc.setFont('times', 'bold')
      doc.setFontSize(15)
      doc.setTextColor(19, 41, 34)
      doc.text(title, margin, y)
      y += 8
    }

    writeSectionTitle('Abattements disponibles aujourd’hui')
    if (timeline.beneficiaries.length === 0) {
      writeParagraph('Aucun enfant ni don ordinaire enregistré pour le moment. Ajoutez les dons passés dans la frise pour calculer les abattements disponibles.', 10, 'italic', [86, 111, 100])
    }

    for (const lane of timeline.beneficiaries) {
      ensureSpace(28)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(12)
      doc.setTextColor(19, 41, 34)
      doc.text(lane.beneficiaryName, margin, y)
      y += 6
      writeParagraph(
        `Disponible aujourd’hui : ${fmtEUR(lane.availableNow)} sur ${fmtEUR(lane.allowance)} (${fmtPct(lane.usedPercent)} utilisé).`,
        10,
        'normal',
      )
      if (lane.activeSlices.length === 0) {
        writeParagraph('Aucun don ordinaire dans la fenêtre de rappel de 15 ans.', 9, 'italic', [86, 111, 100])
      } else {
        writeParagraph(`${lane.activeSlices.length} don${lane.activeSlices.length > 1 ? 's' : ''} encore rappelé${lane.activeSlices.length > 1 ? 's' : ''} :`, 9, 'bold')
        for (const slice of lane.activeSlices) {
          writeParagraph(
            `• ${formatDateFR(slice.giftDate)} — ${fmtEUR(slice.montant)} — sort du rappel le ${formatDateFR(slice.releaseDate)} (${formatDurationUntil(slice.releaseDate, today)}).`,
            9,
          )
        }
        if (lane.nextReleaseDate) {
          writeParagraph(`Prochaine libération : ${fmtEUR(lane.nextReleaseAmount)} le ${formatDateFR(lane.nextReleaseDate)}.`, 9)
        }
        if (lane.nextFullAllowanceDate) {
          writeParagraph(`Abattement intégralement reconstitué le ${formatDateFR(lane.nextFullAllowanceDate)}.`, 9)
        }
      }
      if (lane.releasedSlices.length > 0) {
        writeParagraph(
          `${lane.releasedSlices.length} don${lane.releasedSlices.length > 1 ? 's' : ''} déjà sorti${lane.releasedSlices.length > 1 ? 's' : ''} du rappel de 15 ans.`,
          8.5,
          'italic',
          [86, 111, 100],
        )
      }
      y += 3
    }

    if (timeline.invalidGifts.length > 0) {
      writeSectionTitle('Dons à vérifier')
      writeParagraph(
        `${timeline.invalidGifts.length} don enregistré n’a pas pu être pris en compte. Corrigez sa date, son montant ou ses droits payés dans l’application.`,
        9,
        'normal',
        [150, 57, 36],
      )
    }

    if (whatIf && whatIf.montant > 0) {
      writeSectionTitle('Et si je donnais maintenant ?')
      if (whatIf.unsupportedReason) {
        writeParagraph(whatIf.unsupportedReason, 9.5, 'normal', [150, 57, 36])
      } else {
        writeParagraph(
          `Don simulé de ${fmtEUR(whatIf.montant)} à ${whatIf.beneficiaryName} le ${formatDateFR(today)}.`,
          10,
          'bold',
        )
        writeParagraph(`Abattement disponible avant ce don : ${fmtEUR(whatIf.availableBefore)}.`, 9.5)
        writeParagraph(`Abattement restant après ce don : ${fmtEUR(whatIf.availableAfter)}.`, 9.5)
        writeParagraph(`Droits de donation estimés immédiatement : ${fmtEUR(whatIf.droits)}.`, 9.5, 'bold')
        writeParagraph(`Ce don sort du rappel de 15 ans le ${formatDateFR(whatIf.newGiftReleaseDate)}.`, 9.5)
        if (whatIf.nextReleaseDate) {
          writeParagraph(
            `Prochaine tranche restituée : ${fmtEUR(whatIf.nextReleaseAmount)} le ${formatDateFR(whatIf.nextReleaseDate)}.`,
            9.5,
          )
        }
        if (whatIf.nextFullAllowanceDate) {
          writeParagraph(`Abattement intégralement reconstitué le ${formatDateFR(whatIf.nextFullAllowanceDate)}.`, 9.5)
        }
      }
    }

    ensureSpace(30)
    y += 4
    writeParagraph(
      'Hypothèses : abattement de 100 000 € par enfant renouvelable tous les 15 ans pour les dons manuels ordinaires (art. 779 CGI). Les dons sous 790 G ou 790 A bis ont des plafonds distincts et ne sont pas suivis dans cette frise. Les estimations reposent sur les données saisies et n’incluent pas les autres droits, réduction de droits ou dispositifs particuliers. Consultez un notaire pour toute décision de transmission.',
      8.5,
      'italic',
      [86, 111, 100],
    )

    const pageCount = doc.getNumberOfPages()
    for (let page = 1; page <= pageCount; page += 1) {
      doc.setPage(page)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(86, 111, 100)
      doc.text('Estimation préparatoire — ne constitue pas un conseil fiscal.', margin, pageHeight - 12)
      doc.text(`${page} / ${pageCount}`, pageWidth - margin, pageHeight - 12, { align: 'right' })
    }

    doc.save(`frise-transmission-${today}.pdf`)
  }

  async function handleExportPDF() {
    setGeneratingPdf(true)
    setPdfError('')
    try {
      const { jsPDF } = await import('jspdf')
      buildPDF(jsPDF)
    } catch {
      setPdfError('Le PDF n’a pas pu être généré. Réessayez ou actualisez la page.')
    } finally {
      setGeneratingPdf(false)
    }
  }

  if (loading) {
    return (
      <div className="lf-paper flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3" role="status">
          <Loader2 className="h-8 w-8 animate-spin text-navy-600" aria-hidden="true" />
          <p className="text-sm text-navy-600">Chargement de la frise de transmission…</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="lf-paper min-h-[60vh]">
        <div className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-red-700" aria-hidden="true" />
          <h1 className="font-serif text-2xl font-semibold text-navy-950">Frise de transmission</h1>
          <p className="mt-2 text-sm text-red-700" role="alert">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="lf-btn lf-btn-ink mt-5 min-h-11 px-5 text-sm"
          >
            Réessayer
          </button>
        </div>
      </div>
    )
  }

  const rangeMax = Math.max(300_000, whatIfAmount)

  return (
    <div className="lf-paper min-h-screen space-y-8">
      {/* Hero */}
      <header className="rounded-2xl border border-navy-200/50 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
            <p className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-gold-700">
              <Milestone size={14} aria-hidden="true" />
              Frise de transmission
            </p>
            <h1 className="font-serif text-3xl font-semibold leading-tight tracking-[-0.02em] text-navy-950 sm:text-4xl">
              Votre abattement de {fmtEUR(timeline.allowancePerChild)} par enfant, année après année.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-navy-600 sm:text-[15px]">
              Visualisez les dons déjà consentis, la date à laquelle chaque tranche sort du rappel de
              {` ${DONATION_RECALL_YEARS} ans `}et l’abattement disponible aujourd’hui. Préparez votre
              échange avec le notaire sans chercher à optimiser.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 lf-no-print">
            <button
              type="button"
              onClick={() => void handleExportPDF()}
              disabled={generatingPdf}
              className="lf-btn lf-btn-primary min-h-11 px-4 text-sm disabled:cursor-wait disabled:opacity-70"
            >
              {generatingPdf
                ? <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                : <Download size={16} aria-hidden="true" />}
              {generatingPdf ? 'Génération…' : 'Exporter en PDF'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="lf-btn lf-btn-outline-ink min-h-11 px-4 text-sm"
            >
              <Printer size={16} aria-hidden="true" />
              Imprimer
            </button>
          </div>
        </div>

        {pdfError && (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
            {pdfError}
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t border-navy-100 pt-4 text-xs text-navy-600">
          <span><strong className="font-semibold text-navy-900">{fmtEUR(timeline.allowancePerChild)}</strong> par enfant</span>
          <span><strong className="font-semibold text-navy-900">{DONATION_RECALL_YEARS} ans</strong> de rappel fiscal</span>
          <span><strong className="font-semibold text-navy-900">{timeline.beneficiaries.length}</strong> bénéficiaire{timeline.beneficiaries.length > 1 ? 's' : ''} suivi{timeline.beneficiaries.length > 1 ? 's' : ''}</span>
          <span>Date de référence : <strong className="font-semibold text-navy-900">{formatDateFR(today)}</strong></span>
        </div>
      </header>

      {actionMessage && (
        <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
          <CheckCircle2 size={16} aria-hidden="true" />
          {actionMessage}
        </p>
      )}
      {actionError && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
          {actionError}
        </p>
      )}

      {timeline.invalidGifts.length > 0 && (
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-5" aria-labelledby="frise-invalid-heading">
          <h2 id="frise-invalid-heading" className="flex items-center gap-2 text-sm font-semibold text-amber-900">
            <AlertTriangle size={16} aria-hidden="true" />
            {timeline.invalidGifts.length} don{timeline.invalidGifts.length > 1 ? 's' : ''} à vérifier
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-amber-900">
            Ces dons n’ont pas été pris en compte dans les calculs tant que leur date, leur montant ou leurs droits payés ne sont pas corrigés.
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-amber-900">
            {timeline.invalidGifts.map((gift, index) => (
              <li key={`${gift.id}-${index}`}>
                {gift.beneficiaryName} — {gift.reason}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Timeline lanes */}
      <section aria-labelledby="frise-lanes-heading">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold-700">Situation au {formatDateFR(today)}</p>
            <h2 id="frise-lanes-heading" className="mt-1 font-serif text-2xl font-semibold tracking-[-0.02em] text-navy-950">
              Abattements disponibles aujourd’hui
            </h2>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-navy-600">
            Chaque don ordinaire est rappelé pendant {DONATION_RECALL_YEARS} ans à compter de sa date.
            La frise se met à jour automatiquement à chaque anniversaire.
          </p>
        </div>

        {timeline.beneficiaries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-navy-300 bg-white/70 p-8 text-center">
            <CalendarClock className="mx-auto mb-3 h-8 w-8 text-gold-700" aria-hidden="true" />
            <h3 className="font-serif text-xl font-semibold text-navy-950">Aucun enfant suivi pour le moment</h3>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-navy-600">
              Ajoutez un enfant dans la structure familiale ou enregistrez un don passé ci-dessous pour
              afficher sa frise d’abattement de {fmtEUR(timeline.allowancePerChild)}.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {timeline.beneficiaries.map((lane) => (
              <BeneficiaryCard key={lane.beneficiaryName} lane={lane} asOf={timeline.asOf} />
            ))}
          </div>
        )}
      </section>

      {/* What-if */}
      {timeline.beneficiaries.length > 0 && whatIf && (
        <section className="lf-ink rounded-2xl p-6 text-paper-50 shadow-sm sm:p-8" aria-labelledby="frise-whatif-heading">
          <div className="max-w-3xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold-300">Simulation</p>
            <h2 id="frise-whatif-heading" className="mt-1 font-serif text-2xl font-semibold tracking-[-0.02em] text-paper-50 sm:text-3xl">
              Et si je donnais maintenant ?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-paper-100/75">
              Déplacez le curseur ou saisissez un montant pour voir les droits estimés immédiatement et
              l’abattement qui restera disponible pour cet enfant.
            </p>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <div>
              <label htmlFor="whatif-beneficiary" className="mb-1.5 block text-xs font-semibold text-paper-100">
                Enfant bénéficiaire
              </label>
              <select
                id="whatif-beneficiary"
                value={whatIfBeneficiary}
                onChange={(event) => setWhatIfBeneficiary(event.target.value)}
                className="lf-input min-h-11 px-3 py-2 text-sm"
              >
                {timeline.beneficiaries.map((lane) => (
                  <option key={lane.beneficiaryName} value={lane.beneficiaryName}>
                    {lane.beneficiaryName} — {fmtEUR(lane.availableNow)} disponible
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="whatif-amount" className="mb-1.5 block text-xs font-semibold text-paper-100">
                Montant donné aujourd’hui (€)
              </label>
              <input
                id="whatif-amount"
                type="number"
                min={0}
                max={10_000_000}
                step={1}
                inputMode="numeric"
                value={whatIfAmount}
                onChange={(event) => {
                  const parsed = event.target.value === '' ? 0 : Number(event.target.value)
                  if (!Number.isFinite(parsed)) return
                  setWhatIfAmount(Math.min(10_000_000, Math.max(0, Math.round(parsed))))
                }}
                className="lf-input min-h-11 px-3 py-2 text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <label htmlFor="whatif-range" className="text-xs font-semibold text-paper-100">
                  Curseur du montant
                </label>
                <output htmlFor="whatif-range" className="font-serif text-2xl font-semibold text-gold-200">
                  {fmtEUR(whatIfAmount)}
                </output>
              </div>
              <input
                id="whatif-range"
                type="range"
                min={0}
                max={rangeMax}
                step={5_000}
                value={Math.min(whatIfAmount, rangeMax)}
                onChange={(event) => setWhatIfAmount(Number(event.target.value))}
                className="mt-2 h-2 w-full cursor-pointer accent-gold-400"
                aria-valuetext={`${fmtEUR(whatIfAmount)} à ${whatIfBeneficiary}`}
              />
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-paper-100/65">
                <span>0 €</span>
                <span>{fmtEUR(rangeMax)}</span>
              </div>
              {selectedLane && (
                <button
                  type="button"
                  onClick={() => setWhatIfAmount(selectedLane.availableNow)}
                  className="lf-btn lf-btn-outline-light mt-3 min-h-11 px-4 text-xs"
                >
                  Utiliser l’abattement disponible ({fmtEUR(selectedLane.availableNow)})
                </button>
              )}
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-navy-200/30 bg-paper-50 p-5 text-navy-950">
            {whatIf.unsupportedReason ? (
              <p className="text-sm leading-relaxed text-seal-700" role="alert">
                {whatIf.unsupportedReason}
              </p>
            ) : (
              <>
                <p className="font-serif text-xl font-semibold tracking-[-0.01em] text-navy-950" role="status" aria-live="polite">
                  {whatIf.montant === 0
                    ? 'Choisissez un montant pour lancer la simulation.'
                    : whatIf.droits > 0
                      ? `${fmtEUR(whatIf.droits)} de droits estimés immédiatement.`
                      : 'Aucun droit de donation estimé sur cette simulation.'}
                </p>
                {whatIf.montant > 0 && (
                  <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-navy-600">Abattement disponible avant ce don</dt>
                      <dd className="mt-0.5 font-semibold text-navy-950">{fmtEUR(whatIf.availableBefore)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-navy-600">Abattement restant après ce don</dt>
                      <dd className="mt-0.5 font-semibold text-navy-950">{fmtEUR(whatIf.availableAfter)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-navy-600">Droits de donation estimés</dt>
                      <dd className="mt-0.5 font-semibold text-navy-950">{fmtEUR(whatIf.droits)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-navy-600">Ce don sort du rappel de {DONATION_RECALL_YEARS} ans le</dt>
                      <dd className="mt-0.5 font-semibold text-navy-950">{formatDateFR(whatIf.newGiftReleaseDate)}</dd>
                    </div>
                    {whatIf.nextReleaseDate && (
                      <div>
                        <dt className="text-xs text-navy-600">Prochaine tranche restituée</dt>
                        <dd className="mt-0.5 font-semibold text-navy-950">
                          {fmtEUR(whatIf.nextReleaseAmount)} le {formatDateFR(whatIf.nextReleaseDate)}
                        </dd>
                      </div>
                    )}
                    {whatIf.nextFullAllowanceDate && (
                      <div>
                        <dt className="text-xs text-navy-600">Abattement intégralement reconstitué le</dt>
                        <dd className="mt-0.5 font-semibold text-navy-950">{formatDateFR(whatIf.nextFullAllowanceDate)}</dd>
                      </div>
                    )}
                  </dl>
                )}
                <p className="mt-4 border-t border-navy-100 pt-3 text-xs leading-relaxed text-navy-600">
                  Estimation indicative calculée à partir des dons ordinaires saisis, hors 790 G, 790 A bis
                  et autres dispositifs. Les droits éventuels sont recalculés par le moteur sur les dons
                  encore rappelés. Ce résultat ne constitue pas un conseil fiscal.
                </p>
              </>
            )}
          </div>
        </section>
      )}

      {/* Add / edit gift */}
      {canEditFamily ? (
        <section id="frise-gift-form" className="rounded-2xl border border-navy-200/50 bg-white p-6 shadow-sm sm:p-8 lf-no-print" aria-labelledby="frise-form-heading">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 id="frise-form-heading" className="font-serif text-2xl font-semibold tracking-[-0.02em] text-navy-950">
                {editingId ? 'Modifier un don' : 'Ajouter un don passé'}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-navy-600">
                Saisissez les dons manuels ordinaires consentis à un enfant. Les dons sous 790 G ou 790 A bis
                ont des plafonds distincts et ne sont pas suivis ici.
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="lf-btn lf-btn-outline-ink min-h-11 px-3 text-xs"
              >
                Annuler la modification
              </button>
            )}
          </div>

          <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="frise-gift-beneficiary" className="mb-1.5 block text-xs font-semibold text-navy-700">
                  Bénéficiaire (enfant) *
                </label>
                <input
                  id="frise-gift-beneficiary"
                  type="text"
                  list="frise-beneficiary-suggestions"
                  required
                  value={form.beneficiaryName}
                  onChange={(event) => setForm({ ...form, beneficiaryName: event.target.value })}
                  className="lf-input min-h-11 px-3 py-2 text-sm"
                  placeholder="Ex. Claire"
                  aria-describedby="frise-gift-beneficiary-help"
                />
                <datalist id="frise-beneficiary-suggestions">
                  {childSuggestions.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
                <p id="frise-gift-beneficiary-help" className="mt-1 text-xs text-navy-600">
                  Utilisez le prénom ou le nom tel qu’il apparaît dans la structure familiale pour regrouper la frise.
                </p>
              </div>

              <div>
                <label htmlFor="frise-gift-date" className="mb-1.5 block text-xs font-semibold text-navy-700">
                  Date du don *
                </label>
                <input
                  id="frise-gift-date"
                  type="date"
                  required
                  max={today}
                  value={form.giftDate}
                  onChange={(event) => setForm({ ...form, giftDate: event.target.value })}
                  className="lf-input min-h-11 px-3 py-2 text-sm"
                  aria-describedby="frise-gift-date-help"
                />
                <p id="frise-gift-date-help" className="mt-1 text-xs text-navy-600">
                  Date de l’acte ou du don manuel. La tranche sortira du rappel {DONATION_RECALL_YEARS} ans plus tard.
                </p>
              </div>

              <div>
                <label htmlFor="frise-gift-montant" className="mb-1.5 block text-xs font-semibold text-navy-700">
                  Montant du don (€) *
                </label>
                <input
                  id="frise-gift-montant"
                  type="number"
                  min={1}
                  max={100_000_000}
                  step={1}
                  inputMode="numeric"
                  required
                  value={form.montant}
                  onChange={(event) => setForm({ ...form, montant: event.target.value })}
                  className="lf-input min-h-11 px-3 py-2 text-sm"
                  placeholder="Ex. 40000"
                />
              </div>

              <div>
                <label htmlFor="frise-gift-droits" className="mb-1.5 block text-xs font-semibold text-navy-700">
                  Droits payés lors de ce don (€)
                </label>
                <input
                  id="frise-gift-droits"
                  type="number"
                  min={0}
                  max={100_000_000}
                  step={1}
                  inputMode="numeric"
                  value={form.droitsPayes}
                  onChange={(event) => setForm({ ...form, droitsPayes: event.target.value })}
                  className="lf-input min-h-11 px-3 py-2 text-sm"
                  aria-describedby="frise-gift-droits-help"
                />
                <p id="frise-gift-droits-help" className="mt-1 text-xs text-navy-600">
                  0 si aucun droit n’a été payé. Ces droits sont déduits du calcul lors d’une nouvelle donation.
                </p>
              </div>
            </div>

            {formError && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
                {formError}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={saving}
                className="lf-btn lf-btn-ink min-h-11 px-5 text-sm disabled:cursor-wait disabled:opacity-70"
              >
                {saving
                  ? <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  : <Plus size={16} aria-hidden="true" />}
                {saving ? 'Enregistrement…' : editingId ? 'Enregistrer les modifications' : 'Ajouter à la frise'}
              </button>
            </div>
          </form>
        </section>
      ) : (
        <div className="rounded-xl border border-navy-200 bg-navy-50 px-4 py-3 text-sm text-navy-800" role="status">
          Accès lecture seule : seuls le propriétaire et les éditeurs de la famille peuvent ajouter ou modifier les dons de la frise.
        </div>
      )}

      {/* Registered gifts */}
      {sortedGifts.length > 0 && (
        <section aria-labelledby="frise-gifts-heading">
          <div className="mb-3">
            <h2 id="frise-gifts-heading" className="font-serif text-2xl font-semibold tracking-[-0.02em] text-navy-950">
              Dons enregistrés
            </h2>
            <p className="mt-1 text-sm text-navy-600">
              {sortedGifts.length} don{sortedGifts.length > 1 ? 's' : ''} ordinaire{sortedGifts.length > 1 ? 's' : ''} déclaré{sortedGifts.length > 1 ? 's' : ''}
            </p>
          </div>

          <ul className="space-y-2">
            {sortedGifts.map((gift) => (
              <li key={gift.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-200/50 bg-white px-4 py-3 shadow-sm">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-navy-950">
                    {gift.beneficiaryName}
                    <span className="ml-2 font-normal text-navy-600">{formatDateShort(gift.giftDate)}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-navy-600">
                    {fmtEUR(gift.montant)} donné · {fmtEUR(gift.droitsPayes)} de droits payés ·
                    sort du rappel le {formatDateShort(addYearsIso(gift.giftDate, DONATION_RECALL_YEARS))}
                  </p>
                </div>
                {canEditFamily && (
                  <div className="flex items-center gap-1 lf-no-print">
                    <button
                      type="button"
                      onClick={() => startEdit(gift)}
                      aria-label={`Modifier le don de ${gift.beneficiaryName} du ${formatDateShort(gift.giftDate)}`}
                      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-navy-600 transition-colors hover:bg-paper-100 hover:text-navy-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
                    >
                      <Edit2 size={14} aria-hidden="true" />
                      Modifier
                    </button>
                    <ConfirmDeleteAction
                      itemName={`le don de ${gift.beneficiaryName}`}
                      description={`Ce don de ${fmtEUR(gift.montant)} daté du ${formatDateFR(gift.giftDate)} sera retiré de la frise.`}
                      onConfirm={() => handleDelete(gift)}
                      busy={deletingId === gift.id}
                      disabled={deletingId !== null && deletingId !== gift.id}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Method & disclaimer */}
      <section className="rounded-2xl border border-navy-200/60 bg-paper-50 p-5 sm:p-6" aria-labelledby="frise-method-heading">
        <h2 id="frise-method-heading" className="flex items-center gap-2 font-serif text-lg font-semibold text-navy-950">
          <Info size={17} className="text-gold-700" aria-hidden="true" />
          Hypothèses et limites
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-navy-700">
          <li>
            L’abattement de {fmtEUR(timeline.allowancePerChild)} par enfant se renouvelle par tranches de
            {` ${DONATION_RECALL_YEARS} ans `}pour les donations ordinaires (article 779 du CGI). Un don
            sort du rappel à la date anniversaire de ses {DONATION_RECALL_YEARS} ans.
          </li>
          <li>
            Les donations sous les régimes 790 G et 790 A bis ont des plafonds et des conditions propres :
            elles ne consomment pas cet abattement ordinaire et ne sont pas suivies dans cette frise.
          </li>
          <li>
            Les droits affichés sont une estimation calculée sur les dons actuellement rappelés, sans tenir
            compte des autres abattements, réductions ou situations particulières.
          </li>
          <li>
            Cette frise est un outil de préparation. Elle ne constitue pas un conseil juridique, fiscal ou
            financier personnalisé : validez toute donation avec un notaire.
          </li>
        </ul>
      </section>
    </div>
  )
}

function BeneficiaryCard({ lane, asOf }: { lane: BeneficiaryTimeline; asOf: string }) {
  const hasActive = lane.activeSlices.length > 0
  return (
    <article className="flex flex-col rounded-2xl border border-navy-200/50 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-serif text-2xl font-semibold tracking-[-0.02em] text-navy-950">{lane.beneficiaryName}</h3>
        <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${
          hasActive
            ? 'border-gold-300 bg-gold-50 text-gold-800'
            : 'border-emerald-200 bg-emerald-50 text-emerald-800'
        }`}>
          {hasActive ? `${fmtPct(lane.usedPercent)} utilisé` : 'Abattement complet'}
        </span>
      </div>

      <div className="mt-4">
        <p className="font-serif text-4xl font-semibold leading-none tracking-[-0.03em] text-navy-950">
          {fmtEUR(lane.availableNow)}
        </p>
        <p className="mt-1 text-sm text-navy-600">
          disponible aujourd’hui sur {fmtEUR(lane.allowance)} · {fmtEUR(lane.usedAmount)} encore rappelé{lane.usedAmount > 0 ? '' : ' (aucun)'}
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-navy-100" aria-hidden="true">
          <div className="h-full rounded-full bg-gold-500" style={{ width: `${lane.usedPercent}%` }} />
        </div>
      </div>

      {hasActive ? (
        <>
          <div className="relative mt-5 h-14 rounded-lg border border-navy-100 bg-paper-50" aria-hidden="true">
            <div className="absolute inset-x-3 top-5 h-px bg-navy-200" />
            <div className="absolute inset-x-3 top-5 h-0">
              {lane.activeSlices.map((slice) => (
                <span
                  key={slice.id}
                  className="absolute top-0 block h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-paper-50 bg-gold-500 shadow-sm"
                  style={{ left: `${releasePositionPercent(slice.releaseDate, asOf)}%` }}
                />
              ))}
            </div>
            <div className="absolute inset-x-3 bottom-2 flex justify-between text-[10px] text-navy-500">
              <span>Aujourd’hui</span>
              <span>+5 ans</span>
              <span>+10 ans</span>
              <span>+{DONATION_RECALL_YEARS} ans</span>
            </div>
          </div>

          <div className="mt-4 flex-1">
            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-navy-600">
              Dons encore rappelés ({lane.activeSlices.length})
            </h4>
            <ul className="mt-2 space-y-2">
              {lane.activeSlices.map((slice) => (
                <li key={slice.id} className="rounded-lg border border-navy-100 bg-paper-50 px-3 py-2 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <span className="font-semibold text-navy-900">
                      {fmtEUR(slice.montant)}
                      <span className="ml-1.5 font-normal text-navy-600">donné le {formatDateShort(slice.giftDate)}</span>
                    </span>
                    <span className="text-xs text-navy-600">
                      Se libère le {formatDateShort(slice.releaseDate)} · {formatDurationUntil(slice.releaseDate, asOf)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            {lane.nextReleaseDate && (
              <div className="mt-4 rounded-xl border border-gold-300/70 bg-gold-50 px-3 py-2.5 text-sm text-navy-900">
                <p>
                  <span className="font-semibold">Prochaine libération :</span>{' '}
                  {fmtEUR(lane.nextReleaseAmount)} le {formatDateFR(lane.nextReleaseDate)}
                </p>
                <p className="mt-1 text-xs text-navy-600">
                  {formatDurationUntil(lane.nextReleaseDate, asOf)}
                  {lane.nextFullAllowanceDate && (
                    <> · abattement intégralement reconstitué le {formatDateFR(lane.nextFullAllowanceDate)}</>
                  )}
                </p>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="mt-4 flex-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm text-emerald-900">
          Aucun don ordinaire dans la fenêtre de rappel de {DONATION_RECALL_YEARS} ans : l’abattement est
          intégralement disponible.
        </div>
      )}

      {lane.releasedSlices.length > 0 && (
        <details className="mt-4 text-xs text-navy-600">
          <summary className="cursor-pointer rounded py-1 font-semibold text-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700">
            Dons sortis du rappel de {DONATION_RECALL_YEARS} ans ({lane.releasedSlices.length})
          </summary>
          <ul className="mt-2 space-y-1.5">
            {lane.releasedSlices.map((slice) => (
              <li key={slice.id} className="rounded-lg border border-navy-100 bg-paper-50 px-3 py-2">
                {fmtEUR(slice.montant)} donné le {formatDateShort(slice.giftDate)} · sorti du rappel le {formatDateShort(slice.releaseDate)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  )
}
