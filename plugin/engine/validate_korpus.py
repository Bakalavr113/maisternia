#!/usr/bin/env python3
"""Незалежна перевірка тумб, пеналів і обшивки (*.tumba.json).

Деталі, шви, зіткнення, прогин, петлі, короби шухляд і навантаження на навіси перераховуються тут заново з проєкту, не з даних рушія.
Використання: python3 validate_korpus.py проєкт.tumba.json [результат.result.json] [--json]
"""
import json, math, os, subprocess, sys
from datetime import date
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from validate import hinge_need
T, F, TOL = 18, 19, 0.6
KG = {"B": 12.6, "W": 12.6, "P": 14.25, "Q": 14.25, "H": 2.6, "C": 16.8}
E_MOD = 2413  # МПа, припущення для ЛДСП 18 мм


def expected(u):
    """Очікувані деталі одного виробу: список (назва, довжина, ширина, матеріал)."""
    m = u.get("mat", "B"); o = []
    if u["kind"] in ("panel", "board"): return [(u["name"], max(u["w"], u["h"]), min(u["w"], u["h"]), u.get("mat") or ("P" if u["kind"] == "panel" else "B"))]
    if u["kind"] == "top": return [(u["name"], u["w"], u["d"], u.get("mat", "C"))]
    w, h, d = u["w"], u["h"], u["d"]; clear = w - 2 * T
    side = h - (T if u.get("top") == "over" else 0) - (T if u.get("bottom") == "under" else 0)
    for k in ("L", "R"): o.append(("Боковина", side + float((u.get("down") or {}).get(k) or 0), d, m))
    bb = u.get("bottomBox") or {}
    if u.get("bottom") != "none": o.append(("Дно", bb.get("w") or (w if u.get("bottom") == "under" else clear), bb.get("d") or d - bb.get("in", 0), m))
    if u.get("top") == "rails": o += [("Царга", clear, 120, m)] * 2
    elif u.get("top") != "none": o.append(("Дах", w if u.get("top") == "over" else clear, d, m))
    inner = h - T - (0 if u.get("top") == "none" else T); edges = [T]
    for p in u.get("posts") or []:
        o.append(("Стійка", inner, (p.get("d") or d) - p.get("back", 0), m))
        if (p.get("d") or d) >= d - .1: edges += [p["x"], p["x"] + T]
    edges.append(w - T); bay = lambda n: edges[2 * n - 1] - edges[2 * n - 2]
    for s in u.get("shelves") or []:
        fx = s.get("fixed", True); o.append(("Полиця нерухома" if fx else "Полиця знімна", bay(s.get("bay", 1)) - (0 if fx else 1), (d if fx else d - 5) - s.get("back", 0), m))
    if u.get("back"): b = {} if u["back"] is True else u["back"]; o.append(("Задня стінка", b.get("h") or h - 4, w - 4, "H"))
    for f in u.get("fronts") or []: o.append((f.get("name") or {"door": "Двері", "drawer": "Фасад шухляди", "panel": "Фасад глухий"}[f["type"]], max(f["w"], f["h"]), min(f["w"], f["h"]), f.get("mat", "P")))
    for q in u.get("drawers") or []:
        inw = bay(q.get("bay", 1)) - 49 - (2 * T if q.get("inner") else 0); L = q["nl"] - 10; dm = q.get("mat", "B")
        o += [("Бік шухляди", L, q["h"], dm)] * 2 + [("Лице й зад шухляди", inw, q["h"] - 30.5, dm)] * 2 + [("Дно шухляди", L, inw, dm)]
        if q.get("inner"): o += [("Проставка шухляди", q["nl"], q["h"], dm)] * 2
    return o


def key(n, L, W, m): return (n, round(L, 1), round(W, 1), m)


def validate(spec, r):
    E, W = list(r.get("errors", [])), []; c = spec["config"]; U = {u["code"]: u for u in c["units"]}
    if len(U) != len(c["units"]): E.append("Коди виробів повторюються.")
    # 1. деталі
    for code, u in U.items():
        a, b = {}, {}
        for x in expected(u): a[key(*x)] = a.get(key(*x), 0) + 1
        for p in r["parts"]:
            if p["unit"] == code: k = key(p["name"], p["L"], p["W"], p["mat"]); b[k] = b.get(k, 0) + p["qty"]
        for k in set(a) | set(b):
            if a.get(k, 0) != b.get(k, 0): E.append(f"{code}: «{k[0]}» {k[1]:g}×{k[2]:g} — у рушія {b.get(k,0)} шт., має бути {a.get(k,0)}.")
    B = r["boxes"]; walls = {}
    for b in B: walls.setdefault(b["wall"], []).append(b)
    # 2. зіткнення й межі ніші
    for wn, bs in walls.items():
        n = (c.get("walls") or {}).get(wn)
        if not n: W.append(f"Стіна {wn}: розміри ніші не задано, вихід за межі не перевірено.")
        for i, a in enumerate(bs):
            if n and (a["x"] < -TOL or a["x"] + a["w"] > n["w"] + TOL or a["y"] < -TOL or a["y"] + a["h"] > n["h"] + TOL): E.append(f"{a['unit']} «{a['name']}» виходить за нішу {n['w']}×{n['h']} мм.")
            if n and n.get("d") and -a["z"] > n["d"] + TOL: E.append(f"{a['unit']} «{a['name']}» глибше за нішу {n['d']} мм.")
            for b in bs[i + 1:]:
                ov = [min(a[p] + a[s], b[p] + b[s]) - max(a[p], b[p]) for p, s in (("x", "w"), ("y", "h"), ("z", "d"))]
                if min(ov) > TOL: E.append(f"Зіткнення: {a['unit']} «{a['name']}» і {b['unit']} «{b['name']}» на {min(ov):.1f} мм.")
        # 3. шви фасадів
        fr = [b for b in bs if b.get("front")]
        for i, a in enumerate(fr):
            if a["y"] < 5: W.append(f"{a['unit']} «{a['name']}»: до підлоги {a['y']:.0f} мм. У санвузлі край МДФ намокатиме, а двері чіплятимуть нерівність; звичайно лишають 5–10 мм.")
            for b in fr[i + 1:]:
                oy = min(a["y"] + a["h"], b["y"] + b["h"]) - max(a["y"], b["y"]); ox = min(a["x"] + a["w"], b["x"] + b["w"]) - max(a["x"], b["x"])
                gx = max(a["x"], b["x"]) - min(a["x"] + a["w"], b["x"] + b["w"]); gy = max(a["y"], b["y"]) - min(a["y"] + a["h"], b["y"] + b["h"])
                for g, o, nm in ((gx, oy, "вертикальний"), (gy, ox, "горизонтальний")):
                    if o > 20 and -TOL < g < 1.5: E.append(f"Шов {a['unit']} «{a['name']}» / {b['unit']} «{b['name']}», {nm}: {g:.1f} мм — фасади тертимуться (мінімум 2 мм).")
                    elif o > 20 and 5 < g < 15: W.append(f"Шов {a['unit']} «{a['name']}» / {b['unit']} «{b['name']}», {nm}: {g:.0f} мм — помітно ширший за інші.")
                if ox > 20 and abs(gy) < 15 and a["unit"] == b["unit"] and .5 < abs(a["w"] - b["w"]) <= 4: W.append(f"{a['unit']}: фасади один над одним завширшки {a['w']:g} і {b['w']:g} мм — на шві буде сходинка {abs(a['w']-b['w']):g} мм.")
    # 4. двері й петлі
    for b in B:
        if b.get("front") == "door":
            kg = b["w"] * b["h"] / 1e6 * F * .75; need, out = hinge_need(b["h"], kg); have = b.get("hinges") or need
            if have < need: W.append(f"{b['unit']} «{b['name']}» {b['w']:g}×{b['h']:g} мм, {kg:.1f} кг: петель {have}, за таблицею Grass {need}.")
            if out: W.append(f"{b['unit']} «{b['name']}»: поза таблицею Grass, петлі звірити з каталогом.")
            if b["w"] > 620: W.append(f"{b['unit']} «{b['name']}»: {b['w']:g} мм завширшки, розпашні двері провисатимуть.")
    nh = sum((b.get("hinges") or hinge_need(b["h"], b["w"] * b["h"] / 1e6 * F * .75)[0]) for b in B if b.get("front") == "door"); got = sum(h["qty"] for h in r["hardware"] if h["key"] == "hinge")
    if nh != got: E.append(f"Петель у фурнітурі {got}, на дверях {nh}.")
    for code, u in U.items():
        if u["kind"] != "cabinet": continue
        d, w, h = u["d"], u["w"], u["h"]; mine = [b for b in B if b["unit"] == code]
        # 5. прогин полиць і дна
        load = float(c.get("loadKgM", 30)) * 9.81 / 1000
        for b in mine:
            if b["name"] in ("Дно", "Дах", "Полиця нерухома", "Полиця знімна"):
                own = lambda q: q["unit"] == code and q["y"] < b["y"] + b["h"] + 1 and q["y"] + q["h"] > b["y"] - 1
                below = lambda q: q["unit"] != code and 0 <= b["y"] - q["y"] - q["h"] < T + 1  # стінка сусіда, зокрема через його дах
                sup = sorted({q["x"] for q in walls[b["wall"]] if q["name"] in ("Боковина", "Стійка") and q["d"] >= .6 * b["d"] and (own(q) or below(q))} | ({b["x"]} if b["w"] > w else set()))
                pts = [max(b["x"], p) for p in sup if b["x"] - T - 1 <= p <= b["x"] + b["w"] + 1]
                ends = sorted([b["x"]] + pts + [b["x"] + b["w"]]); shut = [(u["x"] + q["x"], u["x"] + q["x"] + q["w"]) for q in u.get("fronts") or [] if q["type"] == "panel" and q["y"] < h / 2 < q["y"] + q["h"]]
                span = max((y - x for x, y in zip(ends, ends[1:]) if not (b["name"] == "Дно" and any(l < (x + y) / 2 < r_ for l, r_ in shut))), default=0)  # за глухою панеллю дно порожнє
                if b["name"] == "Дах" or (b["name"] == "Дно" and u.get("fronts") and all(q["type"] == "panel" for q in u["fronts"])): continue  # не навантажені
                f = 5 * load * span ** 4 / (384 * E_MOD * b["d"] * T ** 3 / 12)
                if f > span / 250: W.append(f"{code} «{b['name']}»: проліт {span:.0f} мм, прогин {f:.1f} мм під {c.get('loadKgM', 30)} кг/м, межа {span/250:.1f} мм — потрібна опора.")
        # 6. шухляди
        for q in [b for b in mine if b.get("drawer")]:
            if q["nl"] + 3 > d: E.append(f"{code}: напрямні {q['nl']} мм потребують глибини {q['nl']+3} мм, а корпус {d} мм.")
            if q["y"] < u["y"] + T + 10 or q["y"] + q["h"] > u["y"] + h - T - 7: E.append(f"{code}: короб шухляди заввишки {q['h']} мм не має зазору в ніші.")
        nd = sum(1 for f in u.get("fronts") or [] if f["type"] == "drawer")
        nb = sum(1 for q in u.get("drawers") or [] if not q.get("inner"))  # внутрішні шухляди стоять за дверима без власного фасаду
        if nd != nb: E.append(f"{code}: фасадів шухляд {nd}, коробів {nb}.")
        # 7. навіси
        if u.get("mount") == "wall":
            self_kg = sum(l * wd / 1e6 * KG[m] for _, l, wd, m in expected(u)) + float(u.get("carryKg") or 0); use = w / 1000 * float(c.get("loadKgM", 30)); hg = u.get("hanger") or {}
            if not hg.get("kgPair"): W.append(f"{code}: власна вага з тим, що стоїть зверху, {self_kg:.0f} кг, з вмістом до {self_kg+use:.0f} кг. Межу навісу не задано — звірте з паспортом.")
            elif self_kg + use > hg["kgPair"]: E.append(f"{code}: {self_kg+use:.0f} кг на навісах до {hg['kgPair']} кг на пару.")
            if c.get("wallType") in ("gas", "hollow", "gypsum"):
                na = (hg.get("qty") or 2) * 2; tot = self_kg + use; pull = tot * (d + F) / 2 / max(h - 60, 60) / na; W.append(f"{code}: стіна слабка для навісу. На один анкер до {tot/na:.0f} кг униз і до {pull:.0f} кг на виривання ({na} анкерів): беріть анкер із запасом щонайменше утричі.")
            if c.get("wallType") == "gypsum" and not c.get("backing"): E.append(f"{code}: стіна з гіпсокартону без закладної — підвісна тумба не триматиметься. Поставте її на підлогу або зробіть закладну (backing: true).")
        if u.get("mount") == "stack":
            if not any(b["unit"] != code and abs(b["y"] + b["h"] - u["y"]) < 1 and b["x"] < u["x"] + w and b["x"] + b["w"] > u["x"] for b in walls[u.get("wall", "A")]): W.append(f"{code}: нижче немає опори, корпус тримається лише на стіні й сусідах — потрібні кутики в стіну.")
            elif d < 250 and h > 1000: W.append(f"{code}: корпус {h}×{d} мм високий і мілкий — без кріплення до стіни перекинеться.")
        # 8. закритий об'єм
    for wn, bs in walls.items():
        for u in [x for x in c["units"] if x["kind"] == "cabinet" and x.get("wall", "A") == wn]:
            hor = sorted([(b["y"], b["y"] + b["h"]) for b in bs if b["unit"] == u["code"] and b["name"] in ("Дно", "Дах", "Полиця нерухома", "Царга")]); cx = u["x"] + u["w"] / 2
            if u.get("posts") or u.get("top") == "rails": continue
            for a, b in zip(hor, hor[1:]):
                cy = (a[1] + b[0]) / 2; f = [q for q in bs if q.get("front") and q["x"] <= cx <= q["x"] + q["w"] and q["y"] <= cy <= q["y"] + q["h"]]
                if b[0] - a[1] > 100 and f and all(q["front"] == "panel" for q in f): W.append(f"{u['code']}: відсік {b[0]-a[1]:.0f} мм заввишки закритий глухою панеллю, доступу немає.")
    # 8а. те, що стоїть усередині: бойлер, труби, інсталяція
    for o in c.get("objects") or []:
        for b in walls.get(o.get("wall", "A"), []):
            zf = -o["front"]; z0 = zf - o["d"]  # front — відступ лиця предмета вглиб від площини корпусів
            ov = [min(o["x"] + o["w"], b["x"] + b["w"]) - max(o["x"], b["x"]), min(o["y"] + o["h"], b["y"] + b["h"]) - max(o["y"], b["y"]), min(zf, b["z"] + b["d"]) - max(z0, b["z"])]
            if min(ov) > TOL: E.append(f"{o['name']} не стає: заважає {b['unit']} «{b['name']}» ({min(ov):.0f} мм).")
    # 8б. стіна
    fixed = [u["code"] for u in c["units"] if u["kind"] == "cabinet" and (u.get("mount") in ("wall", "stack") or u["h"] > 1000)]
    if fixed and c.get("wallType") not in ("concrete", "brick", "hollow", "gas", "gypsum"): (E if spec.get("status") == "final" else W).append(f"Запитайте матеріал стіни: до неї кріпляться {', '.join(fixed)}, а дюбелі не підібрано.")
    if fixed and not any(h["key"] in ("anchor", "plug") for h in r["hardware"]): E.append("У фурнітурі немає кріплення до стіни.")
    # 9. стільниця
    for u in c["units"]:
        if u["kind"] == "top":
            under = [q for q in c["units"] if q["kind"] == "cabinet" and q.get("wall", "A") == u.get("wall", "A") and abs(q["y"] + q["h"] - u["y"]) < 1]
            if not under: E.append(f"{u['code']}: під стільницею немає корпусів на цій висоті.")
            elif u.get("over", 0) < F: W.append(f"{u['code']}: стільниця не закриває фасади згори.")
            if sum(q["w"] for q in under) > u["w"] + 1: E.append(f"{u['code']}: стільниця {u['w']} мм коротша за корпуси.")
            if u.get("holes"): W.append(f"{u['code']}: чаша накладна, отвір під злив свердлити за її шаблоном.")
            if u.get("cutouts"): W.append(f"{u['code']}: виріз під чашу робити за шаблоном умивальника; креслення вирізу рушій не дає.")
    # 9а. вирізи в деталях: відступи Віяра (80/80 і 20/20 мм, від 501 мм — 80 з усіх боків)
    for z in c.get("cuts") or []:
        L, Wd, u_, v_, w_, h_ = (float(z[k]) for k in ("L", "W", "u", "v", "w", "h")); ed = (u_, L - u_ - h_); es = (v_, Wd - v_ - w_); nm = z.get("what") or "виріз"
        if min(ed + es) < 0: E.append(f"{z.get('unit')}: «{nm}» виходить за край деталі."); continue
        if z.get("hand"): continue
        big = max(w_, h_) > 500
        if min(w_, h_) < 30 or not (min(ed + es) >= 80 if big else (min(ed) >= 80 and min(es) >= 20) or (min(ed) >= 20 and min(es) >= 80)): E.append(f"{z.get('unit')}: «{nm}» {w_:g}×{h_:g} мм порушує відступи Віяра (80/80 і 20/20 мм).")
    if (c.get("cuts") or []) and sum(h["qty"] for h in r["hardware"] if h["key"] == "mill") != len(c["cuts"]): E.append("Вирізів у фурнітурі не стільки, скільки в проєкті.")
    # 10. розкрій
    LIM = {"P": (2760, 1190), "Q": (2760, 1190)}
    for p in r["parts"]:
        if p["mat"] in LIM and (p["L"] > LIM[p["mat"]][0] or p["W"] > LIM[p["mat"]][1]): E.append(f"{p['unit']} «{p['name']}»: {p['L']}×{p['W']} мм більше за межу фарбованого МДФ у Віярі 2760×1190 мм.")
    for m, s in r["sheets"].items():
        n = sum(len(x) for x in s["sheets"]); q = sum(p["qty"] for p in r["parts"] if p["mat"] == m)
        if s["over"]: E.append(f"Не влазить у лист {s['sheet'][0]}×{s['sheet'][1]}: {', '.join(s['over'])}.")
        elif n != q: E.append(f"Матеріал {m}: на листах {n} деталей, у списку {q}.")
        for i, x in enumerate(s["sheets"]):
            for a in range(len(x)):
                for b in range(a + 1, len(x)):
                    if min(x[a]["x"] + x[a]["w"], x[b]["x"] + x[b]["w"]) - max(x[a]["x"], x[b]["x"]) > .1 and min(x[a]["y"] + x[a]["h"], x[b]["y"] + x[b]["h"]) - max(x[a]["y"], x[b]["y"]) > .1: E.append(f"Лист {m}{i+1}: деталі накладаються.")
    if abs(sum(x["qty"] * x["price"] for x in r["cost"]["rows"]) - r["cost"]["total"]) > 3 * len(r["cost"]["rows"]): E.append("Сума кошторису не сходиться.")
    # 11. матеріал, ціни, межі рушія
    if c.get("wet") and not c.get("p3"): W.append("Вологе приміщення, а плита не позначена як P3: звірте марку ЛДСП і закрийте крайкою всі торці.")
    for a in c.get("assumptions") or []: W.append("Припущення: " + a)
    final = spec.get("status") == "final"; P = E if final else W; pc = spec.get("prices_checked")
    if not pc: P.append("Не вказано дату перевірки цін.")
    elif final and (date.today() - date.fromisoformat(pc)).days > 30: E.append("Ціни старші за 30 днів.")
    if r["cost"]["default_prices"]: P.append("Типові ціни рушія, не перевірені для цього проєкту: " + ", ".join(r["cost"]["default_prices"]) + ".")
    for k, v in (spec.get("price_unconfirmed") or {}).items(): P.append(f"Ціна не підтверджена: {k} — {v}")
    g = [x["name"] for x in r["cost"]["rows"] if x.get("guess")]
    if g: W.append("Суми на око, без джерела: " + ", ".join(g) + ".")
    W.append("Присадку для тумб рушій не генерує: отвори під ексцентрики, петлі, навіси й напрямні — за шаблонами фурнітури.")
    return E, list(dict.fromkeys(W))


def run_engine(path):
    p = subprocess.run(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "korpus-engine.js"), path], capture_output=True, text=True)
    if p.returncode: raise RuntimeError(p.stderr[-600:])
    return json.loads(p.stdout)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]; spec = json.load(open(args[0], encoding="utf-8"))
    try: r = json.load(open(args[1], encoding="utf-8")) if len(args) > 1 else run_engine(args[0])
    except Exception as ex: print(f"Не вдалося розрахувати проєкт: {ex}"); sys.exit(2)
    E, W = validate(spec, r)
    if "--json" in sys.argv: print(json.dumps({"ok": not E, "errors": E, "warnings": W}, ensure_ascii=False, indent=1))
    else:
        print(f"Перевірка «{spec.get('name','без назви')}»: {len(E)} помилок, {len(W)} попереджень.")
        for e in E: print("ПОМИЛКА: " + e)
        for w in W: print("Увага: " + w)
        if not E: print("Помилок немає.")
    sys.exit(1 if E else 0)


if __name__ == "__main__": main()
