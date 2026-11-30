#!/usr/bin/env python3
"""把评论监听提示词里的 shell 命令换成插件工具，绕开内部会话 pwsh 0xC0000142。

替换：
  1) node bili.mjs comment-digest ...  → bili_comment_digest 工具
  2) node bili.mjs comment ... --go    → bili_comment_reply 工具
  5) --once-per-person 说明            → 简化
  线程 life close 说明                 → 去掉 CLI

安全：备份 *.bak-tool-prompt-<时间戳>；有 .tool-prompt-patched 标记就跳过。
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

REPLS = [
    ("node bili.mjs comment-digest --hours 24", "bili_comment_digest 工具（hours=24）"),
    (
        '`node bili.mjs comment --oid <oid> --root <root> --parent <parent> --message "…" --auto --dry` → `--go` → `thread` 复核 ✓',
        '用 bili_comment_reply 工具（oid,bvid,root,parent,message,auto:true）→ 返回 code=0 + rpid 即成功',
    ),
    (
        "5) 别贪多：这一批处理完就停 ✓（**只有设置页「同一个人最多只回一条」= 开时**才加 --once-per-person ✓；关掉就别加 ✗）",
        "5) 别贪多：这一批处理完就停。",
    ),
    ("'已结束线程不要自动续聊。遇到新问题可提交恢复提案；用 life close <thread> 明确结束。'", "'已结束线程不要自动续聊；新问题等主人确认。'"),
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", default=DEFAULT)
    args = ap.parse_args()
    base = args.dir
    path = os.path.join(base, "lib", "scheduler.js")
    t = open(path, encoding="utf-8").read()
    marker = os.path.join(base, ".tool-prompt-patched")
    if os.path.exists(marker):
        print("已有 .tool-prompt-patched 标记，跳过。")
        return 0
    orig = t
    for a, b in REPLS:
        t = t.replace(a, b)
    if t == orig:
        print("没有发生替换，未修改。")
        return 1
    stamp = time.strftime("%Y%m%d-%H%M%S")
    shutil.copyfile(path, path + ".bak-tool-prompt-" + stamp)
    open(path, "w", encoding="utf-8").write(t)
    open(marker, "w", encoding="utf-8").write("patched by dafy-comment-reply\n")
    print("提示词已改成工具调用（不再依赖 shell）。重启 DSH 后生效。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
