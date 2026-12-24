"""Хуки передачі: PreCompact пише стан у .handoff/auto.md, SessionStart нагадує, що читати. Ніколи не блокують."""
import json, os, subprocess, tempfile
HOOK = os.path.join(os.path.dirname(__file__), "../../scripts/hook-peredacha.mjs")
def run(mode, d, payload):
    env = {**os.environ, "CLAUDE_PROJECT_DIR": d}
    return subprocess.run(["node", HOOK, mode], input=payload, capture_output=True, text=True, env=env, cwd=d)
def repo():
    d = tempfile.mkdtemp()
    for c in (["init", "-q", "-b", "gilka"], ["-c", "user.email=a@b", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "Перший коміт"]):
        subprocess.run(["git", *c], cwd=d, check=True)
    return d
def test_compact_pyshe_stan():
    d = repo()
    r = run("compact", d, json.dumps({"transcript_path": "/x/t.jsonl", "trigger": "auto"}))
    assert r.returncode == 0
    t = open(os.path.join(d, ".handoff/auto.md")).read()
    assert "gilka" in t and "Перший коміт" in t and "/x/t.jsonl" in t and "auto" in t
def test_compact_ne_blokuie_bez_git():
    d = tempfile.mkdtemp()
    r = run("compact", d, "не json")
    assert r.returncode == 0
def test_start_nahaduie():
    d = repo(); os.makedirs(os.path.join(d, ".handoff")); open(os.path.join(d, ".handoff/auto.md"), "w").write("x")
    r = run("start", d, json.dumps({"source": "compact"}))
    assert r.returncode == 0 and "docs/handoff/STAN.md" in r.stdout and ".handoff/auto.md" in r.stdout
def test_start_bez_auto():
    d = repo()
    r = run("start", d, "{}")
    assert r.returncode == 0 and "STAN.md" in r.stdout and "auto.md" not in r.stdout
