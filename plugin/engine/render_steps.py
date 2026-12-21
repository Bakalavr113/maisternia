#!/usr/bin/env python3
"""Гайд зі збирання, зроблений під телефон: крок — один екран, лінійні схеми з розльотом деталей, фурнітура поштучно.
python3 render_steps.py result.json out.html [--title "Назва"] [--stage sklad|obiekt] [--pdf out.pdf] [--pdf-a4 out.pdf]
--stage працює, коли в проєкті config.prefab = "split": окремий гайд для складу й окремий для об'єкта.
"""
import json, os, re, shutil, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lineart as A
from lineart import esc, cm, hw_icon, scene
from site_prep import step_tools, CHECK_SITE
from units import to_cm


def fig(svg, cap="", cls=""): return f'<figure class="{cls}">{svg}' + (f"<figcaption>{cap}</figcaption>" if cap else "") + "</figure>"


def module_boxes(r, j):
    m = r["geometry"]["modules"][j]; return [b for b in r["boxes"] if m["x"] - 1 <= b["x"] and b["x"] + b["w"] <= m["x"] + m["W"] + 1]


def ex(r, c):
    """На скільки ця боковина виступає вперед (глибша боковина накладних дверей)."""
    k = r.get("overlay") or {}; return (k.get("side_big") or 0) - k["side"] if k.get("big") and c.startswith("БЛ" if k["big"] == "left" else "БП") else 0


def picture(s, r, done):
    """Головна схема кроку. done — коди, що вже стоять."""
    g = r["geometry"]; B = r["boxes"]; t = s["title"]; T = g.get("T", 18); parts = s["parts"]; now = [c for c in parts if any(b["code"] == c for b in B)]
    if "IZ" not in g:  # кухня: код модуля охоплює його корпусні деталі
        hit = lambda c, ps: any(c == p or (c.startswith(p + "-") and "-Ш" not in c) for p in ps)
        act = {b["code"] for b in B if b["code"] and hit(b["code"], parts)}; vis = [b for b in B if b["code"] in act or (b["code"] and hit(b["code"], done))]
        return scene(vis, False, act) if act and len(act) < 40 else ""
    mods = g["modules"]; mj = int(re.match(r"Корпус (\d+)", t)[1]) - 1 if t.startswith("Корпус") else 0; m = mods[mj]; X0 = m["x"]; ins = g.get("shelf_inset", 0); off = g.get("door_zone", 0); lay0 = not r.get("overlay")  # накладні двері: збираємо лицем догори, тил врівень
    D = {p["code"]: p for p in r["drill"] if p.get("code")}; box = lambda c: next(b for b in B if b["code"] == c)
    holes = lambda c, rows: [(h[1] + box(c)["y"], h[2]) for h in D[c]["holes"] if h[0] == "c7" and any(abs(h[1] + box(c)["y"] - y) < 1 for y in rows)]
    in_mod = lambda bs: [b for b in bs if X0 - 1 <= b["x"] and b["x"] + b["w"] <= X0 + m["W"] + 1]
    vis = [b for b in B if b["code"] in done or b["code"] in now]
    if t.startswith("Розкладіть"): return scene([b for b in B if b["name"] != "Ніжка"], hide_labels=True)
    if "Зберіть основу" in t:
        c = parts[0]; rows = [box(parts[1])["y"] + 9, box(parts[2])["y"] + 9]
        return scene([b for b in B if b["code"] in now], lay0, now, {c: (-330, 0, 0)}, [(X0 - 330, y, -v + ex(r, c), 1, 0, 0) for y, v in holes(c, rows)])
    if re.search(r"Секція \d+: нерухомі", t):
        c = parts[-1]; rows = [box(q)["y"] + 9 for q in now[:-1]] + [g["PL"] + 9, g["PL"] + g["H"] - 9]; bx = box(c)
        if c.startswith("БП"): sc = [(bx["x"] + T + 330, y, -v + ex(r, c), -1, 0, 0) for y, v in holes(c, rows)]
        else:
            A_ = [50, round(g["SD"] / 2) + 10, g["SD"] - 30]; sc = [(bx["x"] + T + 330, y, -(v + off), -1, 0, 0) for y in rows[:-2] for v in A_]
        return scene(in_mod(vis), lay0, now, {c: (330, 0, 0)}, sc)
    if "Задня стінка" in t: return scene(in_mod(vis), True, now, {c: (0, 0, -520) for c in now})
    if "Ніжки" in t: lay = "після" not in t; return scene(in_mod(vis), lay, now, {c: (0, -230, 0) for c in now} if lay else {}, hide_labels=True)
    if "Підніміть" in t: return A.lift()
    if "Стягніть" in t: sh = {b["code"]: (380 * j, 0, 0) for j in range(1, len(mods)) for b in module_boxes(r, j)}; return scene([b for b in vis], False, [], sh, arrows=[((mods[1]["x"] + 340, 1200, 0), (mods[1]["x"] + 60, 1200, 0))])
    if not now: return ""
    z = {"Накладні двері: навісити": 700, "Царга верхня": 260, "Цоколь": 380, "Фальшпанель верхня": 340, "Штанги": 420, "Знімні полиці": 520}.get(t, 460)
    return scene(vis, False, now, {c: (0, 0, z) for c in now}, hide_labels=len(now) > 6)


def details(s, r, seen):
    g = r["geometry"]; t = s["title"]; o = []; names = " ".join(i["name"] for i in s["items"])
    if "Конфірмат" in names and "conf" not in seen: seen.add("conf"); o.append("<h3>Як закрутити конфірмат</h3>" + A.conf4())
    if "IZ" not in g:
        if re.search("етл", names) and "cup" not in seen: seen.add("cup"); o += [*([fig(A.plate(), "Планка: 3,7 см від переднього краю.")] if not (r["doors"] and r["doors"][0].get("inset")) else [f"<p>Двері вкладні: планка глибше, <b>5,7 см</b> від переднього краю.</p>"]), fig(A.cup(), "Чашка у фасаді, см."), fig(A.adjust(), "А — вбік, Б — глибше, В — вище. По пів оберту.")]
        return "".join(o)
    T, SD, off, ins = g["T"], g["SD"], g.get("door_zone", 0), g.get("shelf_inset", 0); D = {p["code"]: p for p in r["drill"] if p.get("code")}; base = lambda c: next(b["y"] for b in r["boxes"] if b["code"] == c); side = lambda c: c[:2] in ("БЛ", "БП")
    A_, B_ = [50, round(SD / 2) + 10, SD - 30], [80, round(SD / 2) + 40, SD - 60]
    def kind(c, k):
        q = {}
        for h in D[c]["holes"]:
            if h[0] == k: q.setdefault(round(h[1], 1), []).append(h[2])
        return sorted(q.items())
    def pm(c, rows, cap, mir=None, **kw):
        if rows: vs = sorted({round(v) for _, q, _ in rows for v in q}); o.append(fig(A.pmap(D[c], rows, c.startswith("БП") if mir is None else mir, **kw), f"<b>{c}</b> {cap}" + (f" Від переднього краю: <b>{' / '.join(cm(v) for v in vs)} см</b>." if "ends" not in kw else ""), "map"))
    if "планки петель" in t:
        o.append(fig(A.plate(), "Планка: два шурупи 4×16. Розміри в см."))
        for c in s["parts"]: us = [u for u, _ in kind(c, "plate")]; pm(c, [((a + b) / 2, [37], f"планка {i+1}") for i, (a, b) in enumerate(zip(us[::2], us[1::2]))], "— висота центра планки.")
    elif "тримачі штанг" in t:
        o.append(fig(A.railhold(r, next(i for i, q in enumerate(r["sections"]) if q["rails"])), "Від полиці до осі штанги, см."))
        for c in D: us = kind(c, "rail"); pm(c, [(u, v[:1], "тримач") for u, v in us], "— центр тримача.") if us else None
    elif "Зберіть основу" in t:
        c, dx, dn = s["parts"]; y = base(c); f = lambda u, q: abs(u + y - q) < 1; pm(c, [(u, v, dn if f(u, g["PL"] + 9) else dx) for u, v in kind(c, "c7") if f(u, g["PL"] + 9) or f(u, g["PL"] + g["H"] - 9)], "— осі отворів під дно й дах.")
    elif re.search(r"Секція \d+: нерухомі", t):
        k = int(re.search(r"Секція (\d+)", t)[1]) - 1; rc = s["parts"][-1]; sh = {b["code"]: b["y"] for b in r["boxes"] if b["code"] in s["parts"] and b["name"] == "Полиця"}; mods = g["modules"]; first = next((j for j, m in enumerate(mods) if m["first"] == k), None); lc = f"ПР{k}" if first is None else "БЛ" + (str(first + 1) if len(mods) > 1 else "")
        for c, vv, mir, cap in ((lc, A_ if side(lc) else B_, False, "— ліва стінка секції."), (rc, A_, True, "— права стінка секції.")):
            y = base(c); q = ins + (off + ex(r, c) if side(c) else 0); pm(c, [(yy + 9 - y, [v + q for v in vv], cd.split("-")[1]) for cd, yy in sh.items()], cap + " Число — вісь отвору; низ полиці на 0,9 см нижче.", mir)
        q = ins + (off + ex(r, lc) if side(lc) else 0); o.append(fig(A.shelf_top([v + q for v in (A_ if side(lc) else B_)], 10 + q), f"Згори: край полиці на <b>{cm(10+q)} см</b> глибше краю стінки."))
        if not side(rc): m = next(z for z in mods if z["first"] <= k <= z["last"]); x = next(b["x"] for b in r["boxes"] if b["code"] == rc) - m["x"] - T; o.append(f'<p class="big"><b>{cm(x)} см</b> від лівого торця дна до {rc}</p>')
    elif "діагоналі" in t: m = g["modules"][int(re.match(r"Корпус (\d+)", t)[1]) - 1 if t.startswith("Корпус") else 0]; o.append(fig(A.diag(m["W"], g["H"]), "Не збігаються — підбийте кут на довшій діагоналі всередину."))
    elif "Задня стінка" in t: sv, dg, seam = A.back(r, s["parts"]); o.append(fig(sv, "Цвяхи через 10–11 см, 0,9 см від краю." + (" На стику листів — два ряди." if seam else "") + f" Діагоналі: <b>{cm(dg)} см</b>."))
    elif "Ніжки" in t: sv, zs = A.legs(r, s["parts"][0], "ДН" + s["parts"][0][2:]); o.append(fig(sv, "Від переднього краю: <b>" + " і ".join(cm(z) for z in zs) + " см</b>."))
    elif "Стягніть" in t: o.append(fig(A.tie(), "Отвір Ø5 крізь обидві стінки. Викруткою.")); c = next(c for c in D if c.startswith("БП") and kind(c, "tie")); pm(c, [(u, v, "2 стяжки") for u, v in kind(c, "tie")], "— рівні стяжок.")
    elif "до стіни" in t: o.append(fig(A.bracket(), "Гіпсокартон: у профіль, закладну або «метелик»."))
    elif t == "Цоколь": pj = g.get("plinth", []); o.append(fig(A.plinth(r), "Кліпса на передній ніжці, см." + (" Стик: <b>" + ", ".join(cm(p["x"]) for p in pj[1:]) + " см</b> від лівого краю." if len(pj) > 1 else "")))
    elif re.search(r"Секція \d+: (шухляди|зібрати|встановити)", t):
        k = int(re.search(r"\d+", t)[0]) - 1; a, b = A.drawers(r, k); p = next(p for p in r["drill"] if p["name"].startswith(f"Проставка під шухляди, секція {k+1}")); us = sorted({h[1] for h in p["holes"]}); vs = sorted({h[2] for h in p["holes"]})
        if "встановити" not in t: o.append(fig(b, "Конфірмати крізь бік, 0,9 см від торця.")); o.append(fig(A.pmap(p, [(u, vs, f"рейка {i+1}") for i, u in enumerate(us)]), f"Проставка С{k+1}-ПСЛ; права — дзеркально.", "map"))
        if "зібрати" not in t: o.append(fig(a, "Спереду, см. Зазор під рейку — 1,25 з боку."))
    elif t == "Штанги": o.append(f'<p class="big"><b>{cm(round(g["S"] - 7))} см</b> — довжина штанги</p>')
    elif t == "Знімні полиці" or t == "Скляні полиці":
        for k, sec in enumerate(r["sections"]):
            a = sorted((q for q in sec["shelves"] if not q["fixed"] and bool(q.get("glass")) == (t == "Скляні полиці")), key=lambda z: z["y"])
            if a: mods = g["modules"]; j = next((j for j, m in enumerate(mods) if m["first"] == k), None); c = f"ПР{k}" if j is None else "БЛ" + (str(j + 1) if len(mods) > 1 else ""); y = base(c); q0 = ins + (off + ex(r, c) if side(c) else 0); pm(c, [(q["y"] - 8 - y, [40 + q0, SD - 20 + q0], f"П{i+1}") for i, q in enumerate(a)], f"— секція {k+1}, середній отвір. Поруч є ще по одному, ±3,2 см.")
    elif t == "Вирізи й отвори":
        L = {l["code"]: l for l in r["labels"]}
        for c in dict.fromkeys(z["code"] for z in r["cuts"]):
            if c in L: o.append(fig(A.cutmap(L[c], [z for z in r["cuts"] if z["code"] == c]), f"<b>{c}</b>, см. Жовте — вирізати. " + ("Знизу — низ стінки, вигляд спереду." if c.startswith("ЗС") else "Зліва — передній край." if not c.startswith(("ЦК", "С")) else "Лицем до вас.")))
    elif t in ("Фасади", "Петлі на фасади", "Навісити фасади"):
        if t != "Навісити фасади": o.append(fig(A.cup(), "Чашка петлі у фасаді, см. Шурупи не довші за 1,6."))
        for d in r["doors"]:
            if d.get("fill"): continue
            c = f"Ф{d['i']+1}"; pu = d.get("push")
            pm(c, [(y - d["y"], [22], f"петля {i+1}") for i, y in enumerate(d["hinges_y"])], f"з тилу. Низ — {cm(d['y'])} см від підлоги." + (f" Push — <b>{cm(pu['y'])} см</b> від підлоги." if pu and t != "Петлі на фасади" else ""), d["left"] is True, ends=("ПЕТЛІ", "край"))
    elif "Регулювання фасадів" in t: o.append(fig(A.adjust(), "А — вбік. Б — глибше. В — вище. Спершу В, потім А, потім Б. Модель петлі може мати інше розташування гвинтів."))
    elif t == "Фальшпанель верхня": tp = g.get("top_panel", []); o.append(fig(A.toppan(r), "Зазор до стелі 0,2 см." + (" Стик: <b>" + ", ".join(cm(p["x"]) for p in tp[1:]) + " см</b> від лівого краю, за ним планка 20 см." if len(tp) > 1 else "")))
    elif t == "Царга верхня":
        for c in ("БЛ", "БП"): y = base(c); top = g["PL"] + g["H"]; pm(c, [(u, v, "ЦВ") for u, v in kind(c, "c7") if u + y > top], "— отвори під царгу.", c == "БП")
    elif t == "Накладні двері: напрямні": k = r["overlay"]; o.append(fig(A.over_sec(r), f"Збоку, см. Двері разом із зазорами займають <b>{cm(k['total_depth'] - k['side'])} см</b> перед меншою боковиною."))
    elif t == "Накладні двері: навісити": o.append(fig(A.over_plan(r), "Згори, см. Жовті — передні. Знизу — ширина, яка відкривається повністю."))
    elif t == "Купе: напрямні": o.append(fig(A.kupe_sec(r), "Збоку, см. Двері займають глибину " + cm(r["sliding"]["zone"]) + " см." + (f" Нижня напрямна — на <b>{cm(r['sliding']['X'])} см</b> глибше краю дна." if r["sliding"].get("X") else "")))
    elif t == "Купе: збирання дверей": o += [fig(A.kupe_plan(z), f"Згори, см. Перекриття <b>{cm(z['overlap'])}</b>. Жовті — передня колія.") for z in r["sliding"]["mods"]]
    elif t == "Купе: навісити двері": o.append(A.hang4())
    return "".join(o)


def build(r, title, stage=None):
    shafa = "IZ" in r.get("geometry", {}); C = to_cm if shafa else (lambda t: t); steps = [s for s in r["steps"] if not stage or s.get("stage") == stage]; N = len(steps); done = []; seen = set(); out = []; total = {}
    if stage == "obiekt": done = [c for s in r["steps"] if s.get("stage") == "sklad" and False for c in s["parts"]]
    for i, s in enumerate(steps, 1):
        pic = picture(s, r, done); dt = details(s, r, seen); tl, ops = step_tools(s, r); ops = [o for o in ops if o.startswith(("У стіні", "Герметик", "Виріз")) or "LED" in s["title"]]
        for it in s["items"]: total[it["name"]] = total.get(it["name"], 0) + (it["qty"] or 0)
        hw = "".join(f'<li>{hw_icon(it["name"])}<b>{it["qty"]}×</b><span>{esc(it["name"])}</span></li>' for it in s["items"] if it.get("qty"))
        out.append(f'''<section class="step" id="s{i}"><header><b>{i}</b><h2>{esc(s["title"])}</h2></header>{f'<ul class="hw">{hw}</ul>' if hw else ""}{f'<div class="pic">{pic}</div>' if pic else ""}
<ol>{"".join(f"<li>{esc(C(a))}</li>" for a in s["actions"])}</ol>{"".join(f'<p class="warn">{esc(C(o))}</p>' for o in ops)}{f'<p class="tool">{esc("; ".join(tl))}</p>' if tl else ""}{f'<div class="det">{dt}</div>' if dt else ""}
{f'<label class="ok"><input type="checkbox" data-k="{i}"><span>{esc(C(s["check"]))}</span></label>' if s.get("check") else ""}</section>''')
        if not s["title"].startswith(("Прикрутіть тримачі", "Прикрутіть планки", "Розкладіть", "Петлі на фасади")) and "зібрати короби" not in s["title"]: done += s["parts"]
    hero = scene([b for b in r["boxes"]], hide_labels=True, dash=False) if r.get("boxes") else ""
    where = {"sklad": "На складі", "obiekt": "На об'єкті"}.get(stage, "Збирання")
    inv = "".join(f'<li>{hw_icon(n)}<b>{q}×</b><span>{esc(n)}</span></li>' for n, q in total.items() if q)
    tools = []
    for s in steps:
        for t in step_tools(s, r)[0]:
            if t not in tools: tools.append(t)
    hs = "".join(f"<div><b>{k+1}</b>{A.heights(r, k)}</div>" for k in range(r["geometry"]["n"])) if shafa and stage != "sklad" else ""
    pre = "" if stage == "sklad" else f'<section class="list"><h2>Перевірте на місці</h2><ul>{"".join(f"<li>{esc(x)}</li>" for x in CHECK_SITE)}</ul></section>'
    font = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "guide-font.css"), encoding="utf-8").read(); key = re.sub(r"\W+", "-", title) + (stage or "")
    return f'''<!DOCTYPE html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{esc(title)}</title><style>{font}{CSS}</style></head><body>
<section class="cover"><p>{where}</p><h1>{esc(title)}</h1>{hero}<dl><div><dt>кроків</dt><dd>{N}</dd></div><div><dt>деталей</dt><dd>{sum(p["qty"] for p in r["parts"])}</dd></div><div><dt>людей</dt><dd>2</dd></div></dl><p class="leg"><i></i>жовте ставимо зараз. Числа на схемах — сантиметри.</p></section>
<section class="list"><h2>Фурнітура</h2><ul class="hw all">{inv}</ul></section><section class="list"><h2>Інструмент</h2><ul>{"".join(f"<li>{esc(t)}</li>" for t in tools)}</ul></section>{pre}
{f'<section class="list hts"><h2>Висоти від підлоги, см</h2><div class="hgrid">{hs}</div></section>' if hs else ""}{"".join(out)}
<nav><button data-d="-1" aria-label="Попередній крок">←</button><span id="pos">1 / {N}</span><button data-d="1" aria-label="Наступний крок">→</button></nav>
<script>(function(){{var S=[].slice.call(document.querySelectorAll('.step')),p=document.getElementById('pos'),K={json.dumps(key)},m={{}};try{{m=JSON.parse(localStorage.getItem(K)||'{{}}')}}catch(e){{}}
function cur(){{var i=-1;S.forEach(function(s,k){{if(s.getBoundingClientRect().top<innerHeight*.4)i=k}});return i}}function upd(){{var i=cur();p.textContent=i<0?'Початок':(i+1)+' / '+S.length}}addEventListener('scroll',upd,{{passive:true}});upd();
document.querySelectorAll('nav button').forEach(function(b){{b.onclick=function(){{var i=cur()+ +b.dataset.d;if(i<0)scrollTo(0,0);else if(S[i])S[i].scrollIntoView()}}}});
document.querySelectorAll('.ok input').forEach(function(c){{c.checked=!!m[c.dataset.k];c.onchange=function(){{m[c.dataset.k]=c.checked;try{{localStorage.setItem(K,JSON.stringify(m))}}catch(e){{}}}}}})}})()</script></body></html>'''


CSS = """
*{box-sizing:border-box;margin:0;padding:0}html{-webkit-text-size-adjust:100%;scroll-behavior:smooth;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:500 18px/1.42 Golos,Arial,sans-serif;color:#111;background:#fff;max-width:560px;margin:0 auto;padding:0 16px 84px}svg{display:block;width:100%;height:auto}svg text{font-family:Golos,Arial,sans-serif}
section{padding:26px 0;border-top:3px solid #111;scroll-margin-top:0}.cover{border:0;min-height:92vh;display:flex;flex-direction:column;justify-content:space-between;gap:14px}.cover>p:first-child{font-weight:700;font-size:17px}h1{font-size:44px;line-height:1;font-weight:800;letter-spacing:-.03em;text-wrap:balance}.cover svg{max-height:52vh}
dl{display:flex;gap:28px}dl div{display:flex;flex-direction:column-reverse}dd{font-size:40px;font-weight:800;line-height:1;letter-spacing:-.03em}dt{font-size:15px}.leg{font-size:16px}.leg i{display:inline-block;width:18px;height:18px;background:#ffd60a;border:2px solid #111;margin-right:8px;vertical-align:-3px}
h2{font-size:27px;line-height:1.1;font-weight:800;letter-spacing:-.02em;text-wrap:balance}h3{font-size:19px;font-weight:800;margin:6px 0 8px}.list ul:not(.hw){list-style:none;margin-top:12px}.list ul:not(.hw) li{padding:9px 0;border-bottom:1px solid #ccc}
.step header{display:flex;gap:16px;align-items:flex-start;margin-bottom:14px}.step header b{font-size:76px;line-height:.78;font-weight:800;letter-spacing:-.06em;min-width:44px}.step header h2{padding-top:2px}
.hw{list-style:none;display:grid;grid-template-columns:repeat(3,1fr);gap:14px 10px;margin:14px 0 18px}.hw li{display:grid;grid-template-columns:44px 1fr;align-items:center;column-gap:4px}.hw .ic{width:44px}.hw b{font-size:24px;font-weight:800;letter-spacing:-.02em}.hw span{grid-column:1/-1;font-size:13.5px;line-height:1.2}
.pic{margin:6px 0 18px}ol{list-style:none;counter-reset:a}ol li{counter-increment:a;padding:9px 0 9px 32px;position:relative}ol li:before{content:counter(a);position:absolute;left:0;font-weight:800;font-size:22px;line-height:1.15}
.warn{border-left:8px solid #ffd60a;padding:4px 0 4px 12px;margin:10px 0}.tool{font-size:15px;color:#555;margin:8px 0}.det{margin-top:18px;display:grid;gap:26px}figure{break-inside:avoid}figcaption{font-size:16.5px;line-height:1.35;margin-top:8px}.big{font-size:19px}.big b{font-size:32px;font-weight:800;letter-spacing:-.02em}
.four{display:grid;grid-template-columns:1fr 1fr;gap:14px 16px;break-inside:avoid}.four p{font-size:15.5px;line-height:1.3;margin-top:4px}.hgrid{display:grid;grid-template-columns:1fr 1fr;gap:20px 14px;margin-top:14px}.hgrid b{font-size:22px;font-weight:800}
.ok{display:flex;gap:14px;align-items:flex-start;margin-top:20px;padding:14px 0 2px;font-weight:700;cursor:pointer}.ok input{appearance:none;-webkit-appearance:none;flex:none;width:34px;height:34px;border:3px solid #111;background:#fff}.ok input:checked{background:#ffd60a linear-gradient(#111,#111) center/14px 14px no-repeat}
nav{position:fixed;left:0;right:0;bottom:0;background:#111;color:#fff;display:flex;justify-content:space-between;align-items:center;height:60px;z-index:2}nav button{width:92px;height:60px;border:0;background:none;color:#fff;font:700 28px Golos,Arial}nav button:focus-visible{outline:3px solid #ffd60a;outline-offset:-4px}nav span{font-weight:700}
@page{size:105mm 187mm;margin:6mm}@media print{nav{display:none}body{max-width:none;padding:0;font-size:14px}section{padding:0;border:0;break-before:page}.cover{break-before:auto;min-height:170mm}.cover svg{max-height:88mm}.list+.list:not(.hts){break-before:auto;margin-top:18px}h1{font-size:36px}h2{font-size:21px}.step header b{font-size:58px}.pic svg{max-height:82mm}.map svg{max-height:70mm;margin:0 auto}.det>:last-child{margin-bottom:0;break-after:avoid}.hgrid{grid-template-columns:1fr 1fr 1fr;gap:10px 6px}.hgrid>div{break-inside:avoid}.ok{break-before:avoid;margin-top:12px;padding-top:6px}figcaption,.four p{font-size:13px}.hw span{font-size:11px}.hw b{font-size:19px}.hw .ic{width:34px}.hw li{grid-template-columns:34px 1fr}.det{display:block}.det>*{margin-bottom:16px}.ok{break-inside:avoid}ol li{padding:5px 0 5px 26px}.big b{font-size:26px}.list ul:not(.hw) li{padding:5px 0}}
"""
A4 = "@page{size:A4;margin:10mm}@media print{.det{display:grid!important;grid-template-columns:1fr 1fr;gap:14px 20px}.det>h3,.det>.four{grid-column:1/-1}.four{grid-template-columns:repeat(4,1fr)}.pic svg{max-height:105mm}.map svg{max-height:92mm}.hw{grid-template-columns:repeat(5,1fr)}.hgrid{grid-template-columns:repeat(4,1fr)}.cover{min-height:260mm}.cover svg{max-height:150mm}}"


def main():
    v = sys.argv[1:]; opt = {}
    pos = []
    while v:
        x = v.pop(0)
        if x.startswith("--"): opt[x[2:]] = v.pop(0)
        else: pos.append(x)
    r = json.load(open(pos[0], encoding="utf-8")); stage = opt.get("stage")
    if stage and not any(s.get("stage") for s in r["steps"]): sys.exit('У проєкті немає поділу: задайте config.prefab = "split".')
    doc = build(r, opt.get("title", "Шафа"), stage); open(pos[1], "w", encoding="utf-8").write(doc)
    chrome = shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")
    for k, extra in (("pdf", ""), ("pdf-a4", A4)):
        if k not in opt: continue
        if not chrome: print("PDF: немає Chrome/Chromium — збережіть HTML у PDF через друк у браузері."); break
        tmp = os.path.abspath(pos[1]) + ".print.html"; open(tmp, "w", encoding="utf-8").write(doc.replace("</style>", extra + "</style>", 1))
        subprocess.run([chrome, "--headless", "--no-sandbox", "--disable-gpu", f"--print-to-pdf={opt[k]}", "--no-pdf-header-footer", "file://" + tmp], capture_output=True, timeout=180); os.remove(tmp); print("PDF:", opt[k])


if __name__ == "__main__":
    main()
