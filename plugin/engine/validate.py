#!/usr/bin/env python3
"""Незалежна перевірка проєкту шафи.

Перераховує ключові величини самостійно (не довіряючи рушію) і порівнює з результатом.
Використання:  python3 validate.py проєкт.shafa.json [результат.result.json] [--json]
Код виходу: 0 — помилок немає, 1 — є помилки, 2 — не вдалося запустити.
"""
import json, math, os, subprocess, sys, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

HERE = os.path.dirname(os.path.abspath(__file__))
SHEET_L, SHEET_W, TRIM = 2800, 2070, 10
USE_L, USE_W = SHEET_L - 2 * TRIM, SHEET_W - 2 * TRIM
EDGE = {0: 0, 1: 0.5, 2: 2}
GRAIN = {"oak", "walnut"}
TOL = 0.6  # мм, допуск на округлення


def hinge_need(h, kg):
    """Таблиця Grass для фасаду шириною 600 мм: висота до 900/1600/2000/2500 мм і вага до 6/10/17/22 кг
    відповідає 2/3/4/5 петлям. Беремо більше з двох. Поза таблицею — мінімум 6 і обов'язкова перевірка за каталогом."""
    by_h = 2 if h <= 900 else 3 if h <= 1600 else 4 if h <= 2000 else 5 if h <= 2500 else 6
    by_w = 2 if kg <= 6 else 3 if kg <= 10 else 4 if kg <= 17 else 5 if kg <= 22 else 6
    return max(by_h, by_w), (h > 2500 or kg > 22)


def modules_of(g):
    """Корпуси з результату; старі результати без поля modules — один корпус."""
    return g.get("modules") or [{"first": 0, "last": g["n"] - 1, "x": 0, "W": g["W"]}]


def modules_check(r, nW, E, W):
    """Поділ на корпуси й стики довгих смуг: перераховано з n, S і T, а не взято з рушія."""
    g = r["geometry"]; T, PL, n, S, D = g["T"], g["PL"], g["n"], g["S"], g["D"]
    mods = modules_of(g); M = len(mods)
    sf = r["config"].get("sideFill") or {}; fl = float(sf.get("l") or 0) + float(sf.get("r") or 0)
    if abs(g["W"] - (nW - 10 - fl)) > TOL:
        E.append(f"Ширина шафи {g['W']} мм ≠ ніша {nW} − 10 мм − добірні планки {fl:.0f} мм.")
    # корпуси йдуть підряд і разом дають повну ширину
    nxt, x = 0, 0.0
    for j, m in enumerate(mods, 1):
        q = m["last"] - m["first"] + 1; w = q * S + (q + 1) * T
        if m["first"] != nxt or q < 1:
            E.append(f"Корпус {j}: секції {m['first']+1}–{m['last']+1} не продовжують попередній корпус.")
        if abs(m["x"] - x) > TOL or abs(m["W"] - w) > TOL:
            E.append(f"Корпус {j}: x {m['x']:.1f} / ширина {m['W']:.1f} мм, а за секціями має бути {x:.1f} / {w:.1f} мм.")
        if w - 2 * T > USE_L + TOL:
            E.append(f"Корпус {j}: дах і дно {w-2*T:.0f} мм довші за корисну довжину листа {USE_L} мм — потрібно більше корпусів.")
        cnt = sum(p["qty"] for p in r["parts"] if p["name"].startswith("Дах / дно") and abs(p["L"] - (w - 2 * T)) <= TOL)
        same = sum(1 for z in mods if abs(z["W"] - m["W"]) <= TOL)
        if cnt != 2 * same:
            E.append(f"Корпус {j}: дахів і днищ довжиною {w-2*T:.0f} мм {cnt} шт., потрібно {2*same}.")
        nxt = m["last"] + 1; x += w
    if nxt != n or abs(x - g["W"]) > TOL:
        E.append(f"Корпуси разом дають {x:.1f} мм і {nxt} секцій, а шафа — {g['W']} мм і {n} секцій.")
    sides = sum(p["qty"] for p in r["parts"] if p["name"].startswith("Боковина"))
    walls = sum(p["qty"] for p in r["parts"] if p["name"] == "Перегородка")
    if sides != 2 * M or walls != n - M:
        E.append(f"Стінок {sides} і перегородок {walls}, а для {M} корпусів і {n} секцій потрібно {2*M} і {n-M}.")
    for d in r["doors"]:
        m = next(z for z in mods if z["first"] <= d["i"] <= z["last"])
        if d["x"] < m["x"] or d["x"] + d["w"] > m["x"] + m["W"]:
            E.append(f"Фасад {d['i']+1} заходить на сусідній корпус.")
        if d["outer"] != (d["i"] == (m["first"] if d["left"] else m["last"])):
            E.append(f"Фасад {d['i']+1}: тип петлі (накладна/напівнакладна) не відповідає стінці.")
    # стяжки: отвори в обох стінках стику збігаються й не впираються в наповнення
    tie = lambda nm: sorted((round(h[1], 1), round(h[2], 1)) for p in r["drill"] if p["name"].startswith(nm) for h in p["holes"] if h[0] == "tie")
    for j in range(1, M):
        a, b = tie(f"Боковина права, корпус {j} "), tie(f"Боковина ліва, корпус {j+1} ")
        if a != b:
            E.append(f"Стик корпусів {j}/{j+1}: отвори стяжок у двох стінках не збігаються.")
        if len(a) < 6:
            E.append(f"Стик корпусів {j}/{j+1}: стяжок {len(a)}, потрібно щонайменше 6 (3 рівні × 2).")
        ks = (mods[j-1]["last"], mods[j]["first"])
        dy = [y for d in r["doors"] if d["outer"] and ((d["i"] == ks[0] and not d["left"]) or (d["i"] == ks[1] and d["left"])) for y in d["hinges_y"]]
        for u, _ in a:
            y = u + PL
            if not PL + T < y < PL + g["H"] - T:
                E.append(f"Стик корпусів {j}/{j+1}: стяжка на {y:.0f} мм поза стінкою.")
            for k in ks:
                sec = r["sections"][k]; dz = sec["drawer_zone"]
                if any(sh["y"] - 20 < y < sh["y"] + T + 20 for sh in sec["shelves"]):
                    E.append(f"Стик корпусів {j}/{j+1}: стяжка на {y:.0f} мм упирається в полицю секції {k+1}.")
                if dz and dz["lo"] < y < dz["hi"]:
                    E.append(f"Стик корпусів {j}/{j+1}: стяжка на {y:.0f} мм за проставкою шухляд секції {k+1}.")
            if any(abs(y - h) < 35 for h in dy):
                E.append(f"Стик корпусів {j}/{j+1}: стяжка на {y:.0f} мм біля планки петлі.")
    ties = sum(len(tie(f"Боковина права, корпус {j} ")) for j in range(1, M))
    if r["hardware_counts"].get("tie", 0) != ties:
        E.append(f"Стяжок у фурнітурі {r['hardware_counts'].get('tie', 0)}, а отворів під них {ties}.")
    if M > 1 and sum(i["qty"] for s in r["steps"] for i in s["items"] if i["name"].startswith("Стяжка")) != ties:
        E.append("Кількість стяжок у гайді не збігається з присадкою.")
    # довгі смуги: без щілин, кожна частина влазить у лист, стик над опорою
    seam = [m["x"] for m in mods[1:]]
    parts_c, k = [], 0  # осі перегородок
    for m in mods:
        parts_c += [m["x"] + T / 2 + i * (S + T) for i in range(1, m["last"] - m["first"] + 1)]
    legs = [b["x"] + b["w"] / 2 for b in r["boxes"] if b["name"] == "Ніжка" and b["z"] > -D / 2]
    sf = g["sides_to_floor"]
    for key, nm, x0, x1 in (("plinth", "Цоколь", T if sf else 0, g["W"] - T if sf else g["W"]), ("top_panel", "Фальшпанель верхня", 0, g["W"])):
        ps = g.get(key)
        if ps is None or (key == "top_panel" and not g["F"]):
            continue
        at = x0
        for p in ps:
            if abs(p["x"] - at) > TOL:
                E.append(f"{nm}: між частинами щілина або накладання на {at:.0f} мм.")
            if p["L"] > USE_L + TOL:
                E.append(f"{nm} {p['code']} {p['L']:.0f} мм довша за корисну довжину листа {USE_L} мм — потрібен стик.")
            at = p["x"] + p["L"]
            if not any(abs(q["L"] - p["L"]) <= TOL and q["name"].startswith(nm) for q in r["parts"]):
                E.append(f"{nm} {p['code']}: частини {p['L']:.0f} мм немає в списку на порізку.")
        if abs(at - x1) > TOL:
            E.append(f"{nm}: частини закінчуються на {at:.0f} мм, а мають на {x1:.0f} мм.")
        for p in ps[1:]:
            j = p["x"]
            if not any(abs(j - c) <= T / 2 for c in parts_c) and not any(abs(j - c) <= TOL for c in seam):
                E.append(f"{nm}: стик на {j:.0f} мм не над опорою (перегородкою чи межею корпусів).")
            elif key == "plinth" and not (any(20 <= j - c <= 100 for c in legs) and any(20 <= c - j <= 100 for c in legs)):
                E.append(f"Цоколь: біля стику на {j:.0f} мм немає ніжок з кліпсами з обох боків (до 100 мм).")
        if key == "top_panel":
            pl = sum(p["qty"] for p in r["parts"] if p["name"] == "Планка стику фальшпанелі")
            if pl != len(ps) - 1:
                E.append(f"Стиків фальшпанелі {len(ps)-1}, а планок під них {pl}.")


# Таблиці систем купе — окрема копія, щоб помилка в рушії не пройшла непоміченою.
# versal: https://cdn.mdm-complect.ru/img_catalog/cupe/versal/raschet-Versal.pdf (табл. 2–4, h = H − 40)
SLIDE = {"versal_0621": (26, 40, 37, 60, 40, 64), "versal_0606": (32, 40, 49, 60, 52, 64)}
# Starke: контрольні точки калькулятора vestrum.ua для прорізу 1800×2400 — (дверей, ширина дверей або None, ширина ЛДСП). Формула рушія мусить їх відтворити.
STARKE = {"lux": (26, 36), "prestige": (40, 42), "slim": (33, 25), "slim_line": (33, 25), "quadro": (50, 65), "combi": (39, 45), "combi_line": (34, 38)}
STARKE_POINTS = {"lux": [(2, 913, 877), (3, 617, 581), (4, 470, 434), (5, None, 345)], "prestige": [(3, 627, 585), (4, 480, 438), (5, None, 350)], "slim": [(3, 622, 597)],
                 "slim_line": [(3, 622, 597)], "quadro": [(3, 633, 568), (4, 488, 423)], "combi": [(4, 479, 434), (5, None, 346)], "combi_line": [(4, 476, 438), (5, None, 349)]}
for _k, (_ov, _fw) in STARKE.items():
    for _n, _w, _f in STARKE_POINTS[_k]:
        _x = (1800 + _ov * (_n - 1)) / _n
        assert (_w is None or abs(_x - _w) <= 0.51) and abs(_x - _fw - _f) <= 0.51, _k
    SLIDE["starke_" + _k] = (_ov, 42, _fw, 70, _fw + 3, 73)
SLIDE["starke"] = SLIDE["starke_lux"]


def can_open(a, b, W0, xs, w, e):
    """Чи можна повністю відкрити [a, b]: на кожній колії двері (у порядку) стають зліва від a або справа від b."""
    n = len(xs)
    return any((not left or left * w <= a - e + 0.05) and (left == n or (n - left) * w <= W0 - e - b + 0.05) for left in range(n + 1))


def sliding_check(spec, r, E, W, final):
    c = r["config"]; g = r["geometry"]; T, S, D = g["T"], g["S"], g["D"]
    if str(c.get("doors")) != "2":
        if r.get("sliding"):
            E.append("Купе пораховано, хоча doors ≠ 2.")
        return
    K = r.get("sliding"); q = c.get("sliding") or {}
    if not K:
        E.append("doors = 2, але рушій не повернув дверей купе."); return
    if r["doors"] or r["hardware_counts"]["hingeFull"] + r["hardware_counts"]["hingeHalf"]:
        E.append("Купе: є розпашні фасади або петлі.")
    if g["door_zone"] < 100:
        E.append(f"Купе: зона дверей {g['door_zone']} мм, системі Starke потрібно 100 мм внутрішнього простору.")
    if abs(g["partition_depth"] - (D - g["door_zone"])) > TOL or g["SD"] > g["partition_depth"]:
        E.append("Купе: перегородки або полиці заходять у зону дверей.")
    if g["SD"] < 450:
        W.append(f"Купе: глибина полиць {g['SD']:.0f} мм — плічка (потрібно ~560 мм) стануть навскіс; збільште глибину ніші або візьміть висувний кронштейн.")
    for b in r["boxes"]:
        if b["name"] in ("Полиця", "Перегородка", "Проставка", "Шухляда", "Штанга", "Прасувальна дошка") and b["z"] + b["d"] > -g["door_zone"] + TOL:
            E.append(f"Купе: {b['code'] or b['name']} заходить у зону дверей."); break
    P = q.get("params"); tab = SLIDE.get(q.get("system", "starke"))
    if P:
        base = tab or SLIDE["starke"]
        ov, dH, fw, fh, gw, gh = [float(P.get(k, base[i])) for i, k in enumerate(("ov", "dH", "fw", "fh", "gw", "gh"))]
    elif tab:
        ov, dH, fw, fh, gw, gh = tab
    else:
        return
    h1 = float(q.get("brush", 0 if not P and str(q.get("system", "starke")).startswith("starke") else 6)); mods = modules_of(g); board = 0
    if len(K["mods"]) != len(mods):
        E.append("Купе: не в кожному корпусі є двері."); return
    for z in K["mods"]:
        m = mods[z["mod"]]; W0 = m["W"] - 2 * T; n = z["n"]; ds = z["doors"]
        if abs(z["W0"] - W0) > TOL or abs(z["H0"] - g["Hi"]) > TOL:
            E.append(f"Купе: проріз {z['W0']:.0f}×{z['H0']:.0f}, а за корпусом {W0:.0f}×{g['Hi']:.0f} мм.")
        if len(ds) != n or not 2 <= n <= 4:
            E.append(f"Купе: дверей {len(ds)}, заявлено {n}.")
        if not q.get("calc"):
            w = (W0 + ov * (n - 1) - 2 * h1) / n; h = g["Hi"] - dH
            for d in ds:
                if abs(d["w"] - w) > TOL or abs(d["h"] - h) > TOL:
                    E.append(f"Купе {d['code']}: {d['w']:.1f}×{d['h']:.1f} мм, за таблицею системи {w:.1f}×{h:.1f} мм.")
                a, b = (gw, gh) if d["fill"] == "mirror" else (fw, fh)
                if abs(d["fw"] - (d["w"] - a)) > TOL or abs(d["fh"] - (d["h"] - b)) > TOL:
                    E.append(f"Купе {d['code']}: наповнення {d['fw']:.1f}×{d['fh']:.1f} мм не відповідає таблиці системи.")
        elif not all(d["h"] < g["Hi"] and n * d["w"] > W0 for d in ds):
            E.append("Купе: розміри з sliding.calc не закривають проріз або вищі за нього.")
        if ds and (abs(ds[0]["x"] - m["x"] - T - h1) > TOL or abs(ds[-1]["x"] + ds[-1]["w"] - m["x"] - T - W0 + h1) > TOL):
            E.append("Купе: крайні двері не доходять до боковин або заходять на них.")
        last = {}
        for d in ds:
            if d["w"] > 1500 or d["h"] > 3500:
                E.append(f"Купе {d['code']}: {d['w']:.0f}×{d['h']:.0f} мм — понад межі системи (1500×3500 мм).")
            if d["h"] / d["w"] > 4:
                E.append(f"Купе {d['code']}: висота до ширини понад 4:1 — двері перекошуватимуться.")
            kg = d["fw"] * d["fh"] / 1e6 * (10 if d["fill"] == "mirror" else 7) + 5
            if abs(kg - d["kg"]) > 0.2:
                E.append(f"Купе {d['code']}: вага {d['kg']:.1f} кг, перераховано {kg:.1f} кг.")
            if kg > 80:
                E.append(f"Купе {d['code']}: ~{kg:.0f} кг, межа роликів «Преміум» 80 кг.")
            if d["track"] in last and d["x"] < last[d["track"]] - TOL:
                E.append(f"Купе {d['code']}: двері однієї колії накладаються в закритому стані.")
            last[d["track"]] = d["x"] + d["w"]
            board += d["fill"] != "mirror"
        for a, b in zip(ds, ds[1:]):
            if a["track"] != b["track"] and a["x"] + a["w"] - b["x"] < 10:
                E.append(f"Купе: {a['code']} і {b['code']} перекриваються менше ніж на 10 мм.")
            if a["track"] == b["track"] and b["x"] - a["x"] - a["w"] > 2:
                E.append(f"Купе: між {a['code']} і {b['code']} щілина {b['x']-a['x']-a['w']:.0f} мм.")
        for k in range(m["first"], m["last"] + 1):
            if not r["sections"][k]["drawer_zone"]:
                continue
            a = (k - m["first"]) * (S + T); wm = max(d["w"] for d in ds)
            for t in (0, 1):
                if not can_open(a, a + S, W0, [d for d in ds if d["track"] == t], wm, h1):
                    E.append(f"Секція {k+1}: двері купе не відкривають шухляди або прасувальну дошку повністю."); break
    qk = sum(p["qty"] for p in r["parts"] if p["mat"] == "K")
    if qk != board:
        E.append(f"Купе: наповнень ЛДСП у порізці {qk}, а дверей з ЛДСП {board}.")
    if K["ref"] and final and not q.get("confirmed"):
        E.append("Купе: перед фінальним розрахунком звірте розміри дверей з ViyarPro і поставте sliding.confirmed: true (або внесіть sliding.calc).")
    s_ = sum(x["qty"] * x["price"] for x in r["sliding_items"]); row = next((x for x in r["cost"]["rows"] if x["name"] == "Розсувна система"), None)
    if not row or abs(row["uah"] - s_) > 1:
        E.append("Рядок «Розсувна система» не дорівнює сумі позицій.")
    W.append("Купе: вага дверей — припущення 7 кг/м² для ЛДСП 10 мм, 10 кг/м² для дзеркала 4 мм і 5 кг на рамку; звірте з паспортом.")


# Накладні верхньоопорні двері: окрема копія формул з таблиць Віяра (raschet-rs-glatt.xlsx, tl_l.proschet…xlsx) і приклади з самих таблиць.
def eb_of(td):
    for lim, eb in ((17, 28), (20, 31), (23, 34), (26, 37), (41, 52)):
        if td <= lim: return eb
    raise ValueError("товщина дверей понад 41 мм")


def glatt(H2, D, W, t, td, n):
    k = D - 2 * td - 16
    return {"door_w": W / n + 10, "door_h": H2 + 90, "roof": k - 1, "bottom": k - 1, "side": k, "big": k + td + 8 if n == 2 else None, "track": W - 2 * t - 1}


def topline(H, D, W, t, td, n, A, pl):
    eb = eb_of(td); clear = W - 2 * t; w = math.ceil((clear + 2 * A) / n + (15 if n == 2 else 20) - 1e-9)
    return {"door_w": w, "door_h": H - pl + 30, "roof": D - td - eb - 24.5, "bottom": D - td - eb - 8, "side": D - td - eb - 6, "big": D - td - 6 if n == 2 else None, "track": clear - 2,
            "u": [clear - (w - A) - 68] * 2 if n == 2 else [W - t - (W / 2 + w / 2 + 45), clear - 2 * (w - A + 45), W - t - (W / 2 + w / 2 + 45)]}


_g = glatt(2300 - 60 - 60, 600, 1700, 18, 36, 2)
assert (_g["door_w"], _g["door_h"], _g["roof"], _g["side"], _g["big"], _g["track"]) == (860, 2270, 511, 512, 556, 1663)
_t = topline(1000, 1186, 1186, 18, 19, 2, 16, 72)
assert (_t["door_w"], _t["door_h"], _t["roof"], _t["bottom"], _t["side"], _t["big"], _t["track"], _t["u"][0]) == (606, 958, 1111.5, 1128, 1130, 1161, 1148, 492)


def overlay_check(spec, r, E, W, final):
    c = r["config"]; g = r["geometry"]; T, PL, S = g["T"], g["PL"], g["S"]; K = r.get("overlay")
    if str(c.get("doors")) != "3":
        if K: E.append("Накладні двері пораховано, хоча doors ≠ 3.")
        return
    if not K:
        E.append("doors = 3, але рушій не повернув накладних дверей."); return
    q = c.get("sliding") or {}; gl = K["system"] == "glatt"; n = K["n"]; ds = K["doors"]; DT = min(c["nD"] - 10 - float(c.get("backGap") or 0), c.get("maxD") or 650)
    if q.get("system", "glatt") != K["system"]: E.append(f"Накладні двері: у проєкті {q.get('system')}, пораховано {K['system']}.")
    if n not in (2, 3) or len(ds) != n: E.append(f"Накладних дверей {len(ds)}, заявлено {n}: система має 2 або 3."); return
    if r["doors"] or r["hardware_counts"]["hingeFull"] + r["hardware_counts"]["hingeHalf"]: E.append("Накладні двері: є розпашні фасади або петлі.")
    if len(modules_of(g)) != 1: E.append("Накладні двері: корпус має бути один."); return
    A = float(q.get("overlay", 16)); X = glatt(g["H"], DT, g["W"], T, T, n) if gl else topline(PL + g["H"], DT, g["W"], T, T, n, A, PL); x0 = 0 if gl else T - A
    P = r["parts"]; dep = lambda nm: [p["W"] for p in P if p["name"].startswith(nm) for _ in range(p["qty"])]; box = {b["code"]: b for b in r["boxes"]}
    want = [("Боковини", sorted(dep("Боковина")), sorted([X["side"], X["big"] or X["side"]])), ("Дах і дно", sorted(dep("Дах / дно")), sorted([X["roof"], X["bottom"]]))]
    for nm, a, b in want:
        if len(a) != len(b) or any(abs(i - j) > TOL for i, j in zip(a, b)): E.append(f"{nm}: глибини {a}, за таблицею {b} мм.")
    for nm, a in (("Перегородка", X["roof"]),):
        if any(abs(v - a) > TOL for v in dep(nm)): E.append(f"{nm}: глибина {dep(nm)[0]:.1f}, за таблицею {a:.1f} мм.")
    if abs(K["track_len"] - X["track"]) > TOL: E.append(f"Напрямна {K['track_len']:.0f} мм, за таблицею {X['track']:.0f} мм.")
    lim = (700, 1500, 2700, 80) if gl else (550, 1500, 2600, 50); kg = X["door_w"] * X["door_h"] * T / 1e9 * 671
    dp = [p for p in P if p["name"] == "Двері накладні"]
    if sum(p["qty"] for p in dp) != n or any(abs(p["L"] - X["door_h"]) > TOL or abs(p["W"] - X["door_w"]) > TOL for p in dp): E.append(f"Накладні двері в порізці не збігаються з таблицею: {n} шт. {X['door_w']:.1f}×{X['door_h']:.1f} мм.")
    for d in ds:
        if abs(d["w"] - X["door_w"]) > TOL or abs(d["h"] - X["door_h"]) > TOL: E.append(f"{d['code']}: {d['w']:.1f}×{d['h']:.1f} мм, за таблицею {X['door_w']:.1f}×{X['door_h']:.1f} мм.")
        if abs(d["y"] - (PL - 30)) > TOL: E.append(f"{d['code']}: низ дверей має бути на 30 мм нижче дна.")
        if abs(d["kg"] - kg) > 0.1: E.append(f"{d['code']}: вага {d['kg']:.1f} кг, за таблицею {kg:.1f} кг.")
    if not lim[0] <= X["door_w"] <= lim[1] or X["door_h"] > lim[2] or kg > lim[3]: E.append(f"Накладні двері {X['door_w']:.0f}×{X['door_h']:.0f} мм, {kg:.1f} кг: поза межами {K['name']} ({lim[0]}–{lim[1]} мм, до {lim[2]} мм, до {lim[3]} кг).")
    if abs(ds[0]["x"] - x0) > TOL or abs(ds[-1]["x"] + ds[-1]["w"] - g["W"] + x0) > TOL: E.append("Накладні двері: крайні двері не стоять на краю боковин.")
    for a, b in zip(ds, ds[1:]):
        if a["front"] == b["front"]: E.append(f"{a['code']} і {b['code']} на одній доріжці — не розминуться.")
        if a["x"] + a["w"] - b["x"] < 10: E.append(f"{a['code']} і {b['code']} перекриваються менше ніж на 10 мм.")
    # глибина: найдальша точка дверей мусить дати загальну глибину таблиці й увійти в нішу
    out = max(box[d["code"]]["z"] + box[d["code"]]["d"] for d in ds) + X["side"]
    if abs(out - DT) > TOL or DT + 5 > c["nD"]: E.append(f"Глибина з дверима {out:.1f} мм, мала бути {DT:.1f} мм у ніші {c['nD']} мм.")
    big = {"left": "БЛ", "right": "БП"}.get(K["big"])
    if n == 2 and (not big or abs(box[big]["d"] - X["big"]) > TOL or not (ds[0] if K["big"] == "left" else ds[1])["front"]): E.append("Глибша боковина має стояти з боку передніх дверей.")
    need = 90 if gl else 0
    if c["nH"] - PL - g["H"] < need: E.append(f"Над дахом {c['nH']-PL-g['H']:.0f} мм, Glatt потрібно щонайменше 90 мм.")
    if gl:
        rail = box.get("ЦВ")
        if not rail or rail["h"] < 60 or abs(rail["y"] - PL - g["H"]) > TOL: E.append("Glatt: царга на даху має бути щонайменше 60 мм заввишки й стояти на даху.")
        elif box["ДХ"]["z"] + box["ДХ"]["d"] - rail["z"] - rail["d"] < (110 if n == 3 else 71): E.append("Glatt: царга заважає роликам.")
    pb = box.get("ЦК") or box.get("ЦК1"); bt = box["ДН"]
    if PL < 60 or bt["z"] + bt["d"] - pb["z"] - pb["d"] < (50 if gl else 46): E.append("Цоколь заважає нижній напрямній: потрібно ≥ 60 мм заввишки й ≥ 50 мм від краю дна.")
    # присадка: отвір Ø7 у боковині й Ø5 у торці даху чи дна мають збігтися відносно тилу
    dr = {p["code"]: p for p in r["drill"] if p.get("code")}
    for sd, end in (("БЛ", 0), ("БП", None)):
        p = dr[sd]; y0 = box[sd]["y"]
        for cd, yy in (("ДХ", PL + g["H"] - 9), ("ДН", PL + 9)) + ((("ЦВ", None),) if gl else ()):
            q_ = dr[cd]; e = q_["L"] if end is None else 0
            if cd == "ЦВ":
                zc = -(box["ЦВ"]["z"] + 9); back = sorted((round(h[1] + y0 - PL - g["H"], 1), round(p["W"] - h[2], 1)) for h in p["holes"] if h[0] == "c7" and h[1] + y0 > PL + g["H"]); want_ = sorted((v, round(X["side"] - zc, 1)) for u, v in q_["edge_holes"] if abs(u - e) < 1)
            else:
                back = sorted(round(p["W"] - h[2], 1) for h in p["holes"] if h[0] == "c7" and abs(h[1] + y0 - yy) < 1); want_ = sorted(round(q_["W"] - v, 1) for u, v in q_["edge_holes"] if abs(u - e) < 1)
            if not back or back != want_: E.append(f"Присадка {sd} і {cd} не збігається: {back} проти {want_} мм від тилу.")
    for p in r["drill"]:
        if (p.get("code") or "").startswith("ПР"):
            for cd in ("ДХ", "ДН"):
                a = sorted(round(p["W"] - v, 1) for u, v in p["edge_holes"] if u == 0); k = int(p["code"][2:]); cx = k * (S + T) + 9 - T
                b = sorted(round(dr[cd]["W"] - h[2], 1) for h in dr[cd]["holes"] if abs(h[1] - cx) < 1)
                if a != b: E.append(f"Присадка {p['code']} і {cd} не збігається: {a} проти {b} мм від тилу.")
    s_ = 35 if gl else (68 if n == 2 else 45); w = X["door_w"]
    free = [(T, g["W"] - x0 - w - s_), (x0 + w + s_, g["W"] - T)] if n == 2 else [(T, g["W"] / 2 - w / 2 - s_), (x0 + w + s_, g["W"] - x0 - w - s_), (g["W"] / 2 + w / 2 + s_, g["W"] - T)]
    if not gl and any(abs((b - a) - u) > TOL for (a, b), u in zip(free, X["u"])): E.append("TopLine L: ширина вільного проміжку не відповідає таблиці.")
    for sec in r["sections"]:
        a = T + sec["k"] * (S + T)
        if sec["drawer_zone"] and not any(a >= z[0] - 0.1 and a + S <= z[1] + 0.1 for z in free): E.append(f"Секція {sec['k']+1}: двері не відкривають шухляди або прасувальну дошку повністю.")
    s2 = sum(x["qty"] * x["price"] for x in r["sliding_items"]); row = next((x for x in r["cost"]["rows"] if x["name"] == "Розсувна система"), None)
    if not row or abs(row["uah"] - s2) > 1 or not s2: E.append("Рядок «Розсувна система» не дорівнює сумі позицій.")
    if final and not q.get("prices") and q.get("kitPrice") is None: E.append("Накладні двері: для фінального розрахунку внесіть ціни у sliding.prices або sliding.kitPrice.")


# Паспорти висувних систем — окрема копія: (мін. ширина, макс. ширина, мін. глибина, висота). Джерела — engine/extras.js.
PULL = {"shoes": (450, 650, 487, 170), "trousers": (362, 9999, 510, 44), "basket": (470, 9999, 500, 360)}
VERT = ("Боковина ліва", "Боковина права", "Перегородка")


def extras_check(spec, r, E, W):
    """Скло, вкладні двері, верх, висувні системи, вирізи, заміри, добірні планки: незалежний перерахунок."""
    c = r["config"]; g = r["geometry"]; T, PL, S, SD, IZ, Hi, H = g["T"], g["PL"], g["S"], g["SD"], g["IZ"], g["Hi"], g["H"]
    gap = float(c.get("backGap") or 0); hw = r["hardware_counts"]; B = r["boxes"]; sf = c.get("sideFill") or {}; ovl = str(c.get("doors")) == "3"
    D0 = g["D"] if not ovl else r["overlay"]["total_depth"]
    front = 0 if c.get("doorPos") == "inset" else T
    if D0 + (front if str(c.get("doors")) in ("0", "1") else 0) + 3 + gap > c["nD"] + TOL: E.append(f"Глибина: корпус {D0:.0f} мм, фасад і зазор за шафою {gap:.0f} мм разом більші за нішу {c['nD']} мм.")
    # верх
    if c.get("top") == "free" and not ovl:
        ch = float(c.get("cabH") or 2200)
        if abs(PL + H - ch) > TOL or g["F"]: E.append(f"Окрема шафа: висота {PL+H} мм замість {ch:.0f} мм або лишилася фальшпанель.")
    elif not ovl and abs(PL + H + (g["F"] or 10) - c["nH"]) > TOL: E.append("Корпус разом з верхньою панеллю не сходиться з висотою ніші.")
    # відступ полиць: вкладні двері й профіль LED перед полицями
    ins = (20 if c.get("doors") == "1" and c.get("doorPos") == "inset" else 0) + (20 if (c.get("led") or {}).get("preset") == "partitions" else 0)
    if abs(g.get("shelf_inset", 0) - ins) > TOL or abs(SD - (g["partition_depth"] - 20 - ins)) > TOL: E.append("Відступ полиць не відповідає вкладним дверям або LED перед полицями.")
    lim = -g["door_zone"] - ins - 10
    for b in B:
        if b["name"] in ("Полиця", "Скляна полиця", "Проставка", "Висувна система") and b["z"] + b["d"] > lim + TOL: E.append(f"{b['code']}: виступає вперед далі, ніж дозволяють двері або LED."); break
    # двері: вкладні, бік петель, скло
    inset = c.get("doorPos") == "inset"; sw = c.get("swing") or ""; fills = c.get("doorFill") or "board"; fills = [fills] if isinstance(fills, str) else fills
    n_in = n_alu = 0; per = {}
    for d in r["doors"]:
        i = d["i"]; tag = f"Фасад {i+1}"; m = next(z for z in modules_of(g) if z["first"] <= i <= z["last"])
        if sw and len(sw) == g["n"] and d["left"] != (sw[i] == "L"): E.append(f"{tag}: петлі не з того боку, що в swing.")
        f = fills[i % len(fills)]
        if (d.get("fill") or "board") != f: E.append(f"{tag}: наповнення {d.get('fill') or 'board'}, а в проєкті {f}.")
        if inset:
            x0 = m["x"] + T + (i - m["first"]) * (S + T)
            if d["x"] < x0 + 1 or d["x"] + d["w"] > x0 + S - 1 or d["y"] < IZ + 1 or d["y"] + d["h"] > IZ + Hi - 1: E.append(f"{tag}: вкладні двері не мають зазору 2 мм у секції.")
        if d.get("fill"): n_alu += d["hinges_count"]
        elif inset: n_in += d["hinges_count"]
        wall = (i, "L") if d["left"] else (i, "R")
        key = ("P", i) if d["left"] and i > m["first"] else ("P", i + 1) if not d["left"] and i < m["last"] else (m["first"],) + wall
        per.setdefault(key, []).append((i, d["hinges_y"]))
    for k, v in per.items():
        if len(v) == 2 and any(abs(a - b) < 60 for a in v[0][1] for b in v[1][1]): E.append(f"Фасади {v[0][0]+1} і {v[1][0]+1}: планки петель навпроти одна одної в одній перегородці — шурупи зустрінуться.")
    if hw.get("hingeInset", 0) != n_in or hw.get("hingeAlu", 0) != n_alu: E.append("Кількість вкладних петель або петель під рамку не збігається з дверима.")
    gd = [d for d in r["doors"] if d.get("fill")]
    if sum(p["qty"] for p in r["parts"] if p["name"].startswith("Фасад") and not p["name"].startswith("Фасад шух")) != len(r["doors"]) - len(gd): E.append("Фасади в порізці: скляні двері не мають потрапляти в розкрій ЛДСП.")
    # плити на планках петель: 37 мм від краю, для вкладних ще товщина дверей і 2 мм
    pl = {round(h[2], 1) for p in r["drill"] for h in p["holes"] if h[0] == "plate"}
    if pl and pl != {57.0 if inset else 37.0}: E.append(f"Планки петель на {sorted(pl)} мм від краю, має бути {57 if inset else 37} мм.")
    # скляні полиці: σ = 3qL²/4t², прогин 5qL⁴/32Et³
    gs = [b for b in B if b["name"] == "Скляна полиця"]
    if len(gs) != hw.get("glassShelf", 0): E.append("Скляних полиць у фурнітурі й на схемі різна кількість.")
    if gs:
        if any(abs(z["w"] - S + 3) > TOL for z in gs): E.append(f"Скляна полиця має бути на 3 мм вужча за секцію ({S-3:.0f} мм).")
        L, b_, t = gs[0]["w"], gs[0]["d"], gs[0]["h"]; load = float(c.get("glassLoadKg") or 10); q = (load + L * b_ * t * 2.5e-6) * 9.81 / (L * b_); sg = 3 * q * L * L / (4 * t * t); dl = 5 * q * L ** 4 / (32 * 70000 * t ** 3)
        if sg > 40 or dl > L / 175: E.append(f"Скляна полиця {L:.0f}×{b_:.0f}×{t} мм під {load:.0f} кг: {sg:.1f} МПа, прогин {dl:.1f} мм — понад межу.")
        W.append(f"Скляні полиці: лише гартоване скло 8 мм; пораховано на {load:.0f} кг кожна (межа 40 МПа — гартоване із запасом 3).")
    # висувні системи
    cnt = {k: 0 for k in PULL}
    for s in r["sections"]:
        q = s.get("pull")
        if not q: continue
        w0, w1, d0, h0 = PULL[q["kind"]]; cnt[q["kind"]] += q["n"]; nm = f"Секція {s['k']+1}, {q['kind']}"
        inner = S - (2 * T if q["spacers"] else 0)
        if not w0 <= inner <= w1 or SD < d0: E.append(f"{nm}: ніша {inner:.0f}×{SD:.0f} мм, а за паспортом {w0}–{w1} мм завширшки й від {d0} мм углиб.")
        if str(c.get("doors")) == "1" and not q["spacers"]: E.append(f"{nm}: за розпашними дверима потрібні проставки.")
        ys = q["ys"]; dz = s["drawer_zone"]
        if ys[0] < dz["lo"] or ys[-1] + h0 > dz["hi"] + TOL or any(b - a < h0 + 15 for a, b in zip(ys, ys[1:])): E.append(f"{nm}: блок не вміщається по висоті.")
        for sh in s["shelves"]:
            if any(y - 2 < sh["y"] + T and y + h0 > sh["y"] for y in ys): E.append(f"{nm}: блок упирається в полицю на {sh['y']:.0f} мм.")
        if q["kind"] == "trousers" and ys[0] - dz["lo"] < 650: E.append(f"{nm}: під брючницею {ys[0]-dz['lo']:.0f} мм, складеним штанам треба близько 650 мм.")
    for k, key in (("shoes", "pullShoes"), ("trousers", "pullTrousers"), ("basket", "pullBasket")):
        if cnt[k] != hw.get(key, 0): E.append(f"Висувні системи {k}: у секціях {cnt[k]}, у фурнітурі {hw.get(key, 0)}.")
    lifts = [s for s in r["sections"] if s.get("lift")]
    if len(lifts) != hw.get("lift", 0): E.append("Гардеробних ліфтів у секціях і фурнітурі різна кількість.")
    for s in lifts:
        if not 532 <= S <= 1289: E.append(f"Секція {s['k']+1}: ширина {S:.0f} мм поза діапазоном ліфта 532–1289 мм.")
        if any(sh["y"] > s["lift"]["y"] - 835 for sh in s["shelves"]): W.append(f"Секція {s['k']+1}: ліфт заввишки 835 мм, перевірте хід важелів над полицею.")
    if sum(len(s.get("valet") or []) for s in r["sections"]) != hw.get("railPull", 0): E.append("Висувних штанг у секціях і фурнітурі різна кількість.")
    pr = (spec.get("config", {}).get("led") or {}).get("preset")
    if pr and r.get("led") and not r["led"]["errors"]:
        nz = {"partitions": 2 * g["n"], "tops": g["n"], "rails": g["n"], "shelves": g["n"] + sum(len(s["shelves"]) for s in r["sections"])}.get(pr, 0) + len(spec["config"]["led"].get("zones") or [])
        if len(r["led"]["zones"]) != nz: E.append(f"LED: для «{pr}» має бути {nz} зон, пораховано {len(r['led']['zones'])}.")
    # добірні планки
    fp = [p for p in r["parts"] if p["name"] == "Планка добірна"]
    if sum(p["qty"] for p in fp) != sum(1 for k in ("l", "r") if sf.get(k)): E.append("Добірних планок у порізці не стільки, скільки в sideFill.")
    for k, code in (("l", "ПБЛ"), ("r", "ПБП")):
        w = float(sf.get(k) or 0)
        if w and not any(l["code"] == code and abs(l["W"] - w - 20) < TOL for l in r["labels"]): E.append(f"{code}: ширина має бути {w+20:.0f} мм із запасом 20 мм.")
    # заміри
    q = c.get("measure") or {}
    for k, n in (("w", "nW"), ("h", "nH"), ("d", "nD")):
        if q.get(k) and c[n] > min(q[k]): E.append(f"Ніша {n} {c[n]} мм більша за найменший замір {min(q[k])} мм.")
    if q.get("floor", 0) > g.get("side_floor_gap", 0) and g["sides_to_floor"]: E.append(f"Перепад підлоги {q['floor']} мм більший за запас під боковинами {g['side_floor_gap']} мм.")
    # вирізи: межі деталі, правила Віяра, отвори й деталі за вирізом
    lab = {l["code"]: l for l in r["labels"]}; dr = {p["code"]: p for p in r["drill"] if p.get("code")}; bx = {b["code"]: b for b in B if b["code"]}; mill = 0
    for z in r.get("cuts", []):
        l = lab.get(z["code"])
        if not l: E.append(f"Виріз у {z['code']}: такої деталі немає."); continue
        v = l["W"] - z["w"] if z["v"] is None else z["v"]; u = z["u"]; mill += not z.get("hand")
        ed = (u, l["L"] - u - z["h"]); es = (v, l["W"] - v - z["w"])
        if min(ed + es) < -TOL: E.append(f"{z['code']}: виріз «{z['what']}» виходить за край деталі.")
        if z["type"] == "window" and not z.get("hand"):
            big = max(z["w"], z["h"]) > 500; ok = min(ed + es) >= 80 - TOL if big else (min(ed) >= 80 - TOL and min(es) >= 20 - TOL) or (min(ed) >= 20 - TOL and min(es) >= 80 - TOL)
            if not ok or min(z["w"], z["h"]) < 30: E.append(f"{z['code']}: виріз «{z['what']}» порушує відступи Віяра (80/80 і 20/20 мм, від 501 мм — 80 з усіх боків).")
        if z["type"] == "corner" and u + z["h"] + bx[z["code"]]["y"] > PL + TOL: E.append(f"{z['code']}: виріз під плінтус зачіпає дно корпусу.")
        if not z.get("hand"):
            for h in dr.get(z["code"], {}).get("holes", []):
                if u - 15 < h[1] < u + z["h"] + 15 and v - 15 < h[2] < v + z["w"] + 15: E.append(f"{z['code']}: виріз «{z['what']}» зачіпає отвір присадки."); break
        if z["code"].startswith("ЗС"):
            b = bx[z["code"]]; x, y = b["x"] + v, b["y"] + u
            for k in B:
                if k["name"] in VERT + ("Дах", "Дно", "Полиця") and k["z"] <= -g["D"] + 11 and k["x"] < x + z["w"] - TOL and k["x"] + k["w"] > x + TOL and k["y"] < y + z["h"] - TOL and k["y"] + k["h"] > y + TOL: E.append(f"{z['code']}: отвір «{z['what']}» перекриває {k['code']}."); break
    if mill != hw.get("mill", 0): E.append(f"Фрезерувань у кошторисі {hw.get('mill', 0)}, а вирізів у ЛДСП {mill}.")
    if r.get("cuts") and not any(st["title"] == "Вирізи й отвори" for st in r["steps"]): E.append("Вирізи є, а кроку в гайді немає.")
    # перешкоди: жодна плита не стоїть на розетці чи трубі
    x0 = 5 + float(sf.get("l") or 0)
    for o in c.get("obstacles") or []:
        el = (o.get("type") or "socket") in ("socket", "switch", "cable"); d = float(o.get("d", 45 if el else 50)); w, h = float(o.get("w") or 80), float(o.get("h") or 80); x, y = float(o["x"]) - x0, float(o["y"])
        if x + w < 0 or x > g["W"] or y + h <= PL or y > PL + H: continue
        zin = -g["D"] - 3 - gap + d
        if not el and d > gap: E.append(f"{o.get('what') or 'Перешкода'}: виступає на {d:.0f} мм, а за шафою {gap:.0f} мм."); continue
        if el:
            if not any(z["code"].startswith("ЗС") and abs(bx[z["code"]]["x"] + z["v"] - x + 10) < 1 for z in r.get("cuts", [])) and not r.get("errors"): E.append(f"{o.get('what') or 'Розетка'}: у задній стінці немає отвору.")
            if any(k["name"] in VERT + ("Полиця", "Дах", "Дно") and k["z"] < zin and k["x"] < x + w and k["x"] + k["w"] > x and k["y"] < y + h and k["y"] + k["h"] > y for k in B): E.append(f"{o.get('what') or 'Розетка'}: плита стоїть навпроти точки.")
    if c.get("router") and not any("роутер" in z["what"].lower() for z in r.get("cuts", [])): E.append("Роутер: немає кабельного виводу.")
    # стіна
    if spec.get("status") == "final" and c.get("wallType") not in ("concrete", "brick", "hollow", "gas", "gypsum"): E.append("Для фінального проєкту вкажіть wallType: без матеріалу стіни кріплення не підібрати.")
    # вага
    kg = sum(l["L"] * l["W"] / 1e6 * {"C": float(c.get("doorKgM2", 12.6)), "F": float(c.get("doorKgM2", 12.6)), "K": 7, "H": 2.6}[l["mat"]] * l["qty"] for l in r["labels"]) + sum(d["weight_kg"] for d in gd) + sum(z["kg"] for z in r["glass"]["shelves"])
    if r.get("sliding"): kg += sum(d["kg"] for z in r["sliding"]["mods"] for d in z["doors"] if d["fill"] != "board")
    if abs(kg - r["weights"]["total"]) > 3: E.append(f"Вага виробу {r['weights']['total']} кг, перераховано {kg:.0f} кг.")


def capacity_check(r, E):
    """Місткість: штанги за нормою 30 плічок на метр і довжина одягу за вільною висотою під штангою."""
    g = r["geometry"]; T = g["T"]
    for s, q in zip(r["sections"], r.get("capacity", {}).get("sections", [])):
        rails = [i for i in q["items"] if i["kind"] in ("long", "coat", "shirt")]
        val = s.get("valet") or []; lines = s["rails"] + ([s["lift"]["y"]] if s.get("lift") else []) + val
        if len(rails) != len(lines):
            E.append(f"Місткість секції {s['k']+1}: штанг {len(lines)}, пораховано {len(rails)}.")
        for i, y in zip(rails, lines):
            tops = [g["IZ"]] + [x["y"] + T for x in s["shelves"] if x["y"] < y] + ([s["drawer_zone"]["hi"]] if s["drawer_zone"] else [])
            if abs(i["h"] - (y + 12.5 - max(tops))) > 1.5 or i["n"] != math.floor((g["SD"] - 60 if val else g["S"]) / 1000 * 30):
                E.append(f"Місткість секції {s['k']+1}: висота або кількість плічок не відповідає геометрії.")


def iron_check(r, E):
    g = r["geometry"]; n = 0
    for s in r["sections"]:
        q = s.get("iron")
        if not q:
            continue
        n += 1
        if q["w"] < 520 or q["h"] < 125 or g["SD"] < 350:
            E.append(f"Секція {s['k']+1}: ніша під дошку {q['w']:.0f}×{q['h']}×{g['SD']:.0f} мм, Ironfix потрібно щонайменше 520×125×350 мм.")
        if not 750 <= q["y"] <= 1050:
            E.append(f"Секція {s['k']+1}: прасувальна дошка на {q['y']:.0f} мм від підлоги — незручно.")
    if r["hardware_counts"].get("iron", 0) != n:
        E.append("Кількість прасувальних дощок у фурнітурі не збігається із секціями.")


def run_engine(spec_path):
    out = subprocess.run(["node", os.path.join(HERE, "shafa-engine.js"), spec_path],
                         capture_output=True, text=True, timeout=120)
    if out.returncode != 0:
        raise RuntimeError(out.stderr.strip() or "рушій не запустився")
    return json.loads(out.stdout)


def validate(spec, r):
    E, W = [], []
    c = r["config"]; g = r["geometry"]; T, PL = g["T"], g["PL"]
    global SHEET_L, SHEET_W, TRIM, USE_L, USE_W
    if g.get("sheet"):
        SHEET_L, SHEET_W = g["sheet"]; TRIM = g.get("trim", 10); USE_L, USE_W = SHEET_L - 2 * TRIM, SHEET_W - 2 * TRIM
    E.extend(r.get("errors", []))
    nW, nH, nD = c["nW"], c["nH"], c["nD"]

    # 1. Габарити проти ніші
    if g["W"] > nW - 5:
        E.append(f"Корпус {g['W']} мм ширший за нішу {nW} мм мінус 5 мм монтажного зазору.")
    top = PL + g["H"] + (g["F"] or 0) + g.get("top_rise", 0)
    if top > nH:
        E.append(f"Корпус з цоколем і фальшпанеллю ({top} мм) вищий за нішу {nH} мм.")
    kp = str(c.get("doors")) in ("2", "3")
    if kp and g["D"] + 5 > nD:
        E.append(f"Корпус купе {g['D']} мм не вміщається в глибину ніші {nD} мм.")
    if not kp and g["D"] + (0 if c.get("doorPos") == "inset" else T) + 2 + float(c.get("backGap") or 0) > nD:
        E.append(f"Корпус {g['D']} мм + фасад {T} мм не вміщається в глибину ніші {nD} мм.")
    if nD < 500:
        W.append("Глибина ніші менше 500 мм: плічка не стануть поперек, потрібен висувний кронштейн.")

    modules_check(r, nW, E, W)
    mods = modules_of(g); M = len(mods)
    mod_of = lambda i: next(j for j, z in enumerate(mods) if z["first"] <= i <= z["last"])
    wall_l = lambda i: ("L" + (str(mod_of(i) + 1) if M > 1 else "")) if mods[mod_of(i)]["first"] == i else f"P{i}"
    wall_r = lambda i: ("R" + (str(mod_of(i) + 1) if M > 1 else "")) if mods[mod_of(i)]["last"] == i else f"P{i+1}"

    # 2. Секції й полиці
    if g["S"] > 700:
        E.append(f"Секція {g['S']:.0f} мм: проліт полиці ЛДСП 18 мм понад 700 мм прогинається.")
    elif g["S"] > 600:
        W.append(f"Секція {g['S']:.0f} мм: для важких речей бажано до 600 мм.")
    if g["S"] < 300:
        E.append(f"Секція {g['S']:.0f} мм занадто вузька.")

    # 3. Фасади й петлі
    for d in r["doors"]:
        tag = f"Фасад {d['i']+1}"
        if d["h"] > USE_L:
            E.append(f"{tag}: висота {d['h']:.0f} мм більша за корисну довжину листа {USE_L} мм.")
        if d["w"] > 650:
            E.append(f"{tag}: ширина {d['w']:.0f} мм — розпашні двері провисатимуть.")
        elif d["w"] > 600:
            W.append(f"{tag}: ширина {d['w']:.0f} мм — на межі для розпашних дверей.")
        kg = d["w"] * d["h"] / 1e6 * 10 + 2 * (d["w"] + d["h"]) / 1000 * .45 if d.get("fill") else d["w"] / 1000 * d["h"] / 1000 * float(c.get("doorKgM2", 12.6))
        need, outside = hinge_need(d["h"], kg)
        if d["hinges_count"] < need or len(d["hinges_y"]) != d["hinges_count"]:
            E.append(f"{tag}: {d['hinges_count']} петель, для {d['h']:.0f} мм і ~{kg:.1f} кг потрібно щонайменше {need}.")
        if outside:
            W.append(f"{tag}: {d['h']:.0f} мм / ~{kg:.1f} кг — поза таблицею Grass; кількість петель підтвердьте за каталогом виробника петель.")
        if c.get("open") == "push" and c.get("doors") != "0":
            pu = d.get("push")
            free = wall_r(d["i"]) if d["left"] else wall_l(d["i"])
            if not pu:
                E.append(f"{tag}: push-to-open без місця встановлення.")
            else:
                if pu["panel"] != free:
                    E.append(f"{tag}: push-to-open на {pu['panel']}, а вільний край дверей над {free}.")
                if not 900 <= pu["y"] <= 1300:
                    E.append(f"{tag}: push-to-open на висоті {pu['y']:.0f} мм; Blum радить не далі ~300 мм від місця натискання (рука ~1000–1200 мм).")
            if d["h"] > 1300 and not g.get("push_long"):
                E.append(f"{tag}: двері вищі за 1300 мм потребують довгої версії TIP-ON.")
        ys = sorted(d["hinges_y"])
        for a, b in zip(ys, ys[1:]):
            if b - a < 100:
                E.append(f"{tag}: петлі на {a:.0f} і {b:.0f} мм ближче 100 мм одна до одної.")
        if ys and (ys[0] < d["y"] + 60 or ys[-1] > d["y"] + d["h"] - 60):
            E.append(f"{tag}: крайня петля ближче 60 мм до краю фасаду.")
        # незалежна перевірка конфліктів з полицями й шухлядами
        md = mods[mod_of(d["i"])]
        if d["left"]:
            secs = [d["i"]] if d["i"] == md["first"] else [d["i"] - 1, d["i"]]
        else:
            secs = [d["i"]] if d["i"] == md["last"] else [d["i"], d["i"] + 1]
        for k in secs:
            s = r["sections"][k]
            for sh in s["shelves"]:
                for y in ys:
                    if sh["y"] - 30 < y < sh["y"] + T + 30:
                        E.append(f"{tag}: петля на {y:.0f} мм упирається в полицю секції {k+1} ({sh['y']:.0f} мм).")
            dz = s["drawer_zone"]
            if dz:
                for y in ys:
                    if dz["lo"] - 20 < y < dz["hi"] + 20:
                        E.append(f"{tag}: петля на {y:.0f} мм у зоні шухляд секції {k+1}.")
        if g["sides_to_floor"] is False and c.get("toFloor") and d["y"] > 15:
            W.append(f"{tag}: опція «до підлоги» увімкнена, але фасад починається на {d['y']:.0f} мм.")

    # 4. Пильні розміри й вміщення на лист
    dec = {"C": c["decC"], "F": c["decF"], "K": c["decF"], "H": None}
    for p in r["parts"]:
        e = p["edges"]
        sl = p["L"] - EDGE[e[2]] - EDGE[e[3]]
        sw = p["W"] - EDGE[e[0]] - EDGE[e[1]]
        if abs(sl - p["saw_L"]) > TOL or abs(sw - p["saw_W"]) > TOL:
            E.append(f"{p['name']}: пильний розмір {p['saw_L']}×{p['saw_W']} не дорівнює готовому мінус крайка ({sl}×{sw}).")
        grain = dec[p["mat"]] in GRAIN
        fits = (sl <= USE_L and sw <= USE_W) or (not grain and sw <= USE_L and sl <= USE_W)
        if not fits:
            E.append(f"{p['name']} {sl:.0f}×{sw:.0f} не вміщається на лист {SHEET_L}×{SHEET_W} з обпилом" + (" з урахуванням текстури." if grain else "."))
        if min(sl, sw) <= 0:
            E.append(f"{p['name']}: нульовий або від'ємний розмір.")

    # 5. Обмеження присадки Віяра
    for p in r["drill"]:
        if p["holes"] or p["edge_holes"]:
            if min(p["L"], p["W"]) < 70 or max(p["L"], p["W"]) < 200:
                E.append(f"{p['name']} {p['L']:.0f}×{p['W']:.0f}: менше 200×70 мм, Віяр не свердлить на верстаті.")
            if max(p["L"], p["W"]) > 3000 or min(p["L"], p["W"]) > 850:
                W.append(f"{p['name']} {p['L']:.0f}×{p['W']:.0f}: більше 3000×850 мм, уточніть присадку у Віяра.")

    if g.get("sides_to_floor") and g.get("side_floor_gap", 0) < 5:
        E.append("Боковини стоять упритул до підлоги: немає запасу на вирівнювання опорами (потрібно ≥ 5 мм або підрізання по підлозі).")

    # 6. Підйом корпусу
    diag = math.hypot(g["lift_height"], g.get("lift_depth", g["D"]))
    if diag > nH - 15 and not spec.get("assemble_upright"):
        E.append(f"Корпус не підніметься: діагональ {diag:.0f} мм > {nH-15} мм. Збільште фальшпанель або вкажіть assemble_upright: true.")

    # 7. Узгодженість фурнітури
    hw = r["hardware_counts"]
    hsum = sum(d["hinges_count"] for d in r["doors"])
    if hw["hingeFull"] + hw["hingeHalf"] + hw.get("hingeInset", 0) + hw.get("hingeAlu", 0) != hsum:
        E.append(f"Петель у фурнітурі {hw['hingeFull']+hw['hingeHalf']}, а на фасадах {hsum}.")
    drawers = sum(len(s["drawers"]) for s in r["sections"])
    if hw["slide"] != drawers:
        E.append(f"Пар напрямних {hw['slide']}, а шухляд {drawers}.")
    adj = sum(1 for s in r["sections"] for sh in s["shelves"] if not sh["fixed"])
    if hw["pin"] != adj * 4:
        E.append(f"Полицетримачів {hw['pin']}, а знімних полиць {adj} (потрібно {adj*4}).")
    c7 = sum(p["qty"] for p in r["drill"] for h in p["holes"] if h[0] == "c7")
    if hw["conf"] != c7:
        E.append(f"Конфірматів у фурнітурі {hw['conf']}, а отворів Ø7 у присадці {c7}.")
    if c.get("open") == "push" and r["doors"] and hw["push"] != len(r["doors"]):
        E.append(f"Push-to-open {hw['push']} шт на {len(r['doors'])} фасадів.")

    hg = r.get("hinge")
    if hg and r["doors"]:
        if (c.get("open") == "push") == bool(hg["spring"]):
            E.append(f"Петлі {hg['name']}: пружина не підходить до способу відкривання.")
        for key, nm in (("full", "Петля накладна"), ("h", "Петля напівнакладна")):
            row = next((x for x in r["hardware"] if x["name"].startswith(nm)), None)
            if row and hg[key] is None and not (spec.get("config", {}).get("hwPrices") or {}).get("hinge" if key == "full" else "hingeHalf"):
                W.append(f"{nm} {hg['name']}: ціну не знайдено, у кошторисі типова оцінка.")

    # 7в. «Чи влізе» за паспортом виробника (config.fitData). Своя оцінка: немає паспорта для варіанта — "unknown".
    fd = c.get("fitData") or (spec.get("config") or {}).get("fitData") or {}
    hwc = r.get("hardware_counts") or {}
    variants = [k for k, n in (("full", "hingeFull"), ("h", "hingeHalf"), ("inset", "hingeInset")) if hwc.get(n)]
    # вкладні двері — з config, а не з підрахунку рушія: якщо рушій сплутає вид петлі, паспорт звіримо з правильним
    if c.get("doors") == "1" and c.get("doorPos") == "inset" and variants and variants != ["inset"]:
        E.append(f"Вкладні двері, а рушій рахує петлі {', '.join(variants)}.")
    want_h = None
    if variants:
        want_h = "ok"
        for k in variants:
            p = (fd.get("hinge") or {}).get(k) or {}
            if p.get("doorMin") is None or p.get("doorMax") is None:
                want_h = "unknown" if want_h == "ok" else want_h
            elif T < p["doorMin"] or T > p["doorMax"]:
                want_h = "bad"
                if not any("за паспортом для фасаду" in e for e in r.get("errors", [])):
                    E.append(f"Петля ({k}): фасад {T} мм поза паспортом {p['doorMin']}–{p['doorMax']} мм, а рушій цього не сказав.")
    drw = [s for s in r["sections"] if s["drawers"]]
    sp = fd.get("slide") or {}
    want_s = None if not drw else "unknown" if sp.get("kt") is None or sp.get("eb") is not None else "ok"
    if want_s == "ok":
        if sp["kt"] > g["SD"]:
            want_s = "bad"
            if not any(f"KT {sp['kt']} мм" in e for e in r.get("errors", [])):
                E.append(f"Напрямна: KT {sp['kt']} мм більше за глибину секції {g['SD']:.0f} мм, а рушій цього не сказав.")
        if sp.get("length") is not None and any(s.get("nominal") != sp["length"] for s in drw):
            want_s = "warn" if want_s == "ok" else want_s
            if not any(f"напрямна {sp['length']} мм, а шухляду розраховано" in w for w in r.get("warnings", [])):
                E.append(f"Напрямна {sp['length']} мм не тієї довжини, а рушій не попередив.")
    got = r.get("fit") or {}
    if got.get("hinge") != want_h:
        E.append(f"Сумісність петель: рушій «{got.get('hinge')}», перевірка «{want_h}».")
    if got.get("slide") != want_s:
        E.append(f"Сумісність напрямних: рушій «{got.get('slide')}», перевірка «{want_s}».")

    # 7б. Шухляди: геометрія під кулькові напрямні 45 мм (зазор 12,5 мм на бік) і глибина напрямної
    for sec in r["sections"]:
        if not sec["drawers"]:
            continue
        inner = g["S"] - 2 * T
        if abs(sec["box_width"] - (inner - 25)) > TOL:
            E.append(f"Секція {sec['k']+1}: короб шухляди {sec['box_width']} мм, для кулькових 45 мм має бути {inner-25} (між проставками {inner} − 25).")
        nom = sec.get("nominal", 500)
        if nom < 250 or nom > g["SD"] - 20:
            E.append(f"Секція {sec['k']+1}: напрямна {nom} мм не вміщається в глибину {g['SD']} мм (потрібно ≤ {g['SD']-20}).")
        side = [p for p in r["parts"] if p["name"] == "Шухляда: бік"]
        if side and abs(side[0]["L"] - nom) > TOL:
            E.append(f"Бік шухляди {side[0]['L']} мм ≠ довжині напрямної {nom} мм.")

    # 7в. Прогин полиць (балка на двох опорах, рівномірне навантаження): δ = 5·q·L⁴ / (384·E·I), I = b·t³/12.
    # Навантаження 0,65 кг/дм² — EN 14749:2016+A1:2022, табл. 1; E = 1600 Н/мм² — мінімум EN 312 P2 для 13–20 мм;
    # межа 5 мм на 1 м вільної полиці — ДСТУ ГОСТ 16371:2016. config.shelfLoadKgM і shelfE перекривають норму.
    cfgS = spec.get("config", {})
    qkg = float(cfgS.get("shelfLoadKgM") or 65 * g["SD"] / 1000); E_mpa = float(cfgS.get("shelfE", 1600))
    Lm = g["S"]; b = g["SD"]; t = T
    I = b * t ** 3 / 12.0
    q = qkg * 9.81 / 1000.0  # Н/мм
    delta = 5 * q * Lm ** 4 / (384 * E_mpa * I)
    if delta > Lm / 200:
        W.append(f"Полиця прольотом {Lm:.0f} мм прогнеться приблизно на {delta:.1f} мм (межа ДСТУ ГОСТ 16371 {Lm/200:.1f} мм) при {qkg:g} кг/м — зменшіть проліт, додайте опору чи ребро або візьміть товщу плиту. Повзучість ДСП з часом збільшує прогин.")

    # 8. Розхідники = сума кроків гайду
    agg = {}
    for st in r["steps"]:
        for it in st["items"]:
            if it["kind"] == "con":
                agg[it["name"]] = agg.get(it["name"], 0) + it["qty"]
    for row in r["consumables"]:
        base = agg.get(row["name"])
        if base is None:
            E.append(f"Розхідник «{row['name']}» є в кошторисі, але відсутній у гайді.")
            continue
        exp = math.ceil(base * 1.1) if row["name"].startswith(("Шуруп", "Цвях")) else base
        if row["qty"] != exp:
            E.append(f"«{row['name']}»: у кошторисі {row['qty']}, за гайдом {exp}.")
    for k in agg:
        if not any(r_["name"] == k for r_ in r["consumables"]):
            E.append(f"Розхідник «{k}» є в гайді, але відсутній у кошторисі.")

    # 9. Маркування
    codes = [l["code"] for l in r["labels"]]
    dup = {x for x in codes if codes.count(x) > 1}
    if dup:
        E.append(f"Повторені коди деталей: {', '.join(sorted(dup))}.")
    lab_qty = sum(l["qty"] for l in r["labels"])
    part_qty = sum(p["qty"] for p in r["parts"])
    if lab_qty != part_qty:
        E.append(f"Промарковано {lab_qty} деталей, а в списку на порізку {part_qty}.")

    # 10. Розкрій: кожна деталь розміщена
    placed = sum(len(s["placed"]) for grp in ("corpus", "fronts", "hdf", "doors10") for s in r["sheets"].get(grp, []))
    over = r["sheets"].get("oversize", [])
    if placed + len(over) != part_qty:
        E.append(f"На картах розкрою {placed} деталей (+{len(over)} завеликих), а в списку {part_qty}.")
    for o in over:
        E.append(f"«{o['name']}» {o['L']:.0f}×{o['W']:.0f} мм не виріжеться з листа: розділіть деталь або шафу на модулі.")
    for grp in ("corpus", "fronts", "hdf", "doors10"):
        for i, s in enumerate(r["sheets"].get(grp, [])):
            for a in s["placed"]:
                if a["x"] + a["w"] > s["w"] - 2 * s["trim"] + TOL or a["y"] + a["h"] > s["h"] - 2 * s["trim"] + TOL:
                    E.append(f"Розкрій {grp}, лист {i+1}: деталь «{a['name']}» виходить за межі листа.")

            pl = s["placed"]
            for j in range(len(pl)):
                for k in range(j + 1, len(pl)):
                    a, b = pl[j], pl[k]
                    if a["x"] < b["x"] + b["w"] - TOL and b["x"] < a["x"] + a["w"] - TOL and a["y"] < b["y"] + b["h"] - TOL and b["y"] < a["y"] + a["h"] - TOL:
                        E.append(f"Розкрій {grp}, лист {i+1}: «{a['name']}» і «{b['name']}» накладаються.")

    # 11. Арифметика кошторису
    cost = r["cost"]
    tot = sum(x["uah"] for x in cost["rows"])
    if abs(tot - cost["total"]) > 1:
        E.append(f"Сума рядків кошторису {tot:.0f} ≠ собівартості {cost['total']:.0f}.")
    if abs(cost["client_price"] - cost["total"] * c["coef"]) > 1:
        E.append("Ціна для клієнта не дорівнює собівартості × коефіцієнт.")
    if abs(cost["profit"] - (cost["client_price"] - cost["total"] - cost["assembly"])) > 1:
        E.append("Прибуток не дорівнює ціні мінус собівартість мінус збирання.")
    hwsum = sum(x["qty"] * x["price"] for x in r["hardware"])
    hrow = next((x for x in cost["rows"] if x["name"] == "Фурнітура"), None)
    if hrow and abs(hrow["uah"] - hwsum) > 1:
        E.append(f"Рядок «Фурнітура» {hrow['uah']:.0f} ≠ сумі позицій {hwsum:.0f}.")

    # 12. Актуальність цін і джерела. Для фінального розрахунку клієнту (status: "final") це помилки.
    final = spec.get("status") == "final"
    P = E if final else W
    pc = spec.get("prices_checked")
    if not pc:
        P.append("Не вказано prices_checked: ціни не підтверджені пошуком (Віяр, маркетплейси).")
    else:
        try:
            age = (datetime.date.today() - datetime.date.fromisoformat(pc)).days
            if age > 30:
                P.append(f"Ціни перевірено {age} днів тому — оновіть перед розрахунком клієнту.")
        except ValueError:
            P.append(f"prices_checked «{pc}» не дата у форматі РРРР-ММ-ДД.")
    for k, v in (spec.get("availability_issues") or {}).items():
        P.append(f"Немає в наявності: {k} — {v}.")
    if spec.get("price_unconfirmed"):
        P.append("Ціни не підтверджені сторінкою товару: " + ", ".join(spec["price_unconfirmed"]) + " — ціна клієнту попередня.")
    if not spec.get("price_sources"):
        P.append("Немає price_sources: додайте посилання на сторінки, звідки взято ціни.")
    hc = r.get("hardware_counts", {})
    cuts = hc.get("railCuts", [])
    if hc.get("rail", 0) != len(cuts):
        E.append(f"Штанг {hc.get('rail')} шт., а відрізків штанги {len(cuts)}.")
    for L in cuts:
        if L > 2996:
            E.append(f"Відрізок штанги {L} мм довший за хлист 3000 мм.")
    if cuts:
        bars = []
        for L in sorted(cuts, reverse=True):
            for i, rem in enumerate(bars):
                if rem >= L:
                    bars[i] -= L + 4; break
            else:
                bars.append(3000 - L - 4)
        row = [h for h in r.get("hardware", []) if str(h["name"]).startswith("Штанга")]
        if row and row[0]["qty"] != len(bars):
            E.append(f"Хлистів штанги в кошторисі {row[0]['qty']}, а за розкладкою відрізків потрібно {len(bars)}.")
    sliding_check(spec, r, E, W, final)
    overlay_check(spec, r, E, W, final)
    extras_check(spec, r, E, W)
    iron_check(r, E)
    capacity_check(r, E)
    # ніжки: опора Hafele AXILO 78 (637.76.352) — лише п'ята зі штоком, без монтажної пластини 637.76.333 не ставиться (каталог Hafele, с. 11-45);
    # п'ята Ø78 не має заходити в цоколь чи боковину
    nl = [b for b in r.get("boxes", []) if b["name"] == "Ніжка"]
    if nl:
        def hq(pre): return sum(h["qty"] for h in r.get("hardware", []) if str(h["name"]).startswith(pre))
        if hq("Ніжка") != len(nl):
            E.append(f"Ніжок у кошторисі {hq('Ніжка')}, а на кресленні {len(nl)}.")
        if hq("Монтажна пластина опори") != len(nl):
            E.append(f"Монтажних пластин опор у кошторисі {hq('Монтажна пластина опори')}, а ніжок {len(nl)}: опора AXILO 78 без пластини не ставиться.")
        solid = [b for b in r.get("boxes", []) if b["name"] == "Цоколь" or str(b["name"]).startswith("Боковина")]
        def cross(a, b): return all(a[k] < b[k] + b[s_] - .01 and b[k] < a[k] + a[s_] - .01 for k, s_ in (("x", "w"), ("y", "h"), ("z", "d")))
        bad = sorted({k["name"] for l in nl for k in solid if cross(l, k)})
        if bad:
            E.append("Ніжка заходить у " + ", ".join(bad).lower() + ": п'ята опори Ø78.")
    # торцеві опори REKORD Tech H100 (Italiana Ferramenta): по 2 у торець кожної боковини до підлоги; ключ S4 через Ø8 на 100 мм зсередини — мусить бути над дном
    if r.get("config", {}).get("base") == "rekord" and r.get("config", {}).get("doors") != "3":
        g = r["geometry"]; floor = [b for b in r["boxes"] if str(b["name"]).startswith("Боковина") and b["y"] < g["PL"]]
        rq = sum(h["qty"] for h in r.get("hardware", []) if str(h["name"]).startswith("Опора торцева REKORD"))
        if rq != 2 * len(floor):
            E.append(f"Торцевих опор REKORD у кошторисі {rq}, а боковин до підлоги {len(floor)}: треба по 2 на кожну.")
        if any(b["name"] == "Цоколь" for b in r["boxes"]):
            for pre in ("Кліпса цоколя PC20", "Гвинт-тримач кліпси PC20"):
                n = sum(h["qty"] for h in r.get("hardware", []) if str(h["name"]).startswith(pre))
                if n != len(floor):
                    E.append(f"{pre}: у кошторисі {n}, а кінців цоколя біля боковин до підлоги {len(floor)} — кожен кінець тримає своя кліпса.")
        for b in floor:
            dp = next((p for p in r.get("drill", []) if p.get("code") == b.get("code")), None)
            keys = [h for h in (dp or {}).get("holes", []) if h[0] == "rekKey"]
            if len(keys) != 2:
                E.append(f"{b['name']}: має бути 2 отвори під ключ REKORD зсередини, а є {len(keys)}.")
            for h in keys:
                low = b["y"] + h[1] - 8 / 2  # Ø8 під ключ S4 (лист Rekord Tech)
                if low <= g["IZ"]:
                    E.append(f"{b['name']}: отвір під ключ REKORD (низ на {low:g} мм від підлоги) не над дном (верх дна {g['IZ']} мм) — опору не відрегулювати.")
        for p in r.get("drill", []):
            if str(p["name"]).startswith("Боковина") and any(str(b["name"]).startswith("Боковина") and b.get("code") == p.get("code") and b["y"] < g["PL"] for b in r["boxes"]):
                if sum(1 for h in p.get("edge_holes", []) if len(h) > 2 and h[2] == "rek12") != 2:
                    E.append(f"{p['name']}: у нижньому торці має бути 2 отвори Ø12 під REKORD.")
    used_hw = {"hinge", "hingeHalf", "slide", "push", "handle", "rail", "holder", "leg", "legPlate", "rekord", "pc20", "pc20s", "pin", "conf", "cap", "tie", "hingeInset", "hingeAlu", "glassFront", "glassShelf", "railPull", "pullShoes", "pullTrousers", "pullBasket", "lift", "mill"}
    dflt = [k for k in r.get("hardware_prices_default", []) if k in used_hw or k in ("iron", "pK") or k.startswith("sliding.")]
    if dflt:
        P.append("Ціни фурнітури взято з типових оцінок рушія (" + ", ".join(dflt) + "): задайте config.hwPrices з перевіреними цінами.")
    cfg = spec.get("config", {})
    # 12,6 кг/м² = 700 кг/м³ × 18 мм: технічний лист EGGER; ВіЯр подає для ДСП 600–750 кг/м³
    kf = float(cfg.get("kerf", 4))
    if cfg.get("supplier", "viyar") == "viyar" and kf < 5.5:
        W.append(f"Пропил {kf:g} мм, а пилка ВіЯру 5,5 мм (vp.viyar.ua, виробничі обмеження): поставте config.kerf 5.5 або 6.5 з фугою під крайку, інакше розкрій може не зійтися.")

    from vcommon import led_checks
    led_checks(r.get("led"), r["config"].get("led"), T, E, W)
    if r.get("led_items"):
        s_ = sum(x["qty"] * x["price"] for x in r["led_items"])
        row = next((x for x in cost["rows"] if x["name"] == "LED-підсвітка"), None)
        if not row or abs(row["uah"] - s_) > 1:
            E.append("Рядок «LED-підсвітка» в кошторисі не дорівнює сумі позицій LED.")
        if r.get("led_prices_default"):
            (E if final else W).append("Ціни LED взято з типових оцінок рушія (" + ", ".join(r["led_prices_default"]) + "): задайте config.ledPrices.")
    covered = ("Глибина ніші", "Секція", "Фасад", "Корпус не підніметься", "LED:", "Межа вимикача")
    for w in r.get("warnings", []):
        if w.startswith("Межа вимикача"):
            W.append(w)
    for w in r.get("warnings", []):
        if not w.startswith(covered):
            W.append("Рушій: " + w)
    return E, W


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        print(__doc__); sys.exit(2)
    spec = json.load(open(args[0], encoding="utf-8"))
    if spec.get("type") == "kitchen" or args[0].endswith(".kuhnia.json"):
        import validate_kitchen
        return validate_kitchen.main()
    try:
        r = json.load(open(args[1], encoding="utf-8")) if len(args) > 1 else run_engine(args[0])
    except Exception as ex:
        print(f"Не вдалося розрахувати проєкт: {ex}"); sys.exit(2)
    E, W = validate(spec, r)
    if "--json" in sys.argv:
        print(json.dumps({"ok": not E, "errors": E, "warnings": W}, ensure_ascii=False, indent=1))
    else:
        print(f"Перевірка проєкту «{spec.get('name','без назви')}»: {len(E)} помилок, {len(W)} попереджень.")
        for e in E: print("ПОМИЛКА: " + e)
        for w in W: print("Увага: " + w)
        if not E: print("Помилок немає.")
    sys.exit(1 if E else 0)


if __name__ == "__main__":
    main()
