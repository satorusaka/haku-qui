import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

// `haku verify` checks that the release matches the source and that Haku accepts it. These are the promises to the Owner.
const { widgets, complications, connection, runtime } = JSON.parse(await readFile(new URL('../haku-extension.json', import.meta.url), 'utf8'))

test('the release has four widgets, and asks for an address and a key', () => {
  assert.deepEqual(widgets.map(({ path }: { path: string }) => path).sort(), ['clients', 'downloads', 'finished', 'speed'].map(name => `release/satorusaka.qui.${name}.widget.json`))
  assert.deepEqual(connection.settings.map(({ key, secret = false }: { key: string; secret?: boolean }) => [key, secret]), [['address', false], ['apiKey', true]])
})

test('the module reaches only qui, which alone gets the key', () => {
  assert.deepEqual(runtime.network ?? [], [])
  assert.deepEqual(runtime.local.map(({ setting }: { setting: string }) => setting), ['address'])
  assert.deepEqual(runtime.sendTo, { apiKey: ['local:address'] })
})

test('only Downloads and Speed have buttons, and they are off until the Owner turns them on', async () => {
  for (const { path } of widgets) {
    const release = await readFile(new URL(`../${path}`, import.meta.url), 'utf8')
    const buttons = /\.(downloads|speed)\./.test(path)
    assert.equal(release.includes('"action"'), buttons, path)
    if (buttons) assert.equal(JSON.parse(release).settings.control.default, false)
  }
})

test('the release has one reading for full pages', () => {
  assert.deepEqual(complications.map(({ path }: { path: string }) => path).sort(), ['downloads'].map(name => `release/satorusaka.qui.${name}-reading.complication.json`))
})
