package app.yagora.burbuja

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Outline
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.provider.Settings
import android.text.TextUtils
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.ViewOutlineProvider
import android.view.WindowManager
import android.widget.Chronometer
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.ProcessLifecycleOwner
import kotlin.math.abs

/**
 * Burbuja con la etapa en marcha, encima de las demás apps. Solo se ve con
 * Yagora en segundo plano. No enseña el contenido de ningún mensaje y no guarda
 * nada. Todo se usa desde el hilo principal.
 */
@SuppressLint("ViewConstructor")
class VentanaFlotante(
  private val context: Context,
  private val alRefrescar: () -> Unit,
  private val alQuitar: () -> Unit
) : DefaultLifecycleObserver {
  private val gestor = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
  private val energia = context.getSystemService(Context.POWER_SERVICE) as PowerManager
  private val reloj = Handler(Looper.getMainLooper())
  private val ciclo = ProcessLifecycleOwner.get().lifecycle

  private var datos: Datos? = null
  private var raiz: LinearLayout? = null
  private var desplegada = false
  /** La persona la ha quitado: no vuelve hasta la próxima vez que se ponga en marcha. */
  private var descartada = false
  private var ultimoRefresco = 0L

  private val sitio = WindowManager.LayoutParams(
    WRAP_CONTENT,
    WRAP_CONTENT,
    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
    // Sin foco: el teclado y los gestos siguen siendo de la app de debajo.
    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
    PixelFormat.TRANSLUCENT
  ).apply {
    gravity = Gravity.TOP or Gravity.END
    y = dp(160)
  }

  private val tic = object : Runnable {
    override fun run() {
      val ahora = SystemClock.elapsedRealtime()
      // Con la pantalla apagada nadie la mira: no se gasta batería ni datos.
      if (energia.isInteractive && (ultimoRefresco == 0L || ahora - ultimoRefresco >= CADA_MS)) {
        ultimoRefresco = ahora
        alRefrescar()
      }
      reloj.postDelayed(this, TIC_MS)
    }
  }

  init {
    ciclo.addObserver(this)
  }

  override fun onStart(owner: LifecycleOwner) {
    esconder()
    // Al volver a salir, mirar enseguida: aquí se han podido leer chats.
    ultimoRefresco = 0L
  }

  override fun onStop(owner: LifecycleOwner) = pintar()

  fun mostrar(nuevos: Datos) {
    datos = nuevos
    pintar()
  }

  fun cerrar() {
    datos = null
    esconder()
    ciclo.removeObserver(this)
  }

  private fun esconder() {
    reloj.removeCallbacks(tic)
    raiz?.let { runCatching { gestor.removeView(it) } }
    raiz = null
    desplegada = false
    arrastrando = false
  }

  private fun pintar() {
    val d = datos ?: return
    if (descartada || ciclo.currentState.isAtLeast(Lifecycle.State.STARTED)) return
    if (!Settings.canDrawOverlays(context)) return esconder()
    val vista = raiz ?: LinearLayout(context).also {
      it.orientation = LinearLayout.VERTICAL
      // El permiso se puede quitar justo ahora: entonces, sin burbuja.
      if (runCatching { gestor.addView(it, sitio) }.isFailure) return
      raiz = it
      reloj.removeCallbacks(tic)
      reloj.post(tic)
    }
    // Mientras se arrastra no se rehace: se perdería el dedo.
    if (arrastrando) return
    vista.removeAllViews()
    vista.gravity = if (aLaDerecha()) Gravity.END else Gravity.START
    vista.addView(bola(d))
    if (desplegada) vista.addView(panel(d))
  }

  private fun aLaDerecha() = sitio.gravity and Gravity.HORIZONTAL_GRAVITY_MASK == Gravity.END and Gravity.HORIZONTAL_GRAVITY_MASK

  private fun bola(d: Datos): View {
    val marco = FrameLayout(context).apply {
      setPadding(dp(4), dp(4), dp(4), dp(4))
      contentDescription = d.descripcion
      isClickable = true
    }
    marco.addView(
      ImageView(context).apply {
        setImageDrawable(context.packageManager.getApplicationIcon(context.packageName))
        clipToOutline = true
        outlineProvider = object : ViewOutlineProvider() {
          override fun getOutline(view: View, outline: Outline) = outline.setOval(0, 0, view.width, view.height)
        }
        elevation = dp(4).toFloat()
      },
      FrameLayout.LayoutParams(dp(56), dp(56))
    )
    if (d.total > 0) {
      marco.addView(
        texto(if (d.total > 99) "99+" else d.total.toString(), Color.WHITE, 12f, true).apply {
          gravity = Gravity.CENTER
          minWidth = dp(22)
          minHeight = dp(22)
          setPadding(dp(5), 0, dp(5), 0)
          background = fondo(ROJO, 11)
          elevation = dp(6).toFloat()
        },
        FrameLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT, Gravity.TOP or Gravity.END)
      )
    }
    marco.setOnClickListener {
      desplegada = !desplegada
      pintar()
    }
    marco.setOnTouchListener(Arrastre())
    return marco
  }

  private fun panel(d: Datos): View {
    val textoColor = color(d.texto)
    val caja = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(16), dp(14), dp(16), dp(8))
      background = fondo(color(d.fondo), 18)
      elevation = dp(6).toFloat()
    }
    caja.addView(texto(d.etapa, textoColor, 15f, true).apply { maxLines = 2 })
    caja.addView(
      Chronometer(context).apply {
        base = SystemClock.elapsedRealtime() - d.tiempoMs.toLong()
        setTextColor(color(d.acento))
        textSize = 24f
        typeface = Typeface.DEFAULT_BOLD
        start()
      }
    )
    caja.addView(texto(d.avance, color(d.tenue), 14f, false))
    if (d.total > 0) {
      caja.addView(texto(d.resumenChats, textoColor, 14f, true).apply { setPadding(0, dp(10), 0, 0) })
      for (chat in d.chats) {
        caja.addView(boton("${chat.nombre} · ${chat.cuantos}", color(d.acento)) { abrir(chat.ruta) })
      }
    }
    val pie = LinearLayout(context).apply { orientation = LinearLayout.HORIZONTAL }
    pie.addView(boton(d.abrir, color(d.acento)) { abrir("hoy") })
    pie.addView(
      boton(d.quitar, color(d.tenue)) {
        descartada = true
        esconder()
        alQuitar()
      }.apply { setPadding(dp(24), dp(12), 0, dp(12)) }
    )
    caja.addView(pie)
    val margen = dp(4)
    return FrameLayout(context).apply {
      setPadding(margen, 0, margen, margen)
      addView(caja, FrameLayout.LayoutParams(dp(260), WRAP_CONTENT))
    }
  }

  /** Abre una pantalla de Yagora. Si tiene el bloqueo puesto, antes pide la huella. */
  private fun abrir(ruta: String) {
    // Se esconde al abrirse la app, no antes: Android puede exigir una ventana a la vista para abrirla.
    runCatching {
      context.startActivity(
        Intent(Intent.ACTION_VIEW, Uri.parse("yagora://$ruta"))
          .setPackage(context.packageName)
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }
  }

  private fun texto(t: String, c: Int, sp: Float, negrita: Boolean) = TextView(context).apply {
    text = t
    setTextColor(c)
    textSize = sp
    ellipsize = TextUtils.TruncateAt.END
    if (negrita) typeface = Typeface.DEFAULT_BOLD
  }

  private fun boton(t: String, c: Int, alTocar: () -> Unit) = texto(t, c, 14f, true).apply {
    setPadding(0, dp(12), 0, dp(12))
    maxLines = 1
    setOnClickListener { alTocar() }
  }

  private fun fondo(c: Int, radio: Int) = GradientDrawable().apply {
    setColor(c)
    cornerRadius = dp(radio).toFloat()
  }

  private fun color(hex: String) = runCatching { Color.parseColor(hex) }.getOrDefault(Color.DKGRAY)

  private fun dp(n: Int) = (n * context.resources.displayMetrics.density).toInt()

  private var arrastrando = false

  /** Mover la burbuja con el dedo. Al soltarla se pega al lado más cercano. */
  private inner class Arrastre : View.OnTouchListener {
    private val minimo = ViewConfiguration.get(context).scaledTouchSlop
    private var tocaX = 0f
    private var tocaY = 0f
    private var desdeX = 0
    private var desdeY = 0

    override fun onTouch(v: View, e: MotionEvent): Boolean {
      val vista = raiz ?: return false
      when (e.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          tocaX = e.rawX
          tocaY = e.rawY
          desdeX = if (aLaDerecha()) ancho() - vista.width else 0
          desdeY = sitio.y
        }
        MotionEvent.ACTION_MOVE -> {
          val dx = e.rawX - tocaX
          val dy = e.rawY - tocaY
          if (!arrastrando && abs(dx) < minimo && abs(dy) < minimo) return true
          arrastrando = true
          sitio.gravity = Gravity.TOP or Gravity.START
          sitio.x = desdeX + dx.toInt()
          sitio.y = (desdeY + dy.toInt()).coerceIn(0, maxOf(0, alto() - vista.height))
          runCatching { gestor.updateViewLayout(vista, sitio) }
        }
        MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
          if (!arrastrando) {
            if (e.actionMasked == MotionEvent.ACTION_UP) v.performClick()
            return true
          }
          arrastrando = false
          val derecha = sitio.x + vista.width / 2 > ancho() / 2
          sitio.gravity = Gravity.TOP or (if (derecha) Gravity.END else Gravity.START)
          sitio.x = 0
          runCatching { gestor.updateViewLayout(vista, sitio) }
          pintar()
        }
      }
      return true
    }

    private fun ancho() = context.resources.displayMetrics.widthPixels
    private fun alto() = context.resources.displayMetrics.heightPixels
  }

  private companion object {
    const val TIC_MS = 30_000L
    const val CADA_MS = 120_000L
    val ROJO = Color.parseColor("#C6483A")
  }
}
