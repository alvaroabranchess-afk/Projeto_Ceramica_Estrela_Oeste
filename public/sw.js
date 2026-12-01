// Recebe os avisos com o app fechado. Não guarda dados da empresa no aparelho.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* O iPhone exige mostrar um aviso, mesmo sem conteúdo. */ }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Cerâmica Estrela do Oeste', {
    body: d.corpo || 'Você tem um lembrete.',
    icon: '/icone-app-192.png',
    tag: d.etiqueta || 'lembrete',
    data: { url: d.url || '/' },
    lang: 'pt-BR',
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/', self.location.origin);
  if (url.origin !== self.location.origin) return;
  e.waitUntil((async () => {
    const [aberta] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!aberta) return self.clients.openWindow(url.href);
    // O app já está aberto: mostra o lembrete sem recarregar, para não perder o que foi digitado.
    aberta.postMessage({ lembrete: url.searchParams.get('lembrete') });
    return aberta.focus();
  })());
});
