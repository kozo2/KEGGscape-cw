/** `path:eco00020`, `ECO00020` -> `eco00020`; undefined if it is no pathway ID. */
export function normalizePathwayId(text: string): string | undefined {
  const id = text.trim().toLowerCase().replace(/^path:/, '')
  return /^[a-z]{2,4}\d{5}$/.test(id) ? id : undefined
}

/** KEGG draws `map` pathways only as images; the `ko` version has the KGML. */
export const withKgml = (id: string): string => id.replace(/^map/, 'ko')

export const kgmlUrl = (id: string): string =>
  `https://rest.kegg.jp/get/${encodeURIComponent(id)}/kgml`
