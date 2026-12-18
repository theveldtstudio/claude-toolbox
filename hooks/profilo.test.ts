import { expect, test } from 'claude-code/testing'
import { cambiatiMolto, daRifareProfilo, estraiUso, leggiProfilo, leggiProfiloAuto, profiloAutoSpento, progettiRecenti, richiestaProfilo, unisci } from './profilo'

test('profilo: sezioni, elenchi, virgole, commenti', async () => {
  const p = leggiProfilo([
    '# Il mio profilo',
    '<!-- esempio: contabilità -->',
    '## Di cosa mi occupo',
    'contabilità, fatture',
    '- magazzino',
    '## Strumenti e file che uso',
    '* fogli di calcolo, Notion',
    '## Non mi interessa',
    'social media',
  ].join('\n'))
  expect(p).toEqual({ lavoro: ['contabilità', 'fatture', 'magazzino'], strumenti: ['fogli di calcolo', 'Notion'], evita: ['social media'] })
  expect(leggiProfilo(undefined)).toBe(null)
  expect(leggiProfilo('## Lavoro\n<!-- da compilare -->\n')).toBe(null)
})

test('profilo automatico spento solo da una riga fuori dai commenti', async () => {
  expect(profiloAutoSpento('<!-- automatico: no -->\n## Lavoro\nfatture')).toBe(false)
  expect(profiloAutoSpento(undefined)).toBe(false)
  expect(profiloAutoSpento('## Non mi interessa\nautomatico: no\nsocial')).toBe(true)
  expect(profiloAutoSpento('Automatic: OFF')).toBe(true)
  expect(leggiProfilo('## Non mi interessa\nautomatico: no\nsocial')).toEqual({ lavoro: [], strumenti: [], evita: ['social'] })
})

test('uso: solo conteggi e cartelle dei progetti da ~/.claude.json', async () => {
  const u = estraiUso(JSON.stringify({
    oauthAccount: { email: 'segreto' },
    skillUsage: { a: { usageCount: 2 }, b: { usageCount: 9 }, zero: { usageCount: 0 } },
    pluginUsage: { 'x@m': { usageCount: 5 } },
    projects: { 'C:/Users/u/Desktop/Fatture': {}, 'C:/Users/u/.claude-mem/obs': {}, 'C:/Users/u/Vecchio': {} },
  }))
  expect(u).toEqual({ skill: [['b', 9], ['a', 2]], plugin: [['x@m', 5]], progetti: ['C:/Users/u/Desktop/Fatture', 'C:/Users/u/.claude-mem/obs', 'C:/Users/u/Vecchio'] })
  expect(JSON.stringify(u)).not.toContain('segreto')
  expect(estraiUso('{rotto')).toEqual({ skill: [], plugin: [], progetti: [] })
  const cartelle = [
    { name: 'c--Users-u-Desktop-Fatture', mtimeMs: 2 }, { name: 'C--Users-u-Vecchio', mtimeMs: 1 }, { name: 'C--Users-u--claude-mem-obs', mtimeMs: 3 },
  ]
  expect(progettiRecenti(u.progetti, cartelle)).toEqual(['C:/Users/u/Desktop/Fatture', 'C:/Users/u/Vecchio'])
  const richiesta = richiestaProfilo('it', { installati: ['figma'], uso: u, progetti: [{ nome: 'fatture', file: ['a.csv'], claudeMd: 'Note' }] })
  expect(richiesta).toContain('b (9), a (2)')
  expect(richiesta).toContain('- fatture: files a.csv')
})

test('profilo automatico: risposta, quando rifarlo, unione col file', async () => {
  expect(leggiProfiloAuto('ok {"lavoro": ["fatture", 3, " lab "], "strumenti": []}')).toEqual({ lavoro: ['fatture', 'lab'], strumenti: [], evita: [] })
  expect(leggiProfiloAuto('{"lavoro": []}')).toBe(null)
  expect(leggiProfiloAuto('niente')).toBe(null)
  const nomi = ['a', 'b', 'c', 'd', 'e', 'f']
  const p = { lavoro: ['x'], strumenti: [], evita: [] }
  expect(daRifareProfilo({ ora: 0, nomi, profilo: p }, nomi, 6 * 86400_000)).toBe(false)
  expect(daRifareProfilo({ ora: 0, nomi, profilo: p }, nomi, 7 * 86400_000)).toBe(true)
  expect(daRifareProfilo({ ora: 0, nomi, profilo: p }, [...nomi, 'g', 'h'], 1)).toBe(false)
  expect(cambiatiMolto(nomi, ['a', 'z1', 'z2', 'z3'])).toBe(true)
  expect(daRifareProfilo({}, nomi, 1)).toBe(true)
  const auto = { lavoro: ['fatture', 'social media marketing'], strumenti: ['Notion'], evita: [] }
  expect(unisci(auto, { lavoro: ['magazzino', 'fatture'], strumenti: [], evita: ['social'] }))
    .toEqual({ lavoro: ['magazzino', 'fatture'], strumenti: ['Notion'], evita: ['social'] })
  expect(unisci(auto, null)).toEqual(auto)
  expect(unisci(null, null)).toBe(null)
})
