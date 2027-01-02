/**
 * Habitantes de los finales de etapa del Camino Francés, para dibujar cada
 * pueblo a su tamaño. Consultado el 2-1-2027 en Wikidata (padrón de 2026 del
 * INE casi siempre, a nivel de municipio) y, en los lugares sin municipio
 * propio, la última cifra publicada del lugar: Zubiri (2025), Terradillos y San
 * Juan de Ortega (2024), O Pedrouzo (IGE, 2019), San Martín y Foncebadón (2017).
 * De O Cebreiro solo hay cifra de la parroquia (2019).
 */
export const HABITANTES_FRANCES: Record<string, number> = {
  "Roncesvalles": 28,
  "Zubiri": 491,
  "Pamplona": 211402,
  "Puente la Reina": 2998,
  "Estella": 14402,
  "Los Arcos": 1202,
  "Logroño": 152550,
  "Nájera": 8439,
  "Santo Domingo de la Calzada": 6612,
  "Belorado": 1840,
  "San Juan de Ortega": 24,
  "Burgos": 178733,
  "Hornillos del Camino": 50,
  "Castrojeriz": 785,
  "Frómista": 735,
  "Carrión de los Condes": 2026,
  "Terradillos de los Templarios": 56,
  "Bercianos del Real Camino": 167,
  "Mansilla de las Mulas": 1724,
  "León": 124662,
  "San Martín del Camino": 354,
  "Astorga": 10266,
  "Foncebadón": 18,
  "Ponferrada": 63527,
  "Villafranca del Bierzo": 2588,
  "O Cebreiro": 125,
  "Triacastela": 586,
  "Sarria": 13954,
  "Portomarín": 1245,
  "Palas de Rei": 3231,
  "Arzúa": 5993,
  "O Pedrouzo": 898,
  "Santiago de Compostela": 101694,
};
