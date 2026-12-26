import { defineRuntimeModule } from 'haku-sdk/runtime'
import type { RuntimeContext, RuntimeReport, RuntimeResource } from 'haku-sdk/runtime'
import { above, bar, bars, clients as clientsCapability, downloads as downloadsCapability, finished as finishedCapability, most, speed as speedCapability } from './capabilities.ts'

type Settings = { address: string }
type Context = RuntimeContext<Settings>
/** A qBittorrent that qui manages. qui calls it an instance. */
type Client = { id: number; name: string; connected: boolean; connectionStatus?: string; isActive: boolean; sortOrder: number }
/** qBittorrent's own names. */
type Torrent = { hash: string; name: string; size: number; completed: number; progress: number; dlspeed: number; eta: number; state: string; completion_on: number; num_seeds: number }
type Answer = {
  torrents: Torrent[] | null; total: number
  counts?: { status?: Record<string, number> }
  serverState?: { dl_info_speed?: number; up_info_speed?: number; free_space_on_disk?: number; use_alt_speed_limits?: boolean }
}
type Reading = { client: Client; downloads: Torrent[]; count: number; finished: Torrent[]; finishedCount: number; seeding: number; down: number; up: number; free: number | null; slow: boolean }

const second = 1_000, minute = 60 * second, hour = 60 * minute
/** Haku asks for up to 20 resources a call, so calls close together share one read. */
const fresh = { read: 8 * second, today: 5 * minute }
/** How long a tap may take to show in what qui reports, and how long a refused one says why. */
const patience = 30 * second, regret = minute
const slot = hour / bars

const keyOf = ({ id }: Client) => `client:${id}`
const sensors = [
  { key: 'downloading', label: 'Downloading', icon: 'download' },
  { key: 'down', label: 'Download speed', icon: 'arrow_downward' },
  { key: 'up', label: 'Upload speed', icon: 'arrow_upward' },
  { key: 'free', label: 'Free space', icon: 'hard_drive' },
]
/** qui's `downloading` leaves out paused torrents and broken ones. Version 5 of qBittorrent says stopped where 4 says paused. */
const unfinished = ['downloading', 'stoppedDL', 'pausedDL', 'checkingResumeData', 'error', 'missingFiles']

let read: { at: number; clients: Client[]; found: Promise<Reading | null>[] } | undefined
let listed = ''
const todays = new Map<number, { at: number; bytes: number | null }>()
/** What someone tapped, until qui reports it. `problem` says why it didn't work. */
const taps = new Map<string, { want: string; at: number; problem?: string }>()
/** Speeds by client and by slot of time: what they add up to and how many readings there were. */
type History = Record<string, Record<string, [down: number, up: number, readings: number]>>
let history: History | undefined

const server = (ctx: Context) => (ctx.settings.address.includes('://') ? ctx.settings.address : `http://${ctx.settings.address}`).replace(/\/+$/, '')
const send = (ctx: Context, path: string, body?: object) => ctx.fetch(`${server(ctx)}/api${path}`, {
  method: body ? 'POST' : 'GET', headers: { 'X-API-Key': ctx.secret('apiKey'), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}),
})
/** What qui says no to because of the key, which stops the connection. Other trouble only takes a client away. */
const refusals = new WeakSet<object>()
const refuse = (ctx: Context, reason: string) => { const refusal = ctx.keyRejected(reason); refusals.add(refusal); return refusal }
const unknownKey = (ctx: Context) => refuse(ctx, 'qui doesn’t know this key.')
/** qui names what a key lacks: `API key needs Torrents: write`. */
const lacking = (text: string) => /needs (\w[\w ]{0,20}: \w{1,10})/.exec(text)?.[1]

async function get<T>(ctx: Context, path: string): Promise<T> {
  const response = await send(ctx, path)
  if (response.status === 401) throw unknownKey(ctx)
  if (response.status === 403) {
    const permission = lacking(await response.text())
    throw refuse(ctx, permission ? `Give this key ${permission}.` : 'This key may not read torrents.')
  }
  const location = response.headers.location
  if (response.status >= 300 && response.status < 400 && location) throw new Error(`This address forwards to another. Use ${new URL(location, server(ctx)).origin} instead.`)
  if (response.status === 404) throw new Error('There’s no qui at this address.')
  if (!response.ok) throw new Error(`qui answered ${response.status}.`)
  return response.json<T>().catch(() => { throw new Error('There’s no qui at this address.') })
}

const torrents = (ctx: Context, { id }: Client, status: string[], sort: string, limit: number) =>
  get<Answer>(ctx, `/instances/${id}/torrents?limit=${limit}&sort=${sort}&order=desc&filters=${encodeURIComponent(JSON.stringify({ status }))}`)

const broken = ({ state }: Torrent) => state === 'error' || state === 'missingFiles'

/** A client that doesn't answer is `null`, and the others go on. */
async function readClient(ctx: Context, client: Client): Promise<Reading | null> {
  if (!client.connected) return null
  const [going, done] = await Promise.all([torrents(ctx, client, unfinished, 'dlspeed', most.downloads), torrents(ctx, client, ['completed'], 'completion_on', most.finished)])
  const state = going.serverState ?? {}
  // A finished torrent whose files went missing isn't a download.
  const downloads = (going.torrents ?? []).filter(torrent => !(broken(torrent) && torrent.progress >= 1))
  return {
    client, downloads, count: going.total - (going.torrents ?? []).length + downloads.length,
    finished: (done.torrents ?? []).filter(({ completion_on }) => completion_on > 0), finishedCount: done.total, seeding: going.counts?.status?.seeding ?? 0,
    down: state.dl_info_speed ?? 0, up: state.up_info_speed ?? 0, free: state.free_space_on_disk ?? null, slow: state.use_alt_speed_limits ?? false,
  }
}

async function current(ctx: Context) {
  if (read && ctx.now() - read.at < fresh.read) return read
  const found = await get<Client[]>(ctx, '/instances')
  if (!Array.isArray(found)) throw new Error('There’s no qui at this address.')
  const clients = found.filter(({ isActive }) => isActive).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id).slice(0, most.clients)
  // Only a refused key stops everything.
  const reading = { at: ctx.now(), clients, found: clients.map(client => readClient(ctx, client).catch(error => { if (refusals.has(error)) throw error; return null })) }
  for (const one of reading.found) one.catch(() => { if (read === reading) read = undefined })
  read = reading
  await remember(ctx, reading)
  return reading
}

/** Adds the speeds just read to the last hour, which outlives a restart in Haku's store. */
async function remember(ctx: Context, reading: NonNullable<typeof read>) {
  history ??= await ctx.store.get<History>('speeds') ?? {}
  const now = Math.floor(reading.at / slot)
  const kept: History = {}
  for (const one of await Promise.all(reading.found)) {
    if (!one) continue
    const slots = history[one.client.id] ??= {}
    const [down, up, readings] = slots[now] ?? [0, 0, 0]
    slots[now] = [down + one.down, up + one.up, readings + 1]
  }
  for (const { id } of reading.clients) {
    const slots = Object.entries(history[id] ?? {}).filter(([at]) => Number(at) > now - bars && Number(at) <= now)
    if (slots.length) kept[id] = Object.fromEntries(slots)
  }
  history = kept
  await ctx.store.set('speeds', kept)
}

/** What a client downloaded since midnight, from qui's own records. qui adds to them every five minutes. */
async function today(ctx: Context, { id }: Client): Promise<number | null> {
  const known = todays.get(id)
  if (known && ctx.now() - known.at < fresh.today) return known.bytes
  const from = ctx.time.midnight(ctx.time.date(ctx.now()))
  // Records can be off, or missing in another version of qui. The speeds matter more.
  const bytes = await get<{ rows: { downloaded: number }[] }>(ctx, `/instances/${id}/transfer-history?bucket=total&groupBy=tracker&from=${encodeURIComponent(new Date(from).toISOString())}`)
    .then(({ rows }) => rows.length ? rows.reduce((sum, { downloaded }) => sum + downloaded, 0) : null, () => null)
  todays.set(id, { at: ctx.now(), bytes })
  return bytes
}

const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
/** Counts in 1024, as qui does. */
function size(bytes: number, unit = Math.max(0, units.findIndex((_, index) => bytes < 1000 * 1024 ** index))): [number: string, unit: string] {
  const amount = bytes / 1024 ** unit
  return [unit > 1 && amount < 100 ? String(Math.round(amount * 10) / 10) : String(Math.round(amount)), units[unit]!]
}
const sized = (bytes: number) => size(bytes).join(' ')
const rate = (bytes: number) => `${sized(bytes)}/s`
const part = (done: number, all: number) => { const [a, unit] = size(done), [b, whole] = size(all); return unit === whole ? `${a} of ${b} ${unit}` : `${a} ${unit} of ${b} ${whole}` }

/** qBittorrent says 100 days for a time it doesn't know. */
function left(seconds: number) {
  if (!(seconds > 0) || seconds >= 8_640_000) return ''
  const minutes = Math.max(1, Math.round(seconds / 60))
  return minutes < 60 ? `${minutes} min` : minutes < 48 * 60 ? `${Math.round(minutes / 60)} h` : `${Math.round(minutes / 1440)} days`
}

type State = 'down' | 'stuck' | 'idle'
const place: Record<State, number> = { down: 0, stuck: 1, idle: 2 }
const isPaused = ({ state }: Torrent) => state === 'stoppedDL' || state === 'pausedDL'
function stateOf({ state, num_seeds, eta, dlspeed }: Torrent): [State, string] {
  switch (state) {
    case 'downloading': case 'forcedDL': return ['down', dlspeed ? left(eta) : '']
    case 'metaDL': case 'forcedMetaDL': return ['idle', 'Starting']
    case 'stalledDL': return ['stuck', num_seeds ? 'Stalled' : 'No peers']
    case 'queuedDL': return ['idle', 'Queued']
    case 'stoppedDL': case 'pausedDL': return ['idle', 'Paused']
    case 'checkingDL': case 'checkingResumeData': return ['idle', 'Checking']
    case 'missingFiles': return ['stuck', 'Files missing']
    case 'error': return ['stuck', 'Error']
    default: return ['idle', 'Starting']
  }
}

/** The tap qui doesn't report yet, or the one it refused. */
function waiting(key: string, now: string) {
  const tap = taps.get(key)
  if (!tap || tap.problem || tap.want !== now) return tap
  taps.delete(key)
}
function forgetTaps(now: number) {
  for (const [key, { at, problem }] of taps) if (now - at > (problem ? regret : patience)) taps.delete(key)
}

const rounded = (bytes: number, power: number) => Math.round(bytes / 1024 ** power * 100) / 100
/** A speed as numbers that add up: in MB/s, and in KB/s for when that says too little. */
const adding = (bytes: number) => [rounded(bytes, 2), Math.round(bytes / 1024)] as const

function downloadsReport(reading: Reading) {
  const [down, downSmall] = adding(reading.down)
  const items = reading.downloads.map(torrent => {
    const [state, words] = stateOf(torrent)
    const id = `${reading.client.id}/${torrent.hash}`, paused = isPaused(torrent)
    const tap = waiting(id, paused ? 'pause' : 'resume')
    const amount = torrent.size > 0 ? part(torrent.completed, torrent.size) : 'Size not known yet'
    return {
      id, name: torrent.name.slice(0, 120), plain: torrent.size > 0 ? `${sized(torrent.size)} download` : 'Download', state,
      // The one closest to done comes first, which moves less than an order by speed would.
      place: (place[state] + Number(paused)) * 10 + 1 - torrent.progress,
      note: tap?.problem ?? (state === 'down' ? `${amount} · ${rate(torrent.dlspeed)}` : amount), left: words,
      // Never 100 before it is done.
      percent: Math.min(99, Math.max(0, Math.floor(torrent.progress * 100))), paused, busy: Boolean(tap && !tap.problem),
    }
  }).sort((a, b) => a.place - b.place)
  const last = reading.finished[0]?.completion_on
  return { count: reading.count, active: reading.count - items.filter(({ paused }) => paused).length, down, downSmall, lastAt: last ? new Date(last * second).toISOString() : null, items }
}

async function speedReport(ctx: Context, { client, down, up, slow, free }: Reading) {
  const now = Math.floor(ctx.now() / slot)
  const hour = Array.from({ length: bars }, (_, index) => {
    const [sumDown, sumUp, readings] = history?.[client.id]?.[now - bars + 1 + index] ?? [0, 0, 1]
    return { down: sumDown / readings, up: sumUp / readings }
  })
  const downloaded = await today(ctx, client)
  const words = { free: free === null ? '' : `${sized(free)} free`, today: downloaded === null ? '' : `${sized(downloaded)} today` }
  const [mbDown, kbDown] = adding(down), [mbUp, kbUp] = adding(up)
  return {
    down: mbDown, downSmall: kbDown, up: mbUp, upSmall: kbUp, slowed: Number(slow),
    own: { slow, busy: Boolean(waiting(`speed/${client.id}`, slow ? 'slow' : 'normal')), ...words, both: [words.today, words.free].filter(Boolean).join(' · ') },
    // One scale for both directions, so a bar twice as long is twice as fast on either side of the line.
    peak: Math.round(Math.max(0, ...hour.map(({ down }) => down / above), ...hour.map(({ up }) => up / (1 - above))) / 1024),
    ...Object.fromEntries(hour.flatMap(({ down, up }, index) => [[bar('down', index), Math.round(down / 1024)], [bar('up', index), Math.round(up / 1024)]])),
  }
}

function finishedReport(ctx: Context, { client, finished, finishedCount }: Reading) {
  const midnight = Date.parse(new Date(ctx.time.midnight(ctx.time.date(ctx.now()))).toISOString())
  return {
    count: finishedCount, today: finished.filter(({ completion_on }) => completion_on * second >= midnight).length,
    items: finished.map(({ hash, name, size: bytes, completion_on }) => ({
      id: `${client.id}/${hash}`, name: name.slice(0, 120), plain: `${sized(bytes)} torrent`, size: sized(bytes), at: new Date(completion_on * second).toISOString(),
    })),
  }
}

function clientReport({ connectionStatus }: Client, reading: Reading | null) {
  if (!reading) return { state: 'bad', problem: 'Can’t connect', online: false, seeds: 0, down: '', up: '', free: '', seeding: '' }
  const cut = connectionStatus === 'disconnected'
  return {
    state: cut ? 'warn' : 'good', problem: cut ? 'No network' : '', online: true, seeds: reading.seeding,
    down: rate(reading.down), up: rate(reading.up), free: reading.free === null ? '' : `${sized(reading.free)} free`, seeding: `${reading.seeding} seeding`,
  }
}

function sensorValue(sensor: string, { downloads, down, up, free }: Reading) {
  switch (sensor) {
    case 'downloading': return { value: downloads.filter(torrent => !isPaused(torrent) && !broken(torrent)).length, digits: 0 }
    case 'down': return { value: rounded(down, 2), unit: 'MB/s', digits: 1 }
    case 'up': return { value: rounded(up, 2), unit: 'MB/s', digits: 1 }
    default: return free === null ? null : { value: rounded(free, 3), unit: 'GB', digits: 0 }
  }
}

const signature = (clients: Client[]) => JSON.stringify(clients.map(({ id, name }) => [id, name]))
const capabilities = [downloadsCapability.name, speedCapability.name, finishedCapability.name, clientsCapability.name]

export const { identify, catalog, refresh, invoke } = defineRuntimeModule<Settings>({
  async identify(ctx) {
    const { setupRequired } = await (await ctx.fetch(`${server(ctx)}/api/auth/check-setup`)).json<{ setupRequired?: boolean }>()
    if (setupRequired) throw new Error('Finish setting up qui first.')
    return setupRequired === false ? 'qui' : null
  },

  async catalog(ctx) {
    read = undefined
    const from = await current(ctx)
    await Promise.all(from.found)
    listed = signature(from.clients)
    return from.clients.flatMap((client, order): RuntimeResource[] => {
      const own = keyOf(client)
      return [
        { key: own, label: client.name.slice(0, 120) || 'qBittorrent', icon: 'dns', order, capabilities },
        ...sensors.map(({ key, label, icon }): RuntimeResource => ({ key: `${own}/${key}`, label, icon, order, partOf: own, capabilities: ['sensor.number.v1'] })),
      ]
    })
  },

  async refresh(ctx, keys) {
    const from = await current(ctx)
    const readings = await Promise.all(from.found)
    forgetTaps(ctx.now())
    // Listing again also reads again, which shows a tap or a new client sooner.
    if (listed !== signature(from.clients) || [...taps.values()].some(({ problem }) => !problem)) await ctx.resources.reload()

    const reports = await Promise.all(keys.map(async (key): Promise<RuntimeReport[]> => {
      const [own, sensor] = key.split('/') as [string, string?]
      const index = from.clients.findIndex(client => keyOf(client) === own)
      const client = from.clients[index], reading = readings[index]
      if (sensor) return [{ key, capability: 'sensor.number.v1', value: reading ? sensorValue(sensor, reading) : null }]
      return [
        { key, capability: downloadsCapability.name, value: reading ? downloadsReport(reading) : null },
        { key, capability: speedCapability.name, value: reading ? await speedReport(ctx, reading) : null },
        { key, capability: finishedCapability.name, value: reading ? finishedReport(ctx, reading) : null },
        // This one is about being away, so it always has something to say.
        { key, capability: clientsCapability.name, value: client ? clientReport(client, reading ?? null) : null },
      ]
    }))
    return reports.flat()
  },

  async invoke(ctx, { key, capability, action, args }) {
    const from = await current(ctx)
    const client = from.clients.find(client => keyOf(client) === key)
    if (!client?.connected) return 'declined'

    /** Sends it, and keeps what came of it for the next report. */
    const tap = async (id: string, path: string, body: object) => {
      const response = await send(ctx, path, body)
      if (response.status === 401) throw unknownKey(ctx)
      // Reading still works without the permission, so the connection goes on.
      const permission = response.status === 403 ? lacking(await response.text()) : undefined
      const problem = response.ok ? undefined : permission ? `Key needs ${permission}` : 'That didn’t work'
      if (problem) ctx.log('warn', permission ? `Give the key ${permission} in qui for this button.` : `qui answered ${response.status} to ${action}.`)
      taps.set(id, { want: action, at: ctx.now(), problem })
      return !problem
    }
    const finish = async (worked: boolean) => {
      read = undefined
      await ctx.resources.reload()
      return worked ? 'accepted' : 'declined'
    }

    if (capability === downloadsCapability.name && (action === 'pause' || action === 'resume')) {
      const [, id, hash] = /^(\d+)\/([0-9a-f]{40,64})$/i.exec(String(args.id)) ?? []
      if (!hash || String(client.id) !== id) return 'declined'
      return finish(await tap(String(args.id), `/instances/${id}/torrents/bulk-action`, { action, hashes: [hash] }))
    }
    if (capability === speedCapability.name && (action === 'slow' || action === 'normal')) {
      const path = `/instances/${client.id}/alternative-speed-limits`
      // qui can only switch it over, so it matters what it is now.
      const { enabled } = await get<{ enabled: boolean }>(ctx, path)
      return finish(enabled === (action === 'slow') || await tap(`speed/${client.id}`, `${path}/toggle`, {}))
    }
    return 'declined'
  },
})
