import { expect, test } from 'claude-code/testing'
import { TESTI, scegliLingua } from './i18n'

test('lingua: prima l\'impostazione, poi il sistema, poi inglese', async () => {
  expect(scegliLingua('italian', 'en-US')).toBe('it')
  expect(scegliLingua('Italiano', undefined)).toBe('it')
  expect(scegliLingua('it-IT', 'en-US')).toBe('it')
  expect(scegliLingua('english', 'it-IT')).toBe('en')
  expect(scegliLingua('japanese', 'it-IT')).toBe('en') // impostata ma non tradotta: inglese
  expect(scegliLingua(undefined, 'it-IT')).toBe('it')
  expect(scegliLingua('  ', 'it_IT.UTF-8')).toBe('it')
  expect(scegliLingua(undefined, 'de-DE')).toBe('en')
  expect(scegliLingua(undefined, undefined)).toBe('en')
})

test('ogni lingua ha tutte le chiavi dell\'italiano', async () => {
  const chiavi = (o: object) => Object.keys(o).sort().join(',')
  expect(chiavi(TESTI.en)).toBe(chiavi(TESTI.it))
  expect(chiavi(TESTI.en.stati)).toBe(chiavi(TESTI.it.stati))
})
