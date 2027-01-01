import { tr } from ".";

/**
 * Mensajes que la base de datos devuelve pensados para la persona (límites,
 * código P0001). Llegan en español; aquí se traducen. Esta lista existe para
 * que el test de traducciones los encuentre.
 */
export function catalogoServidor(): string[] {
  return [
    tr("El grupo está completo."),
    tr("El nombre no se puede cambiar."),
    tr("Abrir globos forma parte del Pase del Camino."),
    tr("Las cuentas han cambiado mientras tanto. Revísalas y vuelve a intentarlo."),
    tr("Este grupo ya tiene el máximo de gastos."),
    tr("Has apuntado muchos gastos hoy. Inténtalo mañana."),
    tr("El grupo ya está completo."),
    tr("No puede haber menos plazas que integrantes."),
    tr("Revisa las fechas: el viaje puede durar 90 días como mucho y no puede haber terminado ya."),
    tr("Has invitado a mucha gente hoy. Vuelve mañana."),
    tr("Has creado muchos grupos hoy. Vuelve a intentarlo mañana."),
    tr("Tienes muchas solicitudes pendientes. Espera a que te respondan."),
    tr("Has pedido plaza en muchos grupos hoy. Vuelve a intentarlo mañana."),
    tr("Has enviado muchas opiniones hoy. Vuelve mañana."),
    tr("Escribe tu opinión (hasta 1.000 caracteres)."),
    tr("Volver a ver los grupos que descartaste es parte del Pase del Camino."),
    tr("La presentación puede tener como mucho 280 caracteres."),
    tr("Espera a que te responda: puedes enviar hasta 3 mensajes antes de su primera respuesta."),
    tr("Solo puedes cambiar el género una vez al mes."),
    tr("Pon un sitio (hasta 80 caracteres) y una nota corta."),
    tr("Elige una fecha entre hoy y los próximos 60 días."),
    tr("Has propuesto muchas quedadas hoy. Vuelve a intentarlo mañana."),
    tr("Ya organizas 3 grupos. Cierra alguno antes de crear otro."),
    tr("Ya has cambiado tu etapa 3 veces hoy. Vuelve a intentarlo mañana."),
    tr("Ya has buscado gente cerca en 2 zonas en las últimas 24 horas. Vuelve a intentarlo más tarde."),
    tr("Podrás buscar gente cerca cuando estés haciendo el Camino."),
    tr("Podrás buscar gente cerca un día después de crear tu cuenta."),
    tr("Podrás marcar tu etapa cuando estés haciendo el Camino (entre tu fecha de salida y el final de tu viaje)."),
    tr("Has cambiado tu viaje muchas veces hoy. Vuelve a intentarlo mañana."),
    tr("Has cambiado tus permisos muchas veces hoy. Vuelve a intentarlo mañana."),
    tr("Has cambiado tu respuesta muchas veces."),
    tr("Has elegido a mucha gente hoy. Vuelve mañana."),
    tr("Has propuesto muchos chats hoy. Vuelve mañana."),
    tr("Vas muy rápido. Espera un poco antes de seguir escribiendo."),
    tr("Has enviado muchas denuncias hoy. Si es urgente, llama al 112."),
    tr("Ya has aportado muchas pruebas a esta denuncia."),
    tr("Pon primero una foto de perfil en la que se te vea la cara."),
    tr("Tu perfil ya está verificado."),
    tr("Otra persona de moderación tiene que revisar tu verificación."),
    tr("Ya tienes una verificación en revisión."),
    tr("Has pedido muchas verificaciones. Vuelve a intentarlo dentro de unos días."),
    tr("No se ha recibido el selfie."),
    tr("Empieza otra vez la verificación."),
    tr("Esa verificación ya no está pendiente"),
  ];
}

/** Traduce un mensaje del servidor (si no lo conocemos, se queda tal cual). */
export function trServidor(mensaje: string): string {
  return tr(mensaje);
}
