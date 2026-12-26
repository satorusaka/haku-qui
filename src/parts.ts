// What the four widgets share: their colours and the small pieces they are made of.
import { fitList, frame, glide, icon, level, mapClamp, modify, padding, paint, rect, repeatList, scene, sceneSize, stack, text, value, when } from 'haku-sdk/widgets'
import type { WidgetNode, WidgetPredicate, WidgetRef } from 'haku-sdk/widgets'

export type Item = Readonly<Record<string, WidgetRef>>
type Words = string | WidgetRef
type Glyph = Parameters<typeof icon>[0]

export const palette = {
  good: { light: '#1f9d55', dark: '#4cd97b' }, warn: { light: '#b86e00', dark: '#f5b83d' }, bad: { light: '#d1372c', dark: '#ff6b5e' },
  idle: { light: '#a3a4a8', dark: '#6a6b70' }, rail: { light: '#dbdbd8', dark: '#313236' },
  down: { light: '#2f74c8', dark: '#6fb0f7' }, up: { light: '#1d8f83', dark: '#4fd1bf' },
}

/** Room for the tails of g and y, which a line's own height cuts off. */
export const size = (size: number, weight: 'light' | 'regular' | 'medium' = 'regular') => ({ size, weight, leading: 'normal' as const })
export const is = (field: WidgetRef, equals: string | boolean | number): WidgetPredicate => ({ field, equals })
export const some = (field: WidgetRef): WidgetPredicate => ({ field, above: 0 })

export const row = (gap: number, ...nodes: WidgetNode[]) => stack({ axis: 'horizontal', align: 'center', gap, fill: true }, ...nodes)
export const line = (gap: number, ...nodes: WidgetNode[]) => stack({ axis: 'horizontal', align: 'center', justify: 'start', gap }, ...nodes)
export const apart = (gap: number, ...nodes: WidgetNode[]) => stack({ axis: 'horizontal', align: 'center', justify: 'between', gap }, ...nodes)
export const lines = (gap: number, ...nodes: WidgetNode[]) => stack({ axis: 'vertical', align: 'stretch', gap }, ...nodes)
export const column = (gap: number, ...nodes: WidgetNode[]) => stack({ axis: 'vertical', align: 'stretch', justify: 'start', gap, fill: true }, ...nodes)
export const spread = (gap: number, ...nodes: WidgetNode[]) => stack({ axis: 'vertical', align: 'stretch', justify: 'between', gap, fill: true }, ...nodes)
export const wide = (node: WidgetNode) => modify(node, frame({ width: 'fill' }))
/** Nodes that take turns, each behind its own condition. */
export const either = (...nodes: WidgetNode[]) => stack({ axis: 'horizontal', align: 'center' }, ...nodes)

export const name = (words: Words, points = 13) => text(words, 'body', { ...size(points, 'medium'), lines: 1 })
export const quiet = (words: Parameters<typeof text>[0], points = 12, ink: 'secondary' | 'tertiary' = 'secondary') => level(text(words, 'body', { ...size(points), lines: 1 }), ink)
export const inked = (words: Words, ink: string, points = 12) => paint(text(words, 'body', { ...size(points), lines: 1 }), ink)
export const heading = (glyph: Glyph, title: Words, ...end: WidgetNode[]) => apart(8, line(6, level(icon(glyph, undefined, 16), 'secondary'), level(name(title), 'secondary')), ...end)
/** How long ago, which keeps counting between reports. */
export const elapsed = (at: WidgetRef, points = 12) => value(at, { format: 'duration', direction: 'since', style: 'largest', level: 'secondary', typography: size(points) })
export const ago = (at: WidgetRef, points = 12) => line(3, elapsed(at, points), quiet('ago', points))

export const arrow = (way: 'down' | 'up', points = 14) => paint(icon(way === 'down' ? 'arrow_downward' : 'arrow_upward', way === 'down' ? 'Download' : 'Upload', points), way)
export const rate = (way: 'down' | 'up', words: WidgetRef, points = 12) => line(3, arrow(way, points + 2), quiet(words, points))

export const bar = (percent: WidgetRef, height: number, ink: string) => modify(scene('fill', [
  rect(0, 0, sceneSize.width, height, 'rail', height / 2), glide(rect(0, 0, mapClamp(percent, 0, 100, 0, sceneSize.width), height, ink, height / 2)),
], { equivalent: percent, fallback: 'No progress' }), frame({ width: 'fill', height }))

type Picked = { picked: WidgetRef; missing: WidgetRef }
/** What a widget says only when it shows several clients, and only when it shows one. */
export const several = ({ picked }: Picked): WidgetPredicate => ({ field: picked, above: 1 })
export const single = ({ picked }: Picked): WidgetPredicate => ({ field: picked, above: 1, not: true })
/** A speed added up over clients: in MB/s, or in KB/s while that is less than one. */
export const total = (large: WidgetRef, small: WidgetRef, points: number, weight: 'light' | 'regular' | 'medium', unit = points) => {
  const quieter = <N extends WidgetNode>(node: N) => weight === 'medium' ? node : level(node, 'secondary')
  const speed = (amount: WidgetRef, digits: number, words: string) => stack({ axis: 'horizontal', align: 'baseline', justify: 'start', gap: unit < points ? 4 : 3 },
    value(amount, { digits, typography: size(points, weight), ...(weight === 'regular' ? { level: 'secondary' as const } : {}) }), quieter(text(words, 'body', { ...size(unit, weight === 'medium' ? 'medium' : 'regular'), lines: 1 })))
  return either(when(speed(large, 1, 'MB/s'), { field: large, above: 0.95 }), when(speed(small, 0, 'KB/s'), { field: large, above: 0.95, not: true }))
}
/** How many clients don't answer, whose torrents are missing from the widget. */
export const missing = (away: WidgetRef) => when(line(3, paint(icon('cloud_off', 'Clients offline', 15), 'warn'), value(away, { paint: 'warn', typography: size(12, 'medium') })), some(away))
/** A torrent's name, or its size on a display that hides names. */
export const named = (item: Item, shown: WidgetRef, points = 13) => lines(0, when(name(item.name!, points), is(shown, true)), when(name(item.plain!, points), is(shown, false)))

type Listing = { limit: number; air: number; row: (item: Item) => WidgetNode }
const aired = ({ air, row }: Listing) => (item: Item) => modify(column(0, row(item)), padding({ horizontal: 0, vertical: air }))
/** A list whose arrows turn its pages, for rows with buttons. */
export const pages = (source: WidgetRef, of: Listing) => fitList(source, { limit: of.limit, key: item => item.id!, overflow: 'page', row: aired(of) })
/** A list that slowly scrolls by itself when it is longer than its tile. */
export const scrolling = (source: WidgetRef, of: Listing) => fitList(source, { limit: of.limit, overflow: 'scroll', row: aired(of) })
/** The first of a list as a whole small tile. */
export const first = (source: WidgetRef, tile: (item: Item) => WidgetNode) => repeatList(source, { limit: 1, axis: 'horizontal', fill: true, item: tile })

/** A widget's sample reports as the clients the Owner picked, the way Haku hands them over. */
export const on = (...clients: [name: string, report: Record<string, unknown> | null][]) => ({ entries: clients.map(([name, report], index) => ({
  ...report, entry: { key: name, name, color: ['amber', 'blue', 'red', 'green'][index % 4]!, index, availability: report ? 'ready' : 'unavailable' },
})) })
