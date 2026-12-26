import { defineCapability } from 'haku-sdk/extension'

const count = { type: 'number' } as const
const flag = { type: 'boolean' } as const
const words = (maxLength: number) => ({ type: 'string', maxLength }) as const
const maybe = (maxLength: number) => ({ type: 'string', maxLength, nullable: true }) as const
const object = <P extends Record<string, unknown>>(properties: P) => ({ type: 'object' as const, required: Object.keys(properties), properties })
const list = <I>(maxItems: number, items: I) => ({ type: 'array' as const, maxItems, items })
const none = { args: object({}) }

/** The most rows of each list, and how many clients one widget takes. */
export const most = { downloads: 48, finished: 40, clients: 8 }
/** The bars of the speed graph, of five minutes each. */
export const bars = 12
/** How much of the speed graph is above its middle line, for downloads. Both halves share one scale. */
export const above = 0.68
export const bar = (way: 'down' | 'up', index: number) => `${way}${index}`

// Every report is one client's. Haku adds up the clients a widget shows, so what it adds is a number:
// a speed is there in MB/s and, for slow ones, in KB/s.

/** `down` is on its way, `stuck` gets nowhere without help or peers, and `idle` waits its turn or is paused. */
const state = { type: 'string' as const, maxLength: 8, enum: ['down', 'stuck', 'idle'] }

/** What is downloading. `place` orders the rows of several clients. `plain` stands in for a name on a display that hides them. */
export const downloads = defineCapability({
  name: 'satorusaka.qui.downloads.v1',
  report: object({
    count, active: count, down: count, downSmall: count, lastAt: maybe(32),
    items: list(most.downloads, object({
      id: words(80), place: count, name: words(120), plain: words(40), state, note: words(64), left: words(32), percent: count, paused: flag, busy: flag,
    })),
  }),
  actions: { pause: { args: object({ id: words(80) }) }, resume: { args: object({ id: words(80) }) } },
})

/**
 * `down0` to `up11` are the last hour, each a field of its own because Haku adds up fields, and `peak` is the speed that
 * fills the graph. `slowed` is 1 with qBittorrent's alternative speed limit on. `own` is what doesn't add up.
 */
export const speed = defineCapability({
  name: 'satorusaka.qui.speed.v1',
  report: object({
    down: count, up: count, downSmall: count, upSmall: count, slowed: count, peak: count,
    own: object({ slow: flag, busy: flag, free: words(24), today: words(24), both: words(48) }),
    ...Object.fromEntries(Array.from({ length: bars }, (_, index) => [[bar('down', index), count], [bar('up', index), count]]).flat()) as Record<string, typeof count>,
  }),
  actions: { slow: none, normal: none },
})

export const finished = defineCapability({
  name: 'satorusaka.qui.finished.v1',
  report: object({
    count, today: count, items: list(most.finished, object({ id: words(80), name: words(120), plain: words(40), size: words(16), at: words(32) })),
  }),
  actions: {},
})

export const clients = defineCapability({
  name: 'satorusaka.qui.clients.v1',
  report: object({
    state: { type: 'string', maxLength: 4, enum: ['good', 'warn', 'bad'] }, problem: words(32), online: flag, seeds: count,
    down: words(16), up: words(16), free: words(24), seeding: words(24),
  }),
  actions: {},
})
