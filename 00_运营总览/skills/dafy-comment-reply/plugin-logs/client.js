/** 设置 → 养鱼 · 日志与数据 */
window.__ModuleLoader__.load({
  id: "dafy-fish-logs",
  factory: (require) => {
    const module = { exports: {} };
    const exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
    const React = require("react");
    const { createElement: h, useCallback, useEffect, useState } = React;
    const API = new URL("dafy-fish-logs-v2/api", document.baseURI).pathname;

    const TAG = "dafy-fish-logs/style.css";
    const CSS = [
      ".dfl{font-size:14px;line-height:1.5;max-width:900px;color:var(--dsw-alias-label-primary);display:flex;flex-direction:column;gap:12px}",
      ".dfl h3{margin:0;font-weight:500;line-height:24px}",
      ".dfl .hint{color:var(--dsw-alias-label-tertiary);line-height:18px}",
      ".dfl .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}",
      ".dfl .card{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:4px}",
      ".dfl .k{color:var(--dsw-alias-label-tertiary);font-size:12px}",
      ".dfl .v{font-weight:600;line-height:20px;word-break:break-all}",
      ".dfl pre{white-space:pre-wrap;word-break:break-all;background:rgba(127,127,127,.08);border-radius:8px;padding:10px;max-height:260px;overflow:auto;line-height:17px;font-size:12px;margin:0}",
      ".dfl .sec{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}",
      ".dfl .btn{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary-foreground,#fff);border:none;border-radius:6px;height:30px;padding:0 12px;cursor:pointer}",
      ".dfl .btn2{background:transparent;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}",
      ".dfl table{width:100%;border-collapse:collapse;font-size:12px}",
      ".dfl td,.dfl th{border-bottom:.5px solid var(--dsw-alias-border-l2);padding:4px 6px;text-align:left;vertical-align:top;word-break:break-all}",
      ".dfl .ok{color:#2ecc71}.dfl .bad{color:#e74c3c}",
    ];
    if (typeof document !== "undefined" && !document.querySelector(`style[data-tag="${TAG}"]`)) {
      const s = document.createElement("style"); s.dataset.tag = TAG; s.textContent = CSS.join("\n"); document.head.appendChild(s);
    }

    function Section() {
      const [d, setD] = useState(null);
      const [err, setErr] = useState("");
      const [loading, setLoading] = useState(true);
      const load = useCallback(async () => {
        setLoading(true); setErr("");
        try {
          const r = await fetch(`${API}/state`, { headers: { accept: "application/json" } });
          const j = await r.json();
          if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
          setD(j);
        } catch (e) { setErr(`读取失败：${e.message || e}`) } finally { setLoading(false) }
      }, []);
      useEffect(() => { load(); }, [load]);

      const fmt = ts => ts ? new Date(ts).toLocaleString() : "—";
      const card = (k, v, cls) => h("div", { className: "card" }, h("div", { className: "k" }, k), h("div", { className: `v ${cls || ""}` }, v));

      if (!d) return h("div", { className: "dfl" }, h("h3", null, "养鱼 · 日志与数据"), err ? h("div", { className: "bad" }, err) : h("div", { className: "hint" }, loading ? "读取中…" : ""));

      return h("div", { className: "dfl" },
        h("h3", null, "养鱼 · 日志与数据"),
        h("div", { className: "hint" }, "只读展示 dsh-bili-whale 的状态、日记、额度和日志。"),
        h("div", { className: "grid" },
          card("今日刷视频", d.daily.browsedToday ? `已刷 ${d.daily.wakeDeliveriesToday} 次` : "还没刷", d.daily.browsedToday ? "ok" : "bad"),
          card("今日发评论", `${d.daily.commentsSentToday} 条`, d.daily.commentsSentToday > 0 ? "ok" : "bad"),
          card("今日收到评论", `${d.daily.receivedToday} 条`),
          card("今夜计划", d.daily.night.atText ? `${d.daily.night.atText}${d.daily.night.fired ? "（已执行）" : "（未执行）"}` : "—"),
          card("自动回复", d.auto.enabled ? "开" : "关", d.auto.enabled ? "ok" : "bad"),
          card("调度器状态", `${d.scheduler.status} · ${fmt(d.scheduler.lastTickAt)}`),
          card("评论水位", d.listen.lastSeen ? fmt(d.listen.lastSeen * 1000) : "—"),
          card("监控视频", `${d.watchCount} 个`),
          card("今日回复额度", `${d.quota.today} 条（累计 ${d.quota.total}）`),
          card("投递记录", `${d.delivery.count} 条`),
          card("life 事件", `${d.life.events} 条`),
          card("记忆 / 线程 / 待发", `${d.life.memories} / ${d.life.threads} / ${d.life.pending}`),
        ),
        h("div", { className: "sec" },
          h("div", null, h("b", null, "公开日记（最新片段）"), h("span", { className: "hint" }, `  私人日记 ${d.diary.privateBytes} 字节`)),
          h("pre", null, d.diary.public || "（暂无）"),
        ),
        h("div", { className: "sec" },
          h("div", null, h("b", null, "最近投递")),
          h("pre", null, (d.delivery.last || []).map(x => `${fmt(x.at)} ${x.channel || ""} ${x.status || ""}${x.error ? " " + x.error : ""}`).join("\n") || "（暂无）"),
        ),
        h("div", { className: "sec" },
          h("div", null, h("b", null, "最近额度记录")),
          h("pre", null, (d.quota.tail || []).map(x => `${x.at} ${x.type} ${x.target || ""} ${x.note || ""}`).join("\n") || "（暂无）"),
        ),
        h("div", { className: "sec" },
          h("div", null, h("b", null, "日志 · api-requests.log")),
          h("pre", null, d.logs.apiRequests || "（暂无）"),
        ),
        h("div", { className: "sec" },
          h("div", null, h("b", null, "日志 · dm-tick-err.log")),
          h("pre", null, d.logs.dmErrors || "（暂无）"),
        ),
        h("div", { className: "sec" },
          h("div", null, h("b", null, "日志 · memewiki.log")),
          h("pre", null, d.logs.memewiki || "（暂无）"),
        ),
        h("div", { className: "sec" },
          h("div", null, h("b", null, "数据与日志文件")),
          h("table", null,
            h("thead", null, h("tr", null, h("th", null, "文件"), h("th", null, "大小"), h("th", null, "更新时间"))),
            h("tbody", null, ...(d.files || []).map(f => h("tr", { key: f.path },
              h("td", null, f.path),
              h("td", null, f.size == null ? "—" : `${Math.round(f.size / 1024)} KB`),
              h("td", null, f.mtime ? fmt(f.mtime) : "—"),
            ))),
          ),
        ),
        h("div", { style: { display: "flex", gap: "8px" } },
          h("button", { className: "btn btn2", onClick: load }, loading ? "刷新中…" : "刷新"),
        ),
      );
    }

    const inject = ["slots"];
    const NS = "dafy-fish-logs";
    function apply(ctx) {
      ctx.effect(
        () => ctx.slots.inject("settings.section", () => ctx.slots.register(
          { name: "settings.section", id: NS, order: 10, label: () => "养鱼 · 日志与数据" },
          Section,
        ), "dafy-fish-logs: section"),
        "dafy-fish-logs: section",
      );
    }
    exports.apply = apply;
    exports.inject = inject;
    exports.Section = Section;
    return module.exports;
  },
});
