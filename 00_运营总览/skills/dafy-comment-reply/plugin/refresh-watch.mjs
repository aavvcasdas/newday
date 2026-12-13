import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const HOME = os.homedir()
const BILI_ROOT = process.env.BILI_ROOT || path.join(HOME, '.dsh', 'profiles', 'desktop', 'node_modules', 'dsh-bili-whale')
const { apiGet, signWbi } = await import(pathToFileURL(path.join(BILI_ROOT, 'tools', 'lib', 'bili-api.mjs')).href)
const cred = JSON.parse(fs.readFileSync(path.join(HOME, '.bili-ai', 'credentials.json'), 'utf8'))
const H = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', referer: 'https://search.bilibili.com/', cookie: `SESSDATA=${cred.sessdata}; bili_jct=${cred.bili_jct}; buvid3=${cred.buvid3 || ''}` }
const nav = await apiGet('https://api.bilibili.com/x/web-interface/nav', H, { noCache: true })
if (nav.code !== 0 || !nav.data?.wbi_img) { console.log('NAV_FAIL', nav.code, nav.message); process.exit(1) }
const found = new Map()
for (let page = 1; page <= 10; page++) {
  const q = signWbi({ search_type: 'video', keyword: '本鱼不摸鲸', page }, nav.data.wbi_img)
  const j = await apiGet('https://api.bilibili.com/x/web-interface/wbi/search/type?' + q, H, { noCache: true })
  if (j.code !== 0) { console.log('code', page, j.code, j.message); break }
  for (const r of (j.data?.result || [])) {
    if (String(r.mid) !== '1276257362') continue
    found.set(r.bvid, { bvid: r.bvid, aid: r.aid, title: String(r.title || '').replace(/<[^>]+>/g, ''), pubdate: r.pubdate })
  }
  await new Promise(r => setTimeout(r, 350))
}
const wp = path.join(HOME, '.dsh', 'whale-watch-videos.json')
const watch = JSON.parse(fs.readFileSync(wp, 'utf8'))
const have = new Set((watch.videos || []).map(v => v.bvid))
const added = []
for (const v of [...found.values()].sort((a,b)=>(a.pubdate||0)-(b.pubdate||0))) {
  if (have.has(v.bvid)) continue
  watch.videos.push({ bvid: v.bvid, aid: v.aid, title: v.title }); added.push(v)
}
fs.writeFileSync(wp, JSON.stringify(watch, null, 1))
console.log(JSON.stringify({ found: found.size, added: added.length, watchCount: watch.videos.length, addedList: added.map(v => ({ bvid: v.bvid, aid: v.aid, title: v.title, pubdate: v.pubdate })) }))
