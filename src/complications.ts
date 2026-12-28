import { concat, defineComplication, fmt, input, setting, textSetting } from 'haku-sdk/widgets'
import { downloads as capability } from './capabilities.ts'
import { sample } from './downloads.ts'

const source = input('downloads', capability.name)
const settings = { label: textSetting('Name', 'qBittorrent') }
const name = setting(settings, 'label')
const active = source.field('active'), count = source.field('count')
// `count` also has the paused ones and those waiting their turn.
const text = fmt.when([{ field: active, above: 0 }], concat(fmt.number(active), ' downloading'),
  fmt.when([{ field: count, above: 0 }], concat(fmt.number(count), ' waiting'), 'Nothing downloading'))

const downloads = defineComplication({
  key: 'satorusaka.qui.downloads-reading', release: '1.0.0', title: 'Downloads', shape: 'inline', inputs: [source], settings,
  content: { icon: 'download', text, label: name, spoken: concat(name, ': ', text), short: name },
  preview: { settings: { label: 'Home' }, reports: { downloads: sample } },
})

export const complications = [downloads]
