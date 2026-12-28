import { defineExtension } from 'haku-sdk/extension'
import { clients, downloads, finished, speed } from './src/capabilities.ts'
import { complications } from './src/complications.ts'
import clientsWidget from './src/clients.ts'
import downloadsWidget from './src/downloads.ts'
import finishedWidget from './src/finished.ts'
import speedWidget from './src/speed.ts'

export default defineExtension({
  id: 'satorusaka.qui',
  title: 'qui',
  description: 'What qBittorrent is downloading, how fast, and what just finished, from your own qui.',
  icon: 'download',
  iconFile: 'icon.png',
  repository: 'satorusaka/haku-qui',
  version: '1.1.0',
  haku: '0.3.0',
  widgets: [downloadsWidget, speedWidget, finishedWidget, clientsWidget],
  complications,
  capabilities: [downloads, speed, finished, clients],
  settings: [
    { key: 'address', label: 'qui address', type: 'address' },
    { key: 'apiKey', label: 'API key', secret: true },
  ],
  apiKey: { setting: 'apiKey', create: { setting: 'address', path: '/settings?tab=api' } },
  runtime: {
    module: 'src/module.ts',
    refreshSeconds: 15,
    actions: true,
    local: [{ setting: 'address', protocols: ['http', 'https'], purpose: 'Reads your torrents from qui, and pauses, resumes or slows them down when you tap a button' }],
    sendTo: { apiKey: ['local:address'] },
  },
})
