import { button, capsule, frame, icon, input, mapClamp, modify, paint, preview, rect, repeatList, scene, sceneSize, setting, stack, sub, text, toggleSetting, when, widget } from 'haku-sdk/widgets'
import { above, bars, speed as capability } from './capabilities.ts'
import { apart, arrow, either, heading, is, line, lines, missing, name, palette, quiet, row, size, spread, wide } from './parts.ts'

const speed = input('speed', capability.name)
const f = (field: string) => speed.field(field)
const settings = { control: toggleSetting('Allow slowing down', false) }
const slow = is(f('slow'), true), full = is(f('slow'), false)

/** The last hour: downloads above the line, uploads below it, on one scale. */
const graph = (height: number, gap = 2) => {
  const middle = Math.round(height * above)
  return modify(repeatList(f('graph'), { limit: bars, axis: 'horizontal', gap, fill: true, item: item => {
    const down = mapClamp(item.down!, 0, 100, 1.5, middle - 1)
    return scene('fill', [rect(0, sub(middle - 1, down), sceneSize.width, down, 'down', 1.5), rect(0, middle + 1, sceneSize.width, mapClamp(item.up!, 0, 100, 1.5, height - middle - 1), 'up', 1.5)], { equivalent: item.down! })
  } }), frame({ width: 'fill', height }))
}
const figure = (way: 'down' | 'up', points: number) => stack({ axis: 'horizontal', align: 'baseline', justify: 'start', gap: 4 },
  text(f(`${way}.number`), 'body', { ...size(points, 'light'), lines: 1 }), quiet(f(`${way}.unit`), points > 24 ? 13 : 12))
const labelled = (way: 'down' | 'up', points: number) => lines(0, line(4, arrow(way), quiet(way === 'down' ? 'Download' : 'Upload')), figure(way, points))
const top = heading('swap_vert', 'Speed', missing(f('away')), when(line(4, paint(icon('speed', undefined, 14), 'warn'), quiet('Slow')), slow))
const tap = (action: 'slow' | 'normal', label: string) => button(undefined, speed.action(action), { label, icon: 'speed', show: 'both', shape: 'pill', size: 'small', busy: [is(f('busy'), true)] })
const control = when(either(when(tap('slow', 'Slow down'), full), when(tap('normal', 'Full speed'), slow)), is(setting(settings, 'control'), true))

const base = widget('satorusaka.qui.speed', '1.0.0', 'Speed', [speed], {
  '4x4': spread(10, top, stack({ axis: 'horizontal', gap: 18, align: 'start' }, wide(labelled('down', 34)), wide(labelled('up', 34))),
    lines(5, graph(110, 3), apart(8, quiet('1 hour ago', 11, 'tertiary'), quiet('Now', 11, 'tertiary'))),
    row(8, wide(lines(1, when(quiet(f('today')), { field: f('today'), present: true }), quiet(f('free')))), control)),
  '4x2': spread(6, top, row(16, modify(lines(6, labelled('down', 22), labelled('up', 22)), frame({ width: 104 })), wide(graph(92)))),
  '2x2': spread(6, lines(2, line(5, arrow('down', 16), figure('down', 24)), line(5, arrow('up', 16), figure('up', 24))), graph(54)),
  '2x1': capsule(row(12, lines(1, line(6, arrow('down', 15), name(f('down.text'), 14)), line(6, arrow('up', 15), name(f('up.text'), 14))))),
}, settings, palette)

const down = [6, 8, 30, 61, 66, 70, 40, 9, 6, 22, 58, 88, 85, 78, 44, 28, 31, 63, 82, 91, 79, 90, 71, 84]
export const sample = {
  down: { text: '18.4 MB/s', number: '18.4', unit: 'MB/s' }, up: { text: '4.2 MB/s', number: '4.2', unit: 'MB/s' }, slow: false, busy: false, away: 0,
  free: '1.8 TB free', today: '46 GB today', graph: down.map((down, index) => ({ down, up: 18 + index * 37 % 25 + (index % 9 > 5 ? 14 : 0) })),
}
export default preview(base, { reports: { speed: sample } })
