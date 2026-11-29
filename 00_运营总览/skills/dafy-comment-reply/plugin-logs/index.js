/**
 * dafy-fish-logs — 设置 → 养鱼 · 日志与数据。
 * 只读 dsh-bili-whale 的状态文件、日记、额度与日志，不写任何东西。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const HOME = os.homedir()
const DSH = path.join(HOME, '.dsh')
const BILI = path.join(HOME, '.bili-ai')

function readJson(p, fallback) { try { return JSON.parse(fs.readFileSync(p, 'utf8')) } catch { return fallback } }
function readText(p, max = 4000) { try { return fs.readFileSync(p, 'utf8').slice(0, max) } catch { return '' } }
function stat(p) { try { const s = fs.statSync(p); return { size: s.size, mtime: s.mtimeMs } } catch { return null } }
function tail(p, n = 20) {
  try { return fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).slice(-n).join('\n') } catch { return '' }
}
function latestLife() {
  const root = path.join(DSH, 'whale-life')
  try {
    const dirs = fs.readdirSync(root, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => path.join(root, d.name))
    let best = null
    for (const dir of dirs) {
      const f = path.join(dir, 'checkpoint.json')
      const st = stat(f)
      if (st && (!best || st.mtime > best.mtime)) best = { dir, file: f, mtime: st.mtime }
    }
    return best
  } catch { return null }
}

function snapshot() {
  const now = Date.now()
  const scheduler = readJson(path.join(DSH, 'whale-scheduler.json'), {})
  const listen = readJson(path.join(DSH, 'whale-listen.json'), {})
  const auto = readJson(path.join(DSH, 'whale-auto-reply.json'), {})
  const watch = readJson(path.join(DSH, 'whale-watch-videos.json'), { videos: [] })
  const night = readJson(path.join(DSH, 'whale-night.json'), {})
  const delivery = readJson(path.join(DSH, 'whale-delivery.json'), { records: [] })
  const quota = readJson(path.join(BILI, 'quota.json'), { log: [] })
  const life = latestLife()
  const lifeState = life ? (readJson(life.file, {})?.state ?? {}) : {}
  const today = new Date().toLocaleDateString('sv-SE')
  const quotaToday = (quota.log || []).filter(x => String(x.at || '').slice(0, 10) === today)
  const records = Array.isArray(delivery.records) ? delivery.records : []
  const dateOf = ts => { try { return new Date(Number(ts)).toLocaleDateString('sv-SE') } catch { return '' } }
  const events = Array.isArray(lifeState.events) ? lifeState.events : []
  const dayEvents = events.filter(e => dateOf(e.at) === today)
  const sentToday = dayEvents.filter(e => e.kind === 'sent' && e.channel === 'comment')
  const receivedToday = dayEvents.filter(e => e.kind === 'received')
  const wakeDelivToday = records.filter(r => dateOf(r.startedAt ?? r.at ?? 0) === today && r.channel === 'wake')
  const lastSent = sentToday.slice().sort((a, b) => Number(b.at) - Number(a.at))[0]

  const files = [
    path.join(DSH, 'bili-whale.config.json'),
    path.join(DSH, 'whale-scheduler.json'),
    path.join(DSH, 'whale-listen.json'),
    path.join(DSH, 'whale-auto-reply.json'),
    path.join(DSH, 'whale-watch-videos.json'),
    path.join(DSH, 'whale-delivery.json'),
    path.join(BILI, 'quota.json'),
    path.join(BILI, 'api-requests.log'),
    path.join(BILI, 'dm-tick-err.log'),
    path.join(DSH, 'memewiki.log'),
    ...(life ? [life.file, path.join(life.dir, 'state.json'), path.join(life.dir, 'whale-diary.md'), path.join(life.dir, 'whale-diary-private.md')] : []),
  ].map(p => {
    const st = stat(p)
    return { path: p, name: path.basename(p), size: st?.size ?? null, mtime: st?.mtime ?? null, exists: !!st }
  })

  return {
    ok: true,
    now,
    auto: { enabled: auto.enabled !== false },
    scheduler: {
      status: scheduler.status ?? '—',
      lastTickAt: scheduler.lastTickAt ?? null,
      lastError: scheduler.lastError ?? null,
      recent: Array.isArray(scheduler.recent) ? scheduler.recent.slice(-5) : [],
    },
    listen: { lastSeen: listen.lastSeen ?? null, lastIds: Array.isArray(listen.lastIds) ? listen.lastIds.length : 0 },
    watchCount: Array.isArray(watch.videos) ? watch.videos.length : 0,
    daily: {
      date: today,
      night: {
        date: night.date ?? null,
        wakes: night.wakes ?? 0,
        fired: night.fired === true,
        action: night.action ?? null,
        atText: night.atText ?? null,
        window: night.window ?? null,
        wokeAt: night.wokeAt ?? null,
      },
      wakeDeliveriesToday: wakeDelivToday.length,
      browsedToday: wakeDelivToday.length > 0,
      commentsSentToday: quotaToday.length,
      sentEventsToday: sentToday.length,
      receivedToday: receivedToday.length,
      lastSentAt: lastSent?.at ?? null,
      lastSentText: lastSent?.text ?? '',
    },
    delivery: { count: records.length, last: records.slice(-3).map(r => ({ at: r.startedAt ?? r.at ?? null, channel: r.channel, status: r.status, error: r.error ?? null })) },
    quota: { today: quotaToday.length, total: (quota.log || []).length, tail: (quota.log || []).slice(-8) },
    life: {
      dir: life?.dir ?? null,
      events: Array.isArray(lifeState.events) ? lifeState.events.length : 0,
      memories: Array.isArray(lifeState.memories) ? lifeState.memories.length : 0,
      threads: lifeState.threads ? Object.keys(lifeState.threads).length : 0,
      pending: lifeState.pending ? Object.keys(lifeState.pending).length : 0,
      drafts: Array.isArray(lifeState.drafts) ? lifeState.drafts.length : 0,
      revision: lifeState.revision ?? null,
    },
    diary: {
      public: life ? readText(path.join(life.dir, 'whale-diary.md'), 4000) : '',
      privateBytes: life ? (stat(path.join(life.dir, 'whale-diary-private.md'))?.size ?? 0) : 0,
    },
    logs: {
      apiRequests: tail(path.join(BILI, 'api-requests.log'), 30),
      dmErrors: tail(path.join(BILI, 'dm-tick-err.log'), 20),
      memewiki: tail(path.join(DSH, 'memewiki.log'), 20),
    },
    files,
  }
}

function json(res, code, data) {
  res.statusCode = code
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(data))
}
function isLoopback(req) {
  const host = String(req.headers?.host ?? '').toLowerCase()
  const h = host.startsWith('[') ? host.slice(0, host.indexOf(']') + 1) : host.split(':')[0]
  return h === '127.0.0.1' || h === 'localhost' || h === '[::1]' || h === '::1'
}

export default {
  name: 'dafy-fish-logs',
  inject: ['webServer'],
  apply(ctx) {
    const disposers = []
    disposers.push(ctx.webServer.register({
      kind: 'exact',
      path: '/dafy-fish-logs-v2/api/state',
      handler: async (req, res) => {
        if (!isLoopback(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
        if (req.method !== 'GET') { json(res, 405, { ok: false }); return }
        try { json(res, 200, snapshot()) } catch (e) { json(res, 500, { ok: false, error: String(e?.message ?? e) }) }
      },
    }))
    if (typeof ctx.on === 'function') ctx.on('dispose', () => { for (const d of disposers) { try { d() } catch {} } })
  },
}
