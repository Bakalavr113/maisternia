"""Лінійна графіка гайду: аксонометрія з правильним перекриттям, фурнітура, вузли. Тільки чорна лінія, біле поле й один акцент.
Полотно вузлів — 380 одиниць завширшки, підписи від 14: на екрані телефона читаються без збільшення."""
import html, math
K, Y, G = "#111", "#ffd60a", "#8a8a8a"
esc = lambda t: html.escape(str(t))


def cm(v): return f"{v/10:.1f}".rstrip("0").rstrip(".").replace(".", ",")


class S:
    def __init__(s, w, h): s.w, s.h, s.o = w, h, []
    def rect(s, x, y, w, h, f="#fff", sw=2, st=K, dash="", rx=0): s.o.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{max(w,0):.1f}" height="{max(h,0):.1f}" fill="{f}" stroke="{st}" stroke-width="{sw}"' + (f' rx="{rx}"' if rx else "") + (f' stroke-dasharray="{dash}"' if dash else "") + "/>"); return s
    def line(s, a, b, c, d, sw=2, dash="", st=K): s.o.append(f'<line x1="{a:.1f}" y1="{b:.1f}" x2="{c:.1f}" y2="{d:.1f}" stroke="{st}" stroke-width="{sw}"' + (f' stroke-dasharray="{dash}"' if dash else "") + "/>"); return s
    def circ(s, x, y, r, f="#fff", sw=2, st=K): s.o.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{f}" stroke="{st}" stroke-width="{sw}"/>'); return s
    def poly(s, p, f="#fff", sw=2, st=K): s.o.append('<polygon stroke-linejoin="round" points="' + " ".join(f"{x:.1f},{y:.1f}" for x, y in p) + f'" fill="{f}" stroke="{st}" stroke-width="{sw}"/>'); return s
    def path(s, d, f="none", sw=2, st=K): s.o.append(f'<path d="{d}" fill="{f}" stroke="{st}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"/>'); return s
    def text(s, x, y, t, z=15, a="start", w=500, c=K, rot=None): s.o.append(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{z:.1f}" text-anchor="{a}" font-weight="{w}" fill="{c}"' + (f' transform="rotate({rot} {x:.1f} {y:.1f})"' if rot else "") + f'>{esc(t)}</text>'); return s
    def arrow(s, a, b, c, d, sw=4, st=K):
        t = math.atan2(d - b, c - a); L = 5 + sw * 2.2
        s.line(a, b, c - L * .7 * math.cos(t), d - L * .7 * math.sin(t), sw, st=st)
        return s.poly([(c, d), (c - L * math.cos(t - .45), d - L * math.sin(t - .45)), (c - L * math.cos(t + .45), d - L * math.sin(t + .45))], st, 1, st)
    def dimh(s, a, b, y, t, z=16, below=False): s.line(a, y, b, y, 1.5).line(a, y - 6, a, y + 6, 1.5).line(b, y - 6, b, y + 6, 1.5); return s.text((a + b) / 2, y + (z + 4 if below else -7), t, z, "middle", 700)
    def dimv(s, x, a, b, t, z=16, left=False): s.line(x, a, x, b, 1.5).line(x - 6, a, x + 6, a, 1.5).line(x - 6, b, x + 6, b, 1.5); return s.text(x - 9 if left else x + 9, (a + b) / 2 + z * .35, t, z, "end" if left else "start", 700)
    def screw(s, x, y, L, k, ang=0):
        s.o.append(f'<g transform="translate({x:.1f} {y:.1f}) rotate({ang:.1f})">')
        s.poly([(0, -5 * k), (4 * k, -3.3 * k), (4 * k, 3.3 * k), (0, 5 * k)], "#fff", 1.6); s.rect(4 * k, -3.1 * k, 12 * k, 6.2 * k, "#fff", 1.6); s.rect(16 * k, -2.2 * k, (L - 19) * k, 4.4 * k, "#fff", 1.6)
        z = 17
        while z < L - 3: s.line(z * k, -3.3 * k, (z + 1.6) * k, 3.3 * k, 1.8); z += 3.2
        s.poly([((L - 3) * k, -2.2 * k), (L * k, 0), ((L - 3) * k, 2.2 * k)], "#fff", 1.6); s.o.append("</g>"); return s
    def svg(s, cls=""): return f'<svg class="{cls}" viewBox="0 0 {s.w:.0f} {s.h:.0f}" xmlns="http://www.w3.org/2000/svg">' + "".join(s.o) + "</svg>"


# ---------- аксонометрія ----------
class Iso:
    """lay=True — корпус лежить лицем донизу: ширина → x, глибина → вгору, висота → углиб (низ шафи ближче до глядача)."""
    def __init__(s, lay): s.lay = lay; s.ax, s.dz = ((.90, .27), (.50, -.40)) if lay else ((.90, .22), (.42, -.27))
    def tr(s, b): return dict(b, y=-(b["z"] + b["d"]), z=-(b["y"] + b["h"]), h=b["d"], d=b["h"]) if s.lay else dict(b)
    def pt(s, x, y, z):
        if s.lay: x, y, z = x, -z, -y
        return s.p(x, y, z)
    def p(s, x, y, z): return x * s.ax[0] - z * s.dz[0], x * s.ax[1] - z * s.dz[1] - y


def order(bs):
    """Топологічне сортування за роздільними площинами: камера спереду, праворуч і зверху."""
    e = 1.5; n = len(bs); adj = [[] for _ in bs]; deg = [0] * n
    def behind(a, b): return a["z"] + a["d"] <= b["z"] + e or a["x"] + a["w"] <= b["x"] + e or a["y"] + a["h"] <= b["y"] + e
    for i in range(n):
        for j in range(i + 1, n):
            A, B = bs[i], bs[j]; ab, ba = behind(A, B), behind(B, A)
            if ab and not ba: adj[i].append(j); deg[j] += 1
            elif ba and not ab: adj[j].append(i); deg[i] += 1
    left = set(range(n)); out = []
    key = lambda i: (bs[i]["z"] + bs[i]["d"], bs[i]["x"], bs[i]["y"])
    while left:
        f = [i for i in left if deg[i] == 0] or [min(left, key=key)]
        i = min(f, key=key); left.remove(i); out.append(bs[i])
        for j in adj[i]: deg[j] -= 1
    return out


def scene(boxes, lay=False, active=(), off=None, screws=(), arrows=(), dash=True, hide_labels=False, callouts=()):
    """boxes — уже встановлені й активні; off: код → зсув (x, y, z) у координатах шафи; screws: [(x,y,z, dx,dy,dz)] вістря й напрям від голівки."""
    iso = Iso(lay); off = off or {}; act = set(active); bs = []
    for b in boxes:
        o = off.get(b["code"], (0, 0, 0)); bs.append(iso.tr(dict(b, x=b["x"] + o[0], y=b["y"] + o[1], z=b["z"] + o[2])))
    P = [iso.p(x, y, z) for b in bs for x in (b["x"], b["x"] + b["w"]) for y in (b["y"], b["y"] + b["h"]) for z in (b["z"], b["z"] + b["d"])]
    for q in screws: P.append(iso.pt(*[q[i] - q[i + 3] * 210 for i in range(3)]))
    x0, x1, y0, y1 = min(p[0] for p in P), max(p[0] for p in P), min(p[1] for p in P), max(p[1] for p in P); W = x1 - x0; u = max(W, (y1 - y0) * .85) / 380; m = 14 * u
    s = S(W + 2 * m, y1 - y0 + 2 * m); T = lambda p: (p[0] - x0 + m, p[1] - y0 + m); sw = 1.7 * u
    if dash:
        for b in boxes:
            o = off.get(b["code"])
            if o and any(o):
                for c in ((b["x"], b["y"], b["z"]), (b["x"] + b["w"], b["y"] + b["h"], b["z"] + b["d"])):
                    a, z = T(iso.pt(*c)), T(iso.pt(c[0] + o[0], c[1] + o[1], c[2] + o[2])); s.line(*a, *z, sw * .7, f"{6*u:.0f} {5*u:.0f}")
    lab = {}
    for b in order(bs):
        a = b["code"] in act; f = (Y, "#ffe45c", "#f2c400") if a else ("#fff", "#fff", "#ececec"); X0, Y0, Z0 = b["x"], b["y"], b["z"]; X1, Y1, Z1 = X0 + b["w"], Y0 + b["h"], Z0 + b["d"]; w = sw * (1.25 if a else .8)
        fr = [T(iso.p(*q)) for q in ((X0, Y0, Z1), (X1, Y0, Z1), (X1, Y1, Z1), (X0, Y1, Z1))]; tp = [T(iso.p(*q)) for q in ((X0, Y1, Z1), (X1, Y1, Z1), (X1, Y1, Z0), (X0, Y1, Z0))]; rt = [T(iso.p(*q)) for q in ((X1, Y0, Z1), (X1, Y0, Z0), (X1, Y1, Z0), (X1, Y1, Z1))]
        for poly, c in ((tp, f[1]), (rt, f[2]), (fr, f[0])): s.poly(poly, c, w)
        if a and b["code"]:
            big = max((fr, tp, rt), key=lambda q: abs(sum(q[i][0] * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * q[i][1] for i in range(4))))
            lab.setdefault(b["code"], (sum(q[0] for q in big) / 4, sum(q[1] for q in big) / 4))
    for q in screws:
        tip = T(iso.pt(*q[:3])); hd = T(iso.pt(*[q[i] - q[i + 3] * 120 for i in range(3)])); far = T(iso.pt(*[q[i] - q[i + 3] * 200 for i in range(3)])); ang = math.degrees(math.atan2(tip[1] - hd[1], tip[0] - hd[0]))
        s.line(*far, *tip, sw * .6, f"{4*u:.0f} {4*u:.0f}"); s.o.append(f'<g transform="translate({far[0]:.1f} {far[1]:.1f}) rotate({ang:.1f}) scale({u:.2f})"><polygon points="0,-6 5,-3 26,-3 31,0 26,3 5,3 0,6" fill="{K}"/></g>')
    for a, b in arrows: s.arrow(*T(iso.pt(*a)), *T(iso.pt(*b)), 5 * u)
    fs = 14.5 * u; used = []
    for c, (x, y) in ({} if hide_labels else lab).items():
        w = fs * .62 * len(c) + 9 * u; h = fs * 1.4; x = min(max(x, w / 2 + 2 * u), s.w - w / 2 - 2 * u)
        for _ in range(12):
            if any(abs(x - q[0]) < (w + q[2]) / 2 and abs(y - q[1]) < h for q in used): y += h * .55
            else: break
        used.append((x, y, w)); s.rect(x - w / 2, y - h / 2, w, h, "#111", 0); s.text(x, y + fs * .36, c, fs, "middle", 700, "#fff")
    return s.svg("scene")


# ---------- фурнітура (іконки 64×64) ----------
def hw_icon(n):
    s = S(64, 64); has = lambda *a: any(x in n for x in a)
    if has("Конфірмат"): s.screw(4, 32, 50, 1.15)
    elif has("Заглушка"): s.circ(32, 32, 16).circ(32, 32, 9)
    elif has("Стяжка"): s.rect(8, 25, 6, 14).rect(14, 28, 22, 8).rect(36, 29.5, 14, 5).rect(50, 25, 6, 14)
    elif has("Дюбель"): s.path("M6 26h30l10 6-10 6H6z").line(14, 26, 14, 38).line(22, 26, 22, 38).line(30, 26, 30, 38).path("M46 32h12")
    elif has("Шуруп"): s.poly([(8, 22), (18, 29), (48, 30), (57, 32), (48, 34), (18, 35), (8, 42)]); [s.line(x, 28, x + 3, 36, 1.8) for x in range(22, 48, 5)]
    elif has("Цвях"): s.line(10, 24, 10, 40, 4).line(10, 32, 56, 32, 3)
    elif has("Планка петлі"): s.rect(24, 8, 16, 48).rect(14, 25, 36, 14).circ(32, 15, 3).circ(32, 49, 3)
    elif has("етл"): s.circ(18, 32, 13).rect(18, 25, 40, 14).circ(18, 12, 3).circ(18, 52, 3).circ(48, 32, 3)
    elif has("Ніжка"): s.rect(16, 10, 32, 7).rect(26, 17, 12, 24).path("M20 52h24l-5-11H25z", "#fff")
    elif has("Тримач"): s.path("M22 8h20v48H22z", "#fff").circ(32, 32, 9).circ(32, 14, 2.5).circ(32, 50, 2.5)
    elif has("Штанг"): s.rect(4, 26, 56, 12).line(12, 26, 12, 38).line(52, 26, 52, 38)
    elif has("рофіль", "апрямн"): s.path("M6 40V24h52v16h-6V30H12v10z", "#fff").line(12, 36, 52, 36)
    elif has("Полицетримач"): s.circ(22, 32, 9).rect(31, 28, 22, 8)
    elif has("Кутик"): s.path("M14 10h9v36h32v9H14z", "#fff").circ(18.5, 22, 2.5).circ(44, 50.5, 2.5)
    elif has("Кліпса"): s.path("M16 14v36h8V40h16v10h8V14h-8v14H24V14z", "#fff")
    elif has("Push", "TIP"): s.rect(8, 24, 34, 16).rect(42, 28, 12, 8)
    elif has("Ручка"): s.path("M10 42V26h44v16")
    elif has("ролик"): s.circ(22, 40, 11).circ(22, 40, 3).path("M22 29V12h26v14")
    elif has("Стопор"): s.rect(12, 36, 40, 10).path("M22 36l10-16 10 16")
    elif has("дошка"): s.path("M6 24h38c8 0 14 4 14 8s-6 8-14 8H6z", "#fff").path("M16 40v12M40 40v12")
    else: s.circ(32, 32, 14)
    return s.svg("ic")


# ---------- вузли ----------
def conf4():
    out = []; k = 1.75
    for i in range(4):
        s = S(180, 150); x, y = 34, 16; gap = 22 if i == 0 else 8 if i == 3 else 0; cy = 75
        s.rect(x, y, 18 * k, 118); s.rect(x + 18 * k + gap, cy - 9 * k, 60 * k, 18 * k, Y if i < 3 else "#fff")
        s.rect(x, cy - 3.5 * k, 18 * k, 7 * k, "#fff", 1.4); s.rect(x + 18 * k + gap, cy - 2.5 * k, 38 * k, 5 * k, "#fff", 1.4)
        if i == 0: s.arrow(150, 40, 105, 40)
        if i == 1: s.screw(x - 24, cy, 50, k); s.arrow(4, 112, 30, 112)
        if i == 2: s.screw(x, cy, 50, k)
        if i == 3: s.screw(x - 6, cy - 5, 50, k, 9); s.line(20, 20, 165, 135, 5).line(165, 20, 20, 135, 5)
        out.append((s.svg(), ("Зведіть. Отвори Ø7 і Ø5 збігаються.", "Вставте рівно, 90°. Біта H4.", "Закрутіть урівень. Повільно.", "Не навскіс і без щілини.")[i]))
    return '<div class="four">' + "".join(f"<div>{a}<p>{b}</p></div>" for a, b in out) + "</div>"


def pmap(p, rows, mirror=False, ends=("ПЕРЕД", "тил")):
    L, Wd = p["L"], p["W"]; H = 400; k = H / L; s = S(380, H + 70); x0, y0, w = 112, 22, 110; X = (lambda v: x0 + w - v * w / Wd) if mirror else (lambda v: x0 + v * w / Wd); Yy = lambda u: y0 + H - u * k
    s.rect(x0, y0, w, H, "#fff", 2.5); fx = X(0); s.line(fx, y0, fx, y0 + H, 7); s.text(fx, y0 + H + 22, ends[0], 14, "middle", 700); s.text(X(Wd), y0 + H + 22, ends[1], 14, "middle", 500, G)
    rows = sorted(rows, key=lambda q: q[0]); ys = []; last = 1e9
    for u, vs, t in rows: y = min(Yy(u) + 6, last - 22); last = y; ys.append(y)
    sh = max(0, 18 - ys[-1]) if ys else 0
    for (u, vs, t), yl in zip(rows, ys):
        y = Yy(u); yl += sh if yl < 40 else 0
        for v in vs: s.circ(X(v), y, 5.5, Y, 2)
        s.line(x0 - 24, yl - 6, x0, y, 1.3); s.text(x0 - 28, yl, cm(u), 19, "end", 700); s.line(x0 + w, y, x0 + w + 14, yl - 6, 1.3); s.text(x0 + w + 18, yl, t, 15)
    s.text(x0 - 28, y0 + H + 22, "0", 15, "end", 700); s.line(x0 - 20, y0 + H, x0, y0 + H, 1.3); s.text(x0 - 28, y0 + H + 40, "см від низу", 13, "end", 500, G)
    return s.svg()


def shelf_top(vs, rec):
    s = S(380, 196); k = 300 / (vs[-1] + 60); x0 = 64; s.text(x0 - 8, 62, "ПЕРЕД", 13, "end", 700); s.rect(x0, 22, 300, 16); s.rect(x0 + rec * k, 38, 300 - rec * k, 60, Y)
    for i, v in enumerate(vs): s.line(x0 + v * k, 10, x0 + v * k, 66, 5); s.dimh(x0, x0 + v * k, 124 + i * 28, cm(v), 16)
    s.line(x0, 38, x0, 186, 1, "4 4"); return s.svg()


def plate():
    s = S(380, 200); k = 3.3; x0, y0 = 60, 14; s.rect(x0, y0, 250, 172); s.line(x0, y0, x0, y0 + 172, 7); s.text(x0 - 14, 100, "ПЕРЕД", 13, "middle", 700, rot=-90); cx, cy = x0 + 37 * k, 92
    s.rect(cx - 16, cy - 72, 32, 144, Y); s.rect(x0 - 6, cy - 13, cx - x0 + 40, 26, "#fff")
    for d in (-16, 16): s.circ(cx, cy + d * k, 8).line(cx - 5, cy + d * k, cx + 5, cy + d * k).line(cx, cy + d * k - 5, cx, cy + d * k + 5)
    s.dimh(x0, cx, 180, "3,7", 18); s.dimv(cx + 48, cy - 16 * k, cy + 16 * k, "3,2", 18); return s.svg()


def cup():
    s = S(380, 200); k = 3.6; x0 = 30; s.rect(x0, 14, 190, 172); s.line(x0, 14, x0, 186, 7); s.circ(x0 + 22 * k, 92, 17.5 * k, Y); s.rect(x0 + 22 * k - 26, 76, 130, 32)
    for d in (-1, 1): s.circ(x0 + 22 * k, 92 + d * 74, 4, K)
    s.dimh(x0, x0 + 22 * k, 180, "2,2", 17); s.rect(250, 60, 120, 54); s.rect(272, 60, 76, 38, Y); s.dimh(272, 348, 48, "Ø 3,5", 16); s.dimv(360, 60, 98, "", 14); s.text(310, 138, "глибина до 1,3", 14, "middle"); return s.svg()


def adjust():
    s = S(380, 150); s.rect(20, 50, 230, 60)
    for x, n in ((60, "А"), (135, "Б"), (210, "В")): s.circ(x, 80, 16, Y).line(x - 9, 80, x + 9, 80, 3).line(x, 71, x, 89, 3).text(x, 40, n, 20, "middle", 700)
    s.arrow(290, 46, 350, 46).arrow(350, 46, 290, 46).text(272, 52, "А", 16, "end", 700); s.arrow(320, 66, 320, 74, 3).circ(320, 80, 5, K).text(272, 86, "Б", 16, "end", 700); s.arrow(320, 128, 320, 100).arrow(320, 116, 320, 144).text(272, 126, "В", 16, "end", 700); return s.svg()


def legs(r, leg, deck):
    B = r["boxes"]; d = next(b for b in B if b["code"] == deck); L = [b for b in B if b["code"] == leg]; s = S(380, 190); k = 340 / d["w"]; kz = 100 / d["d"]; x0, y0 = 20, 26; front = d["z"] + d["d"]
    s.rect(x0, y0, 340, 100); s.line(x0, y0 + 100, x0 + 340, y0 + 100, 7); s.text(x0, 18, "дно знизу, см від лівого торця", 13, "start", 500, G); xs = []
    for b in sorted(L, key=lambda q: q["x"]):
        c, z = b["x"] + b["w"] / 2 - d["x"], front - b["z"] - b["d"] / 2; s.circ(x0 + c * k, y0 + 100 - z * kz, 9, Y)
        if z < d["d"] / 2: xs.append(c)
    for i, c in enumerate(xs): s.text(min(max(x0 + c * k, 18), 356), y0 + 124 + (22 if i % 2 and len(xs) > 4 else 0), cm(c), 17, "middle", 700)
    s.text(x0, 186, "ПЕРЕД", 13, "start", 700); return s.svg(), sorted({round(front - b["z"] - b["d"] / 2) for b in L})


def back(r, codes):
    B = r["boxes"]; T = r["geometry"]["T"]; bs = [b for b in B if b["code"] in codes]; x0b = min(b["x"] for b in bs); w = sum(b["w"] for b in bs); h = bs[0]["h"]; k = min(330 / w, 380 / h); W, H = w * k, h * k; s = S(380, H + 56); x0, y0 = (380 - W) / 2, 12
    s.rect(x0, y0, W, H); lines = sorted(b["x"] + T / 2 - x0b for b in B if b["name"] == "Перегородка" and x0b < b["x"] < x0b + w); seams = [b["x"] - x0b for b in bs if b["x"] > x0b + 1]
    def dots(a, b, c, d):
        n = max(2, round(math.hypot(c - a, d - b) / k / 105)); [s.circ(a + (c - a) * i / n, b + (d - b) * i / n, 2, K, 0) for i in range(n + 1)]
    e = 5; dots(x0 + e, y0 + e, x0 + W - e, y0 + e); dots(x0 + e, y0 + H - e, x0 + W - e, y0 + H - e); dots(x0 + e, y0 + e, x0 + e, y0 + H - e); dots(x0 + W - e, y0 + e, x0 + W - e, y0 + H - e)
    for c in lines:
        q = [c * k] if not any(abs(c - z) < 2 for z in seams) else [c * k - 4, c * k + 4]; [dots(x0 + z, y0 + 14, x0 + z, y0 + H - 14) for z in q]; s.text(x0 + c * k, y0 + H + 24, cm(c), 17, "middle", 700)
    for z in seams: s.line(x0 + z * k, y0, x0 + z * k, y0 + H, 2)
    s.line(x0, y0, x0 + W, y0 + H, 1.2, "7 6").line(x0 + W, y0, x0, y0 + H, 1.2, "7 6"); s.text(190, y0 + H + 42, "см до середини перегородок", 13, "middle", 500, G); return s.svg(), math.hypot(w, h), bool(seams)


def diag(w, h):
    k = min(170 / w, 210 / h); s = S(380, h * k + 24); x0, y0 = 30, 10; X, Yb = x0 + w * k, y0 + h * k; s.rect(x0, y0, w * k, h * k, "#fff", 3).line(x0, y0, X, Yb, 2, "7 6").line(X, y0, x0, Yb, 2, "7 6"); s.text(230, 74, cm(math.hypot(w, h)), 40, "start", 800); s.text(230, 98, "см, обидві діагоналі", 14); s.text(230, 118, "різниця до 0,2 см", 14); return s.svg()


def lift():
    s = S(380, 190); s.line(6, 172, 374, 172, 3).line(6, 8, 374, 8, 3)
    def man(x, up):
        s.circ(x, 96, 9, K, 0); s.path(f"M{x} 106v34M{x} 140l-9 32M{x} 140l9 32M{x} 114l{up[0]} {up[1]}", sw=5)
    s.rect(20, 142, 150, 30, Y); man(196, (-26, 26)); s.path("M60 126C60 70 110 40 210 40", sw=3); s.arrow(196, 40, 224, 40); s.rect(262, 24, 40, 148, Y); man(232, (26, -6)); man(334, (-28, -6)); return s.svg()


def bracket():
    s = S(380, 210); s.rect(10, 10, 60, 190, "#ececec"); s.text(40, 32, "стіна", 14, "middle"); s.rect(82, 120, 270, 34); s.text(300, 143, "дах", 14, "middle"); s.path("M72 36h11v73h110v11H72z", Y); s.rect(22, 58, 50, 12, "#fff"); s.screw(86, 64, 34, 1.7, 180); s.line(130, 106, 130, 142, 6).line(168, 106, 168, 142, 6); s.text(98, 60, "дюбель 6×40", 16, "start", 700); s.text(98, 80, "Ø6, глибина 5 см", 14); s.text(210, 112, "2 шурупи 4×16", 14); return s.svg()


def plinth(r):
    PL = r["geometry"]["PL"]; pb = next(b for b in r["boxes"] if b["name"] == "Цоколь"); rec = -(pb["z"] + pb["d"]); k = 1.5; s = S(380, 220); y0 = 176; x0 = 90; s.line(8, y0, 372, y0, 3); s.rect(x0, y0 - PL * k - 27, 260, 27); s.text(x0 + 200, y0 - PL * k - 8, "дно", 14); s.rect(x0 + rec * k, y0 - PL * k, 27, PL * k - 2, Y); s.rect(x0 + rec * k + 36, y0 - PL * k, 26, PL * k); s.rect(x0 + rec * k + 27, y0 - 70, 12, 20)
    if r["doors"]: s.rect(x0 - 30, 6, 26, y0 - r["doors"][0]["y"] * k - 6); s.text(x0 - 36, 90, "фасад", 14, "end")
    s.dimh(x0, x0 + rec * k, y0 + 18, cm(rec), 17, True); s.dimv(x0 + 180, y0 - PL * k, y0, cm(PL), 18); return s.svg()


def toppan(r):
    F = r["geometry"]["F"]; fr = next(b for b in r["boxes"] if b["name"] == "Фальшпанель"); ins = fr["z"] < 0; s = S(380, 200); s.rect(8, 8, 364, 14, "#ececec"); s.text(330, 40, "стеля", 14, "middle"); x0 = 130; s.rect(x0, 160, 220, 27); s.text(300, 179, "дах", 14); xf = x0 if ins else x0 - 30; s.rect(xf, 26, 27, 132, Y); s.path(f"M{xf+27} 96h9v54h52v10H{xf+27}z", "#fff"); s.dimv(xf - 14, 26, 158, cm(F), 18, True); return s.svg()


def tie():
    s = S(380, 170); x0 = 120; s.rect(x0, 14, 66, 140).rect(x0 + 66, 14, 66, 140, Y); s.rect(x0, 76, 132, 16); s.rect(x0 - 9, 68, 9, 32).rect(x0, 78, 90, 12).rect(x0 + 72, 80, 60, 8).rect(x0 + 132, 68, 9, 32); s.text(x0 - 18, 60, "гільза", 14, "end"); s.text(x0 + 148, 60, "гвинт", 14); s.dimh(x0, x0 + 132, 132, "3,6", 17); return s.svg()


def railhold(r, k):
    g = r["geometry"]; sec = r["sections"][k]; y = sec["rails"][0] + 12.5; sh = min((q["y"] for q in sec["shelves"] if q["y"] > y), default=g["IZ"] + g["Hi"]); s = S(380, 170); s.rect(20, 8, 30, 154).rect(50, 8, 290, 26); s.rect(50, 84, 14, 64, Y); s.rect(58, 104, 282, 24); s.circ(57, 92, 3, K).circ(57, 140, 3, K); s.dimv(200, 34, 116, cm(sh - y), 20); return s.svg()


def drawers(r, k):
    g = r["geometry"]; sec = r["sections"][k]; T = g["T"]; B = r["boxes"]; f = next(b for b in B if b["code"] == f"С{k+1}-Ш1-Ф"); sd = next(b for b in B if b["code"] == f"С{k+1}-Ш1-Б"); up = sd["y"] - f["y"]; bw = sec["box_width"]; inner = g["S"] - 2 * T; nom = sec["nominal"]
    s = S(380, 280); q = 290 / inner; x0, y0 = 26, 236; s.rect(x0 - 14, 20, 14, y0 - 10).rect(x0 + 290, 20, 14, y0 - 10); fx = x0 + (inner - f["w"]) / 2 * q; s.rect(fx, y0 - f["h"] * q, f["w"] * q, f["h"] * q, Y); bx = x0 + 12.5 * q; s.rect(bx, y0 - (up + 200) * q, bw * q, 200 * q, "none", 2, K, "7 5"); s.dimh(bx, bx + bw * q, y0 - (up + 80) * q, f"короб {cm(bw)}", 17); s.dimv(x0 + 316, y0 - up * q, y0, cm(up), 17); s.text(190, 264, f"фасад {cm(f['w'])} × {cm(f['h'])}", 16, "middle", 700)
    t = S(380, 220); q = 170 / max(nom, bw); w, h, e = bw * q, nom * q, 18 * q * 1.6; x, y = 50, 16; t.rect(x, y, e, h, Y).rect(x + w - e, y, e, h, Y).rect(x + e, y, w - 2 * e, e).rect(x + e, y + h - e, w - 2 * e, e)
    for yy in (y + e / 2, y + h - e / 2): t.arrow(x - 40, yy, x - 4, yy).arrow(x + w + 40, yy, x + w + 4, yy)
    t.text(x + e + 6, y + h / 2 + 5, "-ПЗ між -Б", 14); t.text(270, 60, "у кут", 14); t.text(270, 88, "4 і 16", 24, "start", 800); t.text(270, 108, "см від низу", 14); t.dimh(x, x + w, y + h + 16, cm(bw), 16, True); return s.svg(), t.svg()


def cutmap(l, cuts):
    """Деталь з вирізами: вертикальна — низ унизу, коротка сторона вбік; довга горизонтальна — лежачи."""
    lay = l["code"].startswith(("ЦК", "С")); W, H = (l["L"], l["W"]) if lay else (l["W"], l["L"]); k = min(300 / W, 420 / H); k = max(k, .02); w, h = W * k, H * k; s = S(380, h + 70); x0, y0 = 55, 20
    s.rect(x0, y0, w, h)
    for i, z in enumerate(cuts):
        v = l["W"] - z["w"] if z["v"] is None else z["v"]; a, b, ww, hh = (z["u"], v, z["h"], z["w"]) if lay else (v, z["u"], z["w"], z["h"])
        if l["code"].startswith("С"): b = H - b - hh
        X, Yt = x0 + a * k, y0 + h - (b + hh) * k; dw, dh = max(ww * k, 5), max(hh * k, 5)
        s.circ(X + dw / 2, Yt + dh / 2, max(dw / 2, 4), Y) if z["type"] == "hole" else s.rect(X, Yt, dw, dh, Y)
        t = f"{cm(a)} / {cm(b)}"; right = X + dw + 100 < 380; s.text(X + dw + 6 if right else X - 6, Yt + dh / 2 + 5, t, 13, "start" if right else "end", 700)
    s.text(x0, y0 + h + 24, "від лівого краю / від низу", 13); return s.svg()


def over_sec(r):
    """Розріз накладних дверей: дах, царга, напрямні, дно, цоколь і дві площини дверей."""
    k = r["overlay"]; g = r["geometry"]; B = r["boxes"]; T = g["T"]; gl = k["system"] == "glatt"; q = 1.25; s = S(380, 470); zf = lambda z: 118 - z * q; dr = next(b for b in B if b["code"] == "ДХ"); dn = next(b for b in B if b["code"] == "ДН"); pc = next(b for b in B if b["name"] == "Цоколь")
    yt, yb = 118, 330  # верх даху і низ дна
    f = lambda z0, d, y, h, c="#fff", sw=2: s.rect(zf(z0 + d), y, d * q, h, c, sw); cut = 150
    s.line(6, 12, 374, 12, 3); s.text(345, 32, "стеля", 14, "middle"); s.line(6, 442, 374, 442, 3)
    rf, rb = -k["rf"], -k["rb"]; s.rect(zf(rf), yt, 372 - zf(rf), T * q).rect(zf(rb), yb - T * q, 372 - zf(rb), T * q); s.text(330, yt + 16, "дах", 14, "middle"); s.text(330, yb - 7, "дно", 14, "middle")
    if gl:
        ca = next(b for b in B if b["code"] == "ЦВ"); f(ca["z"], T, yt - k["rise"] * q, k["rise"] * q); f(rf - 70.5, 70.5, yt - 8, 8, "#ececec"); s.text(zf(ca["z"]) + 6, yt - 40, "ЦВ", 15, "start", 700)
    else: s.path(f"M{zf(rf)+58:.1f} {yt-3}H{zf(0)+2:.1f}V{yt+42}", sw=5)
    f(rb - (50 if gl else 46), 50 if gl else 46, yb, 14, "#ececec"); f(pc["z"], T, yb, 110)
    for d, c in ((next(d for d in k["doors"] if not d["front"]), "#fff"), (next(d for d in k["doors"] if d["front"]), Y)):
        x = zf(d["z"] + T); top = yt - k["door_up"] * q; s.path(f"M{x:.1f} {top:.1f}h{T*q:.1f}V{cut+58}l-{T*q:.1f} 8z", c).path(f"M{x:.1f} {yb+30*q:.1f}h{T*q:.1f}V{cut+82}l-{T*q:.1f} 8z", c)
    s.dimv(218 if gl else 250, 12, yt, cm(k["ceiling_gap"]), 18); s.dimv(260, yb, yb + 30 * q, "3", 18)
    if k["door_up"]: s.dimv(22, yt - k["door_up"] * q, yt, cm(k["door_up"]), 16)
    s.line(zf(k["doors"][0]["z"]) , yb + 30 * q, 268, yb + 30 * q, 1, "4 4"); s.dimh(zf(pc["z"] + T), zf(rb), 420, cm(k and rb - pc["z"] - T), 15); s.text(60, 462, "двері", 14, "middle"); return s.svg()


def over_plan(r):
    k = r["overlay"]; g = r["geometry"]; q = 340 / g["W"]; x0 = 20; s = S(380, 206); kz = .32; T = g["T"]
    yf = 60; s.rect(x0, yf - 44, 340, 44, "#fff", 1.5); xs = [m for m in range(1, g["n"])]
    for i in xs: x = x0 + (T + i * (g["S"] + T) - T / 2) * q; s.line(x, yf - 44, x, yf, 2)
    for sd, x in (("left", x0), ("right", x0 + 340 - 5)): s.rect(x, yf - 44, 5, 44 + (22 if k["big"] == sd else 0), K)
    for d in k["doors"]: y = yf + (28 if d["front"] else 4); s.rect(x0 + d["x"] * q, y, d["w"] * q, 20, Y if d["front"] else "#fff"); s.text(x0 + (d["x"] + d["w"] / 2) * q, y + 16, cm(d["w"]), 15, "middle", 700)
    for i, (a, b) in enumerate(k["windows"]): s.dimh(x0 + a * q, x0 + b * q, 138 + 34 * (i % 2 if len(k["windows"]) > 2 else 0), cm(b - a), 17, True)
    return s.svg()


def kupe_sec(r):
    z = r["sliding"]["zone"]; X = r["sliding"].get("X"); s = S(380, 240); q = 1.7; x0 = 40; s.rect(x0, 8, 330, 24).rect(x0, 176, 330, 24); s.rect(x0, 32, 75 * q, 20, "#ececec"); s.rect(x0 + (X or 10) * q, 170, 66 * q, 6, "#ececec")
    for i, d in enumerate((14, 52)): s.rect(x0 + d * q, 44, 20 * q, 125, Y if i == 0 else "#fff")
    s.rect(x0 + z * q, 32, 330 - z * q, 144, "#fff", 1.5, G, "6 5"); s.text(x0 + z * q + 14, 108, "полиці", 15); s.dimh(x0, x0 + z * q, 218, cm(z), 18, True)
    if X: s.text(x0 - 6, 166, f"↓{cm(X)}", 14, "end", 700)
    return s.svg()


def kupe_plan(z):
    s = S(380, 128); q = 340 / z["W0"]; x0 = 20
    s.rect(x0 - 12, 8, 12, 78).rect(x0 + 340, 8, 12, 78)
    for d in z["doors"]: x = x0 + (d["x"] - z["x0"]) * q; y = 54 if not d["track"] else 20; s.rect(x, y, d["w"] * q, 22, Y if not d["track"] else "#fff"); s.text(x + d["w"] * q / 2, y + 17, cm(d["w"]), 16, "middle", 700)
    s.dimh(x0, x0 + 340, 100, cm(z["W0"]), 17, True); return s.svg()


def hang4():
    out = []
    for i, t in enumerate(("Нахиліть, верх — у паз.", "Підніміть до упору, ролик притисніть.", "Опустіть на рейку.", "Вирівняйте гвинтом, шестигранник 4 мм.")):
        s = S(180, 170); s.rect(40, 8, 100, 14).rect(56, 22, 60, 12, "#ececec").rect(40, 150, 100, 14).rect(84, 143, 10, 7, "#ececec"); dx, dy = (30, 0) if i == 0 else (0, -6 if i == 1 else 0); s.poly([(82, 30 + dy), (96, 30 + dy), (96 - dx, 138 + dy), (82 - dx, 138 + dy)], Y); s.circ(89 - dx, 139 + dy, 7)
        if i == 0: s.arrow(20, 74, 74, 42)
        if i == 1: s.arrow(126, 118, 126, 70)
        if i == 2: s.arrow(126, 70, 126, 118)
        if i == 3: s.arrow(20, 116, 76, 134); s.line(140, 34, 140, 150, 3)
        out.append((s.svg(), t))
    return '<div class="four">' + "".join(f"<div>{a}<p>{b}</p></div>" for a, b in out) + "</div>"


def heights(r, k):
    g = r["geometry"]; T = g["T"]; H = g["PL"] + g["H"]; q = 400 / H; s = S(185, 446); y0 = 424; Yy = lambda m: y0 - m * q; x, w = 4, 78; sec = r["sections"][k]; s.line(0, y0, 185, y0, 3); s.rect(x, Yy(H), w, g["H"] * q, "#fff", 2.5); it = []
    for q_ in sec["shelves"]: s.rect(x, Yy(q_["y"] + T), w, max(4, T * q), Y if q_["fixed"] else "#fff", 1.5)
    for b in r["boxes"]:
        if b["name"] == "Полиця" and b["code"].startswith(f"С{k+1}-"): it.append((b["y"], b["code"].split("-")[1]))
    for v in sec["rails"]: s.line(x, Yy(v + 12.5), x + w, Yy(v + 12.5), 5); it.append((v + 12.5, "штанга"))
    for j, v in enumerate(sec["drawers"]): s.rect(x + 5, Yy(v + 330), w - 10, 330 * q); it.append((v, f"Ш{j+1}"))
    if sec.get("iron"): v = sec["iron"]; s.rect(x + 5, Yy(v["y"] + v["h"]), w - 10, v["h"] * q); it.append((v["y"], "дошка"))
    last = 1e9
    for m, t in sorted(it): y = min(Yy(m) + 6, last - 19); last = y; s.line(x + w, Yy(m), x + w + 9, y - 6, 1.2); s.text(x + w + 12, y, cm(m), 16, "start", 700); s.text(x + w + 58, y, t, 12)
    return s.svg()
