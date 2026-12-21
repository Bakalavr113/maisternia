#!/usr/bin/env python3
"""Креслення присадки по деталях у PDF з результату рушія.
Використання: python3 render_drill.py проєкт.result.json вихід.pdf"""
import sys, json, textwrap
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle, Circle
from matplotlib.backends.backend_pdf import PdfPages

STYLE = {
    "c7":  dict(r=3.5, fc="#d62728", label="Ø7 наскрізь — конфірмат"),
    "e5":  dict(r=2.5, fc="#1f77b4", label="Ø5×50 у торець — конфірмат"),
    "plate":  dict(r=2.5, fc="#2ca02c", label="Ø5×13 — планка петлі (2 отв.)"),
    "pin":    dict(r=2.5, fc="#9467bd", label="Ø5×12 — полицетримач"),
    "rail":   dict(r=2.5, fc="#8c564b", label="Тримач штанги (2 шурупи)"),
    "cup":    dict(r=17.5, fc="none", label="Ø35×13 — чашка петлі"),
    "push":   dict(r=6, fc="#ff7f0e", label="Push-to-open (за шаблоном)"),
    "tie":    dict(r=2.5, fc="#e377c2", label="Ø5 наскрізь — стяжка корпусів"),
    "slide":  dict(r=2, fc="#17becf", label="Напрямна шухляди (за шаблоном)"),
}

def hinge_plates(zs, side_y=37):
    out = []
    for z in zs:
        out += [("plate", side_y, z - 16), ("plate", side_y, z + 16)]
    return out

def through(zs, ys):
    return [("conf7", y, z) for z in zs for y in ys]

def draw(pdf, title, w, h, holes, notes, xlab="y — від переднього краю", ylab="z — від низу",
         outlines=(), edge_marks=(), flip=False):
    fig = plt.figure(figsize=(11.7, 8.3))
    tall = h > w
    ax = fig.add_axes([0.04, 0.06, 0.42 if tall else 0.6, 0.84])
    ax.add_patch(Rectangle((0, 0), w, h, fc="#efe6d8", ec="black", lw=1.2))
    for (x0, y0, ww, hh, txt) in outlines:
        ax.add_patch(Rectangle((x0, y0), ww, hh, fc="none", ec="0.4", lw=0.8, ls="--"))
        ax.text(x0 + ww/2, y0 + hh/2, txt, ha="center", va="center", fontsize=8, color="0.35")
    used = set()
    scale = max(w, h) / 600
    for k, x, y in holes:
        s = STYLE[k]
        r = s["r"] if k == "cup" else max(s["r"], 1) * scale * 0.9
        ax.add_patch(Circle((x, y), r, fc=s["fc"], ec="black" if k != "cup" else "#2ca02c",
                            lw=0.8, ls="--" if k == "cup" else "-", zorder=3))
        used.add(k)
    for (x, y, txt) in edge_marks:
        ax.plot([x], [y], marker="s", color=STYLE["e5"]["fc"], ms=4, zorder=3)
        used.add("e5")
    ax.set_xlim(-0.08*w, 1.08*w); ax.set_ylim(-0.04*h, 1.04*h)
    ax.set_aspect("equal")
    if flip:
        ax.invert_xaxis()
    ax.set_xlabel(xlab, fontsize=8); ax.set_ylabel(ylab, fontsize=8)
    ax.tick_params(labelsize=7)
    fig.suptitle(title, fontsize=13, x=0.04, ha="left")
    tx = fig.add_axes([0.5 if tall else 0.66, 0.06, 0.48 if tall else 0.32, 0.84]); tx.axis("off")
    yy = 0.98
    tx.text(0, yy, f"Розмір: {w}×{h} мм" if not tall else f"Розмір: {h}×{w} мм", fontsize=10, weight="bold", va="top")
    yy -= 0.05
    for k in STYLE:
        if k in used:
            tx.add_patch(Circle((0.02, yy - 0.012), 0.008, fc=STYLE[k]["fc"] if STYLE[k]["fc"] != "none" else "white",
                                ec="black", transform=tx.transAxes))
            tx.text(0.05, yy, STYLE[k]["label"], fontsize=8.5, va="top")
            yy -= 0.035
    yy -= 0.02
    for n in notes:
        n = "\n".join(textwrap.fill(l, 92 if tall else 56) for l in n.split("\n"))
        tx.text(0, yy, n, fontsize=8.5, va="top", wrap=True)
        yy -= 0.032 * (1 + n.count("\n"))
    pdf.savefig(fig); plt.close(fig)


def main():
    r = json.load(open(sys.argv[1], encoding="utf-8"))
    with PdfPages(sys.argv[2]) as pdf:
        for p in r["drill"]:
            holes = [(h[0], h[2], h[1]) for h in p["holes"]]  # v по горизонталі, u по вертикалі
            edges = [(e[1], e[0], "") for e in p["edge_holes"]]
            kinds = {}
            for k, u, v in p["holes"]:
                kinds.setdefault(k, set()).add((round(u), round(v)))
            notes = []
            for k, pts in kinds.items():
                us = sorted({a for a, b in pts}); vs = sorted({b for a, b in pts})
                notes.append(f"{STYLE[k]['label']}: u = {', '.join(map(str, us[:14]))}{'…' if len(us) > 14 else ''}; v = {', '.join(map(str, vs))}.")
            if p["edge_holes"]:
                notes.append("Торці: Ø5×35 під конфірмат, v = " + ", ".join(str(round(e[1])) for e in p["edge_holes"][:6]) + ".")
            notes.append(f"Кількість: {p['qty']} шт. u — уздовж довжини, v — від переднього краю.")
            draw(pdf, f"{p['name']} — {round(p['L'])}×{round(p['W'])} мм", p["W"], p["L"], holes, notes,
                 xlab="v — від переднього краю", ylab="u — уздовж довжини", edge_marks=edges)
    print("ok")

if __name__ == "__main__":
    main()
