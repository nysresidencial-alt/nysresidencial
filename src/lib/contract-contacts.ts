export interface AdditionalContact {
  name: string
  rut: string
  phone: string
  relation: string
}

export function normalizeAdditionalContacts(raw: unknown): AdditionalContact[] {
  if (!Array.isArray(raw)) return []

  const result: AdditionalContact[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const obj = item as Record<string, unknown>
    const name = typeof obj.name === 'string' ? obj.name.trim() : ''
    const rut = typeof obj.rut === 'string' ? obj.rut.trim() : ''
    const phone = typeof obj.phone === 'string' ? obj.phone.trim() : ''
    const relation = typeof obj.relation === 'string' ? obj.relation.trim() : ''
    if (!name && !rut && !phone && !relation) continue
    result.push({ name, rut, phone, relation })
  }
  return result
}
