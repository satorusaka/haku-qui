import { add, button, capsule, div, fitList, frame, icon, input, mapClamp, max, modify, mul, pager, paint, preview, rect, scene, sceneSize, setting, stack, sub, toggleSetting, when, widget } from 'haku-sdk/widgets'
import { above, bar, bars, most, speed as capability } from './capabilities.ts'
import { apart, arrow, either, heading, is, line, lines, missing, name, on, palette, quiet, row, several, single, some, spread, total, wide } from './parts.ts'

const every = Array.from({ length: bars }, (_, index) => index)
const speed = input('speed', capability.name, { multiple: { max: most.clients, combine: {
  down: 'sum', up: 'sum', downSmall: 'sum', upSmall: 'sum', slowed: 'sum', peak: 'sum', ...Object.fromEntries(every.flatMap(index => [[bar('down', index), 'sum' as const], [bar('up', index), 'sum' as const]])),
} } })
const f = speed.all
const settings = { control: toggleSetting('Allow slowing down', false) }

/** The last hour: downloads above the line, uploads below it, on one scale. */
const graph = (height: number, gap = 3) => {
  const middle = Math.round(height * above), below = height - middle
  const across = div(sub(sceneSize.width, gap * (bars - 1)), bars), full = max(f('peak'), 1)
  return modify(scene('fill', every.flatMap(index => {
    const left = mul(add(across, gap), index)
    const down = mapClamp(f(bar('down', index)), 0, mul(full, above), 1.5, middle - 1), up = mapClamp(f(bar('up', index)), 0, mul(full, 1 - above), 1.5, below - 1)
    return [rect(left, sub(middle - 1, down), across, down, 'down', 1.5), rect(left, middle + 1, across, up, 'up', 1.5)]
  }), { equivalent: f('down') }), frame({ width: 'fill', height }))
}
const figure = (way: 'down' | 'up', points: number) => total(f(way), f(`${way}Small`), points, 'light', points > 24 ? 13 : 12)
const labelled = (way: 'down' | 'up', points: number) => lines(0, line(4, arrow(way), quiet(way === 'down' ? 'Download' : 'Upload')), line(0, figure(way, points)))
const short = (way: 'down' | 'up') => line(6, arrow(way, 15), total(f(way), f(`${way}Small`), 14, 'medium'))
const slowMark = when(line(4, paint(icon('speed', undefined, 14), 'warn'), quiet('Slow')), some(f('slowed')))
const top = heading('swap_vert', 'Speed', missing(speed.missing), slowMark)

/** One client at a time, because its button is for that client alone. */
const perClient = fitList(speed.entries, { limit: most.clients, key: item => item['entry.key']!, overflow: 'page', row: item => {
  const tap = (action: 'slow' | 'normal', label: string) => when(button(undefined, speed.action(action), { label, icon: 'speed', show: 'both', shape: 'pill', size: 'small', busy: [is(item['own.busy']!, true)] }), is(item['own.slow']!, action === 'normal'), is(setting(settings, 'control'), true))
  return modify(row(8, wide(lines(1, when(quiet(item['own.today']!), single(speed)), when(quiet(item['own.free']!), single(speed)), when(name(item['entry.name']!, 12), several(speed)), when(quiet(item['own.both']!, 11), several(speed)))),
    tap('slow', 'Slow down'), tap('normal', 'Full speed')), frame({ width: 'fill', height: 40 }))
} })

const base = widget('satorusaka.qui.speed', '1.0.0', 'Speed', [speed], {
  '4x4': stack({ axis: 'vertical', align: 'stretch', justify: 'start', gap: 8, fill: true }, heading('swap_vert', 'Speed', missing(speed.missing), slowMark, pager()),
    stack({ axis: 'horizontal', gap: 18, align: 'start' }, wide(labelled('down', 34)), wide(labelled('up', 34))),
    lines(5, graph(106, 4), apart(8, quiet('1 hour ago', 11, 'tertiary'), quiet('Now', 11, 'tertiary'))), perClient),
  '4x2': spread(6, top, row(16, modify(lines(6, labelled('down', 22), labelled('up', 22)), frame({ width: 104 })), wide(graph(92)))),
  '2x2': spread(6, lines(2, line(5, arrow('down', 16), figure('down', 24)), line(5, arrow('up', 16), figure('up', 24))), graph(54)),
  '2x1': capsule(row(12, lines(1, short('down'), short('up')))),
}, settings, palette)

const hour = [1.4, 9.2, 13.7, 5, 2.8, 14.7, 16.4, 7.3, 9.5, 17.4, 15.9, 18.4]
const client = (down: number, up: number, share: number, free: string, today: string) => ({
  down, up, downSmall: Math.round(down * 1024), upSmall: Math.round(up * 1024), slowed: 0, own: { slow: false, busy: false, free: `${free} free`, today: `${today} today`, both: `${today} today · ${free} free` }, peak: Math.round(18.4 / above * share * 1024),
  ...Object.fromEntries(every.flatMap(index => [[bar('down', index), Math.round(hour[index]! * share * 1024)], [bar('up', index), Math.round(up * (0.5 + index * 37 % 25 / 50) * 1024)]])),
})
export const sample = client(18.4, 4.2, 1, '1.8 TB', '46 GB')
/** A second client, for the previews. */
export const second = client(1.2, 2.1, 0.1, '412 GB', '3.1 GB')
export default preview(base, { reports: { speed: on(['Home', sample]) } })
