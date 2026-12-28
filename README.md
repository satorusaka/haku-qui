# Haku · qui

A Haku extension that shows what qBittorrent is doing, read from your own [qui](https://github.com/autobrr/qui).

![The widgets](docs/widgets-dark.png)

- **Downloads** (2×1, 2×2, 4×2, and 4×3 to 4×8): progress, speed and time left, the one closest to done first. Amber gets nowhere, for example without peers. Grey is paused or waiting. Turn on **Allow pause and resume** in the widget's settings for the buttons.
- **Speed** (2×1, 2×2, 4×2, 4×4): download and upload now, and over the last hour. 4×4 adds what was downloaded today and the free space. **Allow slowing down** adds a button per client for qBittorrent's alternative speed limits.
- **Finished** (2×2, 4×2, and 4×3 to 4×8): the latest finished torrents, and how many finished today.
- **Clients** (2×2, 4×2, and 4×3 to 4×8): each qBittorrent that qui manages: whether it is online, its speeds, free space and how many torrents it seeds.

Each widget shows one client, or up to eight that you pick, added up. A client that doesn't answer is counted as offline. Turn off **Show names** in Downloads and Finished to show a torrent's size in place of its name.

The number downloading, both speeds and each client's free space are sensors, with history.

Full pages can show how many torrents are downloading.

## Set it up

1. In qui, open **Settings › API Keys** and create a key with the permissions below.
2. In Studio, install the extension from `satorusaka/haku-qui`, add the integration, and enter qui's address and the key.

| Permissions | What works |
| --- | --- |
| Instances: read, Torrents: read | Everything but the buttons |
| Instances: read, Torrents: write | Also pause and resume |
| Instances: write, Torrents: read | Also slowing down |

qui has no permission for only pausing: Torrents: write also lets a key delete torrents and files, and Instances: write lets it remove clients. The extension never asks for either. Permissions need qui 1.36 or later; an older key can do everything. A key can also be limited to some clients.

The extension sends the key only to qui's address, and only reads unless someone taps a button. Anyone at the display can tap, so the buttons are off until you turn them on. Never commit a key to this repository.

Needs Haku 0.3.0. Haku reads qui every 15 seconds. The hour of speeds is collected by the extension, so it starts empty. A client's free space is that of the disk it saves to by default.

## Develop

Needs Node 24. `npm install` brings [haku-sdk](https://github.com/satorusaka/Haku/blob/main/docs/sdk/getting-started.md), which has everything else.

| Command | What |
| --- | --- |
| `npm run preview` | The widgets with made-up data, at http://127.0.0.1:5181, following your edits |
| `npm run dev -- --settings settings.json` | The module in Haku's sandbox against your own qui. Git ignores `settings.json`: `{ "address": "192.168.1.20:7476", "apiKey": "…" }` |
| `npm run build` | Rebuilds `release/` and `haku-extension.json` |
| `npm test` | The module in Haku's sandbox against a made-up qui |
| `npm run verify` | Checks the release matches the source, Haku accepts it and every widget fits. Needs Chrome or Chromium |

| Path | What |
| --- | --- |
| `haku.config.ts` | The extension: its version, widgets, settings and what the module may reach |
| `src/module.ts` | The module Haku runs in its sandbox: qui's API to reports |
| `src/capabilities.ts` | What the module reports to the four widgets |
| `src/downloads.ts`, `src/speed.ts`, `src/finished.ts`, `src/clients.ts` | The widgets; `src/parts.ts` holds what they share |
| `src/complications.ts` | The small readings for full pages |
| `release/`, `haku-extension.json` | What Haku installs. Generated: run `npm run build` |

Tested with qui 1.40.0 and qBittorrent 5.3.2.

## Release

Bump `version` in `haku.config.ts` (and a widget's own version if it changed), run `npm run build`, `npm test` and `npm run verify`, commit, then publish a GitHub Release whose tag is `v<version>`.

The icon is qui’s logo from [Dashboard Icons](https://github.com/homarr-labs/dashboard-icons) (Apache License 2.0), resized. It belongs to its owner, who has no part in this extension.
