// Descrizioni tradotte: cosa va (ri)generato, la richiesta al modello, la lettura della risposta.

/** Una voce della cache: l'originale, la traduzione, la categoria, e quante risposte illeggibili di fila ha avuto. */
export type Voce = { src: string; tr?: string; cat?: string; fallite?: number }
export type Cache = Record<string, Voce>
export type DaTradurre = { id: string; src: string }

/** Dopo tante risposte illeggibili di fila la voce si ferma finché l'originale non cambia. */
export const MAX_FALLITE = 3

const NOME_LINGUA: Record<string, string> = { it: 'Italian', en: 'English' }

/** Voci senza traduzione o categoria valida, o con l'originale cambiato; si saltano quelle vuote e quelle ferme per troppi fallimenti. */
export function daTradurre(voci: DaTradurre[], cache: Cache, categorie: readonly string[]): DaTradurre[] {
  const visti = new Set<string>()
  return voci.filter(v => {
    if (!v.src.trim() || visti.has(v.id)) return false
    visti.add(v.id)
    const c = cache[v.id]
    // Una categoria non più in elenco (elenco cambiato) si richiede.
    return !(c?.src === v.src && ((c.tr && c.cat && categorie.includes(c.cat)) || (c.fallite ?? 0) >= MAX_FALLITE))
  })
}

/** Categoria da mostrare: solo se nata dall'originale di adesso e ancora nell'elenco della lingua. */
export function categoria(cache: Cache, id: string, src: string | undefined, elenco: readonly string[]): string | undefined {
  const v = cache[id]
  return v && v.src === src && v.cat && elenco.includes(v.cat) ? v.cat : undefined
}

/** Traduzione da mostrare: solo se nata dall'originale di adesso. */
export function tradotta(cache: Cache, id: string, src: string): string | undefined {
  const v = cache[id]
  return v && v.src === src && v.tr ? v.tr : undefined
}

/** Un fallimento in più per le voci chieste e non tornate; un originale cambiato riparte da 1. */
export function segnaFallite(cache: Cache, voci: DaTradurre[]): Cache {
  const out: Cache = {}
  for (const v of voci) {
    const c = cache[v.id]
    const stesso = c?.src === v.src
    // Una traduzione già fatta resta anche se manca ancora la categoria.
    out[v.id] = { src: v.src, ...(stesso && c.tr ? { tr: c.tr } : {}), fallite: (stesso ? c.fallite ?? 0 : 0) + 1 }
  }
  return out
}

export function richiesta(lingua: string, voci: DaTradurre[], categorie: readonly string[]): string {
  const elenco = Object.fromEntries(voci.map(v => [v.id, v.src.slice(0, 600)]))
  return [
    `Rewrite each tool description below as ONE short line in ${NOME_LINGUA[lingua] ?? lingua}, at most 90 characters,`,
    'saying what the tool is for. Keep product names, commands and technical terms as they are.',
    `Also pick the ONE category that fits the tool best, written exactly as in this list: ${JSON.stringify(categorie)}.`,
    'Reply with JSON only: an object with the same keys, each mapped to [line, category].',
    '',
    JSON.stringify(elenco),
  ].join('\n')
}

/** Righe tradotte e categorie dalla risposta del modello, solo per gli id chiesti; categoria fuori elenco → l'ultima; risposta illeggibile → {}. */
export function leggiRisposta(testo: string, voci: DaTradurre[], categorie: readonly string[]): Cache {
  const inizio = testo.indexOf('{')
  const fine = testo.lastIndexOf('}')
  if (inizio < 0 || fine <= inizio) return {}
  let dati: Record<string, unknown>
  try {
    dati = JSON.parse(testo.slice(inizio, fine + 1))
  } catch {
    return {}
  }
  const out: Cache = {}
  for (const v of voci) {
    const coppia = dati[v.id]
    if (!Array.isArray(coppia)) continue
    const [tr, cat] = coppia
    if (typeof tr !== 'string' || !tr.trim()) continue
    const scelta = typeof cat === 'string' ? categorie.find(c => c.toLowerCase() === cat.trim().toLowerCase()) : undefined
    out[v.id] = { src: v.src, tr: tr.trim().split('\n')[0] ?? '', cat: scelta ?? categorie[categorie.length - 1] }
  }
  return out
}

/** Cache letta da disco: un file rotto vale come vuoto (si rigenera). */
export function leggiCache(testo: string | undefined): Cache {
  if (!testo) return {}
  try {
    const c = JSON.parse(testo)
    return c && typeof c === 'object' && !Array.isArray(c) ? c : {}
  } catch {
    return {}
  }
}

export function aBlocchi<T>(lista: T[], n: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < lista.length; i += n) out.push(lista.slice(i, i + n))
  return out
}
