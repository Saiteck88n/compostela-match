// Textos de los avisos en los 9 idiomas de la app. Nunca incluyen el
// contenido de un mensaje: solo quién y dónde.
export type TipoAviso = "mensaje" | "mensaje_grupo" | "solicitud" | "aceptado" | "conexion" | "etapa" | "globo";

type Plantilla = Record<TipoAviso, [string, string]>;

const T: Record<string, Plantilla> = {
  es: {
    mensaje: ["Mensaje nuevo", "{de} te ha escrito"],
    mensaje_grupo: ["{grupo}", "Mensaje nuevo de {de}"],
    solicitud: ["Petición de plaza", "{de} quiere unirse a {grupo}"],
    aceptado: ["¡Estás dentro!", "Te han aceptado en {grupo}"],
    conexion: ["¡Conexión nueva!", "{de} también quiere caminar contigo"],
    etapa: ["Más peregrinos en tu etapa", "Alguien más camina hoy tu etapa. Mira cuánta gente hay."],
    globo: ["Quieren caminar contigo", "Alguien te ha elegido. Entra en Descubre para verlo."],
  },
  en: {
    mensaje: ["New message", "{de} wrote to you"],
    mensaje_grupo: ["{grupo}", "New message from {de}"],
    solicitud: ["Spot request", "{de} wants to join {grupo}"],
    aceptado: ["You're in!", "You've been accepted into {grupo}"],
    conexion: ["New connection!", "{de} also wants to walk with you"],
    etapa: ["More pilgrims on your stage", "Someone else is walking your stage today. See how many people there are."],
    globo: ["Someone wants to walk with you", "Someone picked you. Open Discover to see who."],
  },
  fr: {
    mensaje: ["Nouveau message", "{de} t'a écrit"],
    mensaje_grupo: ["{grupo}", "Nouveau message de {de}"],
    solicitud: ["Demande de place", "{de} veut rejoindre {grupo}"],
    aceptado: ["Tu es dedans !", "Tu as été accepté·e dans {grupo}"],
    conexion: ["Nouvelle connexion !", "{de} veut aussi marcher avec toi"],
    etapa: ["Plus de pèlerins sur ton étape", "Quelqu'un d'autre marche ton étape aujourd'hui. Regarde combien vous êtes."],
    globo: ["On veut marcher avec toi", "Quelqu'un t'a choisi·e. Ouvre Découvrir pour voir qui."],
  },
  it: {
    mensaje: ["Nuovo messaggio", "{de} ti ha scritto"],
    mensaje_grupo: ["{grupo}", "Nuovo messaggio da {de}"],
    solicitud: ["Richiesta di posto", "{de} vuole unirsi a {grupo}"],
    aceptado: ["Sei dentro!", "Sei stato accettato in {grupo}"],
    conexion: ["Nuova connessione!", "Anche {de} vuole camminare con te"],
    etapa: ["Più pellegrini nella tua tappa", "Qualcun altro cammina oggi la tua tappa. Guarda quante persone ci sono."],
    globo: ["Vogliono camminare con te", "Qualcuno ti ha scelto. Apri Scopri per vedere chi è."],
  },
  de: {
    mensaje: ["Neue Nachricht", "{de} hat dir geschrieben"],
    mensaje_grupo: ["{grupo}", "Neue Nachricht von {de}"],
    solicitud: ["Platzanfrage", "{de} möchte {grupo} beitreten"],
    aceptado: ["Du bist dabei!", "Du wurdest in {grupo} aufgenommen"],
    conexion: ["Neue Verbindung!", "{de} möchte auch mit dir gehen"],
    etapa: ["Mehr Pilger auf deiner Etappe", "Heute geht noch jemand deine Etappe. Schau, wie viele es sind."],
    globo: ["Jemand möchte mit dir gehen", "Jemand hat dich ausgewählt. Öffne Entdecken und sieh nach."],
  },
  pt: {
    mensaje: ["Mensagem nova", "{de} escreveu-te"],
    mensaje_grupo: ["{grupo}", "Mensagem nova de {de}"],
    solicitud: ["Pedido de lugar", "{de} quer juntar-se a {grupo}"],
    aceptado: ["Estás dentro!", "Foste aceite em {grupo}"],
    conexion: ["Nova ligação!", "{de} também quer caminhar contigo"],
    etapa: ["Mais peregrinos na tua etapa", "Mais alguém caminha hoje a tua etapa. Vê quantas pessoas há."],
    globo: ["Querem caminhar contigo", "Alguém te escolheu. Abre Descobrir para ver quem é."],
  },
  zh: {
    mensaje: ["新消息", "{de} 给你发了消息"],
    mensaje_grupo: ["{grupo}", "{de} 发来新消息"],
    solicitud: ["加入申请", "{de} 想加入 {grupo}"],
    aceptado: ["你已加入！", "你已被 {grupo} 接受"],
    conexion: ["新的同行者！", "{de} 也想和你一起走"],
    etapa: ["你的路段有更多朝圣者", "今天还有人走你这一段。看看有多少人。"],
    globo: ["有人想和你一起走", "有人选择了你。打开“发现”看看是谁。"],
  },
  ko: {
    mensaje: ["새 메시지", "{de}님이 메시지를 보냈어요"],
    mensaje_grupo: ["{grupo}", "{de}님의 새 메시지"],
    solicitud: ["참가 요청", "{de}님이 {grupo}에 참가하고 싶어해요"],
    aceptado: ["참가 확정!", "{grupo}에 참가가 승인되었어요"],
    conexion: ["새로운 연결!", "{de}님도 함께 걷고 싶어해요"],
    etapa: ["내 구간에 순례자가 더 있어요", "오늘 다른 사람도 같은 구간을 걸어요. 몇 명인지 확인해 보세요."],
    globo: ["함께 걷고 싶어 하는 사람이 있어요", "누군가 나를 선택했어요. 탐색에서 확인해 보세요."],
  },
  ja: {
    mensaje: ["新しいメッセージ", "{de}さんからメッセージが届きました"],
    mensaje_grupo: ["{grupo}", "{de}さんから新しいメッセージ"],
    solicitud: ["参加リクエスト", "{de}さんが{grupo}に参加を希望しています"],
    aceptado: ["参加決定！", "{grupo}への参加が承認されました"],
    conexion: ["新しいつながり！", "{de}さんもあなたと歩きたいそうです"],
    etapa: ["あなたのステージに巡礼者が増えました", "今日、ほかにも同じステージを歩く人がいます。何人いるか見てみましょう。"],
    globo: ["あなたと歩きたい人がいます", "誰かがあなたを選びました。「見つける」で確認しましょう。"],
  },
};

export function textoAviso(tipo: TipoAviso, idioma: string, de: string, grupo: string) {
  const [titulo, cuerpo] = (T[idioma] ?? T.es)[tipo];
  const poner = (s: string) => s.replaceAll("{de}", de).replaceAll("{grupo}", grupo);
  return { titulo: poner(titulo), cuerpo: poner(cuerpo) };
}
