"""Спільні незалежні перевірки: LED, розхідники, розкрій, кошторис, ціни."""
import math, datetime

TOL = 0.6
PSU_STD = [20, 30, 40, 60, 75, 100, 150, 200]
RUN_MAX = {12: 5000, 24: 10000}


def led_checks(L, cfg, T, E, W):
    """L — результат рушія (r['led']), cfg — config.led зі специфікації."""
    if not cfg:
        return
    if not L:
        E.append("LED задано в проєкті, але рушій не повернув розрахунку LED."); return
    V = int(cfg.get("voltage", 24)); wpm = float(cfg.get("wPerM", 9.6))
    step = float(cfg.get("cutStep", 50 if V == 12 else 100))
    zones = L["zones"]
    if len(zones) != len(cfg.get("zones", [])):
        E.append(f"LED: у проєкті {len(cfg.get('zones', []))} зон, розраховано {len(zones)} (див. помилки LED вище).")
    load = 0.0
    for z in zones:
        if z["len"]:
            if abs(z["len"] / step - round(z["len"] / step)) > 1e-6:
                E.append(f"LED зона {z['i']}: довжина {z['len']} мм не кратна кроку різу {step:g} мм.")
            w = z["len"] / 1000 * wpm
        else:
            w = z["W"]
        if abs(w - z["W"]) > 0.05:
            E.append(f"LED зона {z['i']}: потужність {z['W']} Вт, а за довжиною {w:.2f} Вт.")
        load += w
        rule = RUN_MAX.get(V)
        if rule and wpm <= 9.6 and z["run"] > rule:
            E.append(f"LED зона {z['i']}: {z['run']} мм від БЖ до кінця стрічки > {rule} мм для {V} В.")
    if abs(load - L.get("load", 0)) > 0.1:
        E.append(f"LED: навантаження {L.get('load')} Вт, перераховано {load:.2f} Вт.")
    psu = sum(p["W"] for p in L["psus"])
    if load > 0 and psu * 0.8 + 1e-9 < load:
        E.append(f"LED: БЖ {psu} Вт навантажено на {load/psu*100:.0f}% — більше 80% номіналу.")
    for p in L["psus"]:
        if p["V"] != V:
            E.append(f"LED: БЖ на {p['V']} В для стрічки {V} В.")
    groups = {}
    for z in zones:
        groups.setdefault(z["group"], 0.0)
        groups[z["group"]] += z["W"]
    for s in L.get("switches", []):
        w = sum(z["W"] for z in zones if z["i"] in s["zones"])
        if s["maxW"] is not None and s["maxW"] != float("inf") and w > s["maxW"] + 1e-9:
            E.append(f"LED: «{s['name']}» комутує {w:.1f} Вт, межа {s['maxW']} Вт.")
    for h in L.get("holes", []):
        if h.get("depth") not in (None, "наскрізь") and h.get("face") == "edge" and h["d"] > T - 8:
            E.append(f"LED: {h['what']} Ø{h['d']} у торці {T} мм — стінка менше 4 мм з кожного боку.")
        if h.get("face") == "face" and isinstance(h.get("depth"), (int, float)) and h["depth"] > T - 3:
            W.append(f"LED: {h['what']} глибиною {h['depth']} мм у плиті {T} мм — фактично наскрізний, врахуйте вигляд з іншого боку.")
    strip = sum(z["len"] for z in zones) / 1000
    if abs(strip - L["hw"]["strip_m"]) > 0.011:
        E.append(f"LED: стрічки {L['hw']['strip_m']} м, а за зонами {strip:.2f} м.")
    reel = float(cfg.get("reelM", 5))
    if strip and L["hw"]["strip_reels"] != math.ceil(strip / reel - 1e-9):
        E.append(f"LED: котушок {L['hw']['strip_reels']}, потрібно {math.ceil(strip / reel)}.")
    for e in L.get("errors", []):
        E.append("LED: " + e)


def consumables_check(r, E):
    agg = {}
    for st in r["steps"]:
        for it in st["items"]:
            if it["kind"] == "con":
                agg[it["name"]] = agg.get(it["name"], 0) + it["qty"]
    for row in r["consumables"]:
        base = agg.get(row["name"])
        if base is None:
            E.append(f"Розхідник «{row['name']}» є в кошторисі, але відсутній у гайді."); continue
        exp = math.ceil(base * 1.1) if row["name"].startswith(("Шуруп", "Цвях")) else base
        if row["qty"] != exp:
            E.append(f"«{row['name']}»: у кошторисі {row['qty']}, за гайдом {exp}.")
    for k in agg:
        if not any(x["name"] == k for x in r["consumables"]):
            E.append(f"Розхідник «{k}» є в гайді, але відсутній у кошторисі.")


def sheets_check(r, part_qty, E):
    placed = sum(len(s["placed"]) for grp in ("corpus", "fronts", "hdf", "corpus16") for s in r["sheets"].get(grp, []))
    over = r["sheets"].get("oversize", [])
    if placed + len(over) != part_qty:
        E.append(f"На картах розкрою {placed} деталей (+{len(over)} завеликих), а в списку {part_qty}.")
    for o in over:
        E.append(f"«{o['name']}» {o['L']:.0f}×{o['W']:.0f} мм не виріжеться з листа: розділіть деталь.")
    for grp in ("corpus", "fronts", "hdf", "corpus16"):
        for i, s in enumerate(r["sheets"].get(grp, [])):
            pl = s["placed"]
            for a in pl:
                if a["x"] < -TOL or a["y"] < -TOL or a["x"] + a["w"] > s["w"] - 2 * s["trim"] + TOL or a["y"] + a["h"] > s["h"] - 2 * s["trim"] + TOL:
                    E.append(f"Розкрій {grp}, лист {i+1}: «{a['name']}» виходить за межі листа.")
            for j in range(len(pl)):
                for k in range(j + 1, len(pl)):
                    a, b = pl[j], pl[k]
                    if a["x"] < b["x"] + b["w"] - TOL and b["x"] < a["x"] + a["w"] - TOL and a["y"] < b["y"] + b["h"] - TOL and b["y"] < a["y"] + a["h"] - TOL:
                        E.append(f"Розкрій {grp}, лист {i+1}: «{a['name']}» і «{b['name']}» накладаються.")


def cost_check(r, c, E, groups):
    """groups: {назва рядка кошторису: список позицій з qty/price}."""
    cost = r["cost"]
    tot = sum(x["uah"] for x in cost["rows"])
    if abs(tot - cost["total"]) > 1:
        E.append(f"Сума рядків кошторису {tot:.0f} ≠ собівартості {cost['total']:.0f}.")
    if abs(cost["client_price"] - cost["total"] * c["coef"]) > 1:
        E.append("Ціна для клієнта не дорівнює собівартості × коефіцієнт.")
    if abs(cost["profit"] - (cost["client_price"] - cost["total"] - cost["assembly"])) > 1:
        E.append("Прибуток не дорівнює ціні мінус собівартість мінус збирання.")
    for name, items in groups.items():
        s = sum(x["qty"] * x["price"] for x in items)
        row = next((x for x in cost["rows"] if x["name"] == name), None)
        if items and not row:
            E.append(f"Рядка «{name}» немає в кошторисі.")
        elif row and abs(row["uah"] - s) > 1:
            E.append(f"Рядок «{name}» {row['uah']:.0f} ≠ сумі позицій {s:.0f}.")


def price_checks(spec, r, E, W, used_hw, extra_defaults=()):
    final = spec.get("status") == "final"
    P = E if final else W
    pc = spec.get("prices_checked")
    if not pc:
        P.append("Не вказано prices_checked: ціни не підтверджені пошуком.")
    else:
        try:
            age = (datetime.date.today() - datetime.date.fromisoformat(pc)).days
            if age > 30:
                P.append(f"Ціни перевірено {age} днів тому — оновіть перед розрахунком клієнту.")
        except ValueError:
            P.append(f"prices_checked «{pc}» не дата у форматі РРРР-ММ-ДД.")
    if not spec.get("price_sources"):
        P.append("Немає price_sources: додайте посилання на сторінки, звідки взято ціни.")
    for k, v in (spec.get("availability_issues") or {}).items():
        P.append(f"Немає в наявності: {k} — {v}.")
    if spec.get("price_unconfirmed"):
        P.append("Ціни не підтверджені сторінкою товару: " + ", ".join(spec["price_unconfirmed"]) + " — ціна клієнту попередня.")
    dflt = [k for k in r.get("hardware_prices_default", []) if k in used_hw]
    if dflt:
        P.append("Ціни фурнітури взято з типових оцінок рушія (" + ", ".join(dflt) + "): задайте config.hwPrices.")
    if extra_defaults:
        P.append("Ціни LED взято з типових оцінок рушія (" + ", ".join(extra_defaults) + "): задайте config.ledPrices.")
    cfg = spec.get("config", {})
    miss = [k for k in ("kerf", "doorKgM2") if k not in cfg]
    if miss:
        W.append("Не задано в проєкті, взято припущення рушія (" + ", ".join(miss) + "): пропил 4 мм і 12,6 кг/м² для ЛДСП 18 мм; уточніть у сервісі порізки й паспорті плити.")
