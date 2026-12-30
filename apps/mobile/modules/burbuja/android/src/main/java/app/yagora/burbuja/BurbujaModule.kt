package app.yagora.burbuja

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

/** Un chat con mensajes sin leer. `ruta` es la pantalla de Yagora que lo abre. */
class ChatNuevo : Record {
  @Field val nombre: String = ""
  @Field val cuantos: Int = 0
  @Field val ruta: String = ""
}

/** Lo que enseña la burbuja. Los textos llegan ya traducidos. */
class Datos : Record {
  @Field val etapa: String = ""
  @Field val avance: String = ""
  @Field val tiempoMs: Double = 0.0
  @Field val total: Int = 0
  @Field val chats: List<ChatNuevo> = emptyList()
  @Field val resumenChats: String = ""
  @Field val abrir: String = ""
  @Field val quitar: String = ""
  @Field val descripcion: String = ""
  @Field val fondo: String = "#FFFFFF"
  @Field val texto: String = "#000000"
  @Field val tenue: String = "#555555"
  @Field val acento: String = "#1F4A73"
}

class BurbujaModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val principal = Handler(Looper.getMainLooper())
  private var ventana: VentanaFlotante? = null

  override fun definition() = ModuleDefinition {
    Name("Burbuja")

    // Toca mirar si hay mensajes nuevos; la persona ha quitado la ventana.
    Events("alRefrescar", "alQuitar")

    Function("tienePermiso") { Settings.canDrawOverlays(context) }

    // Android no deja pedir este permiso con un diálogo: se da en su pantalla de Ajustes.
    // Devuelve false si este móvil no tiene esa pantalla.
    Function("abrirPermiso") {
      runCatching {
        context.startActivity(
          Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${context.packageName}"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
      }.isSuccess
    }

    AsyncFunction("mostrar") { datos: Datos ->
      val v = ventana ?: VentanaFlotante(context.applicationContext, { sendEvent("alRefrescar") }, { sendEvent("alQuitar") }).also { ventana = it }
      v.mostrar(datos)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("quitar") {
      ventana?.cerrar()
      ventana = null
    }.runOnQueue(Queues.MAIN)

    OnDestroy {
      principal.post {
        ventana?.cerrar()
        ventana = null
      }
    }
  }
}
