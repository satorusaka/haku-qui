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
  var most = { downloads: 48, finished: 40, clients: 16 };
  var bars = 24;
  var above = 0.68;
  var state = { type: "string", maxLength: 8, enum: ["down", "stuck", "idle"] };
  var downloads = defineCapability({
    name: "satorusaka.qui.downloads.v1",
    report: object({
      count,
      headline: words(32),
      speed: words(16),
      away: count,
      lastAt: maybe(32),
      items: list(most.downloads, object({
        id: words(80),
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
      down: object({ text: words(16), number: words(8), unit: words(8) }),
      up: object({ text: words(16), number: words(8), unit: words(8) }),
      slow: flag,
      busy: flag,
      away: count,
      free: words(80),
      today: maybe(24),
      graph: list(bars, object({ down: count, up: count }))
    }),
    actions: { slow: none, normal: none }
  });
  var finished = defineCapability({
    name: "satorusaka.qui.finished.v1",
    report: object({
      count,
      today: count,
      away: count,
      items: list(most.finished, object({ id: words(80), name: words(120), plain: words(40), detail: words(64), at: words(32) }))
    }),
    actions: {}
  });
  var client = { name: words(64), state: { type: "string", maxLength: 4, enum: ["good", "warn", "bad"] }, problem: words(32), online: flag, down: words(16), up: words(16), free: words(24), seeding: words(24) };
  var clients = defineCapability({
    name: "satorusaka.qui.clients.v1",
    report: object({ count, items: list(most.clients, object({ id: words(16), ...client })) }),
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
  var allKey = "all";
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
  async function readClient(ctx, client2) {
    if (!client2.connected) return null;
    const [going, done] = await Promise.all([torrents(ctx, client2, unfinished, "dlspeed", most.downloads), torrents(ctx, client2, ["completed"], "completion_on", most.finished)]);
    const state2 = going.serverState ?? {};
    const downloads2 = (going.torrents ?? []).filter((torrent) => !(broken(torrent) && torrent.progress >= 1));
    return {
      client: client2,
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
    const reading = { at: ctx.now(), clients: clients2, found: clients2.map((client2) => readClient(ctx, client2).catch((error) => {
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
  var rate = (bytes) => {
    const [number, unit] = size(bytes);
    return { text: `${number} ${unit}/s`, number, unit: `${unit}/s` };
  };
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
  var idOf = ({ client: client2 }, { hash }) => `${client2.id}/${hash}`;
  function waiting(key, now) {
    const tap = taps.get(key);
    if (!tap || tap.problem || tap.want !== now) return tap;
    taps.delete(key);
  }
  function forgetTaps(now) {
    for (const [key, { at, problem }] of taps) if (now - at > (problem ? regret : patience)) taps.delete(key);
  }
  function downloadsReport(found, away) {
    const all = found.flatMap((reading) => reading.downloads.map((torrent) => ({ reading, torrent, state: stateOf(torrent) }))).sort((a, b) => place[a.state[0]] - place[b.state[0]] || Number(isPaused(a.torrent)) - Number(isPaused(b.torrent)) || b.torrent.progress - a.torrent.progress || (a.torrent.hash < b.torrent.hash ? -1 : 1));
    const paused = all.filter(({ torrent }) => isPaused(torrent)).length;
    const count2 = found.reduce((sum, reading) => sum + reading.count, 0);
    const last = Math.max(0, ...found.map(({ finished: finished2 }) => finished2[0]?.completion_on ?? 0));
    return {
      count: count2,
      headline: !count2 ? "All done" : paused === count2 ? `${count2} paused` : `${count2 - paused} active`,
      speed: rate(found.reduce((sum, { down }) => sum + down, 0)).text,
      away,
      lastAt: last ? new Date(last * second).toISOString() : null,
      items: all.slice(0, most.downloads).map(({ reading, torrent, state: [state2, words2] }) => {
        const id = idOf(reading, torrent);
        const tap = waiting(id, isPaused(torrent) ? "pause" : "resume");
        const amount = torrent.size > 0 ? part(torrent.completed, torrent.size) : "Size not known yet";
        return {
          id,
          name: torrent.name.slice(0, 120),
          plain: torrent.size > 0 ? `${sized(torrent.size)} download` : "Download",
          state: state2,
          note: tap?.problem ?? (state2 === "down" ? `${amount} \xB7 ${rate(torrent.dlspeed).text}` : amount),
          left: words2,
          // Never 100 before it is done.
          percent: Math.min(99, Math.max(0, Math.floor(torrent.progress * 100))),
          paused: isPaused(torrent),
          busy: Boolean(tap && !tap.problem)
        };
      })
    };
  }
  async function speedReport(ctx, found, away) {
    const now = Math.floor(ctx.now() / slot);
    const hour2 = Array.from({ length: bars }, (_, index) => {
      const sums = found.map(({ client: client2 }) => history?.[client2.id]?.[now - bars + 1 + index]).filter((entry) => entry !== void 0);
      return { down: sums.reduce((sum, [down, , readings]) => sum + down / readings, 0), up: sums.reduce((sum, [, up, readings]) => sum + up / readings, 0) };
    });
    const scale = Math.max(1, ...hour2.map(({ down }) => down / above), ...hour2.map(({ up }) => up / (1 - above)));
    const share = (bytes, of) => Math.round(bytes / of / scale * 1e3) / 10;
    const downloaded = (await Promise.all(found.map(({ client: client2 }) => today(ctx, client2)))).filter((bytes) => bytes !== null);
    const slow = found.some(({ slow: slow2 }) => slow2);
    const busy = found.some(({ client: client2, slow: slow2 }) => waiting(`speed/${client2.id}`, slow2 ? "slow" : "normal"));
    const tight = found.filter(({ free }) => free !== null).sort((a, b) => a.free - b.free)[0];
    return {
      down: rate(found.reduce((sum, { down }) => sum + down, 0)),
      up: rate(found.reduce((sum, { up }) => sum + up, 0)),
      slow,
      busy,
      away,
      free: tight ? `${sized(tight.free)} free${found.length > 1 ? ` on ${tight.client.name}` : ""}`.slice(0, 80) : "",
      today: downloaded.length ? `${sized(downloaded.reduce((sum, bytes) => sum + bytes, 0))} today` : null,
      graph: hour2.map(({ down, up }) => ({ down: share(down, above), up: share(up, 1 - above) }))
    };
  }
  function finishedReport(ctx, found, away, several) {
    const midnight = Date.parse(new Date(ctx.time.midnight(ctx.time.date(ctx.now()))).toISOString());
    const all = found.flatMap((reading) => reading.finished.map((torrent) => ({ reading, torrent }))).sort((a, b) => b.torrent.completion_on - a.torrent.completion_on);
    return {
      count: found.reduce((sum, { finishedCount }) => sum + finishedCount, 0),
      today: all.filter(({ torrent }) => torrent.completion_on * second >= midnight).length,
      away,
      items: all.slice(0, most.finished).map(({ reading, torrent }) => ({
        id: idOf(reading, torrent),
        name: torrent.name.slice(0, 120),
        plain: `${sized(torrent.size)} torrent`,
        detail: `${sized(torrent.size)}${several ? ` \xB7 ${reading.client.name}` : ""}`.slice(0, 64),
        at: new Date(torrent.completion_on * second).toISOString()
      }))
    };
  }
  var clientsReport = (from) => ({
    count: from.length,
    items: from.map(({ client: client2, reading }) => {
      const [state2, problem] = !reading ? ["bad", "Can\u2019t connect"] : client2.connectionStatus === "disconnected" ? ["warn", "No network"] : ["good", ""];
      return {
        id: String(client2.id),
        name: client2.name.slice(0, 64) || "qBittorrent",
        state: state2,
        problem,
        online: Boolean(reading),
        down: reading ? rate(reading.down).text : "",
        up: reading ? rate(reading.up).text : "",
        free: reading?.free != null ? `${sized(reading.free)} free` : "",
        seeding: reading ? `${reading.seeding} seeding` : ""
      };
    })
  });
  var rounded = (bytes, power) => Math.round(bytes / 1024 ** power * 100) / 100;
  function sensorValue(sensor, found) {
    const sum = (of) => found.reduce((total, reading) => total + of(reading), 0);
    switch (sensor) {
      case "downloading":
        return { value: sum(({ downloads: downloads2 }) => downloads2.filter((torrent) => !isPaused(torrent) && !broken(torrent)).length), digits: 0 };
      case "down":
        return { value: rounded(sum(({ down }) => down), 2), unit: "MB/s", digits: 1 };
      case "up":
        return { value: rounded(sum(({ up }) => up), 2), unit: "MB/s", digits: 1 };
      default:
        return found[0]?.free != null ? { value: rounded(found[0].free, 3), unit: "GB", digits: 0 } : null;
    }
  }
  var signature = (clients2) => JSON.stringify(clients2.map(({ id, name }) => [id, name]));
  var capabilities = [downloads.name, speed.name, finished.name, clients.name];
  var { catalog, refresh, invoke } = defineRuntimeModule({
    async catalog(ctx) {
      read = void 0;
      const from = await current(ctx);
      await Promise.all(from.found);
      listed = signature(from.clients);
      const parts = (key, order, name = "") => sensors.filter((sensor) => name || sensor.key !== "free").map((sensor) => ({ key: `${key}/${sensor.key}`, label: sensor.label, icon: sensor.icon, order, partOf: key, capabilities: ["sensor.number.v1"] }));
      return [
        { key: allKey, label: "All clients", icon: "download", order: 0, default: true, capabilities },
        ...parts(allKey, 0),
        ...from.clients.flatMap((client2, index) => {
          const name = client2.name.slice(0, 120) || "qBittorrent";
          return [{ key: keyOf(client2), label: name, icon: "dns", order: index + 1, capabilities }, ...parts(keyOf(client2), index + 1, name)];
        })
      ];
    },
    async refresh(ctx, keys) {
      const from = await current(ctx);
      const readings = await Promise.all(from.found);
      const all = from.clients.map((client2, index) => ({ client: client2, reading: readings[index] }));
      forgetTaps(ctx.now());
      if (listed !== signature(from.clients) || [...taps.values()].some(({ problem }) => !problem)) await ctx.resources.reload();
      const reports = await Promise.all(keys.map(async (key) => {
        const [whole, sensor] = key.split("/");
        const own = whole === allKey ? all : all.filter(({ client: client2 }) => keyOf(client2) === whole);
        const found = own.flatMap(({ reading }) => reading ? [reading] : []);
        const away = own.length - found.length;
        const nothing = !found.length && (away > 0 || whole !== allKey);
        if (sensor) return [{ key, capability: "sensor.number.v1", value: nothing ? null : sensorValue(sensor, found) }];
        return [
          { key, capability: downloads.name, value: nothing ? null : downloadsReport(found, away) },
          { key, capability: speed.name, value: nothing ? null : await speedReport(ctx, found, away) },
          { key, capability: finished.name, value: nothing ? null : finishedReport(ctx, found, away, own.length > 1) },
          // This one is about being away, so it always has something to say.
          { key, capability: clients.name, value: own.length || whole === allKey ? clientsReport(own) : null }
        ];
      }));
      return reports.flat();
    },
    async invoke(ctx, { key, capability, action, args }) {
      const from = await current(ctx);
      const own = key === allKey ? from.clients : from.clients.filter((client2) => keyOf(client2) === key);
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
        if (!hash || !own.some((client2) => String(client2.id) === id)) return "declined";
        return finish(await tap(String(args.id), `/instances/${id}/torrents/bulk-action`, { action, hashes: [hash] }));
      }
      if (capability === speed.name && (action === "slow" || action === "normal")) {
        const online = own.filter(({ connected }) => connected);
        const worked = await Promise.all(online.map(async ({ id }) => {
          const { enabled } = await get(ctx, `/instances/${id}/alternative-speed-limits`);
          return enabled === (action === "slow") || tap(`speed/${id}`, `/instances/${id}/alternative-speed-limits/toggle`, {});
        }));
        return finish(worked.length > 0 && worked.every(Boolean));
      }
      return "declined";
    }
  });
  return __toCommonJS(module_exports);
})();
