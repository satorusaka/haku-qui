var __module = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/module.ts
  var module_exports = {};
  __export(module_exports, {
    catalog: () => catalog,
    identify: () => identify,
    invoke: () => invoke,
    refresh: () => refresh
  });

  // node_modules/haku-sdk/lib/chunk-M73TU4LD.js
  var sandboxUnavailableModules = [
    "assert",
    "async_hooks",
    "buffer",
    "child_process",
    "cluster",
    "crypto",
    "dgram",
    "diagnostics_channel",
    "dns",
    "domain",
    "events",
    "fs",
    "fs/promises",
    "http",
    "http2",
    "https",
    "inspector",
    "module",
    "net",
    "os",
    "path",
    "perf_hooks",
    "process",
    "querystring",
    "readline",
    "repl",
    "stream",
    "string_decoder",
    "sys",
    "timers",
    "tls",
    "trace_events",
    "tty",
    "url",
    "util",
    "v8",
    "vm",
    "wasi",
    "worker_threads",
    "zlib"
  ];
  var builtins = new RegExp(`^(node:.*|${sandboxUnavailableModules.map((name) => name.replace("/", "\\/")).join("|")})(\\/.*)?$`);
  function defineRuntimeModule(module) {
    return module;
  }

  // node_modules/haku-sdk/lib/extension.js
  function defineCapability(definition) {
    return definition;
  }

  // src/capabilities.ts
  var count = { type: "number" };
  var flag = { type: "boolean" };
  var words = (maxLength) => ({ type: "string", maxLength });
  var maybe = (maxLength) => ({ type: "string", maxLength, nullable: true });
  var object = (properties) => ({ type: "object", required: Object.keys(properties), properties });
  var list = (maxItems, items) => ({ type: "array", maxItems, items });
  var none = { args: object({}) };
  var most = { downloads: 48, finished: 40, clients: 8 };
  var bars = 12;
  var above = 0.68;
  var bar = (way, index) => `${way}${index}`;
  var state = { type: "string", maxLength: 8, enum: ["down", "stuck", "idle"] };
  var downloads = defineCapability({
    name: "satorusaka.qui.downloads.v1",
    report: object({
      count,
      active: count,
      down: count,
      downSmall: count,
      lastAt: maybe(32),
      items: list(most.downloads, object({
        id: words(80),
        place: count,
        name: words(120),
        plain: words(40),
        state,
        note: words(64),
        left: words(32),
        percent: count,
        paused: flag,
        busy: flag
      }))
    }),
    actions: { pause: { args: object({ id: words(80) }) }, resume: { args: object({ id: words(80) }) } }
  });
  var speed = defineCapability({
    name: "satorusaka.qui.speed.v1",
    report: object({
      down: count,
      up: count,
      downSmall: count,
      upSmall: count,
      slowed: count,
      peak: count,
      own: object({ slow: flag, busy: flag, free: words(24), today: words(24), both: words(48) }),
      ...Object.fromEntries(Array.from({ length: bars }, (_, index) => [[bar("down", index), count], [bar("up", index), count]]).flat())
    }),
    actions: { slow: none, normal: none }
  });
  var finished = defineCapability({
    name: "satorusaka.qui.finished.v1",
    report: object({
      count,
      today: count,
      items: list(most.finished, object({ id: words(80), name: words(120), plain: words(40), size: words(16), at: words(32) }))
    }),
    actions: {}
  });
  var clients = defineCapability({
    name: "satorusaka.qui.clients.v1",
    report: object({
      state: { type: "string", maxLength: 4, enum: ["good", "warn", "bad"] },
      problem: words(32),
      online: flag,
      seeds: count,
      down: words(16),
      up: words(16),
      free: words(24),
      seeding: words(24)
    }),
    actions: {}
  });

  // src/module.ts
  var second = 1e3;
  var minute = 60 * second;
  var hour = 60 * minute;
  var fresh = { read: 8 * second, today: 5 * minute };
  var patience = 30 * second;
  var regret = minute;
  var slot = hour / bars;
  var keyOf = ({ id }) => `client:${id}`;
  var sensors = [
    { key: "downloading", label: "Downloading", icon: "download" },
    { key: "down", label: "Download speed", icon: "arrow_downward" },
    { key: "up", label: "Upload speed", icon: "arrow_upward" },
    { key: "free", label: "Free space", icon: "hard_drive" }
  ];
  var unfinished = ["downloading", "stoppedDL", "pausedDL", "checkingResumeData", "error", "missingFiles"];
  var read;
  var listed = "";
  var todays = /* @__PURE__ */ new Map();
  var taps = /* @__PURE__ */ new Map();
  var history;
  var server = (ctx) => (ctx.settings.address.includes("://") ? ctx.settings.address : `http://${ctx.settings.address}`).replace(/\/+$/, "");
  var send = (ctx, path, body) => ctx.fetch(`${server(ctx)}/api${path}`, {
    method: body ? "POST" : "GET",
    headers: { "X-API-Key": ctx.secret("apiKey"), ...body ? { "Content-Type": "application/json" } : {} },
    ...body ? { body: JSON.stringify(body) } : {}
  });
  var refusals = /* @__PURE__ */ new WeakSet();
  var refuse = (ctx, reason) => {
    const refusal = ctx.keyRejected(reason);
    refusals.add(refusal);
    return refusal;
  };
  var unknownKey = (ctx) => refuse(ctx, "qui doesn\u2019t know this key.");
  var lacking = (text) => /needs (\w[\w ]{0,20}: \w{1,10})/.exec(text)?.[1];
  async function get(ctx, path) {
    const response = await send(ctx, path);
    if (response.status === 401) throw unknownKey(ctx);
    if (response.status === 403) {
      const permission = lacking(await response.text());
      throw refuse(ctx, permission ? `Give this key ${permission}.` : "This key may not read torrents.");
    }
    const location = response.headers.location;
    if (response.status >= 300 && response.status < 400 && location) throw new Error(`This address forwards to another. Use ${new URL(location, server(ctx)).origin} instead.`);
    if (response.status === 404) throw new Error("There\u2019s no qui at this address.");
    if (!response.ok) throw new Error(`qui answered ${response.status}.`);
    return response.json().catch(() => {
      throw new Error("There\u2019s no qui at this address.");
    });
  }
  var torrents = (ctx, { id }, status, sort, limit) => get(ctx, `/instances/${id}/torrents?limit=${limit}&sort=${sort}&order=desc&filters=${encodeURIComponent(JSON.stringify({ status }))}`);
  var broken = ({ state: state2 }) => state2 === "error" || state2 === "missingFiles";
  async function readClient(ctx, client) {
    if (!client.connected) return null;
    const [going, done] = await Promise.all([torrents(ctx, client, unfinished, "dlspeed", most.downloads), torrents(ctx, client, ["completed"], "completion_on", most.finished)]);
    const state2 = going.serverState ?? {};
    const downloads2 = (going.torrents ?? []).filter((torrent) => !(broken(torrent) && torrent.progress >= 1));
    return {
      client,
      downloads: downloads2,
      count: going.total - (going.torrents ?? []).length + downloads2.length,
      finished: (done.torrents ?? []).filter(({ completion_on }) => completion_on > 0),
      finishedCount: done.total,
      seeding: going.counts?.status?.seeding ?? 0,
      down: state2.dl_info_speed ?? 0,
      up: state2.up_info_speed ?? 0,
      free: state2.free_space_on_disk ?? null,
      slow: state2.use_alt_speed_limits ?? false
    };
  }
  async function current(ctx) {
    if (read && ctx.now() - read.at < fresh.read) return read;
    const found = await get(ctx, "/instances");
    if (!Array.isArray(found)) throw new Error("There\u2019s no qui at this address.");
    const clients2 = found.filter(({ isActive }) => isActive).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id).slice(0, most.clients);
    const reading = { at: ctx.now(), clients: clients2, found: clients2.map((client) => readClient(ctx, client).catch((error) => {
      if (refusals.has(error)) throw error;
      return null;
    })) };
    for (const one of reading.found) one.catch(() => {
      if (read === reading) read = void 0;
    });
    read = reading;
    await remember(ctx, reading);
    return reading;
  }
  async function remember(ctx, reading) {
    history ??= await ctx.store.get("speeds") ?? {};
    const now = Math.floor(reading.at / slot);
    const kept = {};
    for (const one of await Promise.all(reading.found)) {
      if (!one) continue;
      const slots = history[one.client.id] ??= {};
      const [down, up, readings] = slots[now] ?? [0, 0, 0];
      slots[now] = [down + one.down, up + one.up, readings + 1];
    }
    for (const { id } of reading.clients) {
      const slots = Object.entries(history[id] ?? {}).filter(([at]) => Number(at) > now - bars && Number(at) <= now);
      if (slots.length) kept[id] = Object.fromEntries(slots);
    }
    history = kept;
    await ctx.store.set("speeds", kept);
  }
  async function today(ctx, { id }) {
    const known = todays.get(id);
    if (known && ctx.now() - known.at < fresh.today) return known.bytes;
    const from = ctx.time.midnight(ctx.time.date(ctx.now()));
    const bytes = await get(ctx, `/instances/${id}/transfer-history?bucket=total&groupBy=tracker&from=${encodeURIComponent(new Date(from).toISOString())}`).then(({ rows }) => rows.length ? rows.reduce((sum, { downloaded }) => sum + downloaded, 0) : null, () => null);
    todays.set(id, { at: ctx.now(), bytes });
    return bytes;
  }
  var units = ["B", "KB", "MB", "GB", "TB", "PB"];
  function size(bytes, unit = Math.max(0, units.findIndex((_, index) => bytes < 1e3 * 1024 ** index))) {
    const amount = bytes / 1024 ** unit;
    return [unit > 1 && amount < 100 ? String(Math.round(amount * 10) / 10) : String(Math.round(amount)), units[unit]];
  }
  var sized = (bytes) => size(bytes).join(" ");
  var rate = (bytes) => `${sized(bytes)}/s`;
  var part = (done, all) => {
    const [a, unit] = size(done), [b, whole] = size(all);
    return unit === whole ? `${a} of ${b} ${unit}` : `${a} ${unit} of ${b} ${whole}`;
  };
  function left(seconds) {
    if (!(seconds > 0) || seconds >= 864e4) return "";
    const minutes = Math.max(1, Math.round(seconds / 60));
    return minutes < 60 ? `${minutes} min` : minutes < 48 * 60 ? `${Math.round(minutes / 60)} h` : `${Math.round(minutes / 1440)} days`;
  }
  var place = { down: 0, stuck: 1, idle: 2 };
  var isPaused = ({ state: state2 }) => state2 === "stoppedDL" || state2 === "pausedDL";
  function stateOf({ state: state2, num_seeds, eta, dlspeed }) {
    switch (state2) {
      case "downloading":
      case "forcedDL":
        return ["down", dlspeed ? left(eta) : ""];
      case "metaDL":
      case "forcedMetaDL":
        return ["idle", "Starting"];
      case "stalledDL":
        return ["stuck", num_seeds ? "Stalled" : "No peers"];
      case "queuedDL":
        return ["idle", "Queued"];
      case "stoppedDL":
      case "pausedDL":
        return ["idle", "Paused"];
      case "checkingDL":
      case "checkingResumeData":
        return ["idle", "Checking"];
      case "missingFiles":
        return ["stuck", "Files missing"];
      case "error":
        return ["stuck", "Error"];
      default:
        return ["idle", "Starting"];
    }
  }
  function waiting(key, now) {
    const tap = taps.get(key);
    if (!tap || tap.problem || tap.want !== now) return tap;
    taps.delete(key);
  }
  function forgetTaps(now) {
    for (const [key, { at, problem }] of taps) if (now - at > (problem ? regret : patience)) taps.delete(key);
  }
  var rounded = (bytes, power) => Math.round(bytes / 1024 ** power * 100) / 100;
  var adding = (bytes) => [rounded(bytes, 2), Math.round(bytes / 1024)];
  function downloadsReport(reading) {
    const [down, downSmall] = adding(reading.down);
    const items = reading.downloads.map((torrent) => {
      const [state2, words2] = stateOf(torrent);
      const id = `${reading.client.id}/${torrent.hash}`, paused = isPaused(torrent);
      const tap = waiting(id, paused ? "pause" : "resume");
      const amount = torrent.size > 0 ? part(torrent.completed, torrent.size) : "Size not known yet";
      return {
        id,
        name: torrent.name.slice(0, 120),
        plain: torrent.size > 0 ? `${sized(torrent.size)} download` : "Download",
        state: state2,
        // The one closest to done comes first, which moves less than an order by speed would.
        place: (place[state2] + Number(paused)) * 10 + 1 - torrent.progress,
        note: tap?.problem ?? (state2 === "down" ? `${amount} \xB7 ${rate(torrent.dlspeed)}` : amount),
        left: words2,
        // Never 100 before it is done.
        percent: Math.min(99, Math.max(0, Math.floor(torrent.progress * 100))),
        paused,
        busy: Boolean(tap && !tap.problem)
      };
    }).sort((a, b) => a.place - b.place);
    const last = reading.finished[0]?.completion_on;
    return { count: reading.count, active: reading.count - items.filter(({ paused }) => paused).length, down, downSmall, lastAt: last ? new Date(last * second).toISOString() : null, items };
  }
  async function speedReport(ctx, { client, down, up, slow, free }) {
    const now = Math.floor(ctx.now() / slot);
    const hour2 = Array.from({ length: bars }, (_, index) => {
      const [sumDown, sumUp, readings] = history?.[client.id]?.[now - bars + 1 + index] ?? [0, 0, 1];
      return { down: sumDown / readings, up: sumUp / readings };
    });
    const downloaded = await today(ctx, client);
    const words2 = { free: free === null ? "" : `${sized(free)} free`, today: downloaded === null ? "" : `${sized(downloaded)} today` };
    const [mbDown, kbDown] = adding(down), [mbUp, kbUp] = adding(up);
    return {
      down: mbDown,
      downSmall: kbDown,
      up: mbUp,
      upSmall: kbUp,
      slowed: Number(slow),
      own: { slow, busy: Boolean(waiting(`speed/${client.id}`, slow ? "slow" : "normal")), ...words2, both: [words2.today, words2.free].filter(Boolean).join(" \xB7 ") },
      // One scale for both directions, so a bar twice as long is twice as fast on either side of the line.
      peak: Math.round(Math.max(0, ...hour2.map(({ down: down2 }) => down2 / above), ...hour2.map(({ up: up2 }) => up2 / (1 - above))) / 1024),
      ...Object.fromEntries(hour2.flatMap(({ down: down2, up: up2 }, index) => [[bar("down", index), Math.round(down2 / 1024)], [bar("up", index), Math.round(up2 / 1024)]]))
    };
  }
  function finishedReport(ctx, { client, finished: finished2, finishedCount }) {
    const midnight = Date.parse(new Date(ctx.time.midnight(ctx.time.date(ctx.now()))).toISOString());
    return {
      count: finishedCount,
      today: finished2.filter(({ completion_on }) => completion_on * second >= midnight).length,
      items: finished2.map(({ hash, name, size: bytes, completion_on }) => ({
        id: `${client.id}/${hash}`,
        name: name.slice(0, 120),
        plain: `${sized(bytes)} torrent`,
        size: sized(bytes),
        at: new Date(completion_on * second).toISOString()
      }))
    };
  }
  function clientReport({ connectionStatus }, reading) {
    if (!reading) return { state: "bad", problem: "Can\u2019t connect", online: false, seeds: 0, down: "", up: "", free: "", seeding: "" };
    const cut = connectionStatus === "disconnected";
    return {
      state: cut ? "warn" : "good",
      problem: cut ? "No network" : "",
      online: true,
      seeds: reading.seeding,
      down: rate(reading.down),
      up: rate(reading.up),
      free: reading.free === null ? "" : `${sized(reading.free)} free`,
      seeding: `${reading.seeding} seeding`
    };
  }
  function sensorValue(sensor, { downloads: downloads2, down, up, free }) {
    switch (sensor) {
      case "downloading":
        return { value: downloads2.filter((torrent) => !isPaused(torrent) && !broken(torrent)).length, digits: 0 };
      case "down":
        return { value: rounded(down, 2), unit: "MB/s", digits: 1 };
      case "up":
        return { value: rounded(up, 2), unit: "MB/s", digits: 1 };
      default:
        return free === null ? null : { value: rounded(free, 3), unit: "GB", digits: 0 };
    }
  }
  var signature = (clients2) => JSON.stringify(clients2.map(({ id, name }) => [id, name]));
  var capabilities = [downloads.name, speed.name, finished.name, clients.name];
  var { identify, catalog, refresh, invoke } = defineRuntimeModule({
    async identify(ctx) {
      const { setupRequired } = await (await ctx.fetch(`${server(ctx)}/api/auth/check-setup`)).json();
      if (setupRequired) throw new Error("Finish setting up qui first.");
      return setupRequired === false ? "qui" : null;
    },
    async catalog(ctx) {
      read = void 0;
      const from = await current(ctx);
      await Promise.all(from.found);
      listed = signature(from.clients);
      return from.clients.flatMap((client, order) => {
        const own = keyOf(client);
        return [
          { key: own, label: client.name.slice(0, 120) || "qBittorrent", icon: "dns", order, capabilities },
          ...sensors.map(({ key, label, icon }) => ({ key: `${own}/${key}`, label, icon, order, partOf: own, capabilities: ["sensor.number.v1"] }))
        ];
      });
    },
    async refresh(ctx, keys) {
      const from = await current(ctx);
      const readings = await Promise.all(from.found);
      forgetTaps(ctx.now());
      if (listed !== signature(from.clients) || [...taps.values()].some(({ problem }) => !problem)) await ctx.resources.reload();
      const reports = await Promise.all(keys.map(async (key) => {
        const [own, sensor] = key.split("/");
        const index = from.clients.findIndex((client2) => keyOf(client2) === own);
        const client = from.clients[index], reading = readings[index];
        if (sensor) return [{ key, capability: "sensor.number.v1", value: reading ? sensorValue(sensor, reading) : null }];
        return [
          { key, capability: downloads.name, value: reading ? downloadsReport(reading) : null },
          { key, capability: speed.name, value: reading ? await speedReport(ctx, reading) : null },
          { key, capability: finished.name, value: reading ? finishedReport(ctx, reading) : null },
          // This one is about being away, so it always has something to say.
          { key, capability: clients.name, value: client ? clientReport(client, reading ?? null) : null }
        ];
      }));
      return reports.flat();
    },
    async invoke(ctx, { key, capability, action, args }) {
      const from = await current(ctx);
      const client = from.clients.find((client2) => keyOf(client2) === key);
      if (!client?.connected) return "declined";
      const tap = async (id, path, body) => {
        const response = await send(ctx, path, body);
        if (response.status === 401) throw unknownKey(ctx);
        const permission = response.status === 403 ? lacking(await response.text()) : void 0;
        const problem = response.ok ? void 0 : permission ? `Key needs ${permission}` : "That didn\u2019t work";
        if (problem) ctx.log("warn", permission ? `Give the key ${permission} in qui for this button.` : `qui answered ${response.status} to ${action}.`);
        taps.set(id, { want: action, at: ctx.now(), problem });
        return !problem;
      };
      const finish = async (worked) => {
        read = void 0;
        await ctx.resources.reload();
        return worked ? "accepted" : "declined";
      };
      if (capability === downloads.name && (action === "pause" || action === "resume")) {
        const [, id, hash] = /^(\d+)\/([0-9a-f]{40,64})$/i.exec(String(args.id)) ?? [];
        if (!hash || String(client.id) !== id) return "declined";
        return finish(await tap(String(args.id), `/instances/${id}/torrents/bulk-action`, { action, hashes: [hash] }));
      }
      if (capability === speed.name && (action === "slow" || action === "normal")) {
        const path = `/instances/${client.id}/alternative-speed-limits`;
        const { enabled } = await get(ctx, path);
        return finish(enabled === (action === "slow") || await tap(`speed/${client.id}`, `${path}/toggle`, {}));
      }
      return "declined";
    }
  });
  return __toCommonJS(module_exports);
})();
