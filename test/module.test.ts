// Runs the module in Haku's own sandbox against a made-up qui.
import assert from 'node:assert/strict'
import test from 'node:test'
import { ModuleError, startModule } from 'haku-sdk/testing'
import type { ModuleRequest } from 'haku-sdk/testing'

const now = '2026-12-24T04:00:00.000Z', at = Date.parse(now) / 1000
const MB = 1_048_576, GB = 1024 * MB
const hash = (letter: string) => letter.repeat(40)
const client = (id: number, name: string, change: object = {}) => ({ id, name, connected: true, connectionStatus: 'connected', isActive: true, sortOrder: id, ...change })
const torrent = (letter: string, name: string, state: string, progress: number, change: object = {}) => ({
  hash: hash(letter), name, size: 4 * GB, completed: Math.round(4 * GB * progress), progress, dlspeed: 0, eta: 8_640_000, state, completion_on: -1, num_seeds: 3, tracker: 'https://tracker.invalid/secret-passkey', ...change,
})
const going = [
  torrent('a', 'fast.iso', 'downloading', 0.35, { dlspeed: 9.1 * MB, eta: 250 }), torrent('b', 'nearly.iso', 'forcedDL', 0.999, { dlspeed: 2 * MB, eta: 20 }),
  torrent('c', 'lonely.iso', 'stalledDL', 0.1, { num_seeds: 0 }), torrent('d', 'held.iso', 'stoppedDL', 0.4), torrent('e', 'old-held.iso', 'pausedDL', 0.5),
  torrent('f', 'magnet', 'metaDL', 0, { size: 0 }), torrent('9', 'lost.iso', 'missingFiles', 1, { completion_on: at - 99 }), torrent('8', 'broken.iso', 'error', 0.2),
]
const done = [torrent('1', 'new.iso', 'uploading', 1, { completion_on: at - 720 }), torrent('2', 'yesterday.iso', 'stalledUP', 1, { completion_on: at - 86_400 })]
const other = [torrent('3', 'between.iso', 'uploading', 1, { completion_on: at - 3600, size: 1.9 * GB })]
const state = { dl_info_speed: 18.4 * MB, up_info_speed: 2.1 * MB, free_space_on_disk: 1.8 * 1024 * GB, use_alt_speed_limits: false }

type Qui = { clients?: unknown[]; going?: unknown[] | null; answer?: (request: ModuleRequest) => Response | undefined }
const start = (qui: Qui = {}, address = '192.168.1.20:7476') => startModule({
  settings: { address, apiKey: 'made-up-key' }, now, household: { latitude: 1.29, longitude: 103.83, timeZone: 'Asia/Singapore' },
  respond: request => {
    const answer = qui.answer?.(request)
    if (answer) return answer
    const { pathname, searchParams } = request.url
    if (pathname === '/api/instances') return Response.json(qui.clients ?? [client(1, 'Home')])
    const [, id, what] = /^\/api\/instances\/(\d+)\/([\w/-]+)$/.exec(pathname) ?? []
    if (what === 'torrents') {
      const { status } = JSON.parse(searchParams.get('filters')!)
      const torrents = status.includes('completed') ? id === '1' ? done : other : id === '1' ? qui.going === undefined ? going : qui.going : null
      return Response.json({ torrents, total: torrents?.length ?? 0, counts: { status: { seeding: 84 } }, serverState: id === '1' ? state : { ...state, dl_info_speed: 0, up_info_speed: 6.7 * MB, free_space_on_disk: 412 * GB } })
    }
    if (what === 'transfer-history') return Response.json({ rows: [{ group: 'Public', downloaded: 40 * GB }, { group: 'tracker.invalid', downloaded: 6 * GB }] })
    if (what === 'alternative-speed-limits') return Response.json({ enabled: false })
    return new Response('404 page not found', { status: 404 })
  },
})
const rejects = (work: Promise<unknown>, pattern: RegExp) => assert.rejects(work, error => error instanceof ModuleError && pattern.test(error.message))
const both = [client(1, 'Home'), client(2, 'Seedbox')]
type Module = Awaited<ReturnType<typeof start>>
const report = async (module: Module, key: string, capability: string) =>
  (await module.refresh([key])).find(found => found.key === key && found.capability === `satorusaka.qui.${capability}.v1`)!.value as any
const posts = (module: Module) => module.requests.filter(({ method }) => method === 'POST')

test('lists each client that is on, and sends the key only to qui', async () => {
  await using module = await start({ clients: [...both, client(3, 'Switched off', { isActive: false })] })
  const listed = await module.catalog()
  assert.deepEqual(listed.filter(({ partOf }) => !partOf).map(({ key, label, default: first }) => [key, label, first]), [['client:1', 'Home', undefined], ['client:2', 'Seedbox', undefined]])
  assert.deepEqual(listed.filter(({ partOf }) => partOf === 'client:1').map(({ key }) => key), ['client:1/downloading', 'client:1/down', 'client:1/up', 'client:1/free'])
  assert.ok(module.requests.every(({ url, method, headers }) => url.origin === 'http://192.168.1.20:7476' && method === 'GET' && headers['x-api-key'] === 'made-up-key'))
})

test('reports downloads, the closest to done first and paused ones last', async () => {
  await using module = await start()
  await module.catalog()
  const { items, ...rest } = await report(module, 'client:1', 'downloads')
  assert.deepEqual(rest, { count: 7, active: 5, down: 18.4, downSmall: 18842, lastAt: '2026-12-24T03:48:00.000Z' })
  assert.ok(items.every(({ place }: any, index: number) => !index || place >= items[index - 1].place))
  assert.deepEqual(items.map(({ name, state, note, left, percent, paused }: any) => [name, state, note, left, percent, paused]), [
    ['nearly.iso', 'down', '4 of 4 GB · 2 MB/s', '1 min', 99, false], ['fast.iso', 'down', '1.4 of 4 GB · 9.1 MB/s', '4 min', 35, false],
    ['broken.iso', 'stuck', '819 MB of 4 GB', 'Error', 20, false], ['lonely.iso', 'stuck', '410 MB of 4 GB', 'No peers', 10, false],
    ['magnet', 'idle', 'Size not known yet', 'Starting', 0, false], ['old-held.iso', 'idle', '2 of 4 GB', 'Paused', 50, true], ['held.iso', 'idle', '1.6 of 4 GB', 'Paused', 40, true],
  ])
})

test('never reports a tracker', async () => {
  await using module = await start({ clients: both })
  assert.doesNotMatch(JSON.stringify([await module.catalog(), await module.refresh(['client:1', 'client:2', 'client:1/down'])]), /tracker|passkey/)
})

test('says so when nothing is downloading', async () => {
  await using module = await start({ going: null })
  await module.catalog()
  const { count, active, items } = await report(module, 'client:1', 'downloads')
  assert.deepEqual([count, active, items], [0, 0, []])
})

test('reports speeds as numbers Haku can add up, with one scale for both directions', async () => {
  await using module = await start({ clients: both })
  await module.catalog()
  const report1 = await report(module, 'client:1', 'speed')
  const { down, up, downSmall, upSmall, slowed, own } = report1
  assert.deepEqual({ down, up, downSmall, upSmall, slowed, own }, {
    down: 18.4, up: 2.1, downSmall: 18842, upSmall: 2150, slowed: 0, own: { slow: false, busy: false, free: '1.8 TB free', today: '46 GB today', both: '46 GB today · 1.8 TB free' },
  })
  assert.deepEqual([report1.down0, report1.down11, report1.up11, report1.peak], [0, 18842, 2150, Math.round(18.4 * 1024 / 0.68)])
  // The smaller half decides when uploads are the faster ones.
  assert.equal((await report(module, 'client:2', 'speed')).peak, Math.round(6.7 * 1024 / 0.32))
})

test('asks qui for today from the household’s midnight', async () => {
  await using module = await start()
  await module.catalog()
  await report(module, 'client:1', 'speed')
  assert.equal(module.requests.find(({ url }) => url.pathname.endsWith('transfer-history'))!.url.searchParams.get('from'), '2026-12-23T16:00:00.000Z')
})

test('keeps an hour of speeds', async () => {
  await using module = await start()
  await module.catalog()
  module.advance(10 * 60_000)
  const filled = async () => { const found = await report(module, 'client:1', 'speed'); return Array.from({ length: 12 }, (_, index) => found[`down${index}`] > 0) .flatMap((on, index) => on ? [index] : []) }
  assert.deepEqual(await filled(), [9, 11])
  module.advance(3_600_000)
  assert.deepEqual(await filled(), [11])
})

test('reports what finished, newest first, and how much of it today', async () => {
  await using module = await start({ clients: both })
  await module.catalog()
  const { count, today, items } = await report(module, 'client:1', 'finished')
  assert.deepEqual([count, today], [2, 1])
  assert.deepEqual(items.map(({ name, size, at }: any) => [name, size, at]), [['new.iso', '4 GB', '2026-12-24T03:48:00.000Z'], ['yesterday.iso', '4 GB', '2026-12-23T04:00:00.000Z']])
})

test('goes on without a client that is offline or doesn’t answer', async () => {
  for (const qui of [{ clients: [both[0], client(2, 'Seedbox', { connected: false })] }, { clients: both, answer: ({ url }: ModuleRequest) => url.pathname.startsWith('/api/instances/2/') ? new Response('', { status: 500 }) : undefined }]) {
    await using module = await start(qui)
    await module.catalog()
    assert.equal((await report(module, 'client:1', 'downloads')).count, 7)
    assert.equal(await report(module, 'client:2', 'downloads'), null)
    const [home, seedbox] = [await report(module, 'client:1', 'clients'), await report(module, 'client:2', 'clients')]
    assert.deepEqual([home.state, home.seeding, home.free], ['good', '84 seeding', '1.8 TB free'])
    assert.deepEqual([seedbox.state, seedbox.problem, seedbox.online], ['bad', 'Can’t connect', false])
  }
})

test('the sensors are plain numbers', async () => {
  await using module = await start({ clients: both })
  await module.catalog()
  const keys = ['client:1/downloading', 'client:1/down', 'client:2/up', 'client:2/free']
  assert.deepEqual((await module.refresh(keys)).map(({ value }) => value), [{ value: 4, digits: 0 }, { value: 18.4, unit: 'MB/s', digits: 1 }, { value: 6.7, unit: 'MB/s', digits: 1 }, { value: 412, unit: 'GB', digits: 0 }])
})

test('pauses one torrent, and stays busy until qui reports it', async () => {
  let paused = false
  await using module = await start({ answer: ({ url, method }) => method === 'POST' ? Response.json({ message: 'ok' })
    : paused && url.pathname.endsWith('/torrents') && !url.search.includes('completed') ? Response.json({ torrents: [{ ...going[0], state: 'stoppedDL' }], total: 1, serverState: state }) : undefined })
  await module.catalog()
  const id = `1/${hash('a')}`
  const tap = (args: Record<string, unknown>, key = 'client:1', action = 'pause') => module.invoke({ key, capability: 'satorusaka.qui.downloads.v1', action, args })
  assert.equal(await tap({ id }), 'accepted')
  assert.deepEqual(posts(module).map(({ url, body }) => [url.pathname, JSON.parse(String(body))]), [['/api/instances/1/torrents/bulk-action', { action: 'pause', hashes: [hash('a')] }]])
  const row = async () => (await report(module, 'client:1', 'downloads')).items.find((item: any) => item.id === id)
  assert.deepEqual([(await row()).busy, (await row()).paused], [true, false])
  paused = true
  module.advance(10_000)
  assert.deepEqual([(await row()).busy, (await row()).paused], [false, true])
  for (const args of [{ id: `2/${hash('a')}` }, { id: '1/../../x' }, { id: 'all' }]) assert.equal(await tap(args), 'declined')
  assert.equal(await tap({ id }, 'client:1', 'delete'), 'declined')
  assert.equal(posts(module).length, 1)
})

test('stops waiting for a tap that never shows', async () => {
  await using module = await start({ answer: ({ method }) => method === 'POST' ? Response.json({}) : undefined })
  await module.catalog()
  await module.invoke({ key: 'client:1', capability: 'satorusaka.qui.downloads.v1', action: 'pause', args: { id: `1/${hash('a')}` } })
  module.advance(31_000)
  assert.ok((await report(module, 'client:1', 'downloads')).items.every(({ busy }: any) => !busy))
})

test('says what the key lacks for a button, and goes on reading', async () => {
  await using module = await start({ answer: ({ method }) => method === 'POST' ? new Response('API key needs Torrents: write\n', { status: 403 }) : undefined })
  await module.catalog()
  assert.equal(await module.invoke({ key: 'client:1', capability: 'satorusaka.qui.downloads.v1', action: 'pause', args: { id: `1/${hash('a')}` } }), 'declined')
  const row = (await report(module, 'client:1', 'downloads')).items.find((item: any) => item.name === 'fast.iso')
  assert.deepEqual([row.note, row.busy], ['Key needs Torrents: write', false])
})

test('slows a client down only when it isn’t slow yet', async () => {
  await using module = await start({ clients: both, answer: ({ url, method }) => method === 'POST' ? Response.json({ enabled: true })
    : url.pathname === '/api/instances/2/alternative-speed-limits' ? Response.json({ enabled: true }) : undefined })
  await module.catalog()
  for (const key of ['client:1', 'client:2']) assert.equal(await module.invoke({ key, capability: 'satorusaka.qui.speed.v1', action: 'slow', args: {} }), 'accepted')
  assert.deepEqual(posts(module).map(({ url }) => url.pathname), ['/api/instances/1/alternative-speed-limits/toggle'])
  assert.equal((await report(module, 'client:1', 'speed')).own.busy, true)
})

test('explains a wrong key, a key that may not read and an address without qui', async () => {
  const answers: [Response, RegExp][] = [
    [new Response('Unauthorized', { status: 401 }), /doesn’t know this key/], [new Response('API key needs Instances: read', { status: 403 }), /Give this key Instances: read/],
    [new Response('404 page not found', { status: 404 }), /no qui at this address/], [new Response('<!doctype html>'), /no qui at this address/],
    [new Response(null, { status: 301, headers: { location: 'https://qui.example/api/instances' } }), /Use https:\/\/qui\.example instead/],
  ]
  for (const [answer, pattern] of answers) {
    await using module = await start({ answer: () => answer.clone() })
    await rejects(module.catalog(), pattern)
  }
})

test('works under a path', async () => {
  await using module = await start({ answer: ({ url }) => url.pathname === '/qui/api/instances' ? Response.json([client(1, 'Home', { connected: false })]) : undefined }, 'https://home.example/qui/')
  assert.equal((await module.catalog()).length, 5)
})

test('the Test button names qui, and sends nothing of the Owner’s', async () => {
  const answering = (answer: () => Response) => startModule({ settings: { address: '192.168.1.20:7476', apiKey: 'made-up-key' }, now, respond: ({ url }) => url.pathname === '/api/auth/check-setup' ? answer() : new Response('', { status: 404 }) })
  await using module = await answering(() => Response.json({ setupRequired: false }))
  assert.equal(await module.identify('address'), 'qui')
  assert.ok(module.requests.length === 1 && module.requests.every(({ method, headers }) => method === 'GET' && !headers.authorization && !headers['x-api-key'] && !headers['x-emby-token'] && !headers['x-plex-token']))
  await using other = await answering(() => new Response('<html>'))
  await rejects(other.identify('address'), /no .+ at this address/)
  await using wrong = await answering(() => Response.json({ setupRequired: true }))
  await rejects(wrong.identify('address'), /Finish setting up qui first/)
})
