// Service worker mínimo para que la app se pueda instalar.
// No guarda copias de la app ni de los datos: siempre se usa la versión más reciente
// publicada en GitHub. Solo si no hay internet muestra un aviso en lugar de una página de error.
const CACHE = 'barberia-sin-conexion-v3';
const AVISO = `<!DOCTYPE html><html lang="es-MX"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sin conexión</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f5f0e6;color:#1f1b16;font-family:system-ui,sans-serif;text-align:center;padding:24px}
.c{max-width:360px}img{width:96px;height:96px;border-radius:22px}h1{font-size:22px;margin:16px 0 8px}p{color:#5c544a}button{margin-top:14px;padding:12px 22px;border:0;border-radius:10px;background:#9e2b25;color:#fff;font-size:16px;font-weight:700}</style></head>
<body><div class="c"><img src="icon-192.png" alt=""><h1>Sin conexión a internet</h1><p>Revisa el WiFi o los datos del celular y vuelve a intentar.</p><button onclick="location.reload()">Reintentar</button></div></body></html>`;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.add('icon-192.png')).catch(()=>{}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => new Response(AVISO, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
  } else if (req.url.endsWith('/icon-192.png')) {
    e.respondWith(fetch(req).catch(() => caches.match('icon-192.png')));
  }
  // Todo lo demás (archivos de la app, Supabase, WhatsApp) va directo a internet, sin intervenir.
});
