"""Stop-хук: кожен випадок — маленька переписка у форматі JSONL."""
import json, os, subprocess, sys, tempfile
HOOK = os.path.join(os.path.dirname(__file__), "../../plugin/hooks/scripts/stop_check.py")
def run(answer, state=None, active=False):
    d = tempfile.mkdtemp(); proj = os.path.join(d, "a.shafa.json"); open(proj, "w").write("{}")
    if state: json.dump(state, open(os.path.join(d, "a.perevirka.json"), "w"), ensure_ascii=False)
    tp = os.path.join(d, "t.jsonl")
    rows = [{"type": "user", "message": {"content": "порахуй"}}, {"type": "assistant", "message": {"content": [{"type": "tool_use", "input": {"file_path": proj}}]}}, {"type": "assistant", "message": {"content": [{"type": "text", "text": answer}]}}]
    open(tp, "w").write("\n".join(json.dumps(r, ensure_ascii=False) for r in rows))
    r = subprocess.run([sys.executable, HOOK], input=json.dumps({"transcript_path": tp, "stop_hook_active": active}), capture_output=True, text=True)
    return json.loads(r.stdout)["reason"] if r.stdout.strip() else None
W = {"file": "a.shafa.json", "errors": [], "warnings": ["Рушій: Задня стінка 2390 мм ширша за лист ДВП: поділено на 2 частини."]}
def test_bez_tsyfr(): assert run("Готово, гілку злито.") is None
def test_suma_bez_poperednio(): assert "попередня" in run("Ціна 63 978 ₴.")
def test_chesna_chernetka(): assert run("Ціна 63 978 ₴, попередньо. Задня стінка 2390 мм з двох частин.", W) is None
def test_propushcheno_poperedzhennia(): assert "2390" in run("Ціна 63 978 ₴, попередньо.", W)
def test_pomylky(): assert "помилки" in run("Ціна 63 978 ₴, попередньо.", {"file": "a.shafa.json", "errors": ["Секція 773 мм"], "warnings": []})
def test_ne_tsyklytsia(): assert run("Ціна 63 978 ₴.", active=True) is None
