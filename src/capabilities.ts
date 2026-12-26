import { defineCapability } from 'haku-sdk/extension'

const count = { type: 'number' } as const
const flag = { type: 'boolean' } as const
const words = (maxLength: number) => ({ type: 'string', maxLength }) as const
const maybe = (maxLength: number) => ({ type: 'string', maxLength, nullable: true }) as const
const object = <P extends Record<string, unknown>>(properties: P) => ({ type: 'object' as const, required: Object.keys(properties), properties })
const list = <I>(maxItems: number, items: I) => ({ type: 'array' as const, maxItems, items })
const none = { args: object({}) }

/** The most rows of each list, and the bars of the speed graph. */
export const most = { downloads: 48, finished: 40, clients: 16 }
export const bars = 24
/** How much of the speed graph is above its middle line, for downloads. Both halves share one scale. */
export const above = 0.68

/** `down` is on its way, `stuck` gets nowhere without help or peers, and `idle` waits its turn or is paused. */
const state = { type: 'string' as const, maxLength: 8, enum: ['down', 'stuck', 'idle'] }

/**
 * What is downloading. `away` counts the clients that don't answer, whose torrents are missing.
 * `plain` stands in for a name on a display that hides them.
 */
export const downloads = defineCapability({
  name: 'satorusaka.qui.downloads.v1',
  report: object({
    count, headline: words(32), speed: words(16), away: count, lastAt: maybe(32),
    items: list(most.downloads, object({
      id: words(80), name: words(120), plain: words(40), state, note: words(64), left: words(32), percent: count, paused: flag, busy: flag,
    })),
  }),
  actions: { pause: { args: object({ id: words(80) }) }, resume: { args: object({ id: words(80) }) } },
})

/** `slow` is qBittorrent's alternative speed limit. */
export const speed = defineCapability({
  name: 'satorusaka.qui.speed.v1',
  report: object({
    down: object({ text: words(16), number: words(8), unit: words(8) }), up: object({ text: words(16), number: words(8), unit: words(8) }),
    slow: flag, busy: flag, away: count, free: words(80), today: maybe(24), graph: list(bars, object({ down: count, up: count })),
  }),
  actions: { slow: none, normal: none },
})

export const finished = defineCapability({
  name: 'satorusaka.qui.finished.v1',
  report: object({
    count, today: count, away: count,
    items: list(most.finished, object({ id: words(80), name: words(120), plain: words(40), detail: words(64), at: words(32) })),
  }),
  actions: {},
})

const client = { name: words(64), state: { type: 'string' as const, maxLength: 4, enum: ['good', 'warn', 'bad'] }, problem: words(32), online: flag, down: words(16), up: words(16), free: words(24), seeding: words(24) }
export const clients = defineCapability({
  name: 'satorusaka.qui.clients.v1',
  report: object({ count, items: list(most.clients, object({ id: words(16), ...client })) }),
  actions: {},
})
