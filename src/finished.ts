import { icon, input, joined, level, paint, preview, setting, text, toggleSetting, value, when, widget } from 'haku-sdk/widgets'
import { finished as capability, most } from './capabilities.ts'
import { ago, column, elapsed, first, heading, is, line, lines, missing, named, on, palette, quiet, row, scrolling, several, single, size, some, spread, wide } from './parts.ts'

const finished = input('finished', capability.name, { multiple: { max: most.clients, combine: { count: 'sum', today: 'sum', items: { by: ['at'], descending: true } } } })
const f = finished.all
const settings = { names: toggleSetting('Show names', true) }
const shown = setting(settings, 'names')
const any = some(f('count')), none = is(f('count'), 0)
const done = (points: number) => paint(icon('check_circle', undefined, points, true), 'good')
const top = heading('download_done', 'Finished', missing(finished.missing), when(line(3, value(f('today'), { digits: 0, level: 'secondary', typography: size(12) }), quiet('today')), some(f('today'))))
const empty = level(text('Nothing finished yet', 'body', { ...size(13), lines: 2 }), 'secondary')
const nothing = when(empty, none)

const base = widget('satorusaka.qui.finished', '1.0.0', 'Finished', [finished], {
  '4x3..4x8': column(6, top, when(scrolling(f('items'), { limit: most.finished, air: 5, row: item => row(10, done(18), wide(lines(1, named(item, shown), when(quiet(item.size!, 11, 'tertiary'), single(finished)), when(quiet(joined(' · ', item.size!, item['entry.name']!), 11, 'tertiary'), several(finished)))), elapsed(item.at!)) }), any), nothing),
  '4x2': column(4, top, when(scrolling(f('items'), { limit: most.finished, air: 3, row: item => row(8, done(15), wide(named(item, shown)), elapsed(item.at!)) }), any), nothing),
  '2x2': column(0, when(first(f('items'), item => spread(4, heading('download_done', 'Finished'), line(0, done(34)), lines(1, named(item, shown), ago(item.at!)))), any),
    when(spread(4, heading('download_done', 'Finished'), empty), none)),
}, settings, palette)

const torrent = (id: number, name: string, size: string, at: string) => ({ id: `1/${id}`, name, plain: `${size} torrent`, size, at })
export const sample = { count: 84, today: 2, items: [
  torrent(1, 'openSUSE-Leap-16.0-offline.iso', '4.2 GB', '2026-12-12T09:29:00Z'), torrent(3, 'kali-linux-2026.4-installer.iso', '4.4 GB', '2026-12-12T04:35:00Z'),
  torrent(4, 'nixos-26.05-plasma6.iso', '3.5 GB', '2026-12-11T09:00:00Z'), torrent(6, 'raspios-trixie-arm64.img.xz', '1.2 GB', '2026-12-10T08:00:00Z'),
] }
/** A second client, for the previews. */
export const second = { count: 212, today: 1, items: [torrent(2, 'Rocky-10.1-x86_64-minimal.iso', '1.9 GB', '2026-12-12T07:40:00Z'), torrent(5, 'proxmox-ve-9.1.iso', '1.6 GB', '2026-12-11T08:00:00Z')] }
export default preview(base, { reports: { finished: on(['Home', sample], ['Seedbox', second]) } })
