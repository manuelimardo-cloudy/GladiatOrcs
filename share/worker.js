// Share-link service (Cloudflare Worker). The game stays on GitHub Pages; this only answers room links
// (https://<worker>/?room=CODE&mode=coop|ffa|teams) with Open Graph tags, then redirects to the game.
// Link crawlers (WhatsApp, Discord, Telegram, X...) don't run JS, so this has to be server-side.
const CODE_LEN = 3; // keep in sync with NET_CODE_LEN (js/net/net.js)
const GAME = 'https://manuelimardo-cloudy.github.io/GladiatOrcs/'; // game URL to redirect to
// Card texts by language: title ({0} = room code), per-mode description, default description.
const TEXT = {
  en: {
    title: 'JOIN MY ROOM: {0}',
    coop: 'COOPERATIVE',
    ffa: 'FREE-FOR-ALL ARENA',
    teams: 'TEAM ARENA',
    desc: 'Gladiatorcs: fight as an orc gladiator in team arenas, free-for-all or co-op waves against monsters.',
  },
  es: {
    title: 'ÚNETE A MI SALA: {0}',
    coop: 'COOPERATIVO',
    ffa: 'ARENA TODOS CONTRA TODOS',
    teams: 'ARENA POR EQUIPOS',
    desc: 'Gladiatorcs: peleá como un gladiador orco en arenas por equipos, todos contra todos o cooperativo contra monstruos.',
  },
};
// Escapes text for HTML attributes and content.
const esc = (s) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export default {
  fetch(req) {
    const u = new URL(req.url);
    const code = (u.searchParams.get('room') || '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, CODE_LEN);
    const mode = ['coop', 'ffa', 'teams'].includes(u.searchParams.get('mode')) ? u.searchParams.get('mode') : null;
    const lang = /^\s*es/i.test(req.headers.get('accept-language') || '') ? 'es' : 'en';
    const t = TEXT[lang];
    const room = code.length === CODE_LEN;
    const title = room ? t.title.replace('{0}', code) : 'Gladiatorcs';
    const desc = room && mode ? t[mode] : t.desc;
    const dest = room ? `${GAME}?room=${code}${mode ? '&mode=' + mode : ''}` : GAME;
    const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Gladiatorcs">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(req.url)}"><meta property="og:image" content="${GAME}img/og.webp">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${GAME}img/og.webp">
<meta http-equiv="refresh" content="0;url=${esc(dest)}"></head><body><script>location.replace(${JSON.stringify(dest)})</script></body></html>`;
    return new Response(html, {
      headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'public, max-age=300' },
    });
  },
};
