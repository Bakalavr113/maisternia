#!/usr/bin/env python3
"""Хук Stop без ШІ: дивиться лише останню відповідь і стан останньої перевірки проєкту.
Блокує, якщо в відповіді є ціни при невиправлених помилках, сума не позначена як попередня
або якесь попередження перевірки не назване. Повторно не блокує (stop_hook_active), тож не зациклюється."""
import json, os, re, sys

def out(reason):
    print(json.dumps({"decision": "block", "reason": reason}, ensure_ascii=False)); sys.exit(0)

try:
    data = json.load(sys.stdin)
except Exception:
    sys.exit(0)
if data.get("stop_hook_active"):
    sys.exit(0)
tp = data.get("transcript_path") or ""
if not os.path.exists(tp):
    sys.exit(0)

text, files = "", []
with open(tp, encoding="utf-8") as fh:
    rows = [json.loads(l) for l in fh if l.strip().startswith("{")]
for r in rows:
    m = r.get("message") or {}
    for b in m.get("content") or [] if isinstance(m.get("content"), list) else []:
        if b.get("type") == "tool_use":
            p = (b.get("input") or {}).get("file_path") or ""
            if re.search(r"\.(shafa|kuhnia|tumba)\.json$", p):
                files.append(p)
# остання відповідь: текст асистента після останнього повідомлення людини
for r in reversed(rows):
    m = r.get("message") or {}
    if r.get("type") == "user" and isinstance(m.get("content"), str):
        break
    if r.get("type") == "assistant":
        for b in m.get("content") or []:
            if b.get("type") == "text":
                text = b.get("text", "") + "\n" + text
low = text.lower()
money = re.search(r"\d[\d  ]*(?:[.,]\d+)?\s*(₴|грн)", text)
if not money and not re.search(r"\d+\s*мм|\bлист", low):
    sys.exit(0)

state = None
for p in reversed(files):
    s = re.sub(r"\.(shafa|kuhnia|tumba)\.json$", ".perevirka.json", p)
    if os.path.exists(s):
        state = json.load(open(s, encoding="utf-8")); break

if money and not re.search(r"попередн|орієнтовн|чернетк", low):
    out("У відповіді є сума, але не сказано, що вона попередня. Позначте її як попередню й назвіть орієнтовні позиції.")
if state:
    if state["errors"] and money:
        out(f"Перевірка {state['file']} має помилки ({len(state['errors'])}). Не показуйте ціну, доки їх не виправлено, або прямо скажіть про помилки.")
    def key(w):
        w = re.sub(r"^Рушій:\s*", "", w)
        nums = re.findall(r"\d{3,}", w)
        return nums[0] if nums else " ".join(re.findall(r"[а-яіїєґa-z]{5,}", w.lower())[:2])
    miss = [w for w in state["warnings"] if key(w) and key(w) not in low and key(w).split(" ")[0] not in low]
    if miss:
        out("Не названо попередження перевірки " + state["file"] + ":\n- " + "\n- ".join(miss[:6]))
sys.exit(0)
