import { describe, expect, it } from 'vitest'
import { parseSimulatorDraft, type SimulatorDraft } from '../../src/lib/simulator-draft.js'

const draft: SimulatorDraft = {
  version: 1,
  mode: 'donation',
  montantRaw: '250 000',
  hasConjoint: false,
  nbEnfants: 0,
  nbEnfantsHandicapes: 0,
  donationsAnterieuresEnfants: [],
  allChildrenCommon: false,
  conjointOption: 'pleine_propriete',
  conjointAge: 65,
  otherHeirs: [],
  donationType: 'petit_enfant',
  donationCount: 2,
  donationsAnterieuresParDonataire: [[
    { regime: 'ordinaire', date: '2021-01-01', montant: 10_000, droitsPayes: 0 },
  ], []],
  donataireHandicape: true,
  donataireAbattementHandicapDejaUtilise: 5_000,
  donFamilialEligible: true,
  donFamilialDejaUtilise: 3_000,
  donFamilialDonateurAge: 67,
  donFamilialAgePlusJeuneDonataire: 22,
  donFamilialMineursEmancipes: false,
  donFamilialDonateurSansDescendance: false,
  donA790BisEligible: true,
  dateDon: '2026-06-01',
  dateReferenceSuccession: '2026-06-01',
  donA790BisMontantAffecte: 25_000,
  donA790BisDejaUtiliseAvecDonateur: 2_500,
  donA790BisDejaUtilisePourDonataire: 2_500,
}

describe('simulator signup draft', () => {
  it('restores every donation setting and each beneficiary history from JSON', () => {
    expect(parseSimulatorDraft(JSON.stringify(draft))).toEqual(draft)
  })

  it('rejects malformed or outdated drafts without applying partial values', () => {
    expect(parseSimulatorDraft('{')).toBeNull()
    expect(parseSimulatorDraft(JSON.stringify({ ...draft, version: 2 }))).toBeNull()
    expect(parseSimulatorDraft(JSON.stringify({ ...draft, donationsAnterieuresParDonataire: [null] }))).toBeNull()
  })
})
