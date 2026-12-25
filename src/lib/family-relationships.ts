export const FAMILY_RELATIONSHIPS = [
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
] as const

const familyRelationshipValues = new Set<string>(FAMILY_RELATIONSHIPS.map(({ value }) => value))

export function isFamilyRelationship(value: unknown): value is (typeof FAMILY_RELATIONSHIPS)[number]['value'] {
  return typeof value === 'string' && familyRelationshipValues.has(value)
}
