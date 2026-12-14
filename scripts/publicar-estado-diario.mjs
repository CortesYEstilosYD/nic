import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const GRAPH_API_VERSION = 'v22.0';
const TIMEZONE = 'America/Managua';
const SITE_BASE_URL = (process.env.SITE_BASE_URL || 'https://cortesyestilos.amplify.app').replace(/\/+$/, '');
const DRY_RUN = String(process.env.DRY_RUN || 'false').toLowerCase() === 'true';

const SCHEDULE_INFO = {
  lunes: { label: 'Lunes', hours: '10:00 AM - 7:00 PM' },
  martes: { label: 'Martes', hours: '10:00 AM - 7:00 PM' },
  miercoles: { label: 'Miércoles', hours: '10:00 AM - 7:00 PM' },
  jueves: { label: 'Jueves', hours: '10:00 AM - 7:00 PM' },
  viernes: { label: 'Viernes', hours: '10:00 AM - 7:00 PM' },
  sabado: { label: 'Sábado', hours: '9:00 AM - 8:00 PM' },
  domingo: { label: 'Domingo', hours: '9:00 AM - 8:00 PM' },
};

function getNicaraguaDaySlug() {
  const override = (process.env.DAY_OVERRIDE || 'auto').trim().toLowerCase();
  if (override && override !== 'auto' && SCHEDULE_INFO[override]) {
    return override;
  }

  const rawWeekday = new Intl.DateTimeFormat('es-NI', {
    timeZone: TIMEZONE,
    weekday: 'long',
  }).format(new Date());

  const normalized = rawWeekday
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (!SCHEDULE_INFO[normalized]) {
    throw new Error(`No se pudo mapear el día "${rawWeekday}" (normalizado: "${normalized}").`);
  }
  return normalized;
}

async function parseJsonSafe(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

async function publishFacebookPageStory({ pageId, token, imageBuffer, filename }) {
  console.log('1/2 Subiendo imagen sin publicar a Facebook Page...');
  const uploadForm = new FormData();
  uploadForm.append('published', 'false');
  uploadForm.append('access_token', token);
  uploadForm.append('source', new Blob([imageBuffer], { type: 'image/jpeg' }), filename);

  const uploadRes = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${pageId}/photos`, {
    method: 'POST',
    body: uploadForm,
  });
  const uploadData = await parseJsonSafe(uploadRes);

  if (!uploadRes.ok || !uploadData.id) {
    throw new Error(
      `Error subiendo foto a Facebook (${uploadRes.status}): ${JSON.stringify(uploadData)}. ` +
      'Verifica FB_PAGE_ID, FB_PAGE_ACCESS_TOKEN y el permiso pages_manage_posts.'
    );
  }

  const photoId = uploadData.id;
  console.log(`    Foto subida correctamente (photo_id=${photoId}).`);

  console.log('2/2 Publicando como Historia de Página de Facebook...');
  const storyBody = new URLSearchParams({
    photo_id: photoId,
    access_token: token,
  });

  const storyRes = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${pageId}/photo_stories`, {
    method: 'POST',
    body: storyBody,
  });
  const storyData = await parseJsonSafe(storyRes);

  if (!storyRes.ok || !storyData.success) {
    throw new Error(
      `Error publicando Historia en Facebook (${storyRes.status}): ${JSON.stringify(storyData)}.`
    );
  }

  console.log(`✅ Historia publicada en Facebook Page (post_id=${storyData.post_id || 'OK'}).`);
}

async function publishInstagramStory({ igUserId, token, imageUrl }) {
  console.log(`Publicando también en Instagram Stories (IG_USER_ID=${igUserId})...`);
  const createBody = new URLSearchParams({
    media_type: 'STORIES',
    image_url: imageUrl,
    access_token: token,
  });

  const createRes = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${igUserId}/media`, {
    method: 'POST',
    body: createBody,
  });
  const createData = await parseJsonSafe(createRes);

  if (!createRes.ok || !createData.id) {
    throw new Error(`Error creando contenedor de Instagram Story (${createRes.status}): ${JSON.stringify(createData)}`);
  }

  // Espera breve para que Meta procese la imagen desde Amplify
  await new Promise((r) => setTimeout(r, 4000));

  const pubBody = new URLSearchParams({
    creation_id: createData.id,
    access_token: token,
  });
  const pubRes = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${igUserId}/media_publish`, {
    method: 'POST',
    body: pubBody,
  });
  const pubData = await parseJsonSafe(pubRes);

  if (!pubRes.ok || !pubData.id) {
    throw new Error(`Error publicando Instagram Story (${pubRes.status}): ${JSON.stringify(pubData)}`);
  }

  console.log(`✅ Historia publicada en Instagram (id=${pubData.id}).`);
}

async function sendTelegramCopyForWhatsAppAndTikTok({ botToken, chatId, imageBuffer, filename, dayInfo }) {
  console.log('Enviando copia lista a tu Telegram privado para Estado de WhatsApp Business y TikTok...');
  const caption = [
    `💈 *Barbería Cortes y Estilos YD* — ${dayInfo.label}`,
    `🟢 Ya estamos atendiendo hoy: *${dayInfo.hours}*`,
    `📍 KM27 Carretera Sur, 2 cuadras arriba camino de Temoa, El Crucero`,
    `📱 WhatsApp Citas: https://wa.me/50588767598`,
    `📢 Canal WhatsApp: ${SITE_BASE_URL}/canal-whatsapp/`,
    `🌐 Web: ${SITE_BASE_URL}`,
    '',
    '👉 Guarda esta imagen y compártela en 2 toques en tu *Estado de WhatsApp Business*, en tu *Canal de WhatsApp* (https://whatsapp.com/channel/0029VbBAquS4IBh5Vpwjvb3c) y en *TikTok*.',
  ].join('\n');

  const form = new FormData();
  form.append('chat_id', chatId);
  form.append('caption', caption);
  form.append('parse_mode', 'Markdown');
  form.append('photo', new Blob([imageBuffer], { type: 'image/jpeg' }), filename);

  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
    method: 'POST',
    body: form,
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.ok) {
    throw new Error(`Error enviando copia por Telegram (${res.status}): ${JSON.stringify(data)}`);
  }
  console.log('✅ Imagen enviada a tu Telegram privado correctamente.');
}

async function publishTelegramPublicChannel({ botToken, channelId, imageBuffer, filename, dayInfo }) {
  console.log(`Publicando aviso diario en el Canal público de Telegram (${channelId})...`);
  const caption = [
    `💈 *¡Ya estamos atendiendo en Barbería Cortes y Estilos YD!*`,
    `🟢 *Horario hoy (${dayInfo.label}):* ${dayInfo.hours}`,
    `📍 KM27 Carretera Sur, 2 cuadras arriba camino de Temoa, El Crucero`,
    `📱 Aparta tu silla por WhatsApp: https://wa.me/50588767598`,
    `📢 Síguenos también en Canal de WhatsApp: ${SITE_BASE_URL}/canal-whatsapp/`,
    `🌐 Página web: ${SITE_BASE_URL}`,
  ].join('\n');

  const form = new FormData();
  form.append('chat_id', channelId);
  form.append('caption', caption);
  form.append('parse_mode', 'Markdown');
  form.append('photo', new Blob([imageBuffer], { type: 'image/jpeg' }), filename);

  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
    method: 'POST',
    body: form,
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.ok) {
    throw new Error(`Error publicando en Canal de Telegram (${res.status}): ${JSON.stringify(data)}`);
  }
  console.log(`✅ Aviso diario publicado en el Canal de Telegram ${channelId} (message_id=${data.result?.message_id || 'OK'}).`);
}

function getNicaraguaDateKey(dateObj = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(dateObj);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

async function alreadyPublishedTodayOnSchedule() {
  if (process.env.GITHUB_EVENT_NAME !== 'schedule') {
    return false;
  }
  const repo = (process.env.GITHUB_REPOSITORY || '').trim();
  const currentRunId = String(process.env.GITHUB_RUN_ID || '').trim();
  if (!repo) return false;

  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'barberia-yd-auto-story',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  try {
    const url = `https://api.github.com/repos/${repo}/actions/workflows/auto-story-diario.yml/runs?event=schedule&status=success&per_page=10`;
    const res = await fetch(url, { headers });
    if (!res.ok) return false;
    const data = await parseJsonSafe(res);
    const todayKey = getNicaraguaDateKey(new Date());

    const priorToday = (data.workflow_runs || []).find((run) => {
      if (String(run.id) === currentRunId) return false;
      if (run.conclusion !== 'success') return false;
      return getNicaraguaDateKey(new Date(run.created_at)) === todayKey;
    });

    if (priorToday) {
      console.log(`✅ Ya se publicó hoy (${todayKey}) en la ejecución automática #${priorToday.run_number}. Se omite este horario de respaldo para no duplicar.`);
      return true;
    }
  } catch (err) {
    console.warn('⚠️ No se pudo verificar duplicados en GitHub API (continuando):', err.message);
  }
  return false;
}

async function main() {
  if (await alreadyPublishedTodayOnSchedule()) {
    return;
  }

  const daySlug = getNicaraguaDaySlug();
  const dayInfo = SCHEDULE_INFO[daySlug];
  const filename = `story-${daySlug}.jpg`;
  const imagePath = path.join(REPO_ROOT, 'stories', filename);
  const publicImageUrl = `${SITE_BASE_URL}/stories/${filename}`;

  const imageBuffer = await fs.readFile(imagePath);

  console.log('====================================================');
  console.log(`💈 Barbería Cortes y Estilos YD — Auto-Estado Diario`);
  console.log(`📅 Día detectado (${TIMEZONE}): ${dayInfo.label} (${dayInfo.hours})`);
  console.log(`🖼️ Imagen seleccionada: ${filename} (${Math.round(imageBuffer.length / 1024)} KB)`);
  console.log(`🌐 URL pública en Amplify: ${publicImageUrl}`);
  console.log(`🧪 Modo prueba (DRY_RUN): ${DRY_RUN}`);
  console.log('====================================================');

  if (DRY_RUN) {
    console.log('✅ Validación completa en modo prueba. No se enviaron peticiones a Meta ni Telegram.');
    return;
  }

  const fbPageId = (process.env.FB_PAGE_ID || '').trim();
  const fbToken = (process.env.FB_PAGE_ACCESS_TOKEN || '').trim();
  const igUserId = (process.env.IG_USER_ID || '').trim();
  const tgToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const tgChatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
  const tgChannelId = (process.env.TELEGRAM_CHANNEL_ID || '').trim();

  if (!fbPageId || !fbToken) {
    throw new Error(
      'Faltan los secretos FB_PAGE_ID y/o FB_PAGE_ACCESS_TOKEN en GitHub Actions ' +
      '(Settings -> Secrets and variables -> Actions).'
    );
  }

  await publishFacebookPageStory({
    pageId: fbPageId,
    token: fbToken,
    imageBuffer,
    filename,
  });

  if (igUserId) {
    try {
      await publishInstagramStory({ igUserId, token: fbToken, imageUrl: publicImageUrl });
    } catch (err) {
      console.error('⚠️ Aviso: Facebook se publicó, pero Instagram falló:', err.message);
    }
  } else {
    console.log('ℹ️ IG_USER_ID no configurado; se omitió Instagram Stories.');
  }

  if (tgToken && tgChatId) {
    try {
      await sendTelegramCopyForWhatsAppAndTikTok({
        botToken: tgToken,
        chatId: tgChatId,
        imageBuffer,
        filename,
        dayInfo,
      });
    } catch (err) {
      console.error('⚠️ Aviso: falló el envío opcional a Telegram privado:', err.message);
    }
  } else {
    console.log('ℹ️ Telegram privado no configurado.');
  }

  if (tgToken && tgChannelId) {
    try {
      await publishTelegramPublicChannel({
        botToken: tgToken,
        channelId: tgChannelId,
        imageBuffer,
        filename,
        dayInfo,
      });
    } catch (err) {
      console.error('⚠️ Aviso: falló la publicación en el Canal de Telegram:', err.message);
    }
  } else {
    console.log('ℹ️ TELEGRAM_CHANNEL_ID no configurado; se omitió el Canal público de Telegram.');
  }
}

main().catch((err) => {
  console.error('❌ Error fatal:', err.message);
  process.exit(1);
});
