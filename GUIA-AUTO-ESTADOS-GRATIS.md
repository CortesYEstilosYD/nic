# Guía Paso a Paso — Estados Automáticos Diarios a Costo $0 (Barbería Cortes y Estilos YD)

Esta solución está diseñada para que **no pagues $0.01 adicional** ni en AWS ni en Meta:

- **Motor diario automático:** GitHub Actions (gratis hasta 2,000 min/mes; este flujo usa ~3 min/mes).
- **Web en vivo + botón WhatsApp Business:** Tu sitio actual en AWS Amplify (`https://cortesyestilos.amplify.app`, plan Basic $0/mes).
- **Historias automáticas en Facebook (y opcional Instagram):** API oficial de Meta (gratis).
- **Estados de WhatsApp Business y TikTok (sin riesgo de bloqueo):** Tarjeta de 2 toques dentro de tu propio `Panel Admin Citas` + envío opcional gratis por Telegram.

---

## Qué quedó listo en tu carpeta local `cortesyestilosyd`

1. **`stories/story-lunes.jpg` … `story-domingo.jpg`** — 7 diseños verticales (`1080×1920`) con el estilo oficial de Barbería YD, horario exacto de cada día (Lun–Vie `10:00 AM - 7:00 PM`, Sáb–Dom `9:00 AM - 8:00 PM`), dirección en El Crucero y WhatsApp `+505 8876-7598`.
2. **`.github/workflows/auto-story-diario.yml`** — Cron automático diario a la hora de Nicaragua (`America/Managua`):
   - **Lunes a Viernes:** 10:00 AM (`0 16 * * 1-5` UTC)
   - **Sábado y Domingo:** 9:00 AM (`0 15 * * 0,6` UTC)
3. **`scripts/publicar-estado-diario.mjs`** — Script sin dependencias externas que publica automáticamente la imagen del día en las **Historias de tu Página de Facebook** (y opcionalmente en Instagram Stories + aviso por Telegram).
4. **`index.html` actualizado** (sin tocar `AMPLIFY_BACKEND`):
   - Insignia en vivo en el Hero: muestra **🟢 ATENDIENDO AHORA** o **Cerrado / Próxima apertura** según la hora real de Nicaragua, con enlace directo a WhatsApp Business.
   - Botón flotante de **WhatsApp Business** en la esquina inferior derecha.
   - Tarjeta **Estado de Hoy (WhatsApp Business & TikTok)** dentro de `🔒 Panel Admin Citas` para compartir o guardar la imagen del día desde tu celular en 2 toques.

---

## Paso 1 — Subir los archivos a tu repositorio de GitHub (`CortesYEstilosYD/nic`)

Sube estos archivos a la rama `main` de https://github.com/CortesYEstilosYD/nic (puedes subirlos desde https://github.com/CortesYEstilosYD/nic/upload/main o con Git):

- `index.html` *(reemplaza el actual)*
- Carpeta `stories/` *(los 7 archivos `story-*.jpg`)*
- Carpeta `scripts/` *(`publicar-estado-diario.mjs`)*
- Carpeta `.github/workflows/` *(`auto-story-diario.yml`)*

> En ~15–30 segundos AWS Amplify actualizará automáticamente https://cortesyestilos.amplify.app.
> **Nota importante sobre GitHub web upload:** Si subes archivos desde el navegador, a veces GitHub ignora carpetas que empiezan con punto (`.github`). En ese caso, crea el workflow directamente en GitHub: clic en **Add file → Create new file**, escribe `.github/workflows/auto-story-diario.yml` y pega el contenido del archivo.

---

## Paso 2 — Obtener tu Token Permanente de Facebook (1 sola vez, gratis)

1. Entra a **Meta for Developers**: https://developers.facebook.com/apps/
2. Clic en **Crear app** → elige **Negocios (Business)** (o **Otros → Negocios**) → ponle nombre `Barberia YD Auto Estados` y crea la app.
3. Abre el **Explorador de la API Graph**: https://developers.facebook.com/tools/explorer/
   - En **Aplicación de Meta**, elige `Barberia YD Auto Estados`.
   - En **Usuario o página**, deja **Token de usuario**.
   - En **Permisos**, agrega:
     - `pages_show_list`
     - `pages_read_engagement`
     - `pages_manage_posts`
     - *(Opcional si también quieres Instagram Stories automáticas)*: `instagram_basic` y `instagram_content_publish`.
   - Clic en **Generar token de acceso** y autoriza tu **Página de negocio de Barbería YD**.
4. Convierte ese token en un **Token de Página permanente (que no expira)**:
   - Copia el token generado y pégalo en el **Depurador de tokens**: https://developers.facebook.com/tools/debug/accesstoken/
   - Clic en **Depurar** → baja hasta abajo y presiona **Extender token de acceso** (copia ese nuevo token de usuario de 60 días).
   - Regresa al **Explorador de la API Graph**, pega ese token extendido en el campo *Token de acceso* y ejecuta la consulta:
     ```
     me/accounts?fields=id,name,access_token,instagram_business_account
     ```
   - En la respuesta verás tu Página de Barbería YD:
     - **`id`** → este es tu **`FB_PAGE_ID`**
     - **`access_token`** → este es tu **`FB_PAGE_ACCESS_TOKEN`** *(si lo verificas en el Depurador de tokens, verás que dice **Caduca: Nunca**).*
     - *(Opcional)* `instagram_business_account.id` → este es tu **`IG_USER_ID`** si tu Instagram profesional está conectado a la Página.

---

## Paso 3 — Guardar los secretos en GitHub (gratis y seguro)

1. Abre: https://github.com/CortesYEstilosYD/nic/settings/secrets/actions
2. Clic en **New repository secret** y agrega estos dos secretos obligatorios:
   - **`FB_PAGE_ID`** → pega el ID numérico de tu Página.
   - **`FB_PAGE_ACCESS_TOKEN`** → pega el token permanente de la Página.
3. *(Opcional — 100% gratis)* Si quieres **Instagram Stories automáticas**, agrega también:
   - **`IG_USER_ID`** → pega el ID de `instagram_business_account`.
4. *(Opcional — 100% gratis)* Si quieres recibir cada mañana la imagen en **Telegram** para subirla a tu Estado de WhatsApp y TikTok, agrega:
   - **`TELEGRAM_BOT_TOKEN`** *(creando un bot gratis con `@BotFather` en Telegram)*
   - **`TELEGRAM_CHAT_ID`** *(tu chat ID de Telegram)*

---

## Paso 4 — Probar la publicación ahora mismo

1. Entra a: https://github.com/CortesYEstilosYD/nic/actions
2. En el menú izquierdo, clic en **Publicar Estado Diario (Barbería YD)**.
3. Clic en **Run workflow**:
   - Primera prueba segura: marca **`dry_run = true`** → confirma que sale en verde.
   - Publicación real: vuelve a dar **Run workflow** con **`dry_run = false`** → en ~10 segundos verás la Historia publicada en tu Página de Facebook.

A partir de ahí, GitHub publicará todos los días automáticamente a tu hora de apertura.

---

## Paso 5 — Unir tu WhatsApp Business y publicar en Estados de WhatsApp / TikTok

1. **Conectar WhatsApp Business a tu Página de Facebook (gratis, nativo de Meta):**
   - Entra a tu Página de Facebook → **Configuración → Cuentas vinculadas → WhatsApp**.
   - Ingresa tu número de WhatsApp Business **`+505 8876-7598`** y confirma el código que te llega.
   - Activa el botón de **WhatsApp** en tu Página para que quienes vean tus Historias puedan escribirte directo.
2. **Subir la misma imagen a tu Estado de WhatsApp Business y TikTok en 2 toques (sin riesgo de baneo):**
   - Abre https://cortesyestilos.amplify.app en tu celular → baja a **`🔒 Panel Admin Citas`** → inicia sesión.
   - Verás arriba la tarjeta **Estado de Hoy (WhatsApp Business & TikTok)** con la imagen exacta del día:
     - Toca **Compartir / Guardar Imagen** para enviarla directo a WhatsApp o TikTok.
     - Toca **Copiar Texto del Día** si quieres pegar el horario y enlace en la descripción.
3. **Personalizar tus fotos cuando quieras:**
   - Solo reemplaza cualquiera de las imágenes dentro de `stories/story-lunes.jpg` … `story-domingo.jpg` en GitHub manteniendo el mismo nombre (formato vertical `1080×1920`).
