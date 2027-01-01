/**
 * PDF export for the notary appointment brief.
 * Mirrors the on-screen « Fiche de rendez-vous ».
 */

import { fmtEUR } from './tax-engine'
import { READINESS_STATUS_LABELS, type NotaryBrief } from './notary-appointment'

const INK: [number, number, number] = [10, 28, 22]
const TEXT: [number, number, number] = [19, 41, 34]
const MUTED: [number, number, number] = [86, 111, 100]
const GOLD: [number, number, number] = [207, 164, 80]
const CREAM: [number, number, number] = [251, 248, 241]
const WARNING: [number, number, number] = [150, 57, 36]

function formatGeneratedDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${iso.slice(0, 10)}T00:00:00.000Z`))
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'famille'
}

function toPdfText(value: string): string {
  return value
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/[−–]/g, '-')
}

function formatPdfCurrency(value: number): string {
  return toPdfText(fmtEUR(value))
}

export function buildNotaryBriefPdf(
  JsPDF: typeof import('jspdf').jsPDF,
  brief: NotaryBrief,
): void {
  const doc = new JsPDF('p', 'mm', 'a4')
  const pageWidth = 210
  const pageHeight = 297
  const margin = 18
  const contentWidth = pageWidth - 2 * margin
  let y = 54

  doc.setFillColor(INK[0], INK[1], INK[2])
  doc.rect(0, 0, pageWidth, 46, 'F')
  doc.setTextColor(GOLD[0], GOLD[1], GOLD[2])
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text('RENDEZ-VOUS NOTAIRE', margin, 14)
  doc.setTextColor(CREAM[0], CREAM[1], CREAM[2])
  doc.setFont('times', 'bold')
  doc.setFontSize(24)
  doc.text('Fiche de préparation', margin, 26)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(brief.familyName, margin, 35)
  const generated = formatGeneratedDate(brief.generatedAt)
  doc.setFontSize(8.5)
  doc.setTextColor(200, 200, 190)
  doc.text(`Édité le ${generated} · Document préparatoire`, margin, 41)

  const addPage = () => {
    doc.addPage()
    y = 22
  }

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 22) addPage()
  }

  const writeParagraph = (
    text: string,
    size = 10,
    style: 'normal' | 'bold' | 'italic' = 'normal',
    color: [number, number, number] = TEXT,
    indent = 0,
  ) => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    doc.setTextColor(color[0], color[1], color[2])
    const lines = doc.splitTextToSize(toPdfText(text), contentWidth - indent) as string[]
    for (const line of lines) {
      ensureSpace(6)
      doc.text(line, margin + indent, y)
      y += size >= 11 ? 6 : 5.2
    }
  }

  const writeMultiline = (
    text: string,
    size = 9.5,
    style: 'normal' | 'bold' | 'italic' = 'normal',
    color: [number, number, number] = TEXT,
    indent = 0,
  ) => {
    for (const rawLine of text.replace(/\r\n/g, '\n').split('\n')) {
      if (!rawLine.trim()) {
        y += 2
        continue
      }
      writeParagraph(rawLine.trim(), size, style, color, indent)
    }
  }

  const writeSectionTitle = (title: string) => {
    ensureSpace(16)
    y += 4
    doc.setFont('times', 'bold')
    doc.setFontSize(14)
    doc.setTextColor(TEXT[0], TEXT[1], TEXT[2])
    doc.text(title, margin, y)
    y += 8
  }

  // ── Rendez-vous ──
  writeSectionTitle('Le rendez-vous')
  const dateLine = brief.dateLabel
    ? `${brief.dateLabel}${brief.timeLabel ? ` à ${brief.timeLabel}` : ''}`
    : brief.timeLabel
      ? `${brief.timeLabel} (date à compléter)`
      : 'Date et heure à compléter'
  writeParagraph(`Date : ${dateLine}`, 10)
  if (brief.notaryName) writeParagraph(`Notaire : ${brief.notaryName}`, 10)
  if (brief.place) writeParagraph(`Lieu / étude : ${brief.place}`, 10)
  if (brief.participants) writeParagraph(`Participants : ${brief.participants}`, 10)
  writeParagraph(`Objectif : ${brief.goalLabel}`, 10, 'bold')

  // ── Points de vigilance ──
  writeSectionTitle('Points de vigilance')
  const watchItems = brief.readiness.filter(item => item.status !== 'ready')
  if (watchItems.length === 0) {
    writeParagraph('Les éléments suivis dans l’application sont renseignés.', 9.5, 'italic', MUTED)
  } else {
    for (const item of watchItems) {
      writeParagraph(`• ${item.label} — ${READINESS_STATUS_LABELS[item.status]} : ${item.detail}`, 9.5, 'normal', TEXT)
    }
  }

  // ── Famille ──
  writeSectionTitle('Famille')
  writeParagraph(`Personne de référence : ${brief.familyReference}`, 10)
  if (brief.familyMembers.length === 0) {
    writeParagraph('Aucune personne enregistrée dans l’arbre familial.', 9.5, 'italic', MUTED)
  } else {
    for (const member of brief.familyMembers) {
      writeParagraph(`• ${member.name} — ${member.relationshipLabel}`, 9.5)
    }
  }

  // ── Patrimoine ──
  writeSectionTitle('Patrimoine')
  writeParagraph(
    `Patrimoine net : ${formatPdfCurrency(brief.patrimoine.total)} (actif ${formatPdfCurrency(brief.patrimoine.totalActif)} − passif ${formatPdfCurrency(brief.patrimoine.totalPassif)}).`,
    10,
    'bold',
  )
  if (brief.patrimoine.assets.length === 0) {
    writeParagraph('Aucun bien inventorié.', 9.5, 'italic', MUTED)
  } else {
    for (const asset of brief.patrimoine.assets) {
      const value = asset.isDebt ? `− ${formatPdfCurrency(asset.value)}` : formatPdfCurrency(asset.value)
      writeParagraph(`• ${asset.categoryLabel} — ${asset.name} : ${value}`, 9.5)
    }
  }

  // ── Questions ──
  writeSectionTitle('Questions à poser')
  if (brief.questions.length === 0) {
    writeParagraph('Aucune question sélectionnée.', 9.5, 'italic', MUTED)
  } else {
    brief.questions.forEach((question, index) => {
      writeParagraph(`${index + 1}. ${question.text}`, 10)
      if (question.asked) {
        writeParagraph('Question posée pendant le rendez-vous.', 8.5, 'italic', MUTED, 4)
      }
      if (question.notes) {
        writeParagraph('Réponse / notes :', 8.5, 'bold', MUTED, 4)
        writeMultiline(question.notes, 9, 'normal', TEXT, 4)
      }
      y += 2
    })
  }

  // ── Documents ──
  writeSectionTitle('Documents à apporter')
  if (brief.documents.length === 0) {
    writeParagraph('Aucun document sélectionné dans l’application.', 9.5, 'italic', MUTED)
  } else {
    for (const document of brief.documents) {
      writeParagraph(`• ${document.name} (${document.categoryLabel}) — ${document.statusLabel}`, 9.5)
    }
    if (brief.stats.pendingDocumentCount > 0) {
      y += 1
      writeParagraph(
        `${brief.stats.pendingDocumentCount} pièce${brief.stats.pendingDocumentCount === 1 ? '' : 's'} rest${brief.stats.pendingDocumentCount === 1 ? 'e' : 'ent'} à réunir ou à demander.`,
        9,
        'italic',
        WARNING,
      )
    }
  }
  writeParagraph(
    'Dans tous les cas : pièce d’identité, livret de famille et contrat de mariage ou PACS.',
    8.5,
    'italic',
    MUTED,
  )

  // ── Décisions et suites ──
  writeSectionTitle('Décisions et prochaines étapes')
  if (!brief.decisions && !brief.nextSteps && !brief.nextAppointmentLabel) {
    writeParagraph('À compléter pendant ou après le rendez-vous.', 9.5, 'italic', MUTED)
  } else {
    if (brief.decisions) {
      writeParagraph('Décisions et points validés :', 9.5, 'bold')
      writeMultiline(brief.decisions, 9.5, 'normal', TEXT, 4)
    }
    if (brief.nextSteps) {
      y += 1
      writeParagraph('Prochaines étapes :', 9.5, 'bold')
      writeMultiline(brief.nextSteps, 9.5, 'normal', TEXT, 4)
    }
    if (brief.nextAppointmentLabel) {
      y += 1
      writeParagraph(`Prochain rendez-vous : ${brief.nextAppointmentLabel}`, 9.5, 'normal', TEXT)
    }
  }

  y += 6
  ensureSpace(18)
  writeParagraph(brief.disclaimer, 8.5, 'italic', MUTED)

  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2])
    doc.text('Fiche de rendez-vous — document préparatoire, ne constitue pas un conseil juridique.', margin, pageHeight - 12)
    doc.text(`${page} / ${pageCount}`, pageWidth - margin, pageHeight - 12, { align: 'right' })
  }

  doc.save(`fiche-rendez-vous-${slugify(brief.familyName)}-${brief.generatedAt.slice(0, 10)}.pdf`)
}
