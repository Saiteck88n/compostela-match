/**
 * Contenido de la guía del peregrino (qué llevar, qué visitar, consejos).
 * Generado desde docs/propuestas/contenido-guia.json: cada elemento lleva su
 * fuente. No editar a mano; regenerar desde el JSON.
 */
import type { Consejo, ElementoLlevar, LugarVisitar } from "./guia";

export const QUE_LLEVAR: ElementoLlevar[] = [
  {
    "id": "credencial",
    "nombre": "Credencial del peregrino",
    "categoria": "documentos",
    "imprescindible": true,
    "nota": "Da acceso a los albergues de peregrinos y recoge los sellos necesarios para pedir la Compostela.",
    "fuente": "https://oficinadelperegrino.com/peregrinacion/la-credencial/"
  },
  {
    "id": "dni-pasaporte",
    "nombre": "DNI o pasaporte",
    "categoria": "documentos",
    "imprescindible": true,
    "nota": "Documento de identidad en vigor.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento"
  },
  {
    "id": "tarjeta-sanitaria-europea",
    "nombre": "Tarjeta Sanitaria Europea (o tarjeta sanitaria)",
    "categoria": "documentos",
    "imprescindible": true,
    "nota": "Para residentes en la UE/EEE/Suiza: asistencia necesaria en estancias temporales. Se pide a la Seguridad Social.",
    "fuente": "https://administracion.gob.es/tu-espacio-europeo/derechos-obligaciones/ciudadanos/asistencia-sanitaria/estancia-tse"
  },
  {
    "id": "dinero-tarjeta",
    "nombre": "Dinero en efectivo y tarjeta",
    "categoria": "documentos",
    "imprescindible": true,
    "nota": "Algo de efectivo además de tarjeta de crédito o débito.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento"
  },
  {
    "id": "mochila",
    "nombre": "Mochila de 35-45 litros",
    "categoria": "mochila",
    "imprescindible": true,
    "nota": "Anatómica y de altura regulable. Para invierno, 50-60 litros.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/mochila"
  },
  {
    "id": "peso-mochila",
    "nombre": "Peso máximo: 10 % del peso corporal",
    "categoria": "mochila",
    "imprescindible": true,
    "nota": "Gronze recomienda no superar el 10 % de tu peso, con un máximo de 8 kg.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/mochila"
  },
  {
    "id": "bolsas-plastico",
    "nombre": "Bolsas de plástico",
    "categoria": "mochila",
    "imprescindible": false,
    "nota": "Para organizar la mochila y proteger cosas de la lluvia; mejor si no hacen ruido.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/material-adicional-botiquin"
  },
  {
    "id": "baston",
    "nombre": "Bastón o bordón",
    "categoria": "mochila",
    "imprescindible": false,
    "nota": "Opcional; Gronze prefiere el bordón de madera tradicional al telescópico.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento"
  },
  {
    "id": "zapatillas-senderismo",
    "nombre": "Zapatillas de senderismo de caña baja o media",
    "categoria": "calzado",
    "imprescindible": true,
    "nota": "Ligeras, transpirables y con buen agarre. Nunca estrenadas: úsalas semanas antes.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/calzado-botas-trekking-sandalias"
  },
  {
    "id": "calcetines",
    "nombre": "Calcetines sin costuras (2-3 pares)",
    "categoria": "calzado",
    "imprescindible": true,
    "nota": "Transpirables, con refuerzo en talón y puntera y sin arrugas.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/calzado-botas-trekking-sandalias"
  },
  {
    "id": "chanclas",
    "nombre": "Chanclas o crocs",
    "categoria": "calzado",
    "imprescindible": false,
    "nota": "De secado rápido, para la ducha y para descansar los pies al final de la etapa.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento"
  },
  {
    "id": "camisetas-tecnicas",
    "nombre": "Camisetas técnicas (1-2) y una de descanso",
    "categoria": "ropa",
    "imprescindible": true,
    "nota": "Mejor tejido técnico que algodón: pesa menos y transpira.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/ropa-lluvia-frio-calor"
  },
  {
    "id": "pantalones",
    "nombre": "Pantalón para caminar y otro para descansar",
    "categoria": "ropa",
    "imprescindible": true,
    "nota": "Dos prendas bastan.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento"
  },
  {
    "id": "ropa-interior",
    "nombre": "Ropa interior (2 mudas)",
    "categoria": "ropa",
    "imprescindible": true,
    "nota": "Se lava a diario.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento"
  },
  {
    "id": "ropa-interior-short",
    "nombre": "Ropa interior tipo short",
    "categoria": "ropa",
    "imprescindible": false,
    "nota": "Ayuda a evitar rozaduras en la entrepierna.",
    "fuente": "https://www.gronze.com/camino-de-santiago/problemas-fisicos"
  },
  {
    "id": "polar-ligero",
    "nombre": "Forro polar ligero",
    "categoria": "ropa",
    "imprescindible": true,
    "nota": "Para las horas frías de la mañana y la noche, también en verano.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/ropa-lluvia-frio-calor"
  },
  {
    "id": "impermeable",
    "nombre": "Poncho o chaqueta impermeable con cubremochilas",
    "categoria": "ropa",
    "imprescindible": true,
    "nota": "El poncho cubre también la mochila, aunque es incómodo con viento.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/ropa-lluvia-frio-calor"
  },
  {
    "id": "gorra",
    "nombre": "Gorra con visera o sombrero",
    "categoria": "ropa",
    "imprescindible": true,
    "nota": "Protección frente al sol y la insolación.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/ropa-lluvia-frio-calor"
  },
  {
    "id": "paraguas",
    "nombre": "Paraguas pequeño y ligero",
    "categoria": "ropa",
    "imprescindible": false,
    "nota": "Opcional, como complemento a la ropa de lluvia.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/ropa-lluvia-frio-calor"
  },
  {
    "id": "saco-dormir",
    "nombre": "Saco de dormir ultraligero",
    "categoria": "descanso",
    "imprescindible": true,
    "nota": "Imprescindible en albergues; en verano puede bastar un saco sábana.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento"
  },
  {
    "id": "funda-almohada",
    "nombre": "Funda de almohada",
    "categoria": "descanso",
    "imprescindible": false,
    "nota": "Por higiene en los albergues.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/material-adicional-botiquin"
  },
  {
    "id": "tapones-oidos",
    "nombre": "Tapones para los oídos",
    "categoria": "descanso",
    "imprescindible": false,
    "nota": "Opcionales; útiles en dormitorios compartidos.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/material-adicional-botiquin"
  },
  {
    "id": "linterna-frontal",
    "nombre": "Linterna frontal",
    "categoria": "descanso",
    "imprescindible": false,
    "nota": "Para moverte de noche por el albergue; el móvil puede sustituirla.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/material-adicional-botiquin"
  },
  {
    "id": "tiritas-apositos",
    "nombre": "Tiritas o apósitos",
    "categoria": "botiquin_pies",
    "imprescindible": true,
    "nota": "Ponlos en las zonas de roce antes de que salga la ampolla.",
    "fuente": "https://www.gronze.com/camino-de-santiago/problemas-fisicos"
  },
  {
    "id": "esparadrapo",
    "nombre": "Esparadrapo de tela ancho",
    "categoria": "botiquin_pies",
    "imprescindible": true,
    "nota": "Para fijar gasas y proteger zonas de roce.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/material-adicional-botiquin"
  },
  {
    "id": "gasas",
    "nombre": "Gasas",
    "categoria": "botiquin_pies",
    "imprescindible": true,
    "nota": "Para curar heridas y ampollas.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/material-adicional-botiquin"
  },
  {
    "id": "agujas-hipodermicas",
    "nombre": "Agujas hipodérmicas estériles",
    "categoria": "botiquin_pies",
    "imprescindible": true,
    "nota": "Para drenar ampollas sin arrancar la piel, que protege de infecciones.",
    "fuente": "https://www.gronze.com/camino-de-santiago/problemas-fisicos"
  },
  {
    "id": "desinfectante",
    "nombre": "Desinfectante o alcohol",
    "categoria": "botiquin_pies",
    "imprescindible": true,
    "nota": "Para desinfectar ampollas y heridas.",
    "fuente": "https://www.gronze.com/camino-de-santiago/problemas-fisicos"
  },
  {
    "id": "tijeras-pinzas",
    "nombre": "Tijeras pequeñas y pinzas",
    "categoria": "botiquin_pies",
    "imprescindible": true,
    "nota": "Forman parte del botiquín básico recomendado.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/material-adicional-botiquin"
  },
  {
    "id": "analgesicos",
    "nombre": "Analgésicos (aspirina o paracetamol)",
    "categoria": "botiquin_pies",
    "imprescindible": false,
    "nota": "Los albergues suelen tener botiquín completo; lleva solo lo básico.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/material-adicional-botiquin"
  },
  {
    "id": "vaselina",
    "nombre": "Vaselina o crema hidratante",
    "categoria": "botiquin_pies",
    "imprescindible": false,
    "nota": "Algunos peregrinos la aplican en pies y zonas de roce antes de caminar.",
    "fuente": "https://www.gronze.com/camino-de-santiago/problemas-fisicos"
  },
  {
    "id": "repelente",
    "nombre": "Repelente de insectos",
    "categoria": "botiquin_pies",
    "imprescindible": false,
    "nota": "Contra picaduras.",
    "fuente": "https://www.gronze.com/camino-de-santiago/problemas-fisicos"
  },
  {
    "id": "jabon-liquido",
    "nombre": "Jabón líquido multiuso",
    "categoria": "higiene",
    "imprescindible": true,
    "nota": "Sirve para el cuerpo, el pelo y la ropa.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento"
  },
  {
    "id": "toalla-microfibra",
    "nombre": "Toalla de microfibra",
    "categoria": "higiene",
    "imprescindible": true,
    "nota": "Ligera y de secado rápido (en invierno seca peor).",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/material-adicional-botiquin"
  },
  {
    "id": "papel-panuelos",
    "nombre": "Papel higiénico y pañuelos de papel",
    "categoria": "higiene",
    "imprescindible": true,
    "nota": "Básicos de higiene en ruta.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/material-adicional-botiquin"
  },
  {
    "id": "crema-solar",
    "nombre": "Crema solar",
    "categoria": "higiene",
    "imprescindible": true,
    "nota": "Con un factor adecuado a tu tipo de piel.",
    "fuente": "https://www.gronze.com/camino-de-santiago/problemas-fisicos"
  },
  {
    "id": "lavado-ropa",
    "nombre": "Detergente, pinzas de tender e imperdibles",
    "categoria": "higiene",
    "imprescindible": false,
    "nota": "Los imperdibles sirven para colgar ropa húmeda de la mochila.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/material-adicional-botiquin"
  },
  {
    "id": "movil",
    "nombre": "Teléfono móvil",
    "categoria": "tecnologia",
    "imprescindible": true,
    "nota": "Para emergencias (112) y también como linterna.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento"
  },
  {
    "id": "bateria-externa",
    "nombre": "Batería externa",
    "categoria": "tecnologia",
    "imprescindible": false,
    "nota": "Para no quedarte sin móvil en etapas largas.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/material-adicional-botiquin"
  },
  {
    "id": "reloj-despertador",
    "nombre": "Reloj con despertador",
    "categoria": "tecnologia",
    "imprescindible": false,
    "nota": "Para madrugar sin depender del móvil.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/material-adicional-botiquin"
  },
  {
    "id": "cantimplora",
    "nombre": "Cantimplora o botella rígida (1 litro o más)",
    "categoria": "agua_comida",
    "imprescindible": true,
    "nota": "Bebe con frecuencia aunque no tengas sed.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/material-adicional-botiquin"
  },
  {
    "id": "navaja",
    "nombre": "Navaja multiusos pequeña",
    "categoria": "agua_comida",
    "imprescindible": false,
    "nota": "Útil si no siempre comes en bares o restaurantes.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/material-adicional-botiquin"
  },
  {
    "id": "barritas",
    "nombre": "Barritas energéticas",
    "categoria": "agua_comida",
    "imprescindible": false,
    "nota": "Para reponer fuerzas entre pueblos.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento"
  },
  {
    "id": "bolsa-tela",
    "nombre": "Bolsa de tela",
    "categoria": "agua_comida",
    "imprescindible": false,
    "nota": "Accesorio útil y ligero.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento"
  },
  {
    "id": "saco-invierno",
    "nombre": "Saco de +10 °C o +5 °C",
    "categoria": "extras_invierno",
    "imprescindible": true,
    "nota": "Para épocas frías; mejor si no pasa de un kilo.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento"
  },
  {
    "id": "ropa-abrigo",
    "nombre": "Ropa de abrigo",
    "categoria": "extras_invierno",
    "imprescindible": true,
    "nota": "Capa de abrigo adicional además del polar.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/ropa-lluvia-frio-calor"
  },
  {
    "id": "gorro-guantes",
    "nombre": "Gorro, bufanda y guantes finos",
    "categoria": "extras_invierno",
    "imprescindible": true,
    "nota": "Según la época y la ruta.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/ropa-lluvia-frio-calor"
  },
  {
    "id": "mochila-invierno",
    "nombre": "Mochila más grande (50-60 litros)",
    "categoria": "extras_invierno",
    "imprescindible": false,
    "nota": "La ropa de invierno ocupa más.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/mochila"
  },
  {
    "id": "saco-sabana",
    "nombre": "Saco sábana",
    "categoria": "extras_verano",
    "imprescindible": true,
    "nota": "En verano puede sustituir al saco de dormir.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento"
  },
  {
    "id": "camiseta-verano",
    "nombre": "Camiseta técnica de verano",
    "categoria": "extras_verano",
    "imprescindible": true,
    "nota": "Ligera y transpirable, mejor que la de algodón.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/ropa-lluvia-frio-calor"
  },
  {
    "id": "sandalias",
    "nombre": "Sandalias de trekking",
    "categoria": "extras_verano",
    "imprescindible": false,
    "nota": "Solo en verano y para algunos peregrinos; dan problemas con lluvia.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/calzado-botas-trekking-sandalias"
  },
  {
    "id": "alforjas",
    "nombre": "Alforjas traseras",
    "categoria": "bici",
    "imprescindible": true,
    "nota": "Para llevar el equipaje en la bici.",
    "fuente": "https://www.pilgrim.es/camino-de-santiago-en-bici/"
  },
  {
    "id": "kit-antipinchazos",
    "nombre": "Cámara de repuesto y kit de parches",
    "categoria": "bici",
    "imprescindible": true,
    "nota": "Para reparar pinchazos en mitad de la etapa.",
    "fuente": "https://www.pilgrim.es/camino-de-santiago-en-bici/"
  },
  {
    "id": "herramientas-bici",
    "nombre": "Multiherramienta y desmontables",
    "categoria": "bici",
    "imprescindible": true,
    "nota": "Para ajustes y averías básicas.",
    "fuente": "https://www.pilgrim.es/camino-de-santiago-en-bici/"
  },
  {
    "id": "bomba",
    "nombre": "Bomba de aire",
    "categoria": "bici",
    "imprescindible": true,
    "nota": "Necesaria para reparar pinchazos.",
    "fuente": "https://www.pilgrim.es/camino-de-santiago-en-bici/"
  },
  {
    "id": "candado",
    "nombre": "Candado",
    "categoria": "bici",
    "imprescindible": true,
    "nota": "Para dejar la bici en paradas y alojamientos.",
    "fuente": "https://www.pilgrim.es/camino-de-santiago-en-bici/"
  },
  {
    "id": "bidon",
    "nombre": "Bidón de agua",
    "categoria": "bici",
    "imprescindible": true,
    "nota": "Hidratación a mano mientras pedaleas.",
    "fuente": "https://www.pilgrim.es/camino-de-santiago-en-bici/"
  },
  {
    "id": "casco",
    "nombre": "Casco homologado",
    "categoria": "bici",
    "imprescindible": true,
    "nota": "La DGT lo aconseja en todas las vías; es obligatorio en los casos que fija el reglamento.",
    "fuente": "https://www.dgt.es/muevete-con-seguridad/viaja-seguro/en-bicicleta"
  },
  {
    "id": "luces-bici",
    "nombre": "Luz blanca delantera y roja trasera con catadióptrico",
    "categoria": "bici",
    "imprescindible": true,
    "nota": "Alumbrado que la DGT indica para la bicicleta.",
    "fuente": "https://www.dgt.es/muevete-con-seguridad/viaja-seguro/en-bicicleta"
  },
  {
    "id": "prenda-reflectante",
    "nombre": "Prenda reflectante",
    "categoria": "bici",
    "imprescindible": true,
    "nota": "Obligatoria en vías interurbanas cuando lo es el alumbrado; la DGT la recomienda siempre.",
    "fuente": "https://www.dgt.es/muevete-con-seguridad/viaja-seguro/en-bicicleta"
  }
];

export const QUE_VISITAR: LugarVisitar[] = [
  {
    "id": "frances-colegiata-roncesvalles",
    "ruta": "frances",
    "nombre": "Real Colegiata de Santa María",
    "localidad": "Roncesvalles",
    "tipo": "monumento",
    "descripcion": "Conjunto gótico al pie de los Pirineos, histórico hospital de peregrinos y primera parada en España.",
    "lat": 43.00990641,
    "lon": -1.31939833,
    "fuente": "https://es.wikipedia.org/wiki/Real_Colegiata_de_Santa_Mar%C3%ADa_(Roncesvalles)"
  },
  {
    "id": "frances-catedral-pamplona",
    "ruta": "frances",
    "nombre": "Catedral de Santa María la Real",
    "localidad": "Pamplona",
    "tipo": "monumento",
    "descripcion": "Catedral gótica con un claustro muy valorado y fachada neoclásica, en el casco viejo.",
    "lat": 42.81972222,
    "lon": -1.64111111,
    "fuente": "https://es.wikipedia.org/wiki/Catedral_de_Pamplona_(Espa%C3%B1a)"
  },
  {
    "id": "frances-puente-puente-la-reina",
    "ruta": "frances",
    "nombre": "Puente románico de Puente la Reina",
    "localidad": "Puente la Reina",
    "tipo": "monumento",
    "descripcion": "Puente medieval sobre el río Arga levantado para los peregrinos; da nombre a la villa.",
    "lat": 42.671043,
    "lon": -1.81883,
    "fuente": "https://es.wikipedia.org/wiki/Puente_rom%C3%A1nico_de_Puente_la_Reina"
  },
  {
    "id": "frances-catedral-santo-domingo",
    "ruta": "frances",
    "nombre": "Catedral del Salvador",
    "localidad": "Santo Domingo de la Calzada",
    "tipo": "monumento",
    "descripcion": "Catedral ligada al santo constructor de calzadas; famosa por el gallinero de la leyenda del gallo y la gallina.",
    "lat": 42.44108333,
    "lon": -2.95352778,
    "fuente": "https://es.wikipedia.org/wiki/Catedral_del_Salvador_(Santo_Domingo_de_la_Calzada)"
  },
  {
    "id": "frances-catedral-burgos",
    "ruta": "frances",
    "nombre": "Catedral de Burgos",
    "localidad": "Burgos",
    "tipo": "monumento",
    "descripcion": "Gran catedral gótica, Patrimonio de la Humanidad, en pleno trazado del Camino.",
    "lat": 42.34080556,
    "lon": -3.70447222,
    "fuente": "https://es.wikipedia.org/wiki/Catedral_de_Burgos"
  },
  {
    "id": "frances-san-martin-fromista",
    "ruta": "frances",
    "nombre": "Iglesia de San Martín de Tours",
    "localidad": "Frómista",
    "tipo": "monumento",
    "descripcion": "Uno de los templos románicos más conocidos del Camino, de proporciones muy armónicas.",
    "lat": 42.266715,
    "lon": -4.406932,
    "fuente": "https://es.wikipedia.org/wiki/Iglesia_de_San_Mart%C3%ADn_de_Tours_(Fr%C3%B3mista)"
  },
  {
    "id": "frances-catedral-leon",
    "ruta": "frances",
    "nombre": "Catedral de León",
    "localidad": "León",
    "tipo": "monumento",
    "descripcion": "Gótica, célebre por su enorme superficie de vidrieras medievales.",
    "lat": 42.59944444,
    "lon": -5.56666667,
    "fuente": "https://es.wikipedia.org/wiki/Catedral_de_Le%C3%B3n"
  },
  {
    "id": "frances-palacio-episcopal-astorga",
    "ruta": "frances",
    "nombre": "Palacio Episcopal de Astorga",
    "localidad": "Astorga",
    "tipo": "monumento",
    "descripcion": "Edificio neogótico de Gaudí junto a la catedral; hoy alberga el Museo de los Caminos.",
    "lat": 42.4578,
    "lon": -6.056,
    "fuente": "https://es.wikipedia.org/wiki/Palacio_Episcopal_de_Astorga"
  },
  {
    "id": "frances-cruz-de-ferro",
    "ruta": "frances",
    "nombre": "Cruz de Ferro",
    "localidad": "Montes de León",
    "tipo": "mirador",
    "descripcion": "Cruz sobre un mástil en lo alto de los Montes de León donde los peregrinos dejan una piedra.",
    "lat": 42.489,
    "lon": -6.36166667,
    "fuente": "https://es.wikipedia.org/wiki/Cruz_de_Hierro_(Le%C3%B3n)",
    "tramo": {
      "from": "Foncebadón",
      "to": "Ponferrada"
    }
  },
  {
    "id": "frances-castillo-ponferrada",
    "ruta": "frances",
    "nombre": "Castillo de Ponferrada",
    "localidad": "Ponferrada",
    "tipo": "monumento",
    "descripcion": "Fortaleza medieval de gran tamaño junto al río Sil, vinculada a la Orden del Temple.",
    "lat": 42.54416667,
    "lon": -6.59361111,
    "fuente": "https://es.wikipedia.org/wiki/Castillo_de_Ponferrada"
  },
  {
    "id": "frances-o-cebreiro",
    "ruta": "frances",
    "nombre": "Aldea de O Cebreiro",
    "localidad": "O Cebreiro",
    "tipo": "pueblo",
    "descripcion": "Aldea de montaña a la entrada de Galicia, con pallozas de piedra y una iglesia prerrománica.",
    "lat": 42.70804712,
    "lon": -7.04367399,
    "fuente": "https://es.wikipedia.org/wiki/Cebrero"
  },
  {
    "id": "frances-catedral-santiago",
    "ruta": "frances",
    "nombre": "Catedral de Santiago de Compostela",
    "localidad": "Santiago de Compostela",
    "tipo": "monumento",
    "descripcion": "Meta del Camino: templo románico que guarda el sepulcro atribuido al apóstol Santiago, con la fachada del Obradoiro.",
    "lat": 42.88055556,
    "lon": -8.54444444,
    "fuente": "https://es.wikipedia.org/wiki/Catedral_de_Santiago_de_Compostela"
  },
  {
    "id": "portugues-se-lisboa",
    "ruta": "portugues",
    "nombre": "Sé de Lisboa",
    "localidad": "Lisboa",
    "tipo": "monumento",
    "descripcion": "Catedral medieval con aire de fortaleza en el barrio de Alfama, punto de partida habitual.",
    "lat": 38.70972,
    "lon": -9.13306,
    "fuente": "https://pt.wikipedia.org/wiki/S%C3%A9_de_Lisboa"
  },
  {
    "id": "portugues-igreja-graca-santarem",
    "ruta": "portugues",
    "nombre": "Igreja da Graça",
    "localidad": "Santarém",
    "tipo": "monumento",
    "descripcion": "Iglesia gótica con un gran rosetón en la fachada, en el centro histórico.",
    "lat": 39.23472,
    "lon": -8.68028,
    "fuente": "https://pt.wikipedia.org/wiki/Igreja_da_Gra%C3%A7a_(Santar%C3%A9m)"
  },
  {
    "id": "portugues-convento-cristo-tomar",
    "ruta": "portugues",
    "nombre": "Convento de Cristo",
    "localidad": "Tomar",
    "tipo": "monumento",
    "descripcion": "Antigua sede templaria y de la Orden de Cristo, Patrimonio de la Humanidad, sobre la ciudad.",
    "lat": 39.60417,
    "lon": -8.42278,
    "fuente": "https://pt.wikipedia.org/wiki/Convento_de_Cristo"
  },
  {
    "id": "portugues-se-velha-coimbra",
    "ruta": "portugues",
    "nombre": "Catedral Vieja de Coímbra",
    "localidad": "Coimbra",
    "tipo": "monumento",
    "descripcion": "Catedral románica de aspecto fortificado en la parte alta de la ciudad.",
    "lat": 40.208561,
    "lon": -8.426922,
    "fuente": "https://es.wikipedia.org/wiki/Catedral_vieja_de_Co%C3%ADmbra"
  },
  {
    "id": "portugues-paco-escolas-coimbra",
    "ruta": "portugues",
    "nombre": "Paço das Escolas (Universidad de Coímbra)",
    "localidad": "Coimbra",
    "tipo": "monumento",
    "descripcion": "Antiguo palacio real convertido en sede de una de las universidades más antiguas de Europa.",
    "lat": 40.2075,
    "lon": -8.42611111,
    "fuente": "https://pt.wikipedia.org/wiki/Pa%C3%A7o_das_Escolas"
  },
  {
    "id": "portugues-se-porto",
    "ruta": "portugues",
    "nombre": "Sé do Porto",
    "localidad": "Porto",
    "tipo": "monumento",
    "descripcion": "Catedral sobre la colina más alta del casco antiguo, con vistas al Duero.",
    "lat": 41.14278,
    "lon": -8.61139,
    "fuente": "https://pt.wikipedia.org/wiki/S%C3%A9_do_Porto"
  },
  {
    "id": "portugues-ponte-barcelos",
    "ruta": "portugues",
    "nombre": "Puente medieval de Barcelos",
    "localidad": "Barcelos",
    "tipo": "monumento",
    "descripcion": "Puente gótico sobre el río Cávado por el que el Camino entra en la ciudad.",
    "lat": 41.527524,
    "lon": -8.622304,
    "fuente": "https://pt.wikipedia.org/wiki/Ponte_de_Barcelos"
  },
  {
    "id": "portugues-paco-condes-barcelos",
    "ruta": "portugues",
    "nombre": "Paço dos Condes de Barcelos",
    "localidad": "Barcelos",
    "tipo": "museo",
    "descripcion": "Ruinas del palacio condal junto al puente; acoge un museo arqueológico al aire libre.",
    "lat": 41.528116,
    "lon": -8.622099,
    "fuente": "https://pt.wikipedia.org/wiki/Pa%C3%A7o_dos_Condes_de_Barcelos"
  },
  {
    "id": "portugues-catedral-tui",
    "ruta": "portugues",
    "nombre": "Catedral de Santa María de Tui",
    "localidad": "Tui",
    "tipo": "monumento",
    "descripcion": "Catedral fortificada sobre el Miño, primera gran parada del Camino en Galicia.",
    "lat": 42.04616555,
    "lon": -8.64430368,
    "fuente": "https://es.wikipedia.org/wiki/Catedral_de_Santa_Mar%C3%ADa_(Tuy)"
  },
  {
    "id": "portugues-peregrina-pontevedra",
    "ruta": "portugues",
    "nombre": "Iglesia de la Virgen Peregrina",
    "localidad": "Pontevedra",
    "tipo": "monumento",
    "descripcion": "Santuario de planta en forma de vieira dedicado a la patrona de la provincia y de los peregrinos.",
    "lat": 42.4308,
    "lon": -8.64361,
    "fuente": "https://es.wikipedia.org/wiki/Iglesia_de_la_Virgen_Peregrina"
  },
  {
    "id": "portugues-santa-maria-pontevedra",
    "ruta": "portugues",
    "nombre": "Basílica de Santa María la Mayor",
    "localidad": "Pontevedra",
    "tipo": "monumento",
    "descripcion": "Templo gótico-renacentista del antiguo barrio marinero, con una fachada muy labrada.",
    "lat": 42.433788,
    "lon": -8.647516,
    "fuente": "https://es.wikipedia.org/wiki/Bas%C3%ADlica_de_Santa_Mar%C3%ADa_la_Mayor_(Pontevedra)"
  },
  {
    "id": "portugues-pedron-padron",
    "ruta": "portugues",
    "nombre": "O Pedrón",
    "localidad": "Padrón",
    "tipo": "monumento",
    "descripcion": "Ara romana bajo el altar de la iglesia de Santiago donde, según la tradición, se amarró la barca del apóstol.",
    "lat": 42.73913889,
    "lon": -8.66172222,
    "fuente": "https://gl.wikipedia.org/wiki/O_Pedr%C3%B3n_(ara_romana)"
  },
  {
    "id": "portugues-costa-se-porto",
    "ruta": "portugues-costa",
    "nombre": "Sé do Porto",
    "localidad": "Porto",
    "tipo": "monumento",
    "descripcion": "Catedral sobre la colina más alta del casco antiguo, con vistas al Duero.",
    "lat": 41.14278,
    "lon": -8.61139,
    "fuente": "https://pt.wikipedia.org/wiki/S%C3%A9_do_Porto"
  },
  {
    "id": "portugues-costa-matriz-povoa",
    "ruta": "portugues-costa",
    "nombre": "Igreja Matriz da Póvoa de Varzim",
    "localidad": "Póvoa de Varzim",
    "tipo": "monumento",
    "descripcion": "Iglesia principal de esta villa pesquera y de playa.",
    "lat": 41.381076,
    "lon": -8.756952,
    "fuente": "https://pt.wikipedia.org/wiki/Igreja_Matriz_da_P%C3%B3voa_de_Varzim"
  },
  {
    "id": "portugues-costa-santa-luzia-viana",
    "ruta": "portugues-costa",
    "nombre": "Basílica de Santa Luzia",
    "localidad": "Viana do Castelo",
    "tipo": "mirador",
    "descripcion": "Templo en lo alto del monte de Santa Luzia, con vistas a la desembocadura del Lima; se sube en funicular.",
    "lat": 41.7014972,
    "lon": -8.8347556,
    "fuente": "https://pt.wikipedia.org/wiki/Bas%C3%ADlica_do_Sagrado_Cora%C3%A7%C3%A3o_de_Jesus_(Viana_do_Castelo)"
  },
  {
    "id": "portugues-costa-matriz-caminha",
    "ruta": "portugues-costa",
    "nombre": "Igreja Matriz de Caminha",
    "localidad": "Caminha",
    "tipo": "monumento",
    "descripcion": "Iglesia gótica de granito junto a la desembocadura del Miño, antes de cruzar a Galicia.",
    "lat": 41.87806,
    "lon": -8.8389,
    "fuente": "https://pt.wikipedia.org/wiki/Igreja_Matriz_de_Caminha"
  },
  {
    "id": "portugues-costa-monte-santa-tecla",
    "ruta": "portugues-costa",
    "nombre": "Monte de Santa Tecla",
    "localidad": "A Guarda",
    "tipo": "mirador",
    "descripcion": "Monte con un gran castro galaico y vistas sobre la desembocadura del Miño y el Atlántico.",
    "lat": 41.88893056,
    "lon": -8.87098611,
    "fuente": "https://es.wikipedia.org/wiki/Monte_de_Santa_Tecla",
    "tramo": {
      "from": "Caminha",
      "to": "Porto Mougás"
    }
  },
  {
    "id": "portugues-costa-monterreal-baiona",
    "ruta": "portugues-costa",
    "nombre": "Castillo de Monterreal",
    "localidad": "Baiona",
    "tipo": "monumento",
    "descripcion": "Fortaleza amurallada sobre la península de Baiona, hoy parador.",
    "lat": 42.12555556,
    "lon": -8.85,
    "fuente": "https://es.wikipedia.org/wiki/Castillo_de_Monterreal",
    "tramo": {
      "from": "Porto Mougás",
      "to": "A Ramallosa"
    }
  },
  {
    "id": "portugues-costa-puente-ramallosa",
    "ruta": "portugues-costa",
    "nombre": "Puente románico de A Ramallosa",
    "localidad": "A Ramallosa",
    "tipo": "monumento",
    "descripcion": "Puente medieval de varios arcos sobre el río Miñor.",
    "lat": 42.11542196,
    "lon": -8.81263797,
    "fuente": "https://es.wikipedia.org/wiki/Puente_Rom%C3%A1nico_de_La_Ramallosa"
  },
  {
    "id": "portugues-costa-monte-castro-vigo",
    "ruta": "portugues-costa",
    "nombre": "Monte del Castro",
    "localidad": "Vigo",
    "tipo": "mirador",
    "descripcion": "Parque en el centro de Vigo con restos de fortaleza y vistas sobre la ría.",
    "lat": 42.23176499,
    "lon": -8.72631492,
    "fuente": "https://es.wikipedia.org/wiki/Monte_del_Castro"
  },
  {
    "id": "portugues-costa-peregrina-pontevedra",
    "ruta": "portugues-costa",
    "nombre": "Iglesia de la Virgen Peregrina",
    "localidad": "Pontevedra",
    "tipo": "monumento",
    "descripcion": "Santuario de planta en forma de vieira dedicado a la patrona de la provincia y de los peregrinos.",
    "lat": 42.4308,
    "lon": -8.64361,
    "fuente": "https://es.wikipedia.org/wiki/Iglesia_de_la_Virgen_Peregrina"
  },
  {
    "id": "portugues-costa-pedron-padron",
    "ruta": "portugues-costa",
    "nombre": "O Pedrón",
    "localidad": "Padrón",
    "tipo": "monumento",
    "descripcion": "Ara romana bajo el altar de la iglesia de Santiago donde, según la tradición, se amarró la barca del apóstol.",
    "lat": 42.73913889,
    "lon": -8.66172222,
    "fuente": "https://gl.wikipedia.org/wiki/O_Pedr%C3%B3n_(ara_romana)"
  },
  {
    "id": "ingles-concatedral-ferrol",
    "ruta": "ingles",
    "nombre": "Concatedral de San Xiao",
    "localidad": "Ferrol",
    "tipo": "monumento",
    "descripcion": "Templo neoclásico del siglo XVIII en el barrio de A Magdalena, cerca del inicio del Camino.",
    "lat": 43.4822,
    "lon": -8.235,
    "fuente": "https://gl.wikipedia.org/wiki/Concatedral_de_San_Xiao_de_Ferrol"
  },
  {
    "id": "ingles-torreon-andrade",
    "ruta": "ingles",
    "nombre": "Torreón dos Andrade",
    "localidad": "Pontedeume",
    "tipo": "monumento",
    "descripcion": "Torre medieval de los señores de Andrade en el centro de la villa, junto a la ría del Eume.",
    "lat": 43.407639,
    "lon": -8.172014,
    "fuente": "https://gl.wikipedia.org/wiki/Torre%C3%B3n_dos_Andrade"
  },
  {
    "id": "ingles-san-francisco-betanzos",
    "ruta": "ingles",
    "nombre": "Iglesia de San Francisco",
    "localidad": "Betanzos",
    "tipo": "monumento",
    "descripcion": "Iglesia gótica con el sepulcro de Fernán Pérez de Andrade sobre un oso y un jabalí.",
    "lat": 43.28222222,
    "lon": -8.21138889,
    "fuente": "https://gl.wikipedia.org/wiki/Igrexa_de_San_Francisco_de_Betanzos"
  },
  {
    "id": "ingles-santa-maria-azougue",
    "ruta": "ingles",
    "nombre": "Iglesia de Santa María do Azougue",
    "localidad": "Betanzos",
    "tipo": "monumento",
    "descripcion": "Templo gótico en la parte alta del casco histórico.",
    "lat": 43.28196542,
    "lon": -8.2111605,
    "fuente": "https://gl.wikipedia.org/wiki/Igrexa_de_Santa_Mar%C3%ADa_do_Azougue"
  },
  {
    "id": "ingles-santiago-betanzos",
    "ruta": "ingles",
    "nombre": "Iglesia de Santiago",
    "localidad": "Betanzos",
    "tipo": "monumento",
    "descripcion": "Iglesia gótica dedicada al apóstol, en el casco histórico.",
    "lat": 43.28080788,
    "lon": -8.21155846,
    "fuente": "https://gl.wikipedia.org/wiki/Igrexa_de_Santiago_de_Betanzos"
  },
  {
    "id": "ingles-catedral-santiago",
    "ruta": "ingles",
    "nombre": "Catedral de Santiago de Compostela",
    "localidad": "Santiago de Compostela",
    "tipo": "monumento",
    "descripcion": "Meta del Camino: templo románico que guarda el sepulcro atribuido al apóstol Santiago, con la fachada del Obradoiro.",
    "lat": 42.88055556,
    "lon": -8.54444444,
    "fuente": "https://es.wikipedia.org/wiki/Catedral_de_Santiago_de_Compostela"
  },
  {
    "id": "primitivo-catedral-oviedo",
    "ruta": "primitivo",
    "nombre": "Catedral de San Salvador",
    "localidad": "Oviedo",
    "tipo": "monumento",
    "descripcion": "Origen del Camino Primitivo; guarda la Cámara Santa con reliquias veneradas desde la Edad Media.",
    "lat": 43.362583,
    "lon": -5.843081,
    "fuente": "https://es.wikipedia.org/wiki/Catedral_de_Oviedo"
  },
  {
    "id": "primitivo-monasterio-cornellana",
    "ruta": "primitivo",
    "nombre": "Monasterio de San Salvador de Cornellana",
    "localidad": "Cornellana",
    "tipo": "monumento",
    "descripcion": "Gran monasterio benedictino a orillas del Narcea, de origen románico.",
    "lat": 43.40905,
    "lon": -6.15679,
    "fuente": "https://es.wikipedia.org/wiki/Monasterio_de_San_Salvador_(Cornellana)",
    "tramo": {
      "from": "Grado",
      "to": "Salas"
    }
  },
  {
    "id": "primitivo-colegiata-salas",
    "ruta": "primitivo",
    "nombre": "Colegiata de Santa María la Mayor",
    "localidad": "Salas",
    "tipo": "monumento",
    "descripcion": "Colegiata con el sepulcro del inquisidor Fernando de Valdés Salas.",
    "lat": 43.40875,
    "lon": -6.26061389,
    "fuente": "https://es.wikipedia.org/wiki/Colegiata_de_Santa_Mar%C3%ADa_la_Mayor_(Salas)"
  },
  {
    "id": "primitivo-embalse-salime",
    "ruta": "primitivo",
    "nombre": "Embalse de Salime",
    "localidad": "Grandas de Salime",
    "tipo": "naturaleza",
    "descripcion": "Gran embalse sobre el río Navia; el Camino baja hasta la presa antes de subir a Grandas.",
    "lat": 43.23611111,
    "lon": -6.84777778,
    "fuente": "https://es.wikipedia.org/wiki/Embalse_de_Salime",
    "tramo": {
      "from": "Berducedo",
      "to": "Grandas de Salime"
    }
  },
  {
    "id": "primitivo-museo-grandas",
    "ruta": "primitivo",
    "nombre": "Museo Etnográfico de Grandas de Salime",
    "localidad": "Grandas de Salime",
    "tipo": "museo",
    "descripcion": "Museo de la vida rural del occidente asturiano.",
    "lat": 43.217552,
    "lon": -6.874403,
    "fuente": "https://es.wikipedia.org/wiki/Museo_Etnogr%C3%A1fico_de_Grandas_de_Salime"
  },
  {
    "id": "primitivo-muralla-lugo",
    "ruta": "primitivo",
    "nombre": "Muralla romana de Lugo",
    "localidad": "Lugo",
    "tipo": "monumento",
    "descripcion": "Muralla romana completa que rodea el casco histórico, Patrimonio de la Humanidad; se recorre por arriba.",
    "lat": 43.01419444,
    "lon": -7.55988889,
    "fuente": "https://gl.wikipedia.org/wiki/Muralla_de_Lugo"
  },
  {
    "id": "primitivo-catedral-lugo",
    "ruta": "primitivo",
    "nombre": "Catedral de Santa María",
    "localidad": "Lugo",
    "tipo": "monumento",
    "descripcion": "Catedral de origen románico junto a la muralla, en el casco histórico.",
    "lat": 43.0092,
    "lon": -7.5583,
    "fuente": "https://gl.wikipedia.org/wiki/Catedral_de_Santa_Mar%C3%ADa_de_Lugo"
  },
  {
    "id": "primitivo-ponte-vella-lugo",
    "ruta": "primitivo",
    "nombre": "Puente Viejo de Lugo",
    "localidad": "Lugo",
    "tipo": "monumento",
    "descripcion": "Puente de origen romano sobre el Miño por el que el Camino sale de la ciudad.",
    "lat": 43.001876,
    "lon": -7.563548,
    "fuente": "https://gl.wikipedia.org/wiki/Ponte_Vella_de_Lugo"
  },
  {
    "id": "primitivo-catedral-santiago",
    "ruta": "primitivo",
    "nombre": "Catedral de Santiago de Compostela",
    "localidad": "Santiago de Compostela",
    "tipo": "monumento",
    "descripcion": "Meta del Camino: templo románico que guarda el sepulcro atribuido al apóstol Santiago, con la fachada del Obradoiro.",
    "lat": 42.88055556,
    "lon": -8.54444444,
    "fuente": "https://es.wikipedia.org/wiki/Catedral_de_Santiago_de_Compostela"
  },
  {
    "id": "norte-playa-concha",
    "ruta": "norte",
    "nombre": "Playa de La Concha",
    "localidad": "San Sebastián",
    "tipo": "naturaleza",
    "descripcion": "Playa urbana en forma de concha, con la isla de Santa Clara en el centro de la bahía.",
    "lat": 43.3152,
    "lon": -1.9915,
    "fuente": "https://es.wikipedia.org/wiki/Playa_de_La_Concha_(San_Sebasti%C3%A1n)"
  },
  {
    "id": "norte-santa-maria-deba",
    "ruta": "norte",
    "nombre": "Iglesia de Santa María",
    "localidad": "Deba",
    "tipo": "monumento",
    "descripcion": "Iglesia gótica con portada policromada y claustro, en el centro de la villa costera.",
    "lat": 43.29470959,
    "lon": -2.35321656,
    "fuente": "https://es.wikipedia.org/wiki/Iglesia_de_Santa_Mar%C3%ADa_(Deva)"
  },
  {
    "id": "norte-casa-juntas-gernika",
    "ruta": "norte",
    "nombre": "Casa de Juntas y Árbol de Gernika",
    "localidad": "Gernika",
    "tipo": "monumento",
    "descripcion": "Sede de las Juntas Generales de Bizkaia junto al roble símbolo de las libertades vascas.",
    "lat": 43.313037,
    "lon": -2.679674,
    "fuente": "https://es.wikipedia.org/wiki/Casa_de_juntas_de_Guernica"
  },
  {
    "id": "norte-guggenheim-bilbao",
    "ruta": "norte",
    "nombre": "Museo Guggenheim Bilbao",
    "localidad": "Bilbao",
    "tipo": "museo",
    "descripcion": "Museo de arte contemporáneo revestido de titanio, obra de Frank Gehry, junto a la ría.",
    "lat": 43.26883,
    "lon": -2.934099,
    "fuente": "https://es.wikipedia.org/wiki/Museo_Guggenheim_Bilbao"
  },
  {
    "id": "norte-puente-vizcaya",
    "ruta": "norte",
    "nombre": "Puente de Vizcaya",
    "localidad": "Portugalete",
    "tipo": "monumento",
    "descripcion": "Puente transbordador de 1893 entre Portugalete y Getxo, Patrimonio de la Humanidad.",
    "lat": 43.32305556,
    "lon": -3.01694444,
    "fuente": "https://es.wikipedia.org/wiki/Puente_de_Vizcaya"
  },
  {
    "id": "norte-santa-maria-castro",
    "ruta": "norte",
    "nombre": "Iglesia de Santa María de la Asunción",
    "localidad": "Castro Urdiales",
    "tipo": "monumento",
    "descripcion": "Iglesia gótica sobre el puerto, junto al castillo-faro.",
    "lat": 43.38461111,
    "lon": -3.21569444,
    "fuente": "https://es.wikipedia.org/wiki/Iglesia_de_Santa_Mar%C3%ADa_de_la_Asunci%C3%B3n_(Castro-Urdiales)"
  },
  {
    "id": "norte-catedral-santander",
    "ruta": "norte",
    "nombre": "Catedral de la Asunción",
    "localidad": "Santander",
    "tipo": "monumento",
    "descripcion": "Catedral gótica reconstruida tras el incendio de 1941, con una cripta bajo el templo.",
    "lat": 43.46055556,
    "lon": -3.8075,
    "fuente": "https://es.wikipedia.org/wiki/Catedral_de_la_Asunci%C3%B3n_(Santander)"
  },
  {
    "id": "norte-colegiata-santillana",
    "ruta": "norte",
    "nombre": "Colegiata de Santa Juliana",
    "localidad": "Santillana del Mar",
    "tipo": "monumento",
    "descripcion": "Gran templo románico de Cantabria, en una villa medieval muy bien conservada.",
    "lat": 43.392217,
    "lon": -4.106006,
    "fuente": "https://es.wikipedia.org/wiki/Colegiata_de_Santillana_del_Mar"
  },
  {
    "id": "norte-capricho-comillas",
    "ruta": "norte",
    "nombre": "El Capricho de Gaudí",
    "localidad": "Comillas",
    "tipo": "monumento",
    "descripcion": "Villa de verano diseñada por Gaudí, con su torre revestida de cerámica.",
    "lat": 43.383679,
    "lon": -4.292743,
    "fuente": "https://es.wikipedia.org/wiki/El_Capricho_(Gaud%C3%AD)"
  },
  {
    "id": "norte-luarca",
    "ruta": "norte",
    "nombre": "Villa de Luarca",
    "localidad": "Luarca",
    "tipo": "pueblo",
    "descripcion": "Villa marinera de casas blancas en torno a un puerto encajado entre acantilados.",
    "lat": 43.54544253,
    "lon": -6.53997396,
    "fuente": "https://es.wikipedia.org/wiki/Luarca"
  },
  {
    "id": "norte-catedral-mondonedo",
    "ruta": "norte",
    "nombre": "Catedral de Mondoñedo",
    "localidad": "Mondoñedo",
    "tipo": "monumento",
    "descripcion": "Catedral de origen románico con fachada barroca y un gran rosetón.",
    "lat": 43.4281,
    "lon": -7.36278,
    "fuente": "https://gl.wikipedia.org/wiki/Catedral_de_Santa_Mar%C3%ADa_de_Mondo%C3%B1edo"
  },
  {
    "id": "norte-monasterio-sobrado",
    "ruta": "norte",
    "nombre": "Monasterio de Sobrado",
    "localidad": "Sobrado dos Monxes",
    "tipo": "monumento",
    "descripcion": "Monasterio cisterciense con iglesia barroca y albergue de peregrinos.",
    "lat": 43.03833333,
    "lon": -8.0225,
    "fuente": "https://gl.wikipedia.org/wiki/Mosteiro_de_Santa_Mar%C3%ADa_de_Sobrado_dos_Monxes"
  },
  {
    "id": "plata-catedral-sevilla",
    "ruta": "plata",
    "nombre": "Catedral de Sevilla y Giralda",
    "localidad": "Sevilla",
    "tipo": "monumento",
    "descripcion": "Gran catedral gótica, Patrimonio de la Humanidad, con la Giralda como campanario.",
    "lat": 37.38574216,
    "lon": -5.99309556,
    "fuente": "https://es.wikipedia.org/wiki/Catedral_de_Sevilla"
  },
  {
    "id": "plata-italica",
    "ruta": "plata",
    "nombre": "Conjunto arqueológico de Itálica",
    "localidad": "Santiponce",
    "tipo": "monumento",
    "descripcion": "Ciudad romana con un gran anfiteatro, junto al Camino en la primera etapa.",
    "lat": 37.44119,
    "lon": -6.0445003,
    "fuente": "https://es.wikipedia.org/wiki/It%C3%A1lica",
    "tramo": {
      "from": "Sevilla",
      "to": "Guillena"
    }
  },
  {
    "id": "plata-palacio-feria-zafra",
    "ruta": "plata",
    "nombre": "Palacio de los Duques de Feria",
    "localidad": "Zafra",
    "tipo": "monumento",
    "descripcion": "Alcázar del siglo XV con torres almenadas, hoy parador.",
    "lat": 38.424126,
    "lon": -6.41674,
    "fuente": "https://es.wikipedia.org/wiki/Palacio_de_los_Duques_de_Feria"
  },
  {
    "id": "plata-teatro-merida",
    "ruta": "plata",
    "nombre": "Teatro romano de Mérida",
    "localidad": "Mérida",
    "tipo": "monumento",
    "descripcion": "Teatro de Augusta Emerita que aún acoge representaciones; parte del conjunto Patrimonio de la Humanidad.",
    "lat": 38.91536306,
    "lon": -6.33866111,
    "fuente": "https://es.wikipedia.org/wiki/Teatro_romano_de_M%C3%A9rida"
  },
  {
    "id": "plata-ciudad-monumental-caceres",
    "ruta": "plata",
    "nombre": "Ciudad monumental de Cáceres",
    "localidad": "Cáceres",
    "tipo": "monumento",
    "descripcion": "Recinto amurallado con palacios y torres medievales y renacentistas, Patrimonio de la Humanidad.",
    "lat": 39.47416667,
    "lon": -6.37,
    "fuente": "https://es.wikipedia.org/wiki/Ciudad_monumental_de_C%C3%A1ceres"
  },
  {
    "id": "plata-caparra",
    "ruta": "plata",
    "nombre": "Arco de Cáparra",
    "localidad": "Cáparra",
    "tipo": "monumento",
    "descripcion": "Arco romano de cuatro caras de la antigua ciudad de Cáparra, que la calzada atraviesa.",
    "lat": 40.16658333,
    "lon": -6.10097222,
    "fuente": "https://es.wikipedia.org/wiki/C%C3%A1parra",
    "tramo": {
      "from": "Carcaboso",
      "to": "Aldeanueva del Camino"
    }
  },
  {
    "id": "plata-catedrales-salamanca",
    "ruta": "plata",
    "nombre": "Catedrales de Salamanca",
    "localidad": "Salamanca",
    "tipo": "monumento",
    "descripcion": "Catedral Nueva gótica unida a la Vieja románica, en la ciudad Patrimonio de la Humanidad.",
    "lat": 40.96069,
    "lon": -5.666,
    "fuente": "https://es.wikipedia.org/wiki/Catedral_Nueva_de_Salamanca"
  },
  {
    "id": "plata-catedral-zamora",
    "ruta": "plata",
    "nombre": "Catedral de Zamora",
    "localidad": "Zamora",
    "tipo": "monumento",
    "descripcion": "Catedral románica con un cimborrio de escamas de piedra muy característico.",
    "lat": 41.49888889,
    "lon": -5.75444444,
    "fuente": "https://es.wikipedia.org/wiki/Catedral_de_Zamora"
  },
  {
    "id": "plata-azogue-sanabria",
    "ruta": "plata",
    "nombre": "Iglesia de Santa María del Azogue",
    "localidad": "Puebla de Sanabria",
    "tipo": "monumento",
    "descripcion": "Iglesia románica en lo alto de la villa, junto al castillo de los condes de Benavente.",
    "lat": 42.0549,
    "lon": -6.63428,
    "fuente": "https://es.wikipedia.org/wiki/Iglesia_de_Santa_Mar%C3%ADa_del_Azogue_(Puebla_de_Sanabria)"
  },
  {
    "id": "plata-catedral-ourense",
    "ruta": "plata",
    "nombre": "Catedral de San Martín",
    "localidad": "Ourense",
    "tipo": "monumento",
    "descripcion": "Catedral románica y gótica con el Pórtico del Paraíso, inspirado en el de la Gloria.",
    "lat": 42.33644444,
    "lon": -7.86286111,
    "fuente": "https://es.wikipedia.org/wiki/Catedral_de_Orense"
  },
  {
    "id": "plata-as-burgas",
    "ruta": "plata",
    "nombre": "As Burgas",
    "localidad": "Ourense",
    "tipo": "naturaleza",
    "descripcion": "Manantiales de aguas termales muy calientes que brotan en pleno centro de la ciudad.",
    "lat": 42.33461111,
    "lon": -7.86530833,
    "fuente": "https://gl.wikipedia.org/wiki/As_Burgas"
  },
  {
    "id": "plata-monasterio-oseira",
    "ruta": "plata",
    "nombre": "Monasterio de Oseira",
    "localidad": "Oseira",
    "tipo": "monumento",
    "descripcion": "Gran monasterio cisterciense en la variante por Oseira (+4,3 km); los monjes mantienen un albergue.",
    "lat": 42.538418,
    "lon": -7.951055,
    "fuente": "https://www.gronze.com/etapa/cea/castro-dozon",
    "tramo": {
      "from": "Cea",
      "to": "O Castro (Dozón)"
    }
  },
  {
    "id": "invierno-castillo-ponferrada",
    "ruta": "invierno",
    "nombre": "Castillo de Ponferrada",
    "localidad": "Ponferrada",
    "tipo": "monumento",
    "descripcion": "Fortaleza medieval de gran tamaño junto al río Sil, vinculada a la Orden del Temple.",
    "lat": 42.54416667,
    "lon": -6.59361111,
    "fuente": "https://es.wikipedia.org/wiki/Castillo_de_Ponferrada"
  },
  {
    "id": "invierno-las-medulas",
    "ruta": "invierno",
    "nombre": "Las Médulas",
    "localidad": "Las Médulas",
    "tipo": "naturaleza",
    "descripcion": "Paisaje rojizo de antiguas minas de oro romanas, Patrimonio de la Humanidad.",
    "lat": 42.458699,
    "lon": -6.759002,
    "fuente": "https://es.wikipedia.org/wiki/Las_M%C3%A9dulas"
  },
  {
    "id": "invierno-san-vicente-pino",
    "ruta": "invierno",
    "nombre": "Monasterio de San Vicente do Pino",
    "localidad": "Monforte de Lemos",
    "tipo": "monumento",
    "descripcion": "Monasterio en lo alto de la villa, junto a la torre del homenaje del antiguo castillo.",
    "lat": 42.52361111,
    "lon": -7.51027778,
    "fuente": "https://es.wikipedia.org/wiki/Monasterio_de_San_Vicente_del_Pino"
  },
  {
    "id": "invierno-colegio-antigua",
    "ruta": "invierno",
    "nombre": "Colegio de Nuestra Señora de la Antigua",
    "localidad": "Monforte de Lemos",
    "tipo": "monumento",
    "descripcion": "Gran colegio de estilo herreriano, conocido como «El Escorial gallego».",
    "lat": 42.518499,
    "lon": -7.516472,
    "fuente": "https://es.wikipedia.org/wiki/Colegio_de_Nuestra_Se%C3%B1ora_de_la_Antigua_(Monforte_de_Lemos)"
  },
  {
    "id": "invierno-monte-faro",
    "ruta": "invierno",
    "nombre": "Monte Faro",
    "localidad": "Monte Faro",
    "tipo": "mirador",
    "descripcion": "Punto más alto del Camino de Invierno, con capilla y amplias vistas.",
    "lat": 42.621434,
    "lon": -7.897763,
    "fuente": "https://gl.wikipedia.org/wiki/Monte_Faro",
    "tramo": {
      "from": "Chantada",
      "to": "Rodeiro"
    }
  },
  {
    "id": "invierno-dores-lalin",
    "ruta": "invierno",
    "nombre": "Iglesia de Nuestra Señora de los Dolores",
    "localidad": "Lalín",
    "tipo": "monumento",
    "descripcion": "Iglesia del centro de Lalín, villa conocida por su cocido.",
    "lat": 42.66097298,
    "lon": -8.11101036,
    "fuente": "https://gl.wikipedia.org/wiki/Igrexa_de_Santa_Mar%C3%ADa_das_Dores_de_Lal%C3%ADn"
  },
  {
    "id": "invierno-catedral-santiago",
    "ruta": "invierno",
    "nombre": "Catedral de Santiago de Compostela",
    "localidad": "Santiago de Compostela",
    "tipo": "monumento",
    "descripcion": "Meta del Camino: templo románico que guarda el sepulcro atribuido al apóstol Santiago, con la fachada del Obradoiro.",
    "lat": 42.88055556,
    "lon": -8.54444444,
    "fuente": "https://es.wikipedia.org/wiki/Catedral_de_Santiago_de_Compostela"
  },
  {
    "id": "finisterre-ponte-maceira",
    "ruta": "finisterre",
    "nombre": "Ponte Maceira",
    "localidad": "Ponte Maceira",
    "tipo": "pueblo",
    "descripcion": "Aldea con un puente medieval sobre el río Tambre, uno de los rincones más fotografiados del Camino.",
    "lat": 42.90552778,
    "lon": -8.69519444,
    "fuente": "https://es.wikipedia.org/wiki/Puente_de_A_Ponte_Maceira",
    "tramo": {
      "from": "Santiago de Compostela",
      "to": "Negreira"
    }
  },
  {
    "id": "finisterre-pazo-coton",
    "ruta": "finisterre",
    "nombre": "Pazo do Cotón",
    "localidad": "Negreira",
    "tipo": "monumento",
    "descripcion": "Pazo de origen medieval en Negreira, por donde pasa el Camino.",
    "lat": 42.90734722,
    "lon": -8.73864444,
    "fuente": "https://gl.wikipedia.org/wiki/Pazo_do_Cot%C3%B3n"
  },
  {
    "id": "finisterre-corcubion",
    "ruta": "finisterre",
    "nombre": "Casco histórico de Corcubión",
    "localidad": "Corcubión",
    "tipo": "pueblo",
    "descripcion": "Villa marinera con casas blasonadas frente a la ría.",
    "lat": 42.94583333,
    "lon": -9.19333333,
    "fuente": "https://es.wikipedia.org/wiki/Corcubi%C3%B3n"
  },
  {
    "id": "finisterre-santa-maria-areas",
    "ruta": "finisterre",
    "nombre": "Iglesia de Nuestra Señora de las Arenas",
    "localidad": "Fisterra",
    "tipo": "monumento",
    "descripcion": "Iglesia románica camino del cabo, con la imagen del Santo Cristo de Fisterra.",
    "lat": 42.90138889,
    "lon": -9.26388889,
    "fuente": "https://es.wikipedia.org/wiki/Iglesia_de_Nuestra_Se%C3%B1ora_de_las_Arenas"
  },
  {
    "id": "finisterre-cabo-fisterra",
    "ruta": "finisterre",
    "nombre": "Cabo de Fisterra",
    "localidad": "Fisterra",
    "tipo": "mirador",
    "descripcion": "Cabo con faro sobre el Atlántico, tenido en la Antigüedad por el fin del mundo conocido.",
    "lat": 42.8825,
    "lon": -9.27222222,
    "fuente": "https://es.wikipedia.org/wiki/Cabo_Finisterre"
  },
  {
    "id": "finisterre-virxe-barca",
    "ruta": "finisterre",
    "nombre": "Santuario da Virxe da Barca",
    "localidad": "Muxía",
    "tipo": "monumento",
    "descripcion": "Santuario junto al mar, entre grandes piedras ligadas a la leyenda de la barca de la Virgen.",
    "lat": 43.1119,
    "lon": -9.21944,
    "fuente": "https://es.wikipedia.org/wiki/Santuario_de_la_Virgen_de_la_Barca"
  }
];

export const CONSEJOS: Consejo[] = [
  {
    "id": "bici-compostela",
    "titulo": "En bici, 200 km para la Compostela",
    "texto": "Tienen que ser 200 km seguidos hacia Santiago por un mismo camino oficial. En el Francés, desde Ponferrada van muy justos según nuestra división de etapas: saliendo de Foncebadón o Astorga vas con margen.",
    "fuente": "https://oficinadelperegrino.com/peregrinacion/la-compostela/",
    "soloBici": true
  },
  {
    "id": "bici-km",
    "titulo": "Entre 50 y 80 km al día",
    "texto": "Lo más frecuente son 60 a 80 km diarios, a unos 11-13 km por hora. Si no tienes costumbre, empieza con unos 50. Cambia tu ritmo en el perfil y te repartimos las etapas por días.",
    "fuente": "https://www.pilgrim.es/planificar/camino-santiago-bicicleta/",
    "soloBici": true
  },
  {
    "id": "bici-albergues",
    "titulo": "En los albergues públicos, primero quien va a pie",
    "texto": "Los albergues públicos dan preferencia a los peregrinos a pie hasta las 8 de la tarde. Los privados no distinguen: en temporada alta, reserva o llama antes y pregunta dónde guardar la bici.",
    "fuente": "https://www.pilgrim.es/planificar/camino-santiago-bicicleta/",
    "soloBici": true
  },
  {
    "id": "bici-carretera",
    "titulo": "Algunos tramos no se pueden pedalear",
    "texto": "No todo el trazado a pie sirve para la bici: a veces toca desviarse a la carretera más cercana. Lleva el recorrido en bici descargado en el móvil, porque nuestro mapa es el de a pie.",
    "fuente": "https://www.pilgrim.es/planificar/camino-santiago-bicicleta/",
    "soloBici": true
  },
  {
    "id": "bici-equipo",
    "titulo": "Bici de montaña, ligera y con poca carga",
    "texto": "Se recomienda una bici de montaña lo más ligera posible, no pasar de unos 15 kg de carga y no estrenar nada durante el Camino. Con una de paseo tendrás que buscar la carretera.",
    "fuente": "https://www.spain.info/es/descubrir-espana/bicicleta-camino-santiago/",
    "soloBici": true
  },
  {
    "id": "bici-electrica",
    "titulo": "¿Bici eléctrica? Pregunta antes",
    "texto": "Hay guías que dicen que con bici eléctrica no dan la Compostela y otras que la Oficina del Peregrino no se ha pronunciado. Si la quieres, pregúntaselo a la Oficina antes de salir.",
    "fuente": "https://americanpilgrims.org/cycling/",
    "soloBici": true
  },
  {
    "id": "credencial",
    "titulo": "Consigue la credencial antes de salir",
    "texto": "Se obtiene en la Oficina del Peregrino, parroquias, asociaciones de Amigos del Camino, albergues y otras entidades autorizadas, en España y fuera. Sirve para alojarte en albergues de peregrinos y para pedir la Compostela.",
    "fuente": "https://oficinadelperegrino.com/peregrinacion/la-credencial/"
  },
  {
    "id": "sellos",
    "titulo": "Sella al inicio y al final de cada etapa",
    "texto": "Si haces solo la distancia mínima, sella al empezar y al terminar cada etapa, con fecha: al menos dos sellos al día. Las etapas deben ir en orden cronológico y geográfico.",
    "fuente": "https://oficinadelperegrino.com/peregrinacion/la-compostela/"
  },
  {
    "id": "compostela-distancia",
    "titulo": "Distancia mínima para la Compostela",
    "texto": "Hay que recorrer al menos 100 km continuos hacia Santiago a pie o a caballo, o 200 km en bicicleta, en un mismo camino oficial. Si empiezas fuera de España, al menos 70 km deben ser en territorio español.",
    "fuente": "https://oficinadelperegrino.com/peregrinacion/la-compostela/"
  },
  {
    "id": "compostela-gratis",
    "titulo": "La Compostela es gratuita",
    "texto": "La Oficina del Peregrino la expide gratis. El Certificado de Distancia es opcional y cuesta 3 €.",
    "fuente": "https://oficinadelperegrino.com/en/certificate-of-distance"
  },
  {
    "id": "registro-oficina",
    "titulo": "Regístrate al llegar a Santiago",
    "texto": "La Compostela se recoge en el Centro Internacional de Acogida al Peregrino (Rúa Carretas, 33) tras registrarte con un código QR; después recibes un turno. En días de mucha afluencia no se garantiza la recogida el mismo día.",
    "fuente": "https://oficinadelperegrino.com/peregrinacion/la-compostela/"
  },
  {
    "id": "albergues-publicos",
    "titulo": "Albergues públicos de la Xunta: sin reserva",
    "texto": "Los albergues públicos de la Xunta no admiten reserva, funcionan por orden de llegada, exigen la credencial y dan preferencia a los peregrinos a pie.",
    "fuente": "https://www.alberguescaminosantiago.com/camino-frances/albergue-de-peregrinos-de-palas-de-rei/"
  },
  {
    "id": "reservar-temporada-alta",
    "titulo": "Reserva con antelación en temporada alta",
    "texto": "En verano, Semana Santa, puentes y fines de semana, los alojamientos de tramos muy concurridos como Sarria se llenan pronto: conviene reservar los privados que lo permiten.",
    "fuente": "https://www.alberguescaminosantiago.com/camino-frances/albergues-en-sarria/"
  },
  {
    "id": "emergencias-112",
    "titulo": "Emergencias: llama al 112",
    "texto": "El 112 es el número único de emergencias europeo, gratuito y disponible las 24 horas. En Galicia lo atiende el centro 112 de la Xunta.",
    "fuente": "https://ficheiros-web.xunta.gal/emerxencias/plans/PAP-2021-cas.pdf"
  },
  {
    "id": "telefono-sanitario-cyl",
    "titulo": "Teléfono sanitario del peregrino en Castilla y León",
    "texto": "El 900 222 000 atiende consultas sanitarias de peregrinos y albergues en Castilla y León. No sustituye al 112 en una emergencia.",
    "fuente": "https://www.saludcastillayleon.es/en/camino-santiago/telefono-informacion-sanitaria-peregrino"
  },
  {
    "id": "tarjeta-sanitaria",
    "titulo": "Lleva la Tarjeta Sanitaria Europea",
    "texto": "Si resides en la UE/EEE o Suiza, la TSE acredita tu derecho a la asistencia necesaria en estancias temporales. Se pide en la sede electrónica de la Seguridad Social y llega por correo; si no da tiempo, existe un certificado provisional sustitutorio.",
    "fuente": "https://administracion.gob.es/tu-espacio-europeo/derechos-obligaciones/ciudadanos/asistencia-sanitaria/estancia-tse"
  },
  {
    "id": "peso-mochila",
    "titulo": "Mochila ligera",
    "texto": "La mochila no debería superar el 10 % de tu peso corporal, con un máximo de unos 8 kg. El exceso de peso es una de las causas de tendinitis.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/mochila"
  },
  {
    "id": "no-estrenar-calzado",
    "titulo": "No estrenes calzado",
    "texto": "Úsalo durante semanas antes de salir para detectar roces. Mejor zapatillas de senderismo ligeras que botas pesadas: la mayor parte del recorrido es pista o asfalto.",
    "fuente": "https://www.gronze.com/camino-de-santiago/material-equipamiento/calzado-botas-trekking-sandalias"
  },
  {
    "id": "ampollas",
    "titulo": "Previene y cura bien las ampollas",
    "texto": "Mantén pies y calcetines secos y protege las zonas de roce. Si sale una ampolla, drénala con aguja estéril, desinfecta y no arranques la piel. Si se infecta, acude al médico.",
    "fuente": "https://www.gronze.com/camino-de-santiago/problemas-fisicos"
  },
  {
    "id": "calor",
    "titulo": "Cuidado con el calor",
    "texto": "Evita caminar en las horas centrales, usa sombrero, bebe agua a menudo aunque no tengas sed y acorta etapas en días de calor intenso.",
    "fuente": "https://www.gronze.com/camino-de-santiago/problemas-fisicos"
  },
  {
    "id": "transporte-mochila",
    "titulo": "Existe transporte de mochilas",
    "texto": "Servicios como Paq Mochila de Correos llevan la mochila de un alojamiento al siguiente. Consulta en su web las rutas y fechas disponibles.",
    "fuente": "https://www.elcaminoconcorreos.com/es/transporte-mochilas"
  }
];
