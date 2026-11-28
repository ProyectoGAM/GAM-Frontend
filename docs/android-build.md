# APK Android

La web mantiene `/api/v1` relativo. El APK incorpora un origen configurado al compilar y concatena `/api/v1`; cambiar el servidor requiere recompilar y reinstalar. El origen no debe incluir una ruta ni credenciales. La configuración se aplica a todo el cliente API, incluida la autenticación y las notificaciones.

## Desarrollo en la red local

1. Iniciar el compose de desarrollo conjunto desde la raíz del proyecto. La PC y el teléfono deben estar en la misma red. Identificar la IP local de la PC (`ip -4 -br addr`).
2. Desde `GAM-Frontend`, levantar el proxy independiente, sustituyendo la IP de ejemplo:

   ```bash
   docker run -d --name gam-android-dev-proxy --network gam-dev_gam-dev \
     -p 192.168.1.9:8081:8080 \
     -v "$PWD/android/dev/nginx.conf:/etc/nginx/nginx.conf:ro" \
     nginxinc/nginx-unprivileged:1.28-alpine
   ```

   El proxy reenvía al gateway existente y autoriza el origen `https://localhost` del WebView. No modifica los puertos ni la configuración del resto de los servicios. Para detenerlo y eliminarlo: `docker rm -f gam-android-dev-proxy`.
3. Desde la raíz del proyecto, construir los recursos y sincronizar Capacitor dentro de Docker, usando la misma IP:

   ```bash
   docker compose -f compose.dev.yaml exec -T \
     -e GAM_API_ORIGIN=http://192.168.1.9:8081 \
     -e GAM_ANDROID_ALLOW_HTTP=true frontend npm run build:android
   ```

4. Compilar `android/` con JDK 21, Android SDK y Gradle: `./gradlew assembleDebug`. El resultado es `android/app/build/outputs/apk/debug/app-debug.apk`. Se puede instalar con `adb install -r <ruta-al-apk>` o descargarlo en el teléfono. El debug usa una firma de desarrollo y permite HTTP: úsalo solamente en redes y con datos de prueba confiables. Android 7 o posterior es requerido.

## Producción

Usar `GAM_API_ORIGIN=https://servidor.example.com` y ejecutar `npm run build:android` sin `GAM_ANDROID_ALLOW_HTTP`. Publicar el gateway con TLS válido y configurar CORS del backend para permitir el origen `https://localhost` además de los orígenes web existentes; configurar también el origen permitido en Reverb. El APK de producción requiere firma de lanzamiento propia y no debe habilitar contenido mixto ni tráfico HTTP. La clave de firma no debe subirse al repositorio.
