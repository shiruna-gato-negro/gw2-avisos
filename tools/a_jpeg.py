"""Pasa los PNG de las slides a JPEG (Instagram solo acepta JPEG).

Uso: python tools/a_jpeg.py ig-out
Convierte cada slide-N.png de la carpeta en slide-N.jpg (calidad 92, sin canal alfa)
y verifica la medida: 1080x1350 (post 4:5) o 1080x1920 (historia 9:16). Si
meta.json dice otra medida, o la slide no coincide, falla.
"""
import json
import sys
from pathlib import Path

from PIL import Image

MEDIDAS = {(1080, 1350), (1080, 1920)}


def esperada(carpeta):
    meta = Path(carpeta) / "meta.json"
    if meta.exists():
        datos = json.loads(meta.read_text(encoding="utf-8"))
        if "ancho" in datos and "alto" in datos:
            return (int(datos["ancho"]), int(datos["alto"]))
    return None


def main(carpeta):
    pngs = sorted(Path(carpeta).glob("slide-*.png"))
    if not pngs:
        print(f"::error::No hay slide-*.png en {carpeta}")
        return 1
    medida = esperada(carpeta)
    for png in pngs:
        im = Image.open(png)
        if im.size not in MEDIDAS or (medida and im.size != medida):
            print(f"::error::{png.name} mide {im.size}, esperaba {medida or sorted(MEDIDAS)}")
            return 1
        jpg = png.with_suffix(".jpg")
        im.convert("RGB").save(jpg, "JPEG", quality=92, optimize=True, progressive=True)
        print(f"{jpg.name}: {jpg.stat().st_size // 1024} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "ig-out"))
