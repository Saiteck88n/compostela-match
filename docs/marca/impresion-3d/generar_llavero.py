"""
Llavero de Yagora de dos caras para impresora 3D con AMS (amarillo y negro).

  * Cara de abajo (la que toca la cama): QR a HTTPS://YAGORA.APP/Q, negro
    sobre amarillo. Va en espejo en el modelo para que, al darle la vuelta,
    se lea bien.
  * Cara de arriba: el logo (los caminos amarillos sobre negro).

Genera llavero-negro.stl, llavero-amarillo.stl y dos imágenes de las caras.
Comprueba con un lector de QR que el código se lee antes de guardar nada.

Requisitos (fuera del proyecto): pip install numpy segno manifold3d zxing-cpp pillow
Uso: python generar_llavero.py [carpeta de salida]
"""

import math
import struct
import sys
from pathlib import Path

import numpy as np
import segno
import zxingcpp
from manifold3d import CrossSection, JoinType, Manifold
from PIL import Image, ImageChops, ImageDraw

URL = "HTTPS://YAGORA.APP/Q"
LADO = 40.0  # mm, placa cuadrada
RADIO = 6.0  # esquinas
GROSOR = 4.0
CAPA_COLOR = 0.6  # 3 capas de 0,2 mm en cada cara
MODULO = 1.4  # mm por cuadro del QR (boquilla de 0,4 mm: 3,5 líneas)
ANILLA = (0.0, 24.0)  # centro del agujero, en la pestaña de arriba
R_PESTANA, R_AGUJERO = 7.0, 2.6

# Logo: mismo dibujo que docs/marca/yagora-icono.svg (lienzo de 1024).
TRAZOS = [
    [(318, 296), (410, 386), (512, 498)],  # curva cuadrática
    [(512, 498), (506, 616), (512, 736)],
    [(512, 498), (600, 396), (690, 298)],
    [(552, 294), (700, 288), (708, 436)],  # flecha: dos rectas
]
ANCHO_TRAZO = 96


def placa() -> CrossSection:
    """Cuadrado redondeado con una pestaña para la anilla."""
    cuadrado = CrossSection.square([LADO - 2 * RADIO, LADO - 2 * RADIO], center=True).offset(RADIO, JoinType.Round, quality=64)
    pestana = CrossSection.batch_hull([
        CrossSection.circle(R_PESTANA, 64).translate(ANILLA),
        CrossSection.square([2 * R_PESTANA, 1.0], center=True).translate([0, LADO / 2 - 1]),
    ])
    agujero = CrossSection.circle(R_AGUJERO, 48).translate(ANILLA)
    return (cuadrado + pestana) - agujero


def cuadros_qr(espejo: bool) -> tuple[CrossSection, int]:
    qr = segno.make(URL, error="m", micro=False)
    matriz = [list(fila) for fila in qr.matrix]
    n = len(matriz)
    tam = n * MODULO
    cuadros = []
    for f, fila in enumerate(matriz):
        for c, v in enumerate(fila):
            if v:
                x = -tam / 2 + c * MODULO
                y = tam / 2 - (f + 1) * MODULO
                if espejo:
                    x = -x - MODULO
                # Un pelo más grandes para que los vecinos se fundan sin costuras.
                cuadros.append(CrossSection.square([MODULO + 0.002, MODULO + 0.002]).translate([x - 0.001, y - 0.001]))
    return _union(cuadros), qr.version


def _union(partes: list[CrossSection]) -> CrossSection:
    total = partes[0]
    for p in partes[1:]:
        total = total + p
    return total


def _punto(t, p0, p1, p2):
    return tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t ** 2 * c for a, b, c in zip(p0, p1, p2))


def logo() -> CrossSection:
    escala = LADO / 1024
    r = ANCHO_TRAZO / 2 * escala
    a_mm = lambda p: ((p[0] - 512) * escala, (512 - p[1]) * escala)
    partes = []
    for i, (p0, p1, p2) in enumerate(TRAZOS):
        puntos = [p0, p1, p2] if i == 3 else [_punto(k / 24, p0, p1, p2) for k in range(25)]
        puntos = [a_mm(p) for p in puntos]
        for a, b in zip(puntos, puntos[1:]):
            partes.append(CrossSection.batch_hull([CrossSection.circle(r, 32).translate(a), CrossSection.circle(r, 32).translate(b)]))
    return _union(partes)


def guardar_stl(m: Manifold, ruta: Path):
    malla = m.to_mesh()
    v = np.asarray(malla.vert_properties)[:, :3]
    caras = np.asarray(malla.tri_verts)
    with open(ruta, "wb") as f:
        f.write(b"Yagora".ljust(80, b" "))
        f.write(struct.pack("<I", len(caras)))
        for t in caras:
            a, b, c = v[t[0]], v[t[1]], v[t[2]]
            nrm = np.cross(b - a, c - a)
            nrm = nrm / (np.linalg.norm(nrm) or 1)
            f.write(struct.pack("<12fH", *nrm, *a, *b, *c, 0))


def dibujar(seccion: CrossSection, fondo, tinta, px_mm=20, espejo=False) -> Image.Image:
    """Imagen de una cara vista de frente (para comprobar el QR y enseñarla)."""
    total = placa()
    (x0, y0, x1, y1) = total.bounds()
    w, h = int((x1 - x0 + 4) * px_mm), int((y1 - y0 + 4) * px_mm)
    img = Image.new("RGB", (w, h), (255, 255, 255))
    def pinta(cs, color):
        # Regla par-impar: los huecos de un contorno (p. ej. cuadros claros
        # rodeados de oscuros) quedan sin pintar.
        mascara = Image.new("1", (w, h), 0)
        for poly in cs.to_polygons():
            capa = Image.new("1", (w, h), 0)
            pts = [(((-x if espejo else x) - (-x1 if espejo else x0) + 2) * px_mm, (y1 - y + 2) * px_mm) for x, y in poly]
            ImageDraw.Draw(capa).polygon(pts, fill=1)
            mascara = ImageChops.logical_xor(mascara, capa)
        img.paste(color, mask=mascara)
    pinta(total, fondo)
    pinta(seccion, tinta)
    return img


def main():
    salida = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    salida.mkdir(parents=True, exist_ok=True)
    base = placa()
    qr_espejo, version = cuadros_qr(espejo=True)
    trazos = logo()
    assert version == 1, f"El QR debería ser de 21 × 21 (versión 1) y es la {version}"
    assert (trazos - base).area() < 1e-6, "El logo se sale de la placa"

    # Comprobación: la cara del QR, vista desde fuera (se deshace el espejo), se lee.
    for px in (20, 6):  # nítida y a baja resolución, como una cámara lejos
        cara = dibujar(qr_espejo, (242, 194, 48), (28, 27, 25), px_mm=px, espejo=True)
        leidos = zxingcpp.read_barcodes(cara)
        assert leidos and leidos[0].text == URL, f"El QR no se lee a {px} px/mm: {leidos}"

    amarillo_abajo = base - qr_espejo
    amarillo = Manifold.extrude(amarillo_abajo, CAPA_COLOR) + Manifold.extrude(trazos, CAPA_COLOR).translate([0, 0, GROSOR - CAPA_COLOR])
    negro = Manifold.extrude(base, GROSOR) - amarillo
    assert negro.status() == amarillo.status()  # ambas mallas válidas
    guardar_stl(negro, salida / "llavero-negro.stl")
    guardar_stl(amarillo, salida / "llavero-amarillo.stl")
    dibujar(qr_espejo, (242, 194, 48), (28, 27, 25), espejo=True).save(salida / "cara-qr.png")
    dibujar(trazos, (28, 27, 25), (242, 194, 48)).save(salida / "cara-logo.png")
    vol = lambda m: m.volume() / 1000
    print(f"QR versión {version} ({21} × {21}), cuadro {MODULO} mm. Se lee: sí.")
    print(f"Negro {vol(negro):.2f} cm³ · amarillo {vol(amarillo):.2f} cm³ · tamaño {base.bounds()}")


if __name__ == "__main__":
    main()
