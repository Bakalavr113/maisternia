"""Перетворення «мм» у «см» у тексті кроків."""
import re
from lineart import cm


def to_cm(t):
    """«1906 мм від дна» → «190,6 см»; діаметри, перерізи кріплення й дрібні розміри (< 30 мм) лишаються в мм."""
    num = r"(?<![Ø×x\d,.–-])(\d+(?:,\d+)?)(?:–(\d+(?:,\d+)?))? мм(?!²)"
    def f(m):
        a = float(m[1].replace(",", ".")); b = m[2] and float(m[2].replace(",", "."))
        if (b or a) < 30: return m[0]
        return (cm(a) + ("–" + cm(b) if b else "")) + " см"
    t = re.sub(r"(\d+(?:,\d+)?)×(\d+(?:,\d+)?) мм", lambda m: f"{cm(float(m[1].replace(',', '.')))}×{cm(float(m[2].replace(',', '.')))} см" if float(m[1].replace(",", ".")) > 100 else m[0], t)
    # списки «158, 1120, 2252 мм»
    t = re.sub(r"(?<![\w,])((?:\d+, )+)(\d+) мм", lambda m: ", ".join(cm(float(x)) for x in (m[1] + m[2]).split(", ")) + " см", t)
    return re.sub(num, f, t)
