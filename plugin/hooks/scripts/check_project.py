#!/usr/bin/env python3
"""Хук PostToolUse: після кожного запису файлу *.shafa.json (шафа) або *.kuhnia.json (кухня), *.tumba.json (тумби, обшивка) перераховує проєкт рушієм,
зберігає *.result.json поруч і запускає незалежну перевірку. Помилки блокують продовження,
доки їх не виправлено."""
import json, os, subprocess, sys

ROOT = os.environ.get("CLAUDE_PLUGIN_ROOT") or os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ENGINE = os.path.join(ROOT, "engine", "shafa-engine.js")
VALID = os.path.join(ROOT, "engine", "validate.py")


def out(obj):
    print(json.dumps(obj, ensure_ascii=False)); sys.exit(0)


try:
    data = json.load(sys.stdin)
except Exception:
    sys.exit(0)
ti = data.get("tool_input") or {}
path = ti.get("file_path") or ti.get("path") or ""
EXT = next((e for e in (".shafa.json", ".kuhnia.json", ".tumba.json") if path.endswith(e)), None)
if not EXT or not os.path.exists(path):
    sys.exit(0)
if EXT == ".kuhnia.json":
    ENGINE = os.path.join(ROOT, "engine", "kitchen-engine.js")
    VALID = os.path.join(ROOT, "engine", "validate_kitchen.py")

if EXT == ".tumba.json":
    ENGINE = os.path.join(ROOT, "engine", "korpus-engine.js")
    VALID = os.path.join(ROOT, "engine", "validate_korpus.py")

res_path = path[: -len(EXT)] + ".result.json"
eng = subprocess.run(["node", ENGINE, path, res_path], capture_output=True, text=True, timeout=120)
if eng.returncode != 0:
    out({"decision": "block", "reason": f"Рушій не зміг розрахувати {os.path.basename(path)}: {eng.stderr.strip()[:800]}. Виправте JSON проєкту."})

val = subprocess.run([sys.executable, VALID, path, res_path, "--json"], capture_output=True, text=True, timeout=120)
try:
    rep = json.loads(val.stdout)
except Exception:
    out({"decision": "block", "reason": "Перевірка не відпрацювала: " + (val.stderr or val.stdout)[:800]})

name = os.path.basename(path)
# стан останньої перевірки поруч із проєктом: його читає Stop-хук без ШІ
try:
    with open(path[: -len(EXT)] + ".perevirka.json", "w", encoding="utf-8") as fh:
        json.dump({"file": name, "errors": rep["errors"], "warnings": rep["warnings"]}, fh, ensure_ascii=False)
except OSError:
    pass
if rep["errors"]:
    lines = "\n".join("- " + e for e in rep["errors"])
    warn = ("\nПопередження:\n" + "\n".join("- " + w for w in rep["warnings"])) if rep["warnings"] else ""
    out({"decision": "block", "reason": f"Перевірка {name}: {len(rep['errors'])} помилок. Виправте проєкт і збережіть знову; не показуйте користувачу цифри, доки помилки не зникнуть.\n{lines}{warn}"})

ctx = f"Перевірка {name}: помилок немає. Результат: {os.path.basename(res_path)}."
if rep["warnings"]:
    ctx += " Попередження, які треба назвати користувачу:\n" + "\n".join("- " + w for w in rep["warnings"])
out({"hookSpecificOutput": {"hookEventName": "PostToolUse", "additionalContext": ctx}})
