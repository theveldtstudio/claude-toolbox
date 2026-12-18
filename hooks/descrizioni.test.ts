import { expect, test } from 'claude-code/testing'
import { aBlocchi, categoria, daTradurre, leggiCache, leggiRisposta, richiesta, segnaFallite, tradotta } from './descrizioni'

const CAT = ['Dati', 'Design', 'Altro']

test('si rigenera solo ciò che è nuovo, cambiato o senza categoria', async () => {
  const cache = { 'skill:a': { src: 'Does A', tr: 'Fa A', cat: 'Dati' }, 'skill:b': { src: 'Old B', tr: 'Vecchia B', cat: 'Dati' },
    'skill:e': { src: 'Does E', tr: 'Fa E' } }
  const voci = [
    { id: 'skill:a', src: 'Does A' },
    { id: 'skill:b', src: 'New B' },
    { id: 'skill:c', src: 'Does C' },
    { id: 'skill:d', src: '  ' },
    { id: 'skill:c', src: 'Does C' },
    { id: 'skill:e', src: 'Does E' },
  ]
  expect(daTradurre(voci, cache, CAT).map(v => v.id)).toEqual(['skill:b', 'skill:c', 'skill:e'])
  // Elenco delle categorie cambiato: anche skill:a va richiesta.
  expect(daTradurre(voci, cache, ['Design', 'Altro']).map(v => v.id)).toEqual(['skill:a', 'skill:b', 'skill:c', 'skill:e'])
  expect(tradotta(cache, 'skill:a', 'Does A')).toBe('Fa A')
  expect(tradotta(cache, 'skill:b', 'New B')).toBe(undefined)
  expect(categoria(cache, 'skill:a', 'Does A', CAT)).toBe('Dati')
  expect(categoria(cache, 'skill:a', 'Does A', ['Data'])).toBe(undefined) // altra lingua
  expect(categoria(cache, 'skill:b', 'New B', CAT)).toBe(undefined)
  // Un fallimento non cancella la traduzione già fatta.
  expect(segnaFallite(cache, [{ id: 'skill:e', src: 'Does E' }])).toEqual({ 'skill:e': { src: 'Does E', tr: 'Fa E', fallite: 1 } })
})

test('risposta del modello: JSON anche dentro testo, solo gli id chiesti, categoria fuori elenco → l\'ultima', async () => {
  const voci = [{ id: 'x', src: 'X' }, { id: 'y', src: 'Y' }, { id: 'w', src: 'W' }]
  const r = leggiRisposta('Ecco:\n```json\n{"x": ["Fa X\\nseconda riga", "design"], "z": ["estraneo", "Dati"], "y": 3, "w": ["Fa W", "Cucina"]}\n```', voci, CAT)
  expect(r).toEqual({ x: { src: 'X', tr: 'Fa X', cat: 'Design' }, w: { src: 'W', tr: 'Fa W', cat: 'Altro' } })
  expect(leggiRisposta('{"x": "solo testo"}', voci, CAT)).toEqual({})
  expect(leggiRisposta('niente json', voci, CAT)).toEqual({})
  expect(leggiRisposta('{rotto}', voci, CAT)).toEqual({})
})

test('richiesta, cache rotta e blocchi', async () => {
  expect(richiesta('it', [{ id: 'x', src: 'Does X' }], CAT)).toContain('Italian')
  expect(richiesta('it', [{ id: 'x', src: 'Does X' }], CAT)).toContain('{"x":"Does X"}')
  expect(richiesta('it', [{ id: 'x', src: 'Does X' }], CAT)).toContain('["Dati","Design","Altro"]')
  expect(leggiCache('{rotto')).toEqual({})
  expect(leggiCache('[1]')).toEqual({})
  expect(aBlocchi([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
})

test('tre risposte illeggibili di fila fermano la voce finché l\'originale non cambia', async () => {
  const v = [{ id: 'x', src: 'X' }]
  let cache = {}
  for (let i = 0; i < 3; i++) {
    expect(daTradurre(v, cache, CAT).length).toBe(1)
    cache = { ...cache, ...segnaFallite(cache, v) }
  }
  expect(cache).toEqual({ x: { src: 'X', fallite: 3 } })
  expect(daTradurre(v, cache, CAT)).toEqual([])
  expect(tradotta(cache, 'x', 'X')).toBe(undefined)
  expect(daTradurre([{ id: 'x', src: 'X nuova' }], cache, CAT).length).toBe(1)
  expect(segnaFallite(cache, [{ id: 'x', src: 'X nuova' }])).toEqual({ x: { src: 'X nuova', fallite: 1 } })
})
