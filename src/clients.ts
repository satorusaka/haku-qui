import { icon, input, paint, preview, when, widget } from 'haku-sdk/widgets'
import { clients as capability, most } from './capabilities.ts'
import { column, either, first, heading, inked, is, line, lines, name, on, palette, quiet, rate, row, scrolling, several, single, spread, wide } from './parts.ts'
import type { Item } from './parts.ts'

const clients = input('clients', capability.name, { multiple: { max: most.clients, combine: { seeds: 'sum' } } })
const looks = [['good', 'check_circle', 'Online'], ['warn', 'warning', 'Needs a look'], ['bad', 'cloud_off', 'Offline']] as const
const mark = (item: Item, points = 16) => either(...looks.map(([state, glyph, words]) => when(paint(icon(glyph, words, points, state !== 'bad'), state), is(item.state!, state))))
const trouble = (item: Item, points = 12) => [when(inked(item.problem!, 'bad', points), is(item.state!, 'bad')), when(inked(item.problem!, 'warn', points), is(item.state!, 'warn'))]
const online = (item: Item) => is(item.online!, true)
const rates = (item: Item) => line(10, rate('down', item.down!), rate('up', item.up!))
const top = heading('dns', 'Clients')

const base = widget('satorusaka.qui.clients', '1.0.0', 'Clients', [clients], {
  '4x3..4x8': column(6, top, scrolling(clients.entries, { limit: most.clients, air: 8, row: item => lines(4,
    row(7, mark(item), wide(name(item['entry.name']!, 14)), ...trouble(item), when(quiet(item.free!), is(item.state!, 'good'))),
    when(row(8, wide(quiet(item.seeding!)), rates(item)), online(item))) })),
  '4x2': column(6, top, scrolling(clients.entries, { limit: most.clients, air: 5, row: item => row(7, mark(item, 15), wide(name(item['entry.name']!)), either(...trouble(item)), when(rates(item), is(item.state!, 'good'))) })),
  '2x2': column(0, when(first(clients.entries, item => column(0,
    when(spread(4, line(6, mark(item), name(item['entry.name']!, 14)), lines(3, rate('down', item.down!, 13), rate('up', item.up!, 13)), lines(1, quiet(item.free!), quiet(item.seeding!))), online(item)),
    when(spread(4, heading('dns', item['entry.name']!), line(0, mark(item, 32)), either(...trouble(item, 13))), is(item.online!, false)))), single(clients)),
    when(column(6, top, scrolling(clients.entries, { limit: most.clients, air: 5, row: item => row(6, wide(name(item['entry.name']!)), mark(item)) })), several(clients))),
}, {}, palette)

const client = (down: string, up: string, free: string, seeds: number) => ({ state: 'good', problem: '', online: true, seeds, down, up, free: `${free} free`, seeding: `${seeds} seeding` })
export const sample = client('18.4 MB/s', '4.2 MB/s', '1.8 TB', 84)
export const second = client('0 B/s', '6.7 MB/s', '412 GB', 212)
export default preview(base, { reports: { clients: on(['Home', sample], ['Seedbox', second]) } })
