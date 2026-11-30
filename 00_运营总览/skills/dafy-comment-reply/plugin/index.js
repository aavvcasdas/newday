/**
 * dafy-auto-reply-toggle — Host 半。
 * 设置 → 鲸鲸 · 自动回复：读写 ~/.dsh/whale-auto-reply.json {enabled}.
 * 调度器每次 tick 读取该文件；关闭时只推进水位、不回复。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'

const HOME = os.homedir()
const STATE_FILE = path.join(HOME, '.dsh', 'whale-auto-reply.json')
const WATCH_FILE = path.join(HOME, '.dsh', 'whale-watch-videos.json')
const LISTEN_FILE = path.join(HOME, '.dsh', 'whale-listen.json')
const ORIGINALS_FILE = path.join(HOME, '.dsh', 'whale-reply-originals.json')
const BILI_ROOT = path.join(HOME, '.dsh', 'profiles', 'desktop', 'node_modules', 'dsh-bili-whale')

function runBili(args, timeoutMs = 120000) {
  return new Promise((resolve) => {
    try {
      execFile('node', [path.join(BILI_ROOT, 'tools', 'bili.mjs'), ...args], {
        cwd: BILI_ROOT, timeout: timeoutMs, windowsHide: true, maxBuffer: 8 * 1024 * 1024,
        encoding: 'utf8',
      }, (err, stdout, stderr) => {
        resolve({ ok: !err, exitCode: err?.code ?? 0, stdout: String(stdout || ''), stderr: String(stderr || '') })
      })
    } catch (e) {
      resolve({ ok: false, exitCode: -1, stdout: '', stderr: String(e?.message ?? e) })
    }
  })
}

function readJson(p, fallback) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')) } catch { return fallback }
}
function writeJson(p, v) {
  fs.mkdirSync(path.dirname(p), { recursive: true })
  const tmp = `${p}.tmp-${process.pid}`
  fs.writeFileSync(tmp, JSON.stringify(v, null, 2) + '\n')
  fs.renameSync(tmp, p)
}
function readState() {
  const d = readJson(STATE_FILE, {})
  return { enabled: d?.enabled !== false }
}

// ── 最近回复：读 life 的 sent 事件，配上同线程的 received 原评论 ──
function latestLifeState() {
  const root = path.join(HOME, '.dsh', 'whale-life')
  try {
    const dirs = fs.readdirSync(root, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => path.join(root, d.name))
    let best = null
    for (const dir of dirs) {
      const f = path.join(dir, 'checkpoint.json')
      try {
        const st = fs.statSync(f)
        if (!best || st.mtimeMs > best.mtimeMs) best = { file: f, mtimeMs: st.mtimeMs }
      } catch {}
    }
    if (!best) return null
    const c = JSON.parse(fs.readFileSync(best.file, 'utf8'))
    return c?.state ?? null
  } catch { return null }
}

function recentReplies(limit = 30) {
  const s = latestLifeState()
  const events = Array.isArray(s?.events) ? s.events : []
  const received = events.filter(e => e.kind === 'received')
  const sent = events.filter(e => e.kind === 'sent' && e.channel === 'comment')
  const originals = readJson(ORIGINALS_FILE, {})
  const out = []
  for (const e of sent) {
    const orig = received
      .filter(r => r.target === e.thread && Number(r.at) <= Number(e.at))
      .sort((a, b) => Number(b.at) - Number(a.at))[0]
    const local = originals[String(e.parent || '')] || null
    out.push({
      at: e.at,
      text: e.text || '',
      rpid: e.receipt || '',
      bvid: e.target || '',
      thread: e.thread || '',
      parent: e.parent || '',
      original: orig?.text || local?.text || '',
      actor: orig?.actor || local?.who || '',
      visibility: e.visibility?.status || '',
    })
  }
  out.sort((a, b) => Number(b.at) - Number(a.at))
  return out.slice(0, limit)
}
function json(res, code, data) {
  res.statusCode = code
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(data))
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', c => chunks.push(c))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}
function isLoopback(req) {
  const host = String(req.headers?.host ?? '').toLowerCase()
  const h = host.startsWith('[') ? host.slice(0, host.indexOf(']') + 1) : host.split(':')[0]
  return h === '127.0.0.1' || h === 'localhost' || h === '[::1]' || h === '::1'
}

export default {
  name: 'dafy-auto-reply-toggle',
  inject: ['webServer', 'tools'],
  apply(ctx) {
    const disposers = []
    function route(pathname, handler) {
      disposers.push(ctx.webServer.register({
        kind: 'exact', path: pathname,
        handler: async (req, res) => {
          if (!isLoopback(req)) { json(res, 403, { ok: false, error: '不受信任的访问来源' }); return }
          try { await handler(req, res) } catch (e) { try { json(res, 500, { ok: false, error: String(e?.message ?? e) }) } catch {} }
        },
      }))
    }

    route('/dafy-auto-reply-v4/api/state', async (req, res) => {
      if (req.method !== 'GET') { json(res, 405, { ok: false }); return }
      const st = readState()
      const watch = readJson(WATCH_FILE, { videos: [] })
      const listen = readJson(LISTEN_FILE, {})
      json(res, 200, {
        ok: true,
        enabled: st.enabled,
        watchCount: Array.isArray(watch?.videos) ? watch.videos.length : 0,
        lastSeen: listen?.lastSeen ?? null,
        stateFile: STATE_FILE,
      })
    })

    route('/dafy-auto-reply-v4/api/set', async (req, res) => {
      if (req.method !== 'POST') { json(res, 405, { ok: false }); return }
      const body = JSON.parse((await readBody(req)) || '{}')
      if (typeof body.enabled !== 'boolean') { json(res, 400, { ok: false, error: 'enabled 须为布尔值' }); return }
      writeJson(STATE_FILE, { enabled: body.enabled })
      json(res, 200, { ok: true, enabled: body.enabled, stateFile: STATE_FILE })
    })

    route('/dafy-auto-reply-v4/api/replies', async (req, res) => {
      if (req.method !== 'GET') { json(res, 405, { ok: false }); return }
      const limit = Math.max(1, Math.min(100, Number(new URL(req.url, 'http://x').searchParams.get('limit') || 30)))
      json(res, 200, { ok: true, replies: recentReplies(limit) })
    })

    // ── 给内部 agent 的直接工具（绕开 pwsh 0xC0000142）──
    if (ctx.tools && typeof ctx.tools.register === 'function') {
      ctx.effect(() => ctx.tools.register({
        name: 'bili_comment_digest',
        description: '读取 B 站「回复我的 / @我的」评论摘要（只读）。内部自动回复用，不需要 shell。',
        parameters: {
          type: 'object',
          properties: {
            hours: { type: 'number', description: '最近多少小时，默认 24' },
            pages: { type: 'number', description: '翻页数，默认 2' },
          },
          additionalProperties: false,
        },
        output: {
          schema: { type: 'object', additionalProperties: true },
          render(args, value) { return [{ type: 'text', text: JSON.stringify(value) }] },
        },
        async execute(args = {}) {
          const r = await runBili(['comment-digest', '--hours', String(args.hours || 24), '--pages', String(args.pages || 2), '--json'])
          let data = null
          try { data = JSON.parse(r.stdout.trim().split('\n').pop()) } catch {}
          return { ok: r.ok, data, raw: r.stdout.slice(-4000), error: r.stderr.slice(-1000) }
        },
      }), 'dafy-auto-reply: bili_comment_digest')

      ctx.effect(() => ctx.tools.register({
        name: 'bili_comment_reply',
        description: '直接调用 B 站评论接口发一条回复/评论（写操作，默认 auto 报备）。参数 oid,bvid,message，可选 root,parent；返回 code 和 rpid。',
        parameters: {
          type: 'object',
          properties: {
            oid: { type: 'string' },
            bvid: { type: 'string' },
            message: { type: 'string' },
            root: { type: 'string' },
            parent: { type: 'string' },
            auto: { type: 'boolean', description: '默认 true（自主报备）' },
          },
          required: ['oid', 'bvid', 'message'],
          additionalProperties: false,
        },
        output: {
          schema: { type: 'object', additionalProperties: true },
          render(args, value) { return [{ type: 'text', text: JSON.stringify(value) }] },
        },
        async execute(args = {}) {
          const cli = ['comment', '--oid', String(args.oid), '--bvid', String(args.bvid), '--message', String(args.message)]
          if (args.root) cli.push('--root', String(args.root))
          if (args.parent) cli.push('--parent', String(args.parent))
          if (args.auto !== false) cli.push('--auto')
          cli.push('--go')
          const r = await runBili(cli)
          const m = /code=(-?\d+)/.exec(r.stdout)
          const rp = /评论 rpid=(\d+)/.exec(r.stdout)
          return {
            ok: !!m && m[1] === '0' && /平台已接受/.test(r.stdout),
            code: m ? Number(m[1]) : null,
            rpid: rp ? rp[1] : '',
            output: r.stdout.slice(-3000),
            error: r.stderr.slice(-1000),
          }
        },
      }), 'dafy-auto-reply: bili_comment_reply')
    }

    if (typeof ctx.on === 'function') {
      ctx.on('dispose', () => { for (const d of disposers) { try { d() } catch {} } })
    }
  },
}
