import { button, capsule, icon, input, pager, paint, preview, setting, text, toggleSetting, value, when, widget } from 'haku-sdk/widgets'
import type { WidgetNode } from 'haku-sdk/widgets'
import { downloads as capability, most } from './capabilities.ts'
import { ago, apart, bar, column, either, first, heading, is, line, lines, missingShort, name, named, pages, palette, quiet, row, size, some, spread, wide } from './parts.ts'
import type { Item } from './parts.ts'

const downloads = input('downloads', capability.name)
const f = (field: string) => downloads.field(field)
const settings = { control: toggleSetting('Allow pause and resume', false), names: toggleSetting('Show names', true) }
const allowed = is(setting(settings, 'control'), true)
const shown = setting(settings, 'names')
const going = some(f('count')), idle = is(f('count'), 0)

const inks = { down: 'down', stuck: 'warn', idle: 'idle' }
const progress = (item: Item, height: number) => lines(0, ...Object.entries(inks).map(([state, ink]) => when(bar(item.percent!, height, ink), is(item.state!, state))))
const tap = (item: Item, action: 'pause' | 'resume', label: string, glyph: 'pause' | 'play_arrow') => when(button(undefined, downloads.action(action), {
  label, show: 'icon', icon: glyph, filled: true, shape: 'round', size: 'small', args: { id: item.id! }, busy: [is(item.busy!, true)],
}), is(item.paused!, action === 'resume'), allowed)
const controls = (item: Item) => [tap(item, 'pause', 'Pause', 'pause'), tap(item, 'resume', 'Resume', 'play_arrow')]

const whole = (item: Item) => row(12, wide(lines(4, named(item, shown), progress(item, 4), apart(8, quiet(item.note!, 11), quiet(item.left!, 11)))), ...controls(item))
const tight = (item: Item) => row(12, wide(lines(6, row(8, wide(named(item, shown)), quiet(item.left!)), progress(item, 4))), ...controls(item))
const nothing = (points: number, ...before: WidgetNode[]) => lines(1, text('Nothing downloading', 'body', { ...size(points, 'medium'), lines: 2 }), when(line(3, ...before, ago(f('lastAt'))), { field: f('lastAt'), present: true }))
const top = (...end: WidgetNode[]) => heading('download', 'Downloads', missingShort(f('away')), ...end)

const base = widget('satorusaka.qui.downloads', '1.0.0', 'Downloads', [downloads], {
  '4x4': column(8, top(pager()), when(pages(f('items'), { limit: most.downloads, air: 5, row: whole }), going), when(nothing(15, quiet('Last one')), idle)),
  '4x2': column(4, top(pager()), when(pages(f('items'), { limit: most.downloads, air: 5, row: tight }), going), when(nothing(15, quiet('Last one')), idle)),
  '2x2': column(0,
    when(first(f('items'), item => spread(4, top(), value(item.percent!, { digits: 0, unit: '%', unitStyle: 'compact', typography: size(32, 'light') }),
      lines(5, named(item, shown), progress(item, 5), either(when(line(3, quiet(item.left!), quiet('left')), is(item.state!, 'down'), { field: item.left!, equals: '', not: true }), when(quiet(item.left!), { field: item.state!, equals: 'down', not: true }))))), going),
    when(spread(4, top(), line(0, paint(icon('download_done', undefined, 32), 'good')), nothing(13)), idle)),
  '2x1': capsule(row(12, when(paint(icon('download', undefined, 24), 'down'), going), when(paint(icon('download_done', undefined, 24), 'good'), idle),
    wide(lines(0, name(f('headline'), 15), either(when(quiet(f('speed')), going), when(ago(f('lastAt')), idle, { field: f('lastAt'), present: true })))))),
}, settings, palette)

const torrent = (id: number, name: string, whole: string, note: string, left: string, percent: number, state: keyof typeof inks = 'down', paused = false) =>
  ({ id: `1/${id}`, name, plain: `${whole} download`, state, note, left, percent, paused, busy: false })
export const sample = {
  count: 5, headline: '4 active', speed: '18.4 MB/s', away: 0, lastAt: '2026-12-12T09:29:00Z', items: [
    torrent(3, 'debian-13.2.0-netinst.iso', '790 MB', '590 of 790 MB · 2.1 MB/s', '2 min', 75), torrent(1, 'ubuntu-26.04-desktop-amd64.iso', '5.9 GB', '3.8 of 5.9 GB · 9.1 MB/s', '4 min', 64),
    torrent(2, 'Fedora-Workstation-43.iso', '2.6 GB', '910 MB of 2.6 GB · 7.2 MB/s', '4 min', 35), torrent(4, 'archlinux-2026.12.01.iso', '1.4 GB', '140 MB of 1.4 GB', 'No peers', 10, 'stuck'),
    torrent(5, 'linuxmint-22.2-cinnamon.iso', '2.9 GB', '1.2 of 2.9 GB', 'Paused', 41, 'idle', true),
  ],
}
export default preview(base, { reports: { downloads: sample } })
