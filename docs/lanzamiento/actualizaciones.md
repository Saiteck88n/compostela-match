# Actualizar la app instalada sin pasar por la tienda

La app de Android busca una actualización al abrirse, la descarga en segundo plano y la
aplica **la siguiente vez que se abre**. Usa EAS Update (Expo).

## Qué puede ir así y qué no

- **Sí:** textos, pantallas, arreglos y funciones hechas solo con JavaScript.
- **No:** piezas nativas nuevas o actualizadas, permisos, iconos y cambios de `app.json`.
  Eso necesita **subir `version`** en `apps/mobile/app.json`, compilar y pasar por Google Play.

Una actualización solo llega a las apps con **la misma `version`**. Si se cambia algo
nativo y no se sube `version`, la app instalada podría recibir código que no sabe
ejecutar y cerrarse. Es la regla más importante de este documento.

Tampoco sirve para cambiar de propósito la app sin que Google la revise: lo que cambie
la ficha o los datos que se recogen va por la tienda.

## Publicar

Desde `main`, limpio, con el CI en verde y con permiso del propietario:

```bash
cd apps/mobile
npm run publicar:actualizacion -- --message "Qué cambia"
```

Para volver atrás: `npx eas-cli@28.5.0 update:rollback` (pregunta a qué versión).

La versión de `eas-cli` va fijada a propósito: se ejecuta con la sesión de Expo abierta.
Antes de la primera, probar en el canal `preview` y comprobar que el entorno `production`
de EAS tiene las dos variables `EXPO_PUBLIC_SUPABASE_*`: sin ellas la app queda sin cuentas.

## Seguridad

Quien entre en la cuenta de Expo puede enviar código a todos los móviles. La firma propia
de las actualizaciones solo está en planes de pago, así que la cuenta de Expo tiene que
tener **verificación en dos pasos** y no se crean tokens de acceso sin necesidad.

Si alguien entra en la cuenta: cambiar la contraseña, cerrar las sesiones, revocar los
tokens, volver a la última actualización buena y cerrar las sesiones de Supabase.

## Límites del plan gratis (consultado el 25/12/2026)

1.000 usuarios al mes que descarguen alguna actualización y 100 GB de descarga. No cobra
excesos; la documentación no aclara si al pasarse deja de repartir actualizaciones.

Fuentes: [EAS Update](https://docs.expo.dev/eas-update/introduction/),
[precios](https://expo.dev/pricing),
[declaraciones para las tiendas](https://docs.expo.dev/eas-update/store-privacy-declarations/).
