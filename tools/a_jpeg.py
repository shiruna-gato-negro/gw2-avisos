"""Pasa los PNG de las slides a JPEG (Instagram solo acepta JPEG).

Uso: python tools/a_jpeg.py ig-out
Convierte cada slide-N.png de la carpeta en slide-N.jpg (calidad 92, sin canal alfa)
y verifica que sea 1080x1350 (4:5). Si una slide tiene otra medida, falla.
"""
import sys
from pathlib import Path

from PIL import Image

ANCHO, ALTO = 1080, 1350


def main(carpeta):
    pngs = sorted(Path(carpeta).glob("slide-*.png"))
    if not pngs:
        print(f"::error::No hay slide-*.png en {carpeta}")
        return 1
    for png in pngs:
        im = Image.open(png)
        if im.size != (ANCHO, ALTO):
            print(f"::error::{png.name} mide {im.size}, esperaba {(ANCHO, ALTO)}")
            return 1
        jpg = png.with_suffix(".jpg")
        im.convert("RGB").save(jpg, "JPEG", quality=92, optimize=True, progressive=True)
        print(f"{jpg.name}: {jpg.stat().st_size // 1024} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "ig-out"))
