#!/usr/bin/env python3
"""Два кошториси з одного перевіреного результату (*.result.json): клієнтський і внутрішній, у PDF і Excel.

Клієнтський: матеріали й фурнітура з націнкою client_estimate.materials_markup / hardware_markup (типово 10%),
решта до ціни клієнта — рядок «Проєктування, виготовлення, доставка, збирання й монтаж». Сума = cost.client_price.
Внутрішній: усі рядки собівартості, фурнітура з цінами й джерелами, розхідники, LED, листи, маржа, попередження.
Використання:
  python3 render_estimate.py проєкт.shafa.json проєкт.result.json вихідна_папка [--client-name "Ім'я"] [--valid-days 14]
Створює: <назва>_koshtorys_klient.pdf/.xlsx і <назва>_koshtorys_vnutrishnii.pdf/.xlsx
"""
import json, sys, os, re, html, datetime, shutil, subprocess
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
from openpyxl.utils import get_column_letter

MAT = ("ЛДСП", "ДВП", "Крайка ")
MAKE = ("Порізка", "Крайкування", "Свердління", "Чашки")
HW = ("Фурнітура", "Розхідники", "LED-підсвітка", "Розсувна система", "Стільниця")


def slug(s):
    t = {"а":"a","б":"b","в":"v","г":"h","ґ":"g","д":"d","е":"e","є":"ie","ж":"zh","з":"z","и":"y","і":"i","ї":"i","й":"i","к":"k","л":"l","м":"m","н":"n","о":"o","п":"p","р":"r","с":"s","т":"t","у":"u","ф":"f","х":"kh","ц":"ts","ч":"ch","ш":"sh","щ":"shch","ь":"","ю":"iu","я":"ia"}
    s = "".join((t[c.lower()].capitalize() if c.isupper() else t[c]) if c.lower() in t else c for c in s)
    return re.sub(r"[^A-Za-z0-9]+", "_", s).strip("_") or "proekt"


def money(x):
    return f"{x:,.2f}".replace(",", " ").replace(".", ",") + " ₴"


def source_for(key, sources):
    for k, v in (sources or {}).items():
        if k.split(" ")[0].split(":")[0].strip("(") == key or k.startswith(key + " ") or k.startswith(key + ":") or k.startswith(key + "("):
            return v
    return ""


def build(spec, r, client_name="", valid_days=14):
    c = r["config"]; cost = r["cost"]; ce = dict({"materials_markup": 0.10, "hardware_markup": 0.10}, **(spec.get("client_estimate") or {}))
    today = datetime.date.today()
    draft = spec.get("status") != "final" or bool(spec.get("price_unconfirmed")) or bool(spec.get("availability_issues"))
    rows = cost["rows"]
    mat = [x for x in rows if x["name"].startswith(MAT)]
    hw = [x for x in rows if x["name"].startswith(HW)]
    # клієнтські рядки
    cl = []
    for x in mat:
        cl.append((x["name"], x["amount"], x["uah"] * (1 + ce["materials_markup"])))
    items = []
    for key in ("hardware", "sliding_items", "consumables", "led_items"):
        for it in r.get(key, []):
            if it["qty"]:
                items.append((it["name"], it["qty"], it["price"] * (1 + ce["hardware_markup"])))
    for x in hw:
        if x["name"] == "Стільниця":
            cl.append((x["name"], x["amount"], x["uah"] * (1 + ce["hardware_markup"])))
    hw_client = sum(q * p for _, q, p in items)
    goods = sum(v for _, _, v in cl) + hw_client
    service = cost["client_price"] - goods
    warn = []
    if service < 0:
        warn.append("Ціна клієнта менша за матеріали й фурнітуру з націнкою — зменшіть націнку або підніміть коефіцієнт.")
    client = {"title": spec.get("name", "Проєкт"), "date": today, "valid": today + datetime.timedelta(days=valid_days), "client": client_name,
              "draft": draft, "materials": cl, "items": items, "service": service, "total": cost["client_price"], "warn": warn,
              "decor": ", ".join(re.sub(r"^ЛДСП ", "", x["name"]).replace(" (", " — ").rstrip(")") for x in mat if x["name"].startswith("ЛДСП"))}
    # внутрішній
    src = spec.get("price_sources", {})
    hwi = [(h["name"], h["qty"], h["price"], source_for(h.get("key", ""), src), h.get("key") in (r.get("hardware_prices_default") or [])) for h in r.get("hardware", []) + r.get("sliding_items", [])]
    internal = {"title": spec.get("name", "Проєкт"), "date": today, "checked": spec.get("prices_checked", "—"), "draft": draft,
                "rows": rows, "hw": hwi, "con": [(x["name"], x["qty"], x["price"]) for x in r.get("consumables", [])],
                "led": [(x["name"], x["qty"], x["price"]) for x in r.get("led_items", [])],
                "total": cost["total"], "coef": c.get("coef"), "price": cost["client_price"], "asm": cost["assembly"], "profit": cost["profit"],
                "sheets": r["sheets"], "warnings": r.get("warnings", []), "unconfirmed": spec.get("price_unconfirmed", []),
                "availability": spec.get("availability_issues", {}), "sources": src, "notes": spec.get("price_notes", {})}
    return client, internal


CSS = """body{font-family:Arial,sans-serif;color:#111827;margin:28px;font-size:13px}h1{font-size:22px;margin:0}h2{font-size:15px;margin:18px 0 6px}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #e5e7eb;padding:5px 6px;text-align:left;vertical-align:top}th{background:#f3f4f6;font-size:12px}
td.n,th.n{text-align:right;white-space:nowrap}.tot td{font-weight:bold;border-top:2px solid #111827}.muted{color:#6b7280;font-size:12px}
.draft{border:2px solid #f59e0b;background:#fffbeb;padding:8px 10px;margin:10px 0;font-weight:bold}.warn li{margin-bottom:3px}"""


def client_html(d):
    rows = "".join(f"<tr><td>{html.escape(n)}</td><td class='n'>{html.escape(str(a))}</td><td class='n'>{money(v)}</td></tr>" for n, a, v in d["materials"])
    it = "".join(f"<tr><td>{html.escape(n)}</td><td class='n'>{q}</td><td class='n'>{money(p)}</td><td class='n'>{money(q*p)}</td></tr>" for n, q, p in d["items"])
    dr = "<div class='draft'>Попередній кошторис: частина цін або наявність матеріалів уточнюється. Остаточна сума — після підтвердження.</div>" if d["draft"] else ""
    return f"""<!DOCTYPE html><html lang="uk"><head><meta charset="utf-8"><title>Кошторис — {html.escape(d['title'])}</title><style>{CSS}</style></head><body>
<h1>Кошторис: {html.escape(d['title'])}</h1><p class="muted">Дата: {d['date']:%d.%m.%Y} · дійсний до {d['valid']:%d.%m.%Y}{(' · Замовник: ' + html.escape(d['client'])) if d['client'] else ''}<br>{html.escape(d['decor'])}</p>{dr}
<h2>Матеріали</h2><table><tr><th>Позиція</th><th class='n'>Кількість</th><th class='n'>Сума</th></tr>{rows}</table>
<h2>Фурнітура й кріплення</h2><table><tr><th>Позиція</th><th class='n'>К-сть</th><th class='n'>Ціна</th><th class='n'>Сума</th></tr>{it}</table>
<h2>Роботи</h2><table><tr><td>Проєктування, виготовлення деталей (порізка, крайкування, присадка), доставка, збирання й монтаж</td><td class='n'>{money(d['service'])}</td></tr></table>
<table style="margin-top:14px"><tr class="tot"><td>Разом до сплати</td><td class='n'>{money(d['total'])}</td></tr></table>
<p class="muted">Ціни в гривнях. Строк дії кошторису — до {d['valid']:%d.%m.%Y}; після цього ціни матеріалів можуть змінитися.</p></body></html>"""


def internal_html(d):
    def tbl(head, rows):
        return "<table><tr>" + "".join(f"<th{' class=n' if i else ''}>{h}</th>" for i, h in enumerate(head)) + "</tr>" + "".join("<tr>" + "".join(f"<td{' class=n' if i else ''}>{c}</td>" for i, c in enumerate(r)) + "</tr>" for r in rows) + "</table>"
    rows = [(html.escape(x["name"]), html.escape(str(x["amount"])), money(x["uah"])) for x in d["rows"]]
    hw = [(html.escape(n) + (" <b>(типова оцінка)</b>" if dflt else ""), q, money(p), money(q * p), (f"<a href='{html.escape(s)}'>джерело</a>" if s.startswith("http") else html.escape(s))) for n, q, p, s, dflt in d["hw"]]
    con = [(html.escape(n), q, money(p), money(q * p)) for n, q, p in d["con"]]
    led = [(html.escape(n), q, money(p), money(q * p)) for n, q, p in d["led"]]
    sh = d["sheets"]
    warn = d["warnings"] + [f"Ціна не підтверджена сторінкою товару: {k}" for k in d["unconfirmed"]] + [f"Немає в наявності: {k} — {v}" for k, v in d["availability"].items()]
    src = "".join(f"<li>{html.escape(k)} — " + (f"<a href='{html.escape(v)}'>{html.escape(v)}</a>" if str(v).startswith("http") else html.escape(str(v))) + "</li>" for k, v in d["sources"].items())
    margin = d["profit"] / d["price"] * 100 if d["price"] else 0
    dr = "<div class='draft'>Чернетка: є непідтверджені ціни або відсутні матеріали (див. попередження).</div>" if d["draft"] else ""
    return f"""<!DOCTYPE html><html lang="uk"><head><meta charset="utf-8"><title>Внутрішній кошторис — {html.escape(d['title'])}</title><style>{CSS}</style></head><body>
<h1>Внутрішній кошторис: {html.escape(d['title'])}</h1><p class="muted">Сформовано {d['date']:%d.%m.%Y} · ціни перевірено {html.escape(str(d['checked']))} · листів: корпус {sh.get('new_corpus','—')}, фасади {sh.get('new_fronts','—')}</p>{dr}
<h2>Підсумок</h2>{tbl(['Показник','Сума'],[('Собівартість',money(d['total'])),('Коефіцієнт',d['coef']),('Ціна клієнту',money(d['price'])),('Збирання (виплата збиральнику)',money(d['asm'])),('Прибуток',money(d['profit'])),('Маржа від ціни',f'{margin:.1f}%')])}
<h2>Собівартість по статтях</h2>{tbl(['Стаття','Кількість','Сума'],rows)}
<h2>Фурнітура</h2>{tbl(['Позиція','К-сть','Ціна','Сума','Джерело'],hw)}
<h2>Розхідники</h2>{tbl(['Позиція','К-сть','Ціна','Сума'],con)}
{('<h2>LED</h2>'+tbl(['Позиція','К-сть','Ціна','Сума'],led)) if led else ''}
<h2>Попередження</h2><ul class="warn">{''.join(f'<li>{html.escape(w)}</li>' for w in warn) or '<li>немає</li>'}</ul>
<h2>Джерела цін</h2><ul class="muted">{src}</ul></body></html>"""


def xlsx_client(d, path):
    wb = Workbook(); ws = wb.active; ws.title = "Кошторис"
    b = Font(bold=True); thin = Side(style="thin", color="DDDDDD")
    ws.append([f"Кошторис: {d['title']}"]); ws["A1"].font = Font(bold=True, size=14)
    ws.append([f"Дата {d['date']:%d.%m.%Y}, дійсний до {d['valid']:%d.%m.%Y}" + (f", замовник: {d['client']}" if d['client'] else "")])
    if d["draft"]:
        ws.append(["ПОПЕРЕДНІЙ кошторис: частина цін або наявність матеріалів уточнюється"]); ws.cell(ws.max_row, 1).font = Font(bold=True, color="B45309")
    ws.append([]); ws.append(["Позиція", "Кількість", "Ціна, ₴", "Сума, ₴"]); hdr = ws.max_row
    for cc in ws[hdr]: cc.font = b; cc.fill = PatternFill("solid", fgColor="F3F4F6")
    first = ws.max_row + 1
    for n, a, v in d["materials"]:
        ws.append([n, a, None, round(v, 2)])
    for n, q, p in d["items"]:
        ws.append([n, q, round(p, 2), None]); rr = ws.max_row; ws.cell(rr, 4, f"=B{rr}*C{rr}")
    ws.append(["Проєктування, виготовлення деталей, доставка, збирання й монтаж", 1, None, round(d["service"], 2)])
    last = ws.max_row
    ws.append(["Разом до сплати", None, None, f"=SUM(D{first}:D{last})"]); ws.cell(ws.max_row, 1).font = b; ws.cell(ws.max_row, 4).font = b
    for col, w in zip("ABCD", (62, 12, 12, 14)): ws.column_dimensions[col].width = w
    for row in ws.iter_rows(min_row=first, max_row=ws.max_row):
        for cc in row[2:4]: cc.number_format = '#,##0.00'
    wb.save(path)


def xlsx_internal(d, path):
    wb = Workbook(); b = Font(bold=True)
    ws = wb.active; ws.title = "Підсумок"
    for row in [("Внутрішній кошторис", d["title"]), ("Ціни перевірено", str(d["checked"])), ("Собівартість, ₴", "='Собівартість'!C" + str(len(d["rows"]) + 2)),
                ("Коефіцієнт", d["coef"]), ("Ціна клієнту, ₴", "=B3*B4"), ("Збирання, ₴", round(d["asm"], 2)), ("Прибуток, ₴", "=B5-B3-B6"), ("Маржа", "=B7/B5")]:
        ws.append(list(row))
    ws["B8"].number_format = "0.0%"; ws.column_dimensions["A"].width = 22; ws.column_dimensions["B"].width = 40
    if d["draft"]:
        ws.append(["ЧЕРНЕТКА", "є непідтверджені ціни або відсутні матеріали"]); ws.cell(ws.max_row, 1).font = Font(bold=True, color="B45309")
    s = wb.create_sheet("Собівартість"); s.append(["Стаття", "Кількість", "Сума, ₴"])
    for x in d["rows"]: s.append([x["name"], x["amount"], round(x["uah"], 2)])
    s.append(["Разом", None, f"=SUM(C2:C{len(d['rows'])+1})"]); s.column_dimensions["A"].width = 40
    for name, rows, src in (("Фурнітура", d["hw"], True), ("Розхідники", d["con"], False), ("LED", d["led"], False)):
        if not rows: continue
        t = wb.create_sheet(name); t.append(["Позиція", "К-сть", "Ціна, ₴", "Сума, ₴"] + (["Джерело", "Типова оцінка"] if src else []))
        for r_ in rows:
            n, q, p = r_[0], r_[1], r_[2]; t.append([n, q, p, None] + ([r_[3], "так" if r_[4] else ""] if src else [])); rr = t.max_row; t.cell(rr, 4, f"=B{rr}*C{rr}")
        t.append(["Разом", None, None, f"=SUM(D2:D{t.max_row})"]); t.column_dimensions["A"].width = 46; t.column_dimensions["E"].width = 60
    w = wb.create_sheet("Попередження")
    for x in d["warnings"] + [f"Ціна не підтверджена: {k}" for k in d["unconfirmed"]] + [f"Немає в наявності: {k} — {v}" for k, v in d["availability"].items()]:
        w.append([x])
    w.column_dimensions["A"].width = 120
    for ws_ in wb.worksheets:
        for cc in ws_[1]: cc.font = b
    wb.save(path)


def pdf(html_path, pdf_path):
    chrome = shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")
    if not chrome:
        return False
    subprocess.run([chrome, "--headless", "--no-sandbox", "--disable-gpu", f"--print-to-pdf={pdf_path}", "--no-pdf-header-footer", "file://" + os.path.abspath(html_path)], capture_output=True, timeout=120)
    return os.path.exists(pdf_path)


def main():
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    opt = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
    cn = opt("--client-name", ""); vd = int(opt("--valid-days", "14"))
    a = [x for x in a if x not in (cn, str(vd))]
    spec = json.load(open(a[0], encoding="utf-8")); r = json.load(open(a[1], encoding="utf-8")); out = a[2]
    os.makedirs(out, exist_ok=True)
    cl, inn = build(spec, r, cn, vd)
    base = os.path.join(out, slug(spec.get("name", "proekt")))
    for kind, h, x in (("klient", client_html(cl), xlsx_client), ("vnutrishnii", internal_html(inn), xlsx_internal)):
        hp = f"{base}_koshtorys_{kind}.html"; open(hp, "w", encoding="utf-8").write(h)
        x(cl if kind == "klient" else inn, f"{base}_koshtorys_{kind}.xlsx")
        pdf(hp, f"{base}_koshtorys_{kind}.pdf")
        print(f"{base}_koshtorys_{kind}.pdf / .xlsx")
    for w in cl["warn"]:
        print("Увага:", w)


if __name__ == "__main__":
    main()
