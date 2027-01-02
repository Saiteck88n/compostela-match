/**
 * Fotos de los pueblos del globo de la portada (public/pueblos). Vienen de
 * Wikimedia Commons, recortadas: la licencia obliga a citar autoría y enlace.
 */
export type FotoPueblo = {
  /** Como se llama en las etapas del Camino Francés. */
  pueblo: string;
  archivo: string;
  autoria: string;
  licencia: string;
  pagina: string;
};

const COMMONS = "https://commons.wikimedia.org/wiki/File:";

export const FOTOS_PUEBLOS: FotoPueblo[] = [
  ["Saint-Jean-Pied-de-Port", "saint-jean", "Hayden Soloviev", "BY 4.0", "Saint-Jean-Pied-de-Port.jpg"],
  ["Roncesvalles", "roncesvalles", "Hayden Soloviev", "BY 4.0", "Colegiata_de_Santa_Mar%C3%ADa_de_Roncesvalles_(Collegiate_Church_of_Roncesvalles),_Navarre,_Spain.jpg"],
  ["Pamplona", "pamplona", "Fernando", "BY-SA 4.0", "Pamplona_2022_-_west_facade_front.jpg"],
  ["Puente la Reina", "puente-la-reina", "José Luis Filpo Cabana", "BY 3.0", "Puente_la_Reina._Puente.jpg"],
  ["Logroño", "logrono", "Krzysztof Golik", "BY-SA 4.0", "Puente_de_Piedra_in_Logrono_(5).jpg"],
  ["Burgos", "burgos", "Fernando", "BY-SA 4.0", "FP_Burgos_Cathedral_2026_-_West_Fa%C3%A7ade.jpg"],
  ["Castrojeriz", "castrojeriz", "Gerd Eichmann", "BY-SA 4.0", "Castrojeriz-04-2001-gje.jpg"],
  ["León", "leon", "David Jiménez Llanes", "BY-SA 3.0", "Catedral_G%C3%B3tica_de_Le%C3%B3n.jpg"],
  ["Astorga", "astorga", "Fernando", "BY-SA 4.0", "Palacio_Episcopal_Astorga_2021_-_exterior.jpg"],
  ["Ponferrada", "ponferrada", "Fogar Mozárabe", "BY-SA 4.0", "Castillo_de_los_Templarios_de_Ponferrada.jpg"],
  ["Portomarín", "portomarin", "HombreDHojalata", "BY-SA 3.0", "S._Xo%C3%A1n_de_Portomar%C3%ADn.JPG"],
  ["Santiago de Compostela", "santiago", "Fernando", "BY-SA 4.0", "Santiago_cathedral_2021.jpg"],
].map(([pueblo, archivo, autoria, licencia, pagina]) => ({
  pueblo,
  archivo: `/pueblos/${archivo}.webp`,
  autoria,
  licencia,
  pagina: COMMONS + pagina,
}));

/** «BY-SA 4.0» → la página de esa licencia. */
export function urlLicencia(licencia: string): string {
  const [tipo, version] = licencia.toLowerCase().split(" ");
  return `https://creativecommons.org/licenses/${tipo}/${version}/`;
}
