#!/usr/bin/env python3
"""把自动回复限制为「只回自己视频下的评论」。

原因：楼中楼批量回复（尤其别人视频下）是 B 站评论风控重灾区；
顶层手动评论通常正常，二级回复容易被判机器人/骚扰而转「仅自己可见」。

安全：备份 *.bak-own-only-<时间戳>；有 .own-only-patched 标记就跳过。
"""
import argparse
import os
import shutil
import sys
import time

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

DEFAULT = os.path.join(os.path.expanduser("~"), ".dsh", "profiles", "desktop", "node_modules", "dsh-bili-whale")

OLD = """      items.push(...(await maybeVideoComments(cfg, H)))
      // 第一次跑：只把"现在"当基线，不把历史回复全倒一遍 ✓
"""
NEW = """      items.push(...(await maybeVideoComments(cfg, H)))
      // 2026-12-11：只回自己视频下的评论（楼中楼批量回复陌生人会触发风控）
      const ownAids = new Set(readWatchVideos().map((v) => String(v.aid)))
      const ownScoped = items.filter((x) => ownAids.has(String(x.oid)))
      items.length = 0
      items.push(...ownScoped)
      // 第一次跑：只把"现在"当基线，不把历史回复全倒一遍 ✓
"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", default=DEFAULT)
    args = ap.parse_args()
    path = os.path.join(args.dir, "lib", "scheduler.js")
    marker = os.path.join(args.dir, ".own-only-patched")
    if os.path.exists(marker):
        print("已有 .own-only-patched 标记，跳过。")
        return 0
    t = open(path, encoding="utf-8").read()
    if OLD in t:
        t = t.replace(OLD, NEW)
    elif "ownScoped" in t:
        print("已打过，跳过。")
        open(marker, "w", encoding="utf-8").write("patched\n")
        return 0
    else:
        print("未找到插入点，未修改。")
        return 1
    stamp = time.strftime("%Y%m%d-%H%M%S")
    shutil.copyfile(path, path + ".bak-own-only-" + stamp)
    open(path, "w", encoding="utf-8").write(t)
    open(marker, "w", encoding="utf-8").write("patched\n")
    print("自动回复已限制为只回自己视频。重启 DSH 后生效。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
