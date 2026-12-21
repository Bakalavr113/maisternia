#!/usr/bin/env python3
"""Незалежна перевірка проєкту кухні (*.kuhnia.json).

Розміри деталей, ніші техніки, шухляди, петлі й кількість фурнітури перераховуються тут заново
з конфігурації — не з даних рушія — і порівнюються з результатом.
Використання: python3 validate_kitchen.py проєкт.kuhnia.json [результат.result.json] [--json]
"""
import json, math, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vcommon import led_checks, consumables_check, sheets_check, cost_check, price_checks, TOL
from validate import hinge_need

# Формули виробників (docs/drawers-handles.md), незалежно від рушія
METAL = {"tandembox_antaro": {"M": 84, "K": 116, "C": 167, "D": 199}, "gtv_modernbox_pro": {"84": 84, "135": 135, "167": 167, "199": 199}}
METAL_NL = [300, 350, 400, 450, 500, 550]
HANDLE_HOLES = {"bar": 2, "knob": 1, "cup": 2, "edge": 0, "gola": 0, "milled": 0, "push": 0}

HERE = os.path.dirname(os.path.abspath(__file__))
T, GAP = 18, 3
BASE = {"H": 720, "D": 560, "plinth": 100, "worktop": 38, "worktopD": 600}
WALL = {"H": 720, "D": 300, "gap": 550}


def run_engine(p):
    out = subprocess.run(["node", os.path.join(HERE, "kitchen-engine.js"), p], capture_output=True, text=True, timeout=120)
    if out.returncode != 0:
        raise RuntimeError(out.stderr.strip() or "рушій не запустився")
    return json.loads(out.stdout)


def J(L):
    return [25, L - 25] if L <= 150 else [50, L - 50] if L <= 300 else [50, round(L / 2), L - 50]


def validate(spec, r):
    E, W = [], []
    sc = spec.get("config", {})
    B = dict(BASE, **sc.get("base", {})); WL = dict(WALL, **sc.get("wall", {}))
    wallLen = sc.get("wallLen", 3000); ceiling = sc.get("ceiling", 2600)
    mods = sc.get("modules", []); wrow = sc.get("wall_row", [])
    E.extend(r.get("errors", []))
    parts = {}
    for p in r["parts"]:
        parts.setdefault(p["code"], []).append(p)

    def need(code, L, Wd, qty=None, label=""):
        ps = parts.get(code)
        if not ps:
            E.append(f"Немає деталі {code} ({label})."); return
        p = ps[0]
        if abs(p["L"] - L) > TOL or abs(p["W"] - Wd) > TOL:
            E.append(f"{code} ({label}): {p['L']}×{p['W']} мм, а має бути {L:.1f}×{Wd:.1f}.")
        if qty is not None and p["qty"] != qty:
            E.append(f"{code}: кількість {p['qty']}, а має бути {qty}.")

    # 1. Габарити ряду, стеля
    base_run = sum(m["w"] for m in mods); wall_run = sum(m["w"] for m in wrow)
    if base_run > wallLen: E.append(f"Нижній ряд {base_run} мм > стіни {wallLen} мм.")
    elif wallLen - base_run > 50: W.append(f"Між нижнім рядом і стіною {wallLen-base_run} мм — передбачте добірну планку.")
    if wall_run > wallLen: E.append(f"Верхній ряд {wall_run} мм > стіни {wallLen} мм.")
    wall_bottom = B["plinth"] + B["H"] + B["worktop"] + WL["gap"]; wall_top = wall_bottom + WL["H"]
    if wall_top > ceiling: E.append(f"Верх верхніх модулів {wall_top} мм > стелі {ceiling} мм.")
    if not 500 <= WL["gap"] <= 650: W.append(f"Відстань стільниця–верхні {WL['gap']} мм (типово 500–550).")
    tallH = wall_top - B["plinth"]
    if any(m["type"] == "tall_doors" for m in mods) and math.hypot(tallH, B["D"]) > ceiling - 10:
        E.append(f"Пенал {tallH} мм не підніметься з лежачого положення: діагональ {math.hypot(tallH, B['D']):.0f} мм > стелі {ceiling} − 10.")
    wh = B["plinth"] + B["H"] + B["worktop"]
    if not 850 <= wh <= 950: W.append(f"Висота робочої поверхні {wh} мм поза типовими 870–910 мм.")
    # перекриття верхніх з пеналами
    xs = []; x = 0
    for m in mods:
        if m["type"] == "tall_doors": xs.append((x, x + m["w"]))
        x += m["w"]
    x = 0
    for m in wrow:
        if m["type"] != "gap":
            for a, b in xs:
                if x < b and x + m["w"] > a: E.append(f"Верхній модуль на {x}–{x+m['w']} мм перекриває пенал {a}–{b} мм.")
        x += m["w"]

    # 2. Деталі нижніх/пеналів
    iN = iP = 0; exp_kits = 0; exp_hinges = 0; exp_drawers = 0; exp_legs = 0; exp_pins = 0; fronts = 0; exp_conf = 0
    rdr = {d["code"]: d for d in r["drawers"]}
    rdoors = {d["code"]: d for d in r["doors"]}
    D = B["D"]
    for m in mods:
        t, Wm = m["type"], m["w"]
        tall = t == "tall_doors"
        if tall: iP += 1; code = f"П{iP}"
        else: iN += 1; code = f"Н{iN}"
        H = tallH if tall else B["H"]; inner = Wm - 2 * T
        if t == "dw":
            niche = B["plinth"] + B["H"]
            if not 815 <= niche <= 875: E.append(f"{code}: ніша посудомийки {niche} мм поза 815–875 мм (Bosch).")
            if Wm not in (450, 600): E.append(f"{code}: ширина ніші посудомийки {Wm} мм (потрібно 600 або 450).")
            if D < 550: E.append(f"{code}: глибина {D} мм < 550 мм для посудомийки.")
            need(code + "-Ф", B["H"] - GAP, Wm - GAP, 1, "фасад посудомийки"); continue
        exp_legs += 6 if Wm > 800 else 4
        need(code + "-ДН", Wm, D, 1, "дно"); need(code + "-Б", H - T, D, 2, "боковина")
        exp_conf += 2 * len(J(D))
        if tall:
            need(code + "-ДХ", inner, D, 1, "дах"); exp_conf += 2 * len(J(D))
            need(code + "-ПН", inner, D - 20, 1, "нерухома полиця"); exp_conf += 2 * len(J(D - 20))
            exp_pins += 12
            nd = 2 if Wm > 600 else 1
            for k in range(nd):
                for j, h in ((2 * k + 1, B["H"] - GAP), (2 * k + 2, H - B["H"] - GAP)):
                    fc = f"{code}-Ф{j}"; need(fc, h, Wm / nd - GAP, 1, "фасад"); fronts += 1
                    d = rdoors.get(fc)
                    if d:
                        n, _ = hinge_need(d["h"], d["w"] / 1000 * d["h"] / 1000 * sc.get("doorKgM2", 12.6)); exp_hinges += n
                        if d["hinges_count"] != n: E.append(f"{fc}: петель {d['hinges_count']}, потрібно {n}.")
                        lo = 0 if j % 2 else B["H"]
                        fix_lo, fix_hi = B["H"] - T, B["H"]
                        for y in d["hinges_y"]:
                            gy = lo + y
                            if fix_lo - 35 < gy < fix_hi + 35: E.append(f"{fc}: петля на {gy} мм впирається в нерухому полицю.")
            continue
        rails = ["ЦЗ"] if t == "oven" else ["ЦП", "ЦЗ"]
        for rc in rails: need(f"{code}-{rc}", inner, 100, 1, "царга"); exp_conf += 4
        if t in ("base_doors", "sink"):
            nd = m.get("doors") or (2 if Wm > 600 else 1)
            if t == "base_doors": need(code + "-П", inner - 2, D - 20, 1, "полиця"); exp_pins += 4
            for k in range(nd):
                fc = f"{code}-Ф{k+1}"; fw = Wm / nd - GAP; need(fc, B["H"] - GAP, fw, 1, "фасад"); fronts += 1
                if fw > 650: E.append(f"{fc}: розпашний фасад {fw:.0f} мм ширший за 650 мм.")
                elif fw > 600: W.append(f"{fc}: фасад {fw:.0f} мм ширший за 600 мм.")
                d = rdoors.get(fc)
                if d:
                    n, _ = hinge_need(d["h"], d["w"] / 1000 * d["h"] / 1000 * sc.get("doorKgM2", 12.6)); exp_hinges += n
                    if d["hinges_count"] != n: E.append(f"{fc}: петель {d['hinges_count']}, потрібно {n}.")
            if t == "sink" and sc.get("sinkBack") is not True and code + "-ЗС" in parts:
                W.append(f"{code}: задня стінка під мийкою заважає трубам.")
        elif t == "base_drawers":
            n = m.get("n", 3); fh = (B["H"] - GAP - GAP * (n - 1)) / n; ow = inner - 25
            sysid = m.get("system") or sc.get("drawerSys") or sc.get("slideSys") or "ball45"
            if sysid in METAL:
                nl = max([x for x in METAL_NL if x + 3 <= D] or [0])
                fys = [k * (fh + GAP) for k in range(n)]
                for k in range(n):
                    cd = f"{code}-Ш{k+1}"; fronts += 1; need(cd + "-Ф", fh, Wm - GAP, 1, "фасад шухляди")
                    space = fys[k + 1] - fys[k] if k < n - 1 else B["H"] - fys[k] - T
                    hs = [h for h in METAL[sysid].values() if h + 30 <= space]
                    d = rdr.get(cd)
                    if not hs or not nl:
                        if d: E.append(f"{cd}: система не вміщається, а рушій її розрахував.")
                        continue
                    exp_kits += 1
                    if not d: E.append(f"Немає шухляди {cd}."); continue
                    if d["nominal"] != nl: E.append(f"{cd}: довжина системи {d['nominal']} мм, для глибини {D} — {nl} (NL + 3 ≤ глибина).")
                    if d["back_h"] != max(hs): E.append(f"{cd}: висота задньої стінки {d['back_h']}, найбільша, що вміщається в проріз {space:.0f} мм, — {max(hs)}.")
                    need(cd + "-ДН", nl - 24, inner - 75, 1, "дно (NL−24 × LW−75)"); need(cd + "-ЗД", inner - 87, d["back_h"], 1, "задня стінка (LW−87)")
                continue
            if sysid != "ball45":
                E.append(f"{code}: система шухляд «{sysid}» не розраховується рушієм."); continue
            nominal = max([x for x in range(250, 651, 50) if x <= D - 20] or [0])
            prev_top = None
            for k in range(n):
                cd = f"{code}-Ш{k+1}"; d = rdr.get(cd); exp_drawers += 1; fronts += 1
                need(cd + "-Ф", fh, Wm - GAP, 1, "фасад шухляди")
                if not d: E.append(f"Немає шухляди {cd}."); continue
                if abs(d["box_outer_w"] - ow) > TOL: E.append(f"{cd}: короб {d['box_outer_w']} мм, для кулькових 45 мм має бути {ow} (внутр. {inner} − 25).")
                if d["nominal"] != nominal or nominal < 250: E.append(f"{cd}: напрямна {d['nominal']} мм, для глибини {D} — {nominal}.")
                if d["box_h"] < 60: E.append(f"{cd}: висота короба {d['box_h']} мм < 60 мм для напрямної 45 мм.")
                top = d["box_bottom"] + 3 + d["box_h"]
                if top > d["top_limit"] + TOL: E.append(f"{cd}: верх короба {top} мм вище межі {d['top_limit']} мм.")
                if k == n - 1 and top > H - T - 5: E.append(f"{cd}: верхня шухляда впирається в царгу ({top} > {H-T-5}).")
                if prev_top is not None and d["box_bottom"] < prev_top + 5: E.append(f"{cd}: короб накладається на попередній.")
                prev_top = top
                need(cd + "-Б", nominal, d["box_h"], 2, "бік шухляди"); need(cd + "-ПЗ", ow - 2 * T, d["box_h"], 2, "перед/зад")
                need(cd + "-ДН", nominal, ow, 1, "дно шухляди")
                exp_conf += 4 * (3 if d["box_h"] > 120 else 1)
        elif t == "oven":
            if not 560 <= inner <= 568: E.append(f"{code}: ширина ніші духовки {inner} мм поза 560–568 мм.")
            mm = next((x for x in r["modules"] if x["code"] == code), None)
            if mm and mm.get("niche") and not 585 <= mm["niche"]["h"] <= 595: E.append(f"{code}: висота ніші духовки {mm['niche']['h']} мм поза 585–595 мм.")
            need(code + "-ПД", inner, D - 20, 1, "полиця під духовку"); exp_conf += 2 * len(J(D - 20))
        else:
            E.append(f"{code}: тип «{t}» не підтримується рушієм.")

    # 3. Верхні модулі
    iV = 0; exp_hang = 0; lifts = 0
    for m in wrow:
        if m["type"] == "gap": continue
        iV += 1; code = f"В{iV}"; Wm = m["w"]; inner = Wm - 2 * T; H = WL["H"]; Dw = WL["D"]
        need(code + "-Б", H, Dw, 2, "боковина"); need(code + "-ДХ", inner, Dw, 1, "дах"); need(code + "-ДН", inner, Dw, 1, "дно")
        exp_conf += 4 * len(J(Dw)); exp_hang += 2
        nsh = 2 if H > 800 else 1; exp_pins += 4 * nsh
        if m["type"] == "wall_lift":
            lifts += 1; fronts += 1; need(code + "-Ф", H - GAP, Wm - GAP, 1, "фасад з підйомником")
        elif m["type"] == "wall_doors":
            nd = m.get("doors") or (2 if Wm > 600 else 1)
            for k in range(nd):
                fc = f"{code}-Ф{k+1}"; need(fc, H - GAP, Wm / nd - GAP, 1, "фасад"); fronts += 1
                d = rdoors.get(fc)
                if d:
                    n, _ = hinge_need(d["h"], d["w"] / 1000 * d["h"] / 1000 * sc.get("doorKgM2", 12.6)); exp_hinges += n
                    if d["hinges_count"] != n: E.append(f"{fc}: петель {d['hinges_count']}, потрібно {n}.")
    # 4. Петлі: відступи й крок
    for d in r["doors"]:
        ys = sorted(d["hinges_y"])
        if ys and (ys[0] < 60 or ys[-1] > d["h"] - 60): E.append(f"{d['code']}: петля ближче 60 мм до краю фасаду.")
        if any(b - a < 120 for a, b in zip(ys, ys[1:])): E.append(f"{d['code']}: петлі ближче 120 мм одна до одної.")

    # 5. Узгодженість фурнітури
    hw = r["hardware_counts"]
    if hw["hinge"] != exp_hinges: E.append(f"Петель {hw['hinge']}, за фасадами {exp_hinges}.")
    if hw["slideBall"] != exp_drawers: E.append(f"Пар напрямних {hw['slideBall']}, шухляд {exp_drawers}.")
    if hw["leg"] != exp_legs: E.append(f"Ніжок {hw['leg']}, потрібно {exp_legs}.")
    if hw["pin"] != exp_pins: E.append(f"Полицетримачів {hw['pin']}, потрібно {exp_pins}.")
    if hw["hanger"] != exp_hang: E.append(f"Навісів {hw['hanger']}, потрібно {exp_hang}.")
    if hw["lift"] != lifts: E.append(f"Підйомників {hw['lift']}, модулів з підйомником {lifts}.")
    op = hw["push"] + hw["handle"] + hw.get("handleless", 0)
    if op != fronts: E.append(f"Ручок/push/без ручок {op}, а фасадів, що відкриваються, {fronts}.")
    if hw.get("drawerKit", 0) != exp_kits: E.append(f"Комплектів висувних систем {hw.get('drawerKit',0)}, потрібно {exp_kits}.")
    hc = dict({"type": "push" if sc.get("open") == "push" else "bar", "cc": 160, "hole": 5, "edgeMin": 20}, **(sc.get("handles") or {}))
    per = HANDLE_HOLES.get(hc["type"])
    if per is None:
        E.append(f"Невідомий тип ручки «{hc['type']}».")
    else:
        hh = [(p, h) for p in r["drill"] for h in p["holes"] if h[0] == "handle"]
        if len(hh) != per * hw["handle"]: E.append(f"Отворів під ручки {len(hh)}, потрібно {per*hw['handle']} ({per} на ручку).")
        em = hc.get("edgeMin", 20)
        for p, h in hh:
            if not (em <= h[1] <= p["L"] - em and em <= h[2] <= p["W"] - em):
                E.append(f"{p['name'][:20]}: отвір ручки ({h[1]}, {h[2]}) ближче {em} мм до краю фасаду."); break
    c7 = sum(p["qty"] for p in r["drill"] for h in p["holes"] if h[0] == "c7")
    edge = sum(p["qty"] * len(p["edge_holes"]) for p in r["drill"])
    if c7 != exp_conf: E.append(f"Отворів Ø7 під конфірмати {c7}, за з'єднаннями {exp_conf}.")
    if edge != c7: E.append(f"Торцевих отворів Ø5 {edge}, а лицьових Ø7 {c7} — кожен конфірмат має пару.")
    if hw["conf"] != exp_conf: E.append(f"Конфірматів {hw['conf']}, за з'єднаннями {exp_conf}.")
    cups = sum(p["qty"] for p in r["drill"] for h in p["holes"] if h[0] == "cup")
    if cups != hw["hinge"]: E.append(f"Чашок Ø35 {cups}, петель {hw['hinge']}.")
    plates = sum(p["qty"] for p in r["drill"] for h in p["holes"] if h[0] == "plate")
    if plates != 2 * hw["hinge"]: E.append(f"Отворів під планки {plates}, потрібно {2*hw['hinge']} (2 на петлю).")

    # 6. Розхідники, розкрій, кошторис, LED, ціни
    consumables_check(r, E)
    sheets_check(r, sum(p["qty"] for p in r["parts"]), E)
    cost_check(r, r["config"], E, {"Фурнітура": r["hardware"], "Розхідники": r["consumables"], "LED-підсвітка": r.get("led_items", [])})
    led_checks(r.get("led"), sc.get("led"), T, E, W)
    used = {x["key"] for x in r["hardware"]}
    price_checks(spec, r, E, W, used, tuple(r.get("led_prices_default", [])) if r.get("led_items") else ())
    if sc.get("pTop") is None: W.append("Стільницю не враховано в кошторисі (pTop).")
    cut = r.get("cutting", {})
    if cut.get("viyar", {}).get("oversize"): E.append("Деталі більші за лист Віяра: " + ", ".join(cut["viyar"]["oversize"]))
    sup = sc.get("supplier", "viyar")
    if sup == "viyar" and "kerf" not in sc: pass
    covered = ("LED:", "Межа вимикача")
    for w in r.get("warnings", []):
        if not w.startswith(covered): W.append("Рушій: " + w)
        elif w.startswith("Межа вимикача"): W.append(w)
    return E, W


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    spec = json.load(open(args[0], encoding="utf-8"))
    try:
        r = json.load(open(args[1], encoding="utf-8")) if len(args) > 1 else run_engine(args[0])
    except Exception as ex:
        print(f"Не вдалося розрахувати проєкт: {ex}"); sys.exit(2)
    E, W = validate(spec, r)
    if "--json" in sys.argv:
        print(json.dumps({"ok": not E, "errors": E, "warnings": W}, ensure_ascii=False, indent=1))
    else:
        print(f"Перевірка кухні «{spec.get('name','без назви')}»: {len(E)} помилок, {len(W)} попереджень.")
        for e in E: print("ПОМИЛКА: " + e)
        for w in W: print("Увага: " + w)
        if not E: print("Помилок немає.")
    sys.exit(1 if E else 0)


if __name__ == "__main__":
    main()
