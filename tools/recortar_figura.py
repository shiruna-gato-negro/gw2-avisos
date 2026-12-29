"""Quita el fondo negro de la figura de Shiruvana en el póster (v16f).

Las figuras de PabloSnchz/shiruvana/assets/shiruvana son WebP sin canal alfa
(fondo negro). Pablo quiere las figuras siempre sin fondo: este script baja la
figura que usa el HTML del póster, borra el negro que toca los bordes (relleno
por inundación, así no se come la ropa negra), suaviza el borde, recorta al
contorno y apunta el <img class="shiru"> al PNG local.

Uso: python3 tools/recortar_figura.py semana.html
Si algo falla deja el HTML como estaba (mejor figura con fondo que sin póster).
"""
import re
import sys
import urllib.request
from collections import deque
from pathlib import Path

from PIL import Image, ImageFilter

UMBRAL = 24  # máximo de R, G y B para considerar «fondo negro»


def recortar(src, dst, umbral=UMBRAL):
    im = Image.open(src).convert("RGBA")
    w, h = im.size
    px = im.load()
    fondo = bytearray(w * h)

    def oscuro(x, y):
        r, g, b, _ = px[x, y]
        return max(r, g, b) <= umbral

    cola = deque()
    for x in range(w):
        for y in (0, h - 1):
            if oscuro(x, y):
                cola.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if oscuro(x, y):
                cola.append((x, y))
    while cola:
        x, y = cola.popleft()
        i = y * w + x
        if fondo[i]:
            continue
        fondo[i] = 1
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not fondo[ny * w + nx] and oscuro(nx, ny):
                cola.append((nx, ny))

    alfa = Image.frombytes("L", (w, h), bytes(0 if f else 255 for f in fondo))
    alfa = alfa.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1))
    im.putalpha(alfa)
    caja = alfa.getbbox()
    im.crop(caja).save(dst)
    return sum(fondo) / (w * h)


def main(html_path):
    html_file = Path(html_path)
    html = html_file.read_text(encoding="utf-8")
    m = re.search(r'<img class="shiru" src="([^"]+)"', html)
    if not m:
        print("No hay figura .shiru en el HTML: nada que recortar.")
        return 0
    url = m.group(1)
    destino = html_file.parent / "figura.png"
    try:
        origen = html_file.parent / "figura-original.webp"
        origen.write_bytes(urllib.request.urlopen(url, timeout=30).read())
        quitado = recortar(origen, destino)
    except Exception as error:  # noqa: BLE001 — el póster sale igual
        print(f"::warning::No pude recortar la figura ({error}); queda con fondo.")
        return 0
    html_file.write_text(html.replace(url, "figura.png"), encoding="utf-8")
    print(f"Figura sin fondo: {destino} ({quitado * 100:.1f}% de fondo quitado)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "semana.html"))
