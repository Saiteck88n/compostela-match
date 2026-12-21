# Llavero de Yagora para impresora 3D (dos caras, amarillo y negro)

- **Una cara:** el logo, con los caminos amarillos sobre negro.
- **La otra:** un QR negro sobre amarillo que abre `https://yagora.app/Q`.
- **Tamaño:** 40 × 51 mm con la pestaña, y 4 mm de grosor.

| Archivo | Qué es |
|---|---|
| `llavero-negro.stl` | Cuerpo negro |
| `llavero-amarillo.stl` | Partes amarillas: la capa del QR (abajo) y el logo (arriba) |
| `cara-qr.png`, `cara-logo.png` | Cómo queda cada cara |
| `generar_llavero.py` | Script que crea todo lo anterior y comprueba que el QR se lee |

## Imprimir en Bambu Lab con AMS

1. En Bambu Studio, importa los **dos STL a la vez**. Cuando pregunte si quieres
   cargarlos como un solo objeto con varias piezas, di **Sí**.
2. Asigna el filamento negro a `llavero-negro` y el amarillo a `llavero-amarillo`.
3. **No gires la pieza.** El QR va abajo, en la cara que toca la cama. En el
   modelo está en espejo para que se lea bien al darle la vuelta.
4. Ajustes recomendados:
   - Altura de capa de 0,2 mm. Cada cara de color son 3 capas.
   - Usa la **placa lisa** (PEI liso o Cool Plate). Con la placa texturizada,
     la cara del QR sale rugosa y se lee peor.
   - Sin soportes y sin borde.
5. Imprime **uno de prueba** y escanéalo con la cámara de un iPhone y de un
   Android antes de hacer más.

## El QR

- **Contenido:** `HTTPS://YAGORA.APP/Q`, en mayúsculas para que el código sea
  el más pequeño posible.
- **Tamaño:** 21 × 21 cuadros (versión 1), con corrección de errores media.
  Cada cuadro mide 1,4 mm, unas 3,5 líneas de una boquilla de 0,4 mm.
- **Comprobación:** el script lee la cara del QR con un lector de códigos
  (zxing) a buena y a baja resolución. Además, se ha probado girado, borroso y
  en pequeño: 27 de 27 lecturas correctas.
- **Destino:** `yagora.app/Q` abre hoy la app. Cuando esté en las tiendas, se
  puede mandar allí sin reimprimir nada.

**El QR solo funciona mientras se renueve el dominio `yagora.app`.** Si
caducara, otra persona podría comprarlo y los llaveros llevarían a su web.

## Volver a generarlo

```bash
pip install numpy segno manifold3d zxing-cpp pillow
python generar_llavero.py .
```

Las medidas, el grosor y el tamaño del cuadro están al principio del script.
