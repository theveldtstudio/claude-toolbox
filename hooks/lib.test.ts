import { expect, test } from 'claude-code/testing'
import { applyToggle, parseSkill, readLocal } from './lib'

test('frontmatter: riga singola, tra virgolette e su più righe', async () => {
  expect(parseSkill('---\nname: a\ndescription: "Fa X"\n---\nbody')).toEqual({ name: 'a', description: 'Fa X' })
  expect(parseSkill('---\r\ndescription: >\r\n  riga uno\r\n  riga due\r\nother: 1\r\n---').description).toBe('riga uno riga due')
  expect(parseSkill('niente frontmatter')).toEqual({ name: undefined, description: '' })
})

test('interruttore plugin e server, senza perdere le altre chiavi', async () => {
  const base = '{"permissions":{"allow":["Bash"]}}'
  const off = applyToggle(base, { kind: 'plugin', id: 'x@m', turnOn: false })
  expect(JSON.parse(off)).toEqual({ permissions: { allow: ['Bash'] }, enabledPlugins: { 'x@m': false } })
  const blocked = applyToggle(off, { kind: 'mcp', id: 'claude.ai Gmail', turnOn: false })
  expect(readLocal(blocked)).toEqual({ plugins: { 'x@m': false }, denied: ['claude.ai Gmail'] })
  const unblocked = applyToggle(blocked, { kind: 'mcp', id: 'claude.ai Gmail', turnOn: true })
  expect(JSON.parse(unblocked).deniedMcpServers).toBe(undefined)
  expect(applyToggle(undefined, { kind: 'plugin', id: 'y@m', turnOn: true })).toBe('{\n  "enabledPlugins": {\n    "y@m": true\n  }\n}\n')
})

test('JSON rotto: readLocal lo segnala e applyToggle non produce nulla', async () => {
  expect(readLocal('{rotto').error).toBe('json')
  let threw = false
  try { applyToggle('{rotto', { kind: 'plugin', id: 'x@m', turnOn: false }) } catch { threw = true }
  expect(threw).toBe(true)
})
