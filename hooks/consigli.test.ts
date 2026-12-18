import { expect, test } from 'claude-code/testing'
import { candidati, daAggiornare, leggiConsigli, leggiJson, richiesta } from './consigli'

const MERCATO = JSON.stringify({ plugins: [
  { name: 'sheets-pro', description: 'Advanced spreadsheet reports', category: 'productivity' },
  { name: 'figma', description: 'Design files' },
  { name: 'tiktok-ads', description: 'Social media ads' },
  { name: 'nascosto', description: 'x' },
  { name: 'bad name; rm', description: 'x' },
] })

test('candidati: senza installati, nascosti, "Non mi interessa" e nomi pericolosi', async () => {
  const c = candidati([{ nome: 'uff', testo: MERCATO }, { nome: 'rotto', testo: '{' }], new Set(['figma']), ['Social Media'], ['nascosto@uff'])
  expect(c.map(x => x.key)).toEqual(['sheets-pro@uff'])
  expect(richiesta('it', null, 'progetto', c)).toContain('sheets-pro@uff | productivity | Advanced spreadsheet')
  expect(richiesta('it', null, 'progetto', c)).toContain('Italian')
})

test('risposta: solo id della lista, niente doppioni, al massimo 8', async () => {
  const cands = Array.from({ length: 10 }, (_, i) => ({ key: `p${i}@m`, nome: `p${i}`, descr: `D${i}`, categoria: '' }))
  const risposta = '```json\n' + JSON.stringify([
    { id: 'inventato@m', perche: 'x' }, { id: 'p0@m', cosa: 'Fa zero', perche: 'Serve' }, { id: 'p0@m', perche: 'doppio' },
    ...cands.slice(1).map(c => ({ id: c.key, perche: 'ok' })),
  ]) + '\n```'
  const l = leggiConsigli(risposta, cands)
  expect(l?.length).toBe(8)
  expect(l?.[0]).toEqual({ key: 'p0@m', nome: 'p0', categoria: '', cosa: 'Fa zero', perche: 'Serve' })
  expect(l?.[1]?.cosa).toBe('D1') // senza "cosa" resta la descrizione originale
  expect(leggiConsigli('nessun json', cands)).toBe(null)
  expect(leggiConsigli('[]', cands)).toEqual([])
})

test('aggiornamento al massimo una volta al giorno, o se cambia il profilo', async () => {
  const ora = 1_000_000_000
  const cache = { '/p': { ora, firma: 'A', voci: [] } }
  expect(daAggiornare(cache, '/p', 'A', ora + 23 * 3600_000)).toBe(false)
  expect(daAggiornare(cache, '/p', 'A', ora + 24 * 3600_000)).toBe(true)
  expect(daAggiornare(cache, '/p', 'B', ora + 1)).toBe(true)
  expect(daAggiornare(cache, '/altro', 'A', ora)).toBe(true)
  expect(leggiJson('{rotto', [])).toEqual([])
  expect(leggiJson('{"a":1}', [])).toEqual([])
})
