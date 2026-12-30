'use strict';
/* State of HIStory — versão completa visual.
   Capas, fotos e clipe de fundo acompanham o projeto; nenhum áudio
   ou ID pessoal vem embutido: cada pessoa upa os próprios arquivos
   na engrenagem de configurações, guardados só no navegador dela. */
const { albums, compilations, tracks } = window.CATALOG;
const BUNDLED_COVERS = window.COVERS || {};
const $ = (s, el=document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ícones minimalistas: traço fino, como no app (nada de emoji detalhado) */
const svgIcon = (paths, size=20, filled=false) => `<svg class="icon" width="${size}" height="${size}" style="--icon-size:${size}px" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  clock: svgIcon('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 20),
  play: svgIcon('<path d="M7 4.5v15l13-7.5z"/>', 18, true),
  pause: svgIcon('<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>', 18, true),
  playSmall: svgIcon('<path d="M7 4.5v15l13-7.5z"/>', 15, true),
  info: svgIcon('<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>', 17),
  shuffle: svgIcon('<path d="M2 18h4l10-12h4"/><path d="m18 4 2 2-2 2"/><path d="M2 6h4l2.5 3"/><path d="M13.5 15 16 18h4"/><path d="m18 16 2 2-2 2"/>', 16),
  repeat: svgIcon('<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>', 16),
  music: svgIcon('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>', 17),
  film: svgIcon('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>', 17),
  image: svgIcon('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>', 17),
  stats: svgIcon('<path d="M5 20v-9"/><path d="M12 20V5"/><path d="M19 20v-6"/>', 20),
  heart: svgIcon('<path d="M19.5 12.6 12 20l-7.5-7.4A5 5 0 1 1 12 6.2a5 5 0 1 1 7.5 6.4z"/>', 16),
  playlist: svgIcon('<path d="M4 6h13"/><path d="M4 11h13"/><path d="M4 16h7"/><path d="M16 15v6"/><path d="M13 18h6"/>', 20),
  user: svgIcon('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>', 20),
  upload: svgIcon('<path d="M12 16V4M6 10l6-6 6 6"/><path d="M4 20h16"/>', 17),
  layout: svgIcon('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M10 10v10"/>', 17),
  sliders: svgIcon('<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>', 17),
  sort: svgIcon('<path d="M4 6h10M4 12h7M4 18h4"/><path d="M17 4v13"/><path d="m13 13 4 4 4-4"/>', 16),
  plus: svgIcon('<path d="M12 5v14"/><path d="M5 12h14"/>', 16),
  up: svgIcon('<path d="m6 14 6-6 6 6"/>', 15),
  down: svgIcon('<path d="m6 10 6 6 6-6"/>', 15),
};

const split = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);

/* ---------- instalar como app (PWA) ---------- */
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const btn = document.querySelector('#install-app');
  if (btn) { btn.hidden = false; }
  const hint = document.querySelector('#install-hint');
  if (hint) hint.hidden = true;
});
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  const btn = document.querySelector('#install-app');
  if (btn) { btn.hidden = true; }
  const done = document.querySelector('#install-done');
  if (done) done.hidden = false;
});
const isStandaloneApp = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

/* ---------- armazenamento local ---------- */
const dbp = new Promise((res, rej) => {
  const r = indexedDB.open('state-of-history', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function idb(op, key, val) {
  const db = await dbp;
  return new Promise((res, rej) => {
    const tx = db.transaction('files', op === 'get' ? 'readonly' : 'readwrite');
    const st = tx.objectStore('files');
    const rq = op === 'get' ? st.get(key) : op === 'put' ? st.put(val, key) : st.delete(key);
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
}
localStorage.removeItem('soh-links'); // opção antiga de link: não vale mais, só arquivo local upado
localStorage.removeItem('soh-ratings'); // classificação por estrelas removida a pedido de Luigy
const uploads = new Set(JSON.parse(localStorage.getItem('soh-uploads') || '[]'));
const durations = JSON.parse(localStorage.getItem('soh-durations') || '{}'); // trackId -> segundos do arquivo da pessoa
const covers = new Set(JSON.parse(localStorage.getItem('soh-covers') || '[]'));
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
/* playlists da pessoa: [{id, name, createdAt, trackIds}], só no navegador */
let playlists = [];
try { playlists = JSON.parse(localStorage.getItem('soh-playlists') || '[]'); } catch { playlists = []; }
if (!Array.isArray(playlists)) playlists = [];
playlists = playlists.filter(pl => pl && pl.id && pl.name && Array.isArray(pl.trackIds));
const savePlaylists = () => save('soh-playlists', playlists);
const playlistById = id => playlists.find(pl => pl.id === id);
/* Favoritas (pedido de Luigy em 30/12/2026): playlist automática,
   sempre a primeira, alimentada pelo coração do reprodutor.
   Não renomeia nem apaga; tirar uma faixa dela (coração de novo
   ou o ✕ na lista) desfavorita. */
const FAVORITES_ID = 'favoritas';
let favoritesPlaylist = playlistById(FAVORITES_ID);
if (!favoritesPlaylist) {
  favoritesPlaylist = { id: FAVORITES_ID, name: 'Favoritas', auto: true,
    createdAt: Date.now(), trackIds: [] };
  playlists.unshift(favoritesPlaylist); savePlaylists();
} else {
  favoritesPlaylist.name = 'Favoritas'; favoritesPlaylist.auto = true;
  favoritesPlaylist.trackIds = [...new Set(favoritesPlaylist.trackIds.filter(id => typeof id === 'string'))];
  playlists = [favoritesPlaylist, ...playlists.filter(pl => pl !== favoritesPlaylist)];
  savePlaylists();
}
const isFavorite = id => Boolean(id) && favoritesPlaylist.trackIds.includes(id);
function updateFavoriteButton() {
  const btn = $('#favorite'); if (!btn) return;
  const t = currentId ? byId(currentId) : null;
  const on = isFavorite(currentId);
  btn.disabled = !t;
  btn.classList.toggle('on', on);
  btn.setAttribute('aria-pressed', String(on));
  btn.title = t ? (on ? 'Tirar dos favoritos' : 'Favoritar') : 'Favoritar';
  btn.setAttribute('aria-label', t
    ? (on ? `Tirar ${t.title} dos favoritos` : `Favoritar ${t.title}`)
    : 'Favoritar esta música');
}
/* botão de adicionar à playlist no reprodutor (pedido de Luigy
   em 30/12/2026): abre o mesmo seletor das listagens, com a
   faixa que está tocando; sem faixa, fica desligado */
function updateAddPlaylistButton() {
  const btn = $('#add-playlist'); if (!btn) return;
  const t = currentId ? byId(currentId) : null;
  btn.disabled = !t;
  btn.title = 'Adicionar à playlist';
  btn.setAttribute('aria-label', t
    ? `Adicionar ${t.title} à playlist`
    : 'Adicionar esta música à playlist');
}
/* animação ao trocar de música no reprodutor (pedido de Luigy
   em 30/12/2026): a música que estava desce e some, a nova
   entra da esquerda para a direita. Chamada antes de trocar
   título/capa, com o conteúdo antigo ainda na barra. */
function animatePlayerTrackChange() {
  const player = $('#player');
  const now = player && player.querySelector('.now');
  if (!player || !now) return;
  player.querySelectorAll('.now-leaving').forEach(el => el.remove());
  const clone = now.cloneNode(true);
  clone.classList.remove('now-entering');
  clone.classList.add('now-leaving');
  clone.removeAttribute('id');
  clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
  clone.setAttribute('aria-hidden', 'true');
  const pRect = player.getBoundingClientRect();
  const nRect = now.getBoundingClientRect();
  clone.style.left = (nRect.left - pRect.left) + 'px';
  clone.style.top = (nRect.top - pRect.top) + 'px';
  clone.style.width = nRect.width + 'px';
  clone.style.height = nRect.height + 'px';
  player.appendChild(clone);
  setTimeout(() => clone.remove(), 480);
  now.classList.remove('now-entering');
  void now.offsetWidth; /* reinicia a entrada em trocas rápidas */
  now.classList.add('now-entering');
  setTimeout(() => now.classList.remove('now-entering'), 560);
}
function toggleFavorite() {
  if (!currentId || !byId(currentId)) return;
  const i = favoritesPlaylist.trackIds.indexOf(currentId);
  if (i >= 0) favoritesPlaylist.trackIds.splice(i, 1);
  else favoritesPlaylist.trackIds.push(currentId);
  savePlaylists(); updateFavoriteButton();
  const btn = $('#favorite');
  if (btn) { btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); }
  /* a tela atrás acompanha: página das Favoritas redesenha, e o
     cartão dela na tela inicial atualiza contagem e mosaico */
  if (currentPlaylistId === FAVORITES_ID) playlistDetail(FAVORITES_ID);
  else {
    const card = document.querySelector(`[data-open="playlist:${FAVORITES_ID}"]`);
    if (card) { card.outerHTML = playlistCard(favoritesPlaylist); hydrateCovers(); }
  }
}
let currentPlaylistId = null;
/* onde as playlists ficam: 'topbar' (botão na barra superior, ao lado
   das informações — padrão) ou 'home' (seção na tela inicial, embaixo
   dos álbuns). A escolha é na engrenagem, aba Interface. */
let playlistPos = localStorage.getItem('soh-playlist-pos') === 'home' ? 'home' : 'topbar';
/* bolhas de snippets/demos/comentários (engrenagem, aba
   Interface): ligado por padrão; desligado, cada faixa volta
   a ser uma linha própria, na ordem da lista. Guardado só neste
   navegador. currentViewRefresh redesenha a tela atrás das
   configurações para a troca valer na hora. */
let bubbleGroups = localStorage.getItem('soh-bubble-groups') !== '0';
/* audio spectrum na interface principal (engrenagem, aba
   Interface, pedido de Luigy em 30/12/2026): barras na parte de
   baixo da janela do conteúdo, na cor da capa, reagindo à música
   tocando — o mesmo spectrum da cronológica e da tela cheia, mas
   na interface de todo dia. Desligado por padrão (é opção nova);
   guardado só neste navegador. */
let interfaceSpectrumOn = localStorage.getItem('soh-interface-spectrum') === '1';
/* bolhas ativáveis (pedido de Luigy em 29/12/2026): cada bolha
   #1, #2… pode ser ligada/desligada clicando nela. Ligada é o
   padrão; desligada fica vazia/tracejada e é pulada ao reproduzir
   o álbum/extras, no sequencial e no aleatório — se nenhuma
   bolha do grupo estiver ligada, o grupo inteiro é pulado.
   Guardado só neste navegador, pelo id da faixa. */
let bubbleDisabled = new Set();
try {
  const raw = JSON.parse(localStorage.getItem('soh-bubble-disabled') || '[]');
  if (Array.isArray(raw)) bubbleDisabled = new Set(raw.filter(id => typeof id === 'string' && tracks.some(t => t.id === id)));
} catch {}
const bubbleEnabled = t => !bubbleDisabled.has(typeof t === 'string' ? t : t.id);
const saveBubbleDisabled = () => save('soh-bubble-disabled', [...bubbleDisabled]);
/* ordem cronológica (pedido de Luigy em 30/12/2026): botão ao
   lado do home abre a jornada só com as faixas lançadas
   oficialmente — nada de MJ11, nada de Unreleased Extras e nada
   de inédita/vazada — do ano mais antigo até 2009 (e o material
   póstumo oficial depois), com intro de
   anos descendo de 2009 até o ano da faixa onde ele parou.
   O ponto de retomada — faixa e posição dentro dela — fica
   guardado só neste navegador e só anda enquanto a fila é a
   cronológica: tocar outra coisa fora dela não apaga o ponto. */
let chronoResume = null;
try {
  const raw = JSON.parse(localStorage.getItem('soh-chrono-resume') || 'null');
  if (raw && tracks.some(t => t.id === raw.trackId))
    chronoResume = { trackId: raw.trackId, position: Math.max(0, Number(raw.position) || 0) };
} catch {}
let chronoViewActive = false;  /* a tela cronológica está aberta */
let expandedPlayerOpen = false; /* barra expandida em tela cheia (pedido de Luigy em 30/12/2026) */
let expandedPlayerClosing = false; /* recolhendo com animação: o palco segue vivo até ela acabar */
let expandedFullscreen = false; /* entrou de fato no fullscreen do navegador */
/* palco = topo da cronológica OU tela expandida: letra, spectrum
   e caixa de informações são os mesmos nos dois, sempre mirando
   o painel visível (o expandido fica por cima da cronológica) */
const stageViewActive = () =>
  chronoViewActive || expandedPlayerOpen || expandedPlayerClosing;
const stageRoot = () => document.querySelector('#expanded-player') || document;
let chronoQueueActive = false; /* a fila tocando é a cronológica */
let chronoIntroToken = 0;
let chronoLastSaveAt = 0;
function saveChronoResume(trackId, position = 0) {
  if (!trackId) return;
  chronoResume = { trackId, position: Math.max(0, Number(position) || 0) };
  chronoLastSaveAt = Date.now();
  save('soh-chrono-resume', { ...chronoResume, updatedAt: chronoLastSaveAt });
}
function clearChronoResume() {
  chronoResume = null;
  localStorage.removeItem('soh-chrono-resume');
}
function setChronoViewActive(on) {
  chronoViewActive = Boolean(on);
  if (!chronoViewActive && !expandedPlayerOpen && !expandedPlayerClosing) {
    if (typeof stopChronoSpectrum === 'function') stopChronoSpectrum();
    chronoLyricsToken += 1; /* busca de letra em andamento não pinta fora da tela */
  }
  const btn = $('#open-chrono');
  if (btn) {
    btn.classList.toggle('on', chronoViewActive);
    btn.setAttribute('aria-pressed', String(chronoViewActive));
  }
}
let currentViewRefresh = null;
const applyPlaylistPos = () => { const b = $('#open-playlists'); if (b) b.hidden = playlistPos !== 'topbar'; };
/* transição entre músicas (engrenagem, aba Reprodutor):
   'none' = corte seco (padrão, como era), 'fade-in' = a próxima
   entra subindo o volume, 'fade-out' = a atual sai baixando o
   volume antes da próxima, 'crossfade' = as duas se cruzam
   (fade out da atual + fade in da próxima ao mesmo tempo).
   Duração de 1 a 12s; escolha guardada só neste navegador. */
const TRANSITION_MODES = ['none', 'fade-in', 'fade-out', 'crossfade'];
let transitionMode = TRANSITION_MODES.includes(localStorage.getItem('soh-transition-mode'))
  ? localStorage.getItem('soh-transition-mode') : 'none';
let transitionSeconds = Math.min(12, Math.max(1,
  parseInt(localStorage.getItem('soh-transition-seconds') || '4', 10) || 4));
/* tamanho da interface: 70–130% (padrão 100%), na engrenagem, aba
   Interface. Multiplica os tamanhos do CSS inteiro via
   --ui-scale (textos, cartões, capas, botões, player), valendo na
   hora e guardado só neste navegador — no celular dá para deixar
   tudo menor, no computador a escolha é separada. */
const UI_SCALE_MIN = 70, UI_SCALE_MAX = 130;
let uiScale = Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN,
  parseInt(localStorage.getItem('soh-ui-scale') || '100', 10) || 100));
const applyUiScale = (fit = false) => {
  document.documentElement.style.setProperty('--ui-scale', String(uiScale / 100));
  /* o fundo fixo acompanha a janela do conteúdo: reajusta a geometria
     (só nas trocas pela engrenagem; na abertura ele ainda não existe) */
  if (fit && typeof queueFitRows === 'function') queueFitRows();
};
applyUiScale();
/* estatísticas de audição, só no navegador:
   {days: {'2026-12-24': {trackId: {p: reproduções, s: segundos}}}, last: {trackId: timestamp}}
   Reprodução conta quando a faixa começa a tocar de verdade (prévia do
   hover não conta); segundos são o tempo real ouvido, sem contar saltos. */
let statsData = { days: {}, last: {} };
try { const raw = JSON.parse(localStorage.getItem('soh-stats') || 'null'); if (raw && raw.days && raw.last) statsData = raw; } catch {}
const saveStats = () => { save('soh-stats', statsData); if (typeof scheduleSync === 'function') scheduleSync(); };
const statsDayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function statsEntryToday(id) {
  const day = statsDayKey();
  statsData.days[day] ||= {};
  statsData.days[day][id] ||= { p: 0, s: 0 };
  return statsData.days[day][id];
}
let statsLoadToken = 0, statsCountedToken = -1, statsLastTime = null, statsPendingSec = 0, statsPendingId = null;
function flushStatsSeconds() {
  if (statsPendingId && statsPendingSec >= 0.5) {
    const e = statsEntryToday(statsPendingId);
    e.s = Math.round((e.s + statsPendingSec) * 10) / 10;
    saveStats();
  }
  statsPendingSec = 0; statsPendingId = null;
}
function recordPlayStart() {
  if (!currentId || statsCountedToken === statsLoadToken) return;
  statsCountedToken = statsLoadToken;
  statsEntryToday(currentId).p += 1;
  statsData.last[currentId] = Date.now();
  saveStats();
}

/* ---------- conta e sincronização das estatísticas (Supabase) ----------
   Opcional e desligado até a pessoa configurar: projeto gratuito do
   Supabase criado por ela, login por link mágico no e-mail (sem
   senha) e uma linha por conta na tabela soh_stats, protegida por
   RLS (cada conta só enxerga a própria linha). O site fala direto
   com a API REST do Supabase — sem SDK e sem servidor nosso.
   Só as ESTATÍSTICAS sincronizam: áudios, fotos e clipes continuam
   guardados só neste navegador, nunca sobem.
   A chave que vai aqui é a publishable/anon (pública por desenho,
   quem protege os dados é o RLS + login); a secret/service_role
   NUNCA entra no site. Passo a passo de criação do projeto em
   SINCRONIZACAO.md, na raiz do repositório. */
let syncConfig = null;   /* {url, key} do projeto Supabase da pessoa */
let syncSession = null;  /* {accessToken, refreshToken, expiresAt, email, userId} */
let syncBaseline = null; /* estatísticas como estavam no último sync ok */
let syncStatus = '';     /* texto p/ aba Conta */
let syncTimer = null, syncBusy = false;
try { syncConfig = JSON.parse(localStorage.getItem('soh-sync-config') || 'null'); } catch {}
try { syncSession = JSON.parse(localStorage.getItem('soh-sync-session') || 'null'); } catch {}
try { syncBaseline = JSON.parse(localStorage.getItem('soh-sync-baseline') || 'null'); } catch {}
const syncConfigured = () => !!(syncConfig && /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(syncConfig.url || '') && syncConfig.key);
const syncLoggedIn = () => !!(syncConfigured() && syncSession && syncSession.refreshToken);
function setSyncStatus(text) {
  syncStatus = text;
  const el = document.querySelector('#sync-status');
  if (el) el.textContent = text;
}
const syncHeaders = (auth) => ({
  apikey: syncConfig.key,
  Authorization: 'Bearer ' + (auth || syncConfig.key),
  'Content-Type': 'application/json',
});
async function syncFetch(path, options = {}) {
  const res = await fetch(syncConfig.url + path, options);
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch {}
  if (!res.ok) {
    const msg = (body && (body.msg || body.message || body.error_description || body.hint)) || ('HTTP ' + res.status);
    throw new Error(msg);
  }
  return body;
}
function saveSyncSession(session) {
  syncSession = session;
  if (session) save('soh-sync-session', session);
  else localStorage.removeItem('soh-sync-session');
}
/* volta do link mágico: a sessão chega no # da URL */
function captureSyncRedirect() {
  if (!location.hash || !location.hash.includes('access_token=')) return false;
  const params = new URLSearchParams(location.hash.slice(1));
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (!accessToken || !refreshToken) return false;
  let userId = '', email = '';
  try {
    const payload = JSON.parse(atob(accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    userId = payload.sub || ''; email = payload.email || '';
  } catch {}
  saveSyncSession({
    accessToken, refreshToken, userId, email,
    expiresAt: Date.now() + (parseInt(params.get('expires_in') || '3600', 10) || 3600) * 1000,
  });
  history.replaceState(null, '', location.pathname + location.search);
  setSyncStatus('Login feito' + (email ? ' como ' + email : '') + '. Sincronizando…');
  return true;
}
async function syncEnsureToken() {
  if (!syncLoggedIn()) throw new Error('sem login');
  if (syncSession.accessToken && syncSession.expiresAt > Date.now() + 60000) return syncSession.accessToken;
  const body = await syncFetch('/auth/v1/token?grant_type=refresh_token', {
    method: 'POST', headers: syncHeaders(),
    body: JSON.stringify({ refresh_token: syncSession.refreshToken }),
  });
  saveSyncSession({
    accessToken: body.access_token,
    refreshToken: body.refresh_token || syncSession.refreshToken,
    userId: (body.user && body.user.id) || syncSession.userId,
    email: (body.user && body.user.email) || syncSession.email,
    expiresAt: Date.now() + (body.expires_in || 3600) * 1000,
  });
  return syncSession.accessToken;
}
/* mistura sem contar duas vezes: o que este aparelho ouviu desde o
   último sync (local − baseline) soma sobre o que está na nuvem.
   Aparelho novo (sem baseline): vale o maior de cada contador, p/
   não dobrar o histórico que já estava sincronizado. */
function mergeStats(local, baseline, remote) {
  const out = { days: {}, last: {} };
  const days = new Set([...Object.keys(remote.days || {}), ...Object.keys(local.days || {})]);
  for (const day of days) {
    out.days[day] = {};
    const ids = new Set([...Object.keys((remote.days || {})[day] || {}), ...Object.keys((local.days || {})[day] || {})]);
    for (const id of ids) {
      const r = ((remote.days || {})[day] || {})[id] || { p: 0, s: 0 };
      const l = ((local.days || {})[day] || {})[id] || { p: 0, s: 0 };
      const b = baseline ? (((baseline.days || {})[day] || {})[id] || { p: 0, s: 0 }) : null;
      out.days[day][id] = b
        ? { p: r.p + Math.max(0, l.p - b.p), s: Math.round((r.s + Math.max(0, l.s - b.s)) * 10) / 10 }
        : { p: Math.max(r.p, l.p), s: Math.max(r.s, l.s) };
    }
  }
  const lastIds = new Set([...Object.keys(remote.last || {}), ...Object.keys(local.last || {})]);
  for (const id of lastIds) out.last[id] = Math.max((remote.last || {})[id] || 0, (local.last || {})[id] || 0);
  return out;
}
async function syncStatsNow(reason = 'manual') {
  if (!syncLoggedIn() || syncBusy) return false;
  syncBusy = true;
  try {
    const token = await syncEnsureToken();
    const rows = await syncFetch('/rest/v1/soh_stats?select=data&user_id=eq.' + encodeURIComponent(syncSession.userId), {
      headers: syncHeaders(token),
    });
    const remote = rows && rows[0] && rows[0].data && rows[0].data.days ? rows[0].data : { days: {}, last: {} };
    const merged = mergeStats(statsData, syncBaseline, remote);
    await syncFetch('/rest/v1/soh_stats?on_conflict=user_id', {
      method: 'POST',
      headers: { ...syncHeaders(token), Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ user_id: syncSession.userId, data: merged, updated_at: new Date().toISOString() }),
    });
    statsData = merged;
    saveStats();
    syncBaseline = JSON.parse(JSON.stringify(merged));
    save('soh-sync-baseline', syncBaseline);
    setSyncStatus('Estatísticas sincronizadas às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      + (syncSession.email ? ' · ' + syncSession.email : '') + '.');
    if (typeof currentViewRefresh === 'function' && document.body.classList.contains('on-stats')) currentViewRefresh();
    return true;
  } catch (err) {
    setSyncStatus('Não deu para sincronizar agora (' + err.message + '). As estatísticas seguem guardadas neste aparelho e tentam de novo depois.');
    return false;
  } finally {
    syncBusy = false;
  }
}
function scheduleSync() {
  if (!syncLoggedIn()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => syncStatsNow('auto'), 30000);
}
async function syncSendMagicLink(email) {
  if (!syncConfigured()) throw new Error('configure primeiro a URL e a chave do projeto');
  await syncFetch('/auth/v1/otp', {
    method: 'POST', headers: syncHeaders(),
    body: JSON.stringify({
      email, create_user: true,
      options: { email_redirect_to: location.origin + location.pathname },
    }),
  });
}
async function syncSignOut() {
  try {
    if (syncLoggedIn()) {
      const token = await syncEnsureToken();
      await syncFetch('/auth/v1/logout', { method: 'POST', headers: syncHeaders(token) });
    }
  } catch {}
  saveSyncSession(null);
  syncBaseline = null;
  localStorage.removeItem('soh-sync-baseline');
  setSyncStatus('Você saiu da conta neste aparelho. As estatísticas locais continuam aqui.');
}

/* foto guardada por categoria + nome: single e álbum de mesmo nome
   (Off the Wall, Thriller, Bad, HIStory, Blood on the Dance Floor…)
   são fotos independentes, e o mesmo vale p/ coletânea, participação
   e pessoa (produtor × compositor). Chave antiga era só o nome: ela
   continua valendo como reserva até a pessoa trocar/remover uma das
   fotos daquele nome, quando é copiada p/ as outras categorias. */
const coverKey = (cat, name) => cat + ':' + name;
const splitCoverKey = key => { const i = key.indexOf(':'); return [key.slice(0, i), key.slice(i + 1)]; };
const BUNDLED_BY_CAT = {
  'single:Off the Wall': 'assets/singles/off-the-wall.jpg',
  'single:Thriller': 'assets/singles/thriller.jpg',
  'single:Bad': 'assets/singles/bad.jpg',
  'single:HIStory': 'assets/singles/history.jpg',
  'single:Blood on the Dance Floor': 'assets/singles/blood-on-the-dance-floor.jpg',
  'single:Scream': 'assets/singles/scream.jpg',
  'promo:This Is It': 'assets/singles/this-is-it.jpg',
};
const bundledCover = key => BUNDLED_BY_CAT[key] || BUNDLED_COVERS[splitCoverKey(key)[1]] || null;
const hasUserCover = key => covers.has(key) || covers.has(splitCoverKey(key)[1]);
/* reservas da capa pedida, para a imagem não ficar no placeholder
   só porque quem pediu usou a categoria errada ou porque aquela
   edição/país ainda não tem foto própria (30/12/2026, "ainda
   problemas de imagem" e não era só um caso):
   - nome que só existe numa categoria de foto (Invincible:
     Unreleased é edição, Victory é Michael & Jacksons, uma
     coletânea é coletânea): vale a foto daquela categoria, mesmo
     se o pedido veio como "album" — vários pontos pediam tudo
     como álbum (recentes, barra do reprodutor, estatísticas,
     mosaico de playlist, roleta do aleatório, adicionar faixa);
   - edição/extras sem foto própria: vale a capa do álbum-base;
   - King of Pop de um país sem foto: vale a capa do King of Pop;
   - single/promo sem foto própria: vale a capa do álbum da faixa.
   Nome que existe em mais de uma categoria (álbum x single Off
   the Wall, produtor x compositor) continua independente: a
   reserva de mesmo nome só entra quando a categoria pedida nem
   tem esse nome. Na lista de fotos das configurações o pedido é
   exato (sem reserva), para o "sem foto" continuar honesto. */
function coverFallbackKeys(key) {
  const [cat, name] = splitCoverKey(key);
  const out = [];
  const add = (c, n) => { const k = coverKey(c, n); if (n && k !== key && !out.includes(k)) out.push(k); };
  try {
    const same = photoItems().flatMap(c => c.items).filter(i => i.name === name);
    if (same.length && !same.some(i => i.cat === cat))
      for (const i of same) add(i.cat, i.name);
    for (const [base, list] of Object.entries(EDITIONS))
      if (list.includes(name) && name !== base) add('album', base);
    if (name.startsWith('King of Pop —')) add('compilation', 'King of Pop');
    if (cat === 'single' || cat === 'promo') {
      const t = [...singles, ...promos].find(x => x.title === name);
      if (t) { const [n, c] = albumCoverOf(t); add(c, n); }
    }
  } catch {}
  return out;
}
const coverCandidateKeys = (key, exact = false) =>
  [key, ...(exact ? [] : coverFallbackKeys(key))];
const hasDisplayCover = key => coverCandidateKeys(key)
  .some(k => hasUserCover(k) || bundledCover(k));
const coverURLs = new Map(); /* chave guardada no IndexedDB -> object URL */
async function coverURL(key, exact = false) {
  for (const cand of coverCandidateKeys(key, exact)) {
    const name = splitCoverKey(cand)[1];
    const stored = covers.has(cand) ? cand : covers.has(name) ? name : null;
    if (stored) {
      if (!coverURLs.has(stored)) {
        const blob = await idb('get', 'cover:' + stored).catch(() => null);
        coverURLs.set(stored, blob && blob.size ? URL.createObjectURL(blob) : null);
      }
      const url = coverURLs.get(stored);
      /* foto upada que o navegador não decodifica (formato que ele
         não lê, arquivo vazio/corrompido) não pode apagar o
         placeholder e deixar buraco: confere e cai p/ a reserva */
      if (url && await coverImageOK(url)) return url;
    }
    const bundled = bundledCover(cand);
    if (bundled && await coverImageOK(bundled)) return bundled;
  }
  return null;
}
/* ao trocar/remover a foto de um nome com foto antiga (só pelo nome),
   copia a antiga p/ as outras categorias daquele nome e apaga a antiga:
   assim a troca vale só p/ a categoria mexida. */
async function materializeLegacyCover(name, exceptKey) {
  if (!covers.has(name)) return;
  const blob = await idb('get', 'cover:' + name).catch(() => null);
  if (blob) for (const c of photoItems()) for (const i of c.items) {
    const key = coverKey(i.cat, i.name);
    if (i.name === name && key !== exceptKey && !covers.has(key)) {
      await idb('put', 'cover:' + key, blob).catch(() => {});
      covers.add(key);
    }
  }
  coverURLs.clear();
  await idb('delete', 'cover:' + name).catch(() => {});
  covers.delete(name); coverURLs.clear();
}
const hasSource = t => uploads.has(t.id);

/* ---------- placeholders ---------- */
const PALETTES = [['#7c2d12','#f59e0b'],['#111827','#e5e7eb'],['#7f1d1d','#ef4444'],['#713f12','#facc15'],
  ['#450a0a','#b91c1c'],['#3b0764','#a855f7'],['#082f49','#38bdf8'],['#052e16','#22c55e'],
  ['#500724','#ec4899'],['#1e3a8a','#60a5fa'],['#134e4a','#2dd4bf'],['#581c87','#f472b6']];
function coverHTML(name, cls='', cat='album', exact=false) {
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0;
  const [a, b] = PALETTES[Math.abs(h) % PALETTES.length];
  return `<div class="cover ${cls}" data-cover="${esc(coverKey(cat, name))}" data-cover-name="${esc(name)}"${exact ? ' data-cover-exact="1"' : ''} style="background-image:linear-gradient(140deg,${a},${b})"><span>${esc(name)}</span></div>`;
}
/* capa do projeto pode não existir no site publicado (assets/
   ainda não subiu): só aplica a imagem depois de confirmar que
   ela carrega — senão o placeholder some e fica um buraco no
   lugar da foto ("algumas fotos não estão indo", 30/12/2026).
   Resultado guardado por URL, uma conferência por arquivo. */
const coverImageOKCache = new Map();
function coverImageOK(url) {
  if (!url) return Promise.resolve(false);
  if (!coverImageOKCache.has(url)) coverImageOKCache.set(url, new Promise(res => {
    const img = new Image();
    img.onload = () => res(true);
    img.onerror = () => res(false);
    img.src = url;
  }));
  return coverImageOKCache.get(url);
}
async function hydrateCovers(root=document) {
  /* em paralelo: em série, uma lista longa (estatísticas, fotos
     das configurações) esperava foto por foto — IndexedDB e a
     conferência de cada arquivo do projeto — e as imagens iam
     parecendo que "não vão" */
  await Promise.all([...root.querySelectorAll('[data-cover]')].map(async el => {
    const url = await coverURL(el.dataset.cover, el.dataset.coverExact === '1');
    if (url) { el.style.backgroundImage = `url(${url})`; el.style.backgroundSize = el.classList.contains('hero-bg') ? 'cover' : 'contain'; el.style.backgroundPosition = 'center'; el.style.backgroundRepeat = 'no-repeat'; el.innerHTML = ''; }
    else if (!el.classList.contains('hero-bg')) { const name = el.dataset.coverName || splitCoverKey(el.dataset.cover)[1]; let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0; const [a, b] = PALETTES[Math.abs(h) % PALETTES.length]; el.style.backgroundImage = `linear-gradient(140deg,${a},${b})`; el.innerHTML = `<span>${esc(name)}</span>`; }
  }));
}
/* reconcilia a lista de fotos com o que está de fato guardado:
   foto upada cujo registro no localStorage se perdeu (limpeza
   parcial do navegador) volta a aparecer, em vez de sumir com o
   arquivo ainda guardado */
(async () => {
  try {
    const db = await dbp;
    const keys = await new Promise((res, rej) => {
      const rq = db.transaction('files', 'readonly').objectStore('files').getAllKeys();
      rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
    });
    let changed = false;
    for (const k of keys) if (typeof k === 'string' && k.startsWith('cover:')) {
      const key = k.slice('cover:'.length);
      if (!covers.has(key)) { covers.add(key); changed = true; }
    }
    if (changed) { coverURLs.clear(); save('soh-covers', [...covers]); hydrateCovers(); }
  } catch {}
})();
/* qualificadores no fim do título vão sobrescritos e sem
   parênteses/barra: o sobrescrito já separa do nome. Vale a
   cadeia inteira no fim — parênteses/colchetes, trecho depois
   da barra, trecho depois do " - ", "#n" e sufixos como
   Recording Sessions/Leak Version/rip — ex.: Rock with You
   com "Demo Rod Temperton", Billie Jean com "Demo #2" e
   Wondering Who com "Extended - The Jacksons", tudo
   sobrescrito. Parêntese que é parte do nome da música fica
   em tamanho normal (P.Y.T. (Pretty Young Thing), Song Groove
   (Abortion Papers), Shake Your Body (Down to the Ground),
   Don't Let A Woman (Make A Fool Out Of You), Tell Me I'm Not
   Dreamin' (Too Good to Be True)), assim como ano sozinho
   entre parênteses em nome de edição (Special Edition (2001)).
   O título no catálogo não muda, só a exibição. */
const QUAL_TITLE_PARENS = new Set([
  'pretty young thing', 'abortion papers', 'down to the ground',
  'make a fool out of you', 'too good to be true',
]);
function qual(title) {
  let base = String(title ?? '').trim();
  const segments = [];
  for (;;) {
    let m;
    if ((m = base.match(/\s*\(([^()]*)\)\s*(#\d+)?$/))) {
      /* parêntese antes da barra: "(Feat. Paul Anka | Demo)" é um
         qualificador só, inteiro sobrescrito, sem a barra */
      const inside = m[1].trim().replace(/\s*\|\s*/g, ' ');
      if (!inside || QUAL_TITLE_PARENS.has(inside.toLowerCase()) || /^\d{4}$/.test(inside)) break;
      segments.unshift(m[2] ? `${inside} ${m[2]}` : inside);
    } else if ((m = base.match(/\s*\[([^\[\]]*)\]\s*(#\d+)?$/))) {
      const inside = m[1].trim().replace(/\s*\|\s*/g, ' ');
      if (!inside) break;
      segments.unshift(m[2] ? `${inside} ${m[2]}` : inside);
    } else if ((m = base.match(/\s*\|\s*([^|]+)$/))) {
      segments.unshift(m[1].trim().replace(/[()]/g, ''));
    } else if ((m = base.match(/\s*-\s+([^()]+)$/)) &&
        (segments.length || base.slice(0, m.index).trimEnd().endsWith(')') ||
         /\b(?:feat|live|mix|remix|edit|demo|version|instrumental|snippet)\b/i.test(m[1]))) {
      /* trecho depois do traço: Wondering Who (Extended) - The
         Jacksons, Slave to the Rhythm - Live mix (...),
         Stop Playin' - feat. ... (Demo) */
      segments.unshift(m[1].trim());
    } else if ((m = base.match(/\s+(Recording Sessions|Writing Sessions?|Work Session|Leak Version|Leaked Version|Partial Leak|Long Version|Extended Version|Single Version|Radio Edit|rip)$/i))) {
      segments.unshift(m[1]);
    } else break;
    base = base.slice(0, m.index).trimEnd();
    if (!base) break;
  }
  if (!segments.length) return esc(base);
  return `${esc(base)} <span class="qual">${esc(segments.join(' '))}</span>`;
}

/* ---------- pessoas ---------- */
function people(field) {
  const map = new Map();
  for (const t of tracks) for (const name of split(t[field])) {
    if (!map.has(name)) map.set(name, []);
    map.get(name).push(t);
  }
  return [...map.entries()].map(([name, list]) => ({ name, list }))
    .sort((a, b) => Math.min(...a.list.map(t => +t.releaseYear || 9999)) - Math.min(...b.list.map(t => +t.releaseYear || 9999)) || a.name.localeCompare(b.name));
}
const producers = people('producers'), composers = people('composers');

/* ---------- listagens ---------- */
const albumTracks = name => tracks.filter(t => split(t.album).some(a => a === name || a.startsWith(name + ':') || a.startsWith(name + ' ')) || t.era === name);
const compTracks = name => tracks.filter(t => split(t.compilations).includes(name));
/* tracklists oficiais das coletâneas (data/compilations.js), na ordem
   dos discos: resolve p/ a faixa da coleção pelo id; sem id, a faixa
   oficial aparece esmaecida, sem substituto */
const COMP_DATA = window.COMPILATIONS || {};
function compilationDiscs(name) {
  return (COMP_DATA[name] || []).map(d => ({ section: d.section, list: d.tracks.map(([id, title, artist]) => {
    const found = id ? byId(id) : null;
    return found ? { ...found, title, artist: artist || found.artist }
      : { id: 'comp:' + name + ':' + title, title, artist: artist || 'Michael Jackson', album: name, type: '', releaseYear: '', kinds: [], placeholder: true };
  }) }));
}
const compilationTracks = name => COMP_DATA[name] ? compilationDiscs(name).flatMap(d => d.list) : compTracks(name);
function compDetail(name) {
  if (name === 'King of Pop' && KOP.length) { kopPicker(); return; }
  document.body.classList.remove('on-home');
  const discs = COMP_DATA[name] ? compilationDiscs(name) : [{ section: '', list: compTracks(name) }];
  const list = discs.flatMap(d => d.list);
  currentList = list;
  currentViewRefresh = () => compDetail(name);
  setView(heroHTML(name, 'Coletânea', list, '', 'compilation')
    + discs.map(d => `${d.section ? `<h4 class="track-section">${esc(d.section)}</h4>` : ''}${trackRows(d.list, !d.section, { groupBubbles: false })}`).join('')
    + '</div>');
  fillWikiAlbumHero(name);
  hydrateCovers(); document.querySelector('main').scrollTo(0, 0);
}
const byId = id => tracks.find(t => t.id === id);
const SINGLES = [['OTW1',1979],['OTW2',1979],['OTW5',1980],['OTW7',1980],['OTW6',1980],['THR3',1982],['THR6',1983],['THR5',1983],['THR1',1983],['THR7',1983],['THR8',1983],['THR4',1983],['BAD8',1987],['BAD1',1987],['BAD2',1987],['BAD7',1988],['BAD9',1988],['BAD6',1988],['BAD10',1988],['BAD11',1989],['BAD4',1989],['DAN8',1991],['DAN5',1992],['DAN3',1992],['DAN1',1992],['DAN9',1992],['DAN7',1992],['DAN10',1993],['DAN11',1993],['DAN13',1993],['HIS1',1995],['HIS10',1995],['HIS9',1995],['HIS5',1995],['HIS2',1996],['HIS3',1996],['BOTDF1',1997],['HIS13',1997],['BOTDF4',1997],['INV6',2001],['INV13',2001],['NO1',2003],['THR18',2008],['THR25403',2008],['SR1',2010],['MIC1',2010],['MIC3',2011],['MIC2',2011],['MIC6',2011],['XSC1',2014],['XSC4',2014]];
const PROMOS = [['ET1',1982],['BAD3',1989],['TUC5',1992],['HIS4',1995],['BOTDF5',1997],['HIS15',1997],['INV8',2001],['INV7',2001],['INV1',2002],['TUC2',2004],['TII5',2009],['BAD16',2012],['BAD255',2012],['XSC2',2014],['XSC3',2014],['XSC5',2014],['PRM1',2017],['PRM2',2017],['PRM3',2018]];
const singles = SINGLES.map(([id, year]) => ({ ...byId(id), singleYear: year })).filter(t => t.id);
const promos = PROMOS.map(([id, year]) => ({ ...byId(id), singleYear: year })).filter(t => t.id);
/* participações em ordem cronológica pelo ano de lançamento */
const guests = tracks.filter(t => t.kinds.includes('participation'))
  .sort((a, b) => (+a.releaseYear || 9999) - (+b.releaseYear || 9999));
const EDITIONS = {
  'Off the Wall': ['Off the Wall', 'Off the Wall: Special Edition', 'Off the Wall: Unreleased'],
  'Thriller': ['Thriller', 'Thriller: Special Edition (2001)', 'Thriller 25', 'Thriller 40', 'Thriller: Unreleased'],
  'Bad': ['Bad', 'Bad: Special Edition', 'Bad 25', 'Bad: Unreleased'],
  'Dangerous': ['Dangerous', "Dangerous: Collector's Edition Australiana", 'Dangerous: Unreleased'],
  'HIStory': ['HIStory', 'HIStory: Unreleased'],
  'Blood on the Dance Floor': ['Blood on the Dance Floor', 'Blood on the Dance Floor: Unreleased'],
  'Invincible': ['Invincible', 'Invincible: Unreleased'],
  'Michael': ['Michael', 'Michael: Unreleased'],
  'Xscape': ['Xscape', 'Xscape Deluxe', 'Xscape: Unreleased'],
  'MJ11': ['MJ11'],
};
const editionTracks = name => name === 'Michael (2022)'
  ? tracks.filter(t => split(t.album).includes('Michael') && !['Keep Your Head Up','Monster','Breaking News'].some(x => t.title.startsWith(x)))
  : name === 'MJ11' || name.endsWith(': Unreleased')
    ? extrasOrder(tracks.filter(t => split(t.album).includes(name)), name)
    : tracks.filter(t => split(t.album).includes(name));
/* Álbuns da era Motown e dos Jackson 5 (pedido de Luigy em
   30/12/2026): os 4 álbuns solo de estúdio da Motown entram em
   Álbuns, antes do Off the Wall, e os 10 álbuns de estúdio dos
   Jackson 5 entram em Participações. A tracklist é a oficial de
   cada álbum; só toca o que já existe no catálogo (id ao lado do
   título) — o resto aparece esmaecido, sem substituto, igual às
   coletâneas. Nenhuma faixa nova entra no catálogo e nenhuma
   capa é inventada: sem foto do projeto, vale o placeholder até
   a pessoa upar a capa na engrenagem, Envio de arquivos > Imagens. */
const MOTOWN_ALBUMS = [
  { name: 'Got to Be There', year: 1972, artist: 'Michael Jackson', tracks: [
    [null, "Ain't No Sunshine"], ['COL11', 'I Wanna Be Where You Are'],
    [null, "Girl Don't Take Your Love from Me"], [null, 'In Our Small Way'],
    ['COL10', 'Got to Be There'], ['COL13', "Rockin' Robin"],
    [null, 'Wings of My Love'], [null, 'Maria (You Were the Only One)'],
    [null, "Love Is Here and Now You're Gone"], [null, "You've Got a Friend"],
  ] },
  { name: 'Ben', year: 1972, artist: 'Michael Jackson', tracks: [
    ['COL12', 'Ben'], [null, 'Greatest Show on Earth'],
    [null, "People Make the World Go 'Round"], [null, "We've Got a Good Thing Going"],
    [null, "Everybody's Somebody's Fool"], [null, 'My Girl'],
    [null, 'What Goes Around Comes Around'], [null, 'In Our Small Way'],
    [null, 'Shoo-Be-Doo-Be-Doo-Da-Day'], [null, 'You Can Cry on My Shoulder'],
  ] },
  { name: 'Music & Me', year: 1973, artist: 'Michael Jackson', tracks: [
    [null, "With a Child's Heart"], [null, 'Up Again'],
    [null, 'All the Things You Are'], [null, 'Happy'], [null, 'Too Young'],
    [null, "Doggin' Around"], [null, 'Johnny Raven'], [null, 'Euphoria'],
    [null, 'Morning Glow'], [null, 'Music and Me'],
  ] },
  { name: 'Forever, Michael', year: 1975, artist: 'Michael Jackson', tracks: [
    [null, "We're Almost There"], [null, 'Take Me Back'],
    [null, 'One Day in Your Life'], [null, 'Cinderella Stay Awhile'],
    [null, "We've Got Forever"], [null, 'Just a Little Bit of You'],
    [null, 'You Are There'], [null, 'Dapper-Dan'], [null, 'Dear Michael'],
    [null, "I'll Come Home to You"],
  ] },
];
const JACKSON5_ALBUMS = [
  { name: 'Diana Ross Presents The Jackson 5', year: 1969, artist: 'The Jackson 5', tracks: [
    [null, 'Zip-a-Dee-Doo-Dah'], [null, 'Nobody'], ['COL1', 'I Want You Back'],
    [null, 'Can You Remember'], [null, 'Standing in the Shadows of Love'],
    [null, "You've Changed"], [null, 'My Cherie Amour'], [null, "Who's Lovin' You"],
    [null, 'Chained'], [null, "(I Know) I'm Losing You"], [null, 'Stand!'],
    [null, 'Born to Love You'],
  ] },
  { name: 'ABC', year: 1970, artist: 'The Jackson 5', tracks: [
    ['COL6', 'The Love You Save'], [null, 'One More Chance'], ['COL2', 'ABC'],
    [null, '2-4-6-8'], [null, "(Come 'Round Here) I'm the One You Need"],
    [null, "Don't Know Why I Love You"], [null, 'Never Had a Dream Come True'],
    [null, 'True Love Can Be Beautiful'], [null, 'La-La (Means I Love You)'],
    [null, "I'll Bet You"], [null, 'I Found That Girl'], [null, 'The Young Folks'],
  ] },
  { name: 'Third Album', year: 1970, artist: 'The Jackson 5', tracks: [
    ['COL3', "I'll Be There"], [null, "Ready or Not Here I Come (Can't Hide from Love)"],
    [null, 'Oh How Happy'], [null, 'Bridge Over Troubled Water'],
    [null, 'Can I See You in the Morning'], [null, "Goin' Back to Indiana"],
    [null, 'How Funky Is Your Chicken'], [null, "Mama's Pearl"], [null, 'Reach In'],
    [null, 'The Love I Saw in You Was Just a Mirage'], [null, 'Darling Dear'],
  ] },
  { name: 'The Jackson 5 Christmas Album', year: 1970, artist: 'The Jackson 5', tracks: [
    [null, 'Have Yourself a Merry Little Christmas'],
    [null, 'Santa Claus Is Coming to Town'], [null, 'The Christmas Song'],
    [null, 'Up on the Housetop'], [null, 'Frosty the Snowman'],
    [null, 'The Little Drummer Boy'], [null, 'Rudolph the Red-Nosed Reindeer'],
    [null, "Christmas Won't Be the Same This Year"], [null, 'Give Love on Christmas Day'],
    [null, 'Someday at Christmas'], [null, 'I Saw Mommy Kissing Santa Claus'],
  ] },
  { name: 'Maybe Tomorrow', year: 1971, artist: 'The Jackson 5', tracks: [
    [null, 'Maybe Tomorrow'], [null, "She's Good"], [null, 'Never Can Say Goodbye'],
    [null, 'The Wall'], [null, 'Petals'], [null, '16 Candles'],
    [null, "(We've Got) Blue Skies"], [null, 'My Little Baby'],
    [null, "It's Great to Be Here"], [null, 'Honey Chile'], [null, 'I Will Find a Way'],
  ] },
  { name: "Lookin' Through the Windows", year: 1972, artist: 'The Jackson 5', tracks: [
    [null, "Ain't Nothing Like the Real Thing"], [null, "Lookin' Through the Windows"],
    [null, "Don't Let Your Baby Catch You"], [null, 'To Know'], [null, 'Doctor My Eyes'],
    [null, 'Little Bitty Pretty One'], [null, 'E-Ne-Me-Ne-Mi-Ne-Moe (The Choice Is Yours to Pull)'],
    [null, 'If I Have to Move a Mountain'], [null, "Don't Want to See Tomorrow"],
    [null, 'Children of the Light'], [null, 'I Can Only Give You Love'],
  ] },
  { name: 'Skywriter', year: 1973, artist: 'The Jackson 5', tracks: [
    [null, 'Skywriter'], [null, 'Hallelujah Day'], [null, 'The Boogie Man'],
    [null, 'Touch'], [null, 'Corner of the Sky'], [null, "I Can't Quit Your Love"],
    [null, 'Uppermost'], [null, 'World of Sunshine'],
    [null, "Ooh, I'd Love to Be with You"], [null, 'You Made Me What I Am'],
  ] },
  { name: 'G.I.T.: Get It Together', year: 1973, artist: 'The Jackson 5', tracks: [
    [null, 'Get It Together'], [null, "Don't Say Goodbye Again"], [null, 'Reflections'],
    [null, 'Hum Along and Dance'], [null, "Mama I Gotta Brand New Thing (Don't Say No)"],
    [null, "It's Too Late to Change the Time"],
    [null, "You Need Love Like I Do (Don't You?)"], ['COL4', 'Dancing Machine'],
  ] },
  { name: 'Dancing Machine', year: 1974, artist: 'The Jackson 5', tracks: [
    [null, 'I Am Love (Parts 1 & 2)'], [null, 'Whatever You Got, I Want'],
    [null, "She's a Rhythm Child"], [null, 'Dancing Machine'],
    [null, 'The Life of the Party'], [null, "What You Don't Know"],
    [null, "If I Don't Love You This Way"], [null, 'It All Begins and Ends with Love'],
    [null, 'The Mirrors of My Mind'],
  ] },
  { name: 'Moving Violation', year: 1975, artist: 'The Jackson 5', tracks: [
    [null, 'Forever Came Today'], [null, 'Moving Violation'],
    [null, '(You Were Made) Especially for Me'], [null, 'Honey Love'],
    [null, 'Body Language (Do the Love Dance)'], [null, 'All I Do Is Think of You'],
    [null, 'Breezy'], [null, 'Call of the Wild'], [null, 'Time Explosion'],
  ] },
];
/* The Jacksons (pós-Motown, com Michael): os 6 álbuns de estúdio
   da Epic entram na mesma fileira dos Jackson 5, em ordem
   cronológica depois deles. No 2300 Jackson Street o Michael só
   participa da faixa-título. Mesma regra: tracklist oficial, só
   toca o que já existe no catálogo, resto esmaecido. */
const THE_JACKSONS_ALBUMS = [
  { name: 'The Jacksons', year: 1976, artist: 'The Jacksons', tracks: [
    ['UFEC39', 'Enjoy Yourself'], [null, 'Think Happy'], [null, 'Good Times'],
    [null, 'Keep on Dancing'], [null, 'Blues Away'],
    [null, 'Show You the Way to Go'], [null, 'Living Together'],
    [null, 'Strength of One Man'], [null, 'Dreamer'], [null, 'Style of Life'],
  ] },
  { name: "Goin' Places", year: 1977, artist: 'The Jacksons', tracks: [
    [null, "Music's Takin' Over"], [null, "Goin' Places"],
    [null, 'Different Kind of Lady'], [null, "Even Though You're Gone"],
    [null, 'Jump for Joy'], [null, 'Heaven Knows I Love You, Girl'],
    [null, 'Man of War'], [null, 'Do What You Wanna'], [null, 'Find Me a Girl'],
  ] },
  { name: 'Destiny', year: 1978, artist: 'The Jacksons', tracks: [
    ['COL7', 'Blame It on the Boogie'], [null, 'Push Me Away'],
    [null, 'Things I Do for You'], ['COL8', 'Shake Your Body (Down to the Ground)'],
    [null, 'Destiny'], [null, 'Bless His Soul'], [null, "All Night Dancin'"],
    [null, "That's What You Get (For Being Polite)"],
  ] },
  { name: 'Triumph', year: 1980, artist: 'The Jacksons', tracks: [
    ['UFEC85', 'Can You Feel It'], ['UFEC40', 'Lovely One'], [null, 'Your Ways'],
    [null, 'Everybody'], ['COL5', 'This Place Hotel'],
    [null, 'Time Waits for No One'], [null, 'Walk Right Now'],
    [null, 'Give It Up'], [null, 'Wondering Who'],
  ] },
  { name: 'Victory', year: 1984, artist: 'The Jacksons', tracks: [
    ['COL9', 'Torture'], [null, 'Wait'], [null, 'One More Chance'],
    [null, 'Be Not Always'], ['VIC1', 'State of Shock'],
    [null, 'We Can Change the World'], [null, 'The Hurt'], [null, 'Body'],
  ] },
  { name: '2300 Jackson Street', year: 1989, artist: 'The Jacksons', tracks: [
    [null, 'Art of Madness'], [null, "Nothin' (That Compares 2 U)"],
    [null, 'Maria'], [null, 'Private Affair'], ['PAR1', '2300 Jackson Street'],
    [null, 'Harley'], [null, 'She'], [null, 'Alright with Me'],
    [null, 'Play It Up'], [null, 'Midnight Rendezvous'],
    [null, "If You'd Only Believe"],
  ] },
];
const EARLY_ALBUMS = [
  ...MOTOWN_ALBUMS.map(a => ({ ...a, kind: 'motown', coverCat: 'album' })),
  ...JACKSON5_ALBUMS.map(a => ({ ...a, kind: 'jackson5', coverCat: 'guestalbum' })),
  ...THE_JACKSONS_ALBUMS.map(a => ({ ...a, kind: 'jacksons', coverCat: 'guestalbum' })),
];
const earlyAlbumByName = name => EARLY_ALBUMS.find(a => a.name === name) || null;
function earlyAlbumTracks(album) {
  return album.tracks.map(([id, title]) => {
    const found = id ? byId(id) : null;
    return found
      ? { ...found, title, artist: album.artist, album: album.name }
      : { id: `early:${album.name}:${title}`, title, artist: album.artist,
          album: album.name, type: '', releaseYear: String(album.year),
          kinds: [], placeholder: true };
  });
}
const earlyAlbumCard = album => {
  const list = earlyAlbumTracks(album);
  const preview = list.find(t => !t.placeholder && hasSource(t)) || list.find(t => !t.placeholder);
  return card(album.name, `${album.year} · ${album.kind === 'motown' ? 'Motown' : album.artist}`,
    `${album.kind}:${album.name}`, false, preview ? preview.id : '',
    album.coverCat, null, !list.some(hasSource));
};
function earlyAlbumDetail(name) {
  const album = earlyAlbumByName(name);
  if (!album) return;
  document.body.classList.remove('on-home');
  albumState = null;
  const list = earlyAlbumTracks(album);
  currentList = list;
  currentViewRefresh = () => earlyAlbumDetail(name);
  setView(heroHTML(album.name,
    album.kind === 'motown' ? 'Álbum · Motown' : 'Participação · ' + album.artist,
    list, '', album.coverCat)
    + trackRows(list, true, { groupBubbles: false }) + '</div>');
  fillWikiAlbumHero(album.name);
  hydrateCovers(); document.querySelector('main').scrollTo(0, 0);
}
const earlyAlbumNamesForTrack = id =>
  EARLY_ALBUMS.filter(a => a.tracks.some(([trackId]) => trackId === id)).map(a => a.name);

const ALBUM_COLORS = {
  'Off the Wall': '#d9c29a',            /* bege dos tijolos */
  'Thriller': '#e3b341',                /* dourado das letras */
  'Bad': '#e30613',                     /* vermelho da letra do álbum */
  'Dangerous': '#c9973f',               /* dourado envelhecido da estátua/capa */
  'HIStory': '#c8ccd4',                 /* prateado da estátua */
  'Blood on the Dance Floor': '#b3232a',/* vermelho sangue escuro */
  'Invincible': '#9fb8d8',              /* azul prateado */
  'MJ11': '#f2f2f2',                    /* branco da capa preta */
  'Michael': '#e8b84b',                 /* dourado da coroa */
  'Xscape': '#b9c7d6',                  /* prateado */
};
/* Anos das edições, iguais aos da tela de seleção do app;
   Unreleased Extras não tem ano, então mostra a contagem. */
const EDITION_YEARS = {
  'Off the Wall': 1979, 'Off the Wall: Special Edition': 2001,
  'Thriller': 1982, 'Thriller: Special Edition (2001)': 2001, 'Thriller 25': 2008, 'Thriller 40': 2022,
  'Bad': 1987, 'Bad: Special Edition': 2001, 'Bad 25': 2012,
  'Dangerous': 1991, "Dangerous: Collector's Edition Australiana": 1993,
  'HIStory': 1995, 'Blood on the Dance Floor': 1997, 'Invincible': 2001,
  'Michael': 2010, 'Michael (2022)': 2022, 'Xscape': 2014, 'Xscape Deluxe': 2014,
};
/* Nome da versão no seletor, igual ao app: o original é "Original",
   edição com dois-pontos perde o prefixo ("Special Edition"), e nome
   sem dois-pontos fica inteiro ("Thriller 25", "Bad 25", "Xscape Deluxe"). */
const pickerLabel = (albumName, v) => v === albumName ? 'Original'
  : v.endsWith(': Unreleased') ? 'Unreleased Extras'
  : v.startsWith(albumName + ': ') ? v.slice(albumName.length + 2).replace(/ \(\d{4}\)$/, '')
  : v;
function versionPicker(albumName) {
  const versions = (EDITIONS[albumName] || [albumName]).filter(v => editionTracks(v).length);
  if (versions.length < 2) { albumDetail(albumName); return; }
  const modal = $('#modal');
  modal.innerHTML = `<div class="sheet picker-sheet"><button class="picker-close" data-close aria-label="Fechar" title="Fechar">✕</button>
    <h2>Qual versão de <span class="album-colored" style="color:${ALBUM_COLORS[albumName] || '#fff'}">${esc(albumName)}</span>?</h2>
    <div class="versions" style="--n:${versions.length}">${versions.map(v => { const list = editionTracks(v); const year = EDITION_YEARS[v];
      return `<button class="version-card" data-version="${esc(v)}" aria-label="Abrir ${esc(pickerLabel(albumName, v))}${year ? ` (${year})` : ''}">${coverHTML(v === 'Michael (2022)' ? 'Michael' : v, '', v === albumName || v === 'Michael (2022)' ? 'album' : 'edition')}
      <div class="name">${esc(pickerLabel(albumName, v))}</div>
      <div class="sub muted">${year || `${list.length} ${list.length === 1 ? 'música' : 'músicas'}`}</div></button>`; }).join('')}</div></div>`;
  modal.hidden = false; hydrateCovers(modal);
}

/* King of Pop: 39 variantes por país, igual ao app */
const KOP = window.KING_OF_POP || [];
const kopCount = v => v.discs.reduce((n, d) => n + d.tracks.length, 0);
function kopPicker() {
  const modal = $('#modal');
  modal.innerHTML = `<div class="sheet picker-sheet kop-sheet"><button class="picker-close" data-close aria-label="Fechar" title="Fechar">✕</button>
    <h2>Qual versão de <span class="album-colored" style="color:#f0c75e">King of Pop</span>?</h2>
    <div class="versions kop-versions">${KOP.map(v => `<button class="version-card" data-kop="${esc(v.label)}">${coverHTML(v.name, '', 'kingofpop')}
      <div class="name">${esc(v.label)}</div><div class="sub muted">2008 · ${kopCount(v)} músicas</div></button>`).join('')}</div></div>`;
  modal.hidden = false; hydrateCovers(modal);
}
function kopResolve(entry) {
  const title = typeof entry === 'string' ? entry : entry.title;
  const names = (typeof entry === 'object' && entry.match) || [title];
  const norm = x => x.toLowerCase().replace(/[’']/g, "'").trim();
  const found = tracks.find(t => names.some(n => norm(t.title) === norm(n)))
    || tracks.find(t => names.some(n => norm(t.title).startsWith(norm(n) + ' (')));
  if (found) return found;
  return { id: 'kop:' + title, title, artist: (typeof entry === 'object' && entry.artist) || 'Michael Jackson', album: 'King of Pop', type: '', releaseYear: '2008', kinds: [] };
}
function kopDetail(label) {
  const v = KOP.find(x => x.label === label); if (!v) return;
  document.body.classList.remove('on-home');
  const discs = v.discs.map(d => ({ section: d.section, list: d.tracks.map(kopResolve) }));
  const list = discs.flatMap(d => d.list);
  currentList = list;
  currentViewRefresh = () => kopDetail(label);
  setView(heroHTML(v.name, 'Coletânea', list, '', 'kingofpop')
    + discs.map(d => `${d.section ? `<h4 class="track-section">${esc(d.section)}</h4>` : ''}${trackRows(d.list, !d.section, { groupBubbles: false })}`).join('')
    + '</div>');
  fillWikiAlbumHero(v.name);
  hydrateCovers(); document.querySelector('main').scrollTo(0, 0);
}

function renderRecents() {
  const ids = JSON.parse(localStorage.getItem('soh-recents') || '[]');
  const hidden = localStorage.getItem('soh-recents-hidden') === '1';
  document.body.classList.toggle('recents-hidden', hidden);
  const list = ids.map(id => tracks.find(t => t.id === id)).filter(Boolean);
  $('#recents').innerHTML = `<button class="toggle" data-recents-toggle aria-expanded="${!hidden}" title="${hidden ? 'Mostrar' : 'Esconder'} últimos ouvidos">‹</button>
    <div class="clock" title="Últimos ouvidos">${ICON.clock}</div>` +
    list.map(t => `<button class="recent" data-recent="${t.id}" aria-label="${esc(t.title)}">${trackCoverHTML(t)}<span class="balloon">${esc(t.title)}</span></button>`).join('');
  hydrateCovers($('#recents'));
}


/* ---------- bolhas: snippets, demos, comentários, remixes e versões ----------
   Família com vários snippets, demos ou comentários da mesma
   música (ex.: Rocker #1–#12, Quincy Jones Commentary #1–#4,
   Smooth Criminal (Demo) #1 e #2) vira uma linha só nas
   listagens: título com bolhas #1, #2, #3… no lado direito
   superior, uma por faixa, e a reprodução toca uma em seguida
   da outra (a fila expande o grupo na ordem das bolhas).
   Remixes/mixes da mesma música também agrupam (ex.: os dois
   Bad do Afrojack no Bad 25, We Be Ballin Master/Street), mas
   a bolha traz o nome do remix em vez de só #1/#2 — nome
   repetido ganha o número junto (Tempamental Remix #1/#2).
   Versões diferentes da mesma música nos Unreleased Extras e
   no MJ11 também agrupam em bolhas nomeadas (pedido de Luigy
   em 29/12/2026: We Are Here to Change the World Captain EO
   Version / 1985 Session / 1985 Mix numa linha só) — só nos
   extras/MJ11, para a tracklist oficial de uma edição (o Bad
   original ao lado dos remixes do Bad 25, o bônus da edição
   australiana do Dangerous, cada música do Xscape Deluxe ao
   lado da demo) continuar linha a linha, como o disco é.
   Demo/snippet/comentário seguem família própria, sem misturar
   com as versões; coletânea e playlist não agrupam nada.
   As bolhas são ativáveis: clicar numa bolha liga/desliga aquela
   faixa (desligada fica vazia/tracejada e é pulada no sequencial
   e no aleatório; nenhuma ligada, o grupo inteiro é pulado).
   Clicar na linha toca a primeira bolha ligada que estiver na
   coleção. A escolha fica guardada só neste navegador.
   Música que só tem snippets (Boy No, Dark Lady…) ganha bolha
   mesmo com um snippet só. Demo/comentário avulso e snippet
   avulso de música com versão completa continuam linha própria.
   Playlist e tracklist oficial de coletânea não agrupam (a
   ordem ali é a da pessoa/do disco); nas configurações cada
   faixa segue individual p/ upar arquivo. O agrupamento é
   opcional: interruptor na engrenagem, aba Interface. */
const BUBBLE_TYPES = {
  'Snippet': { kind: 'snippet', singular: 'snippet', plural: 'snippets', aria: 'Snippets' },
  'Demo': { kind: 'demo', singular: 'demo', plural: 'demos', aria: 'Demos' },
  'Entrevista/Comentário': { kind: 'comentario', singular: 'comentário', plural: 'comentários', aria: 'Comentários' },
  'Remix': { kind: 'remix', singular: 'remix', plural: 'remixes', aria: 'Remixes' },
  'Mix': { kind: 'remix', singular: 'remix', plural: 'remixes', aria: 'Remixes' },
};
const isRemixBubble = t => (bubbleKind(t) || {}).kind === 'remix';
/* versões inteiras que podem virar bolha nomeada nos extras/MJ11:
   completa, alternate/extended, edit, early, live, instrumental
   e o mix/remix quando ele é uma das versões (We Are Here 1985
   Mix). Família só de mix/remix continua família de remix
   (Blue Gangsta Tempamental #1/#2, We Be Ballin Master/Street). */
const VERSION_BUBBLE_TYPES = new Set(['Completa', 'Alternate Version',
  'Extended Version', 'Edit', 'Early Version', 'Live', 'Instrumental',
  'Mix', 'Remix']);
const VERSION_BUBBLE_KIND = { kind: 'versao', singular: 'versão', plural: 'versões', aria: 'Versões' };
const isVersionTrack = t => VERSION_BUBBLE_TYPES.has(t.type);
const extrasAlbumOf = t => split(t.album).find(isExtrasName) || null;
/* nome do remix p/ a bolha: o qualificador do título, limpo
   ("Remix By Afrojack - Club Mix" vira "Afrojack - Club Mix",
   "with Akon" fica "with Akon"); sem qualificador, vale o
   álbum/edição da versão (Love Never Felt So Good do Xscape) */
function remixBubbleName(t) {
  let title = String(t.title).trim().replace(/\s*#\d+\s*$/, '');
  let name = '';
  const paren = title.match(/\(([^()]*)\)\s*$/);
  if (paren) name = paren[1].trim();
  else {
    const dash = title.match(/\s[-–—]\s+([^-–—]*(?:mix|remix)[^-–—]*)$/i);
    if (dash) name = dash[1].trim();
  }
  name = name.replace(/^remix by\s+/i, '').replace(/\s+featuring\s+/i, ' feat. ')
    .replace(/\s+/g, ' ').trim();
  return name || split(t.album)[0] || 'Remix';
}
/* nome da versão p/ a bolha: o qualificador do título
   ("Captain EO Version", "1985 Session", "Justin Bieber duet"
   sem o #3); sem qualificador, o tipo da faixa */
function versionBubbleName(t) {
  const title = String(t.title).trim().replace(/\s*#\d+\s*$/, '');
  const paren = title.match(/\(([^()]*)\)\s*$/);
  if (paren) return paren[1].trim().replace(/\s+/g, ' ');
  const bar = title.match(/\|\s*([^|]+)$/);
  if (bar) return bar[1].trim().replace(/[()]/g, '').replace(/\s+/g, ' ');
  const dash = title.match(/\s[-–—]\s+([^-–—]+)$/);
  if (dash) return dash[1].trim().replace(/\s+/g, ' ');
  return t.type === 'Completa' ? 'Completa' : t.type;
}
const bubbleKind = t => BUBBLE_TYPES[t.type] || null;
const bubbleExplicitNumber = t => {
  const title = String(t.title);
  const hash = title.match(/#(\d+)\b/);
  if (hash) return +hash[1];
  const part = title.match(/\bPart\s+(I{1,3}|IV|V)\s*$/i);
  if (part) return { I: 1, II: 2, III: 3, IV: 4, V: 5 }[part[1].toUpperCase()] || null;
  return null;
};
function bubbleBaseTitle(t) {
  let title = String(t.title).trim()
    .replace(/\s*#\d+\s*(?=\))/, '')
    .replace(/\s*#\d+\s*$/, '')
    .replace(/\s+Part\s+(?:I{1,3}|IV|V)\s*$/i, '');
  if (t.type === 'Demo') {
    title = title.replace(/\s*\|\s*.*$/, '');
    const stripped = title.replace(/\s*\([^)]*demo[^)]*\)\s*$/i, '').trim();
    return stripped !== title ? `${stripped} (Demo)` : title;
  }
  if (isVersionTrack(t) && extrasAlbumOf(t)) {
    title = title.replace(/\s*\|\s*.*$/, '');
    while (/\s*\([^)]*\)\s*$/.test(title)) title = title.replace(/\s*\([^)]*\)\s*$/, '');
    return title.trim();
  }
  if (isRemixBubble(t)) {
    title = title.replace(/\s*\([^()]*\)\s*$/, '').trim();
    title = title.replace(/\s[-–—]\s+[^-–—]*(?:mix|remix)[^-–—]*$/i, '').trim();
    return title;
  }
  if (t.type === 'Snippet') {
    title = title.replace(/\s*\|\s*[^|]*snippet[^|]*$/i, '');
    title = title.replace(/\s*\(([^)]*)\)\s*$/, (m, inside) => {
      if (!/snippet/i.test(inside)) return m;
      const rest = inside.replace(/snippet/ig, '')
        .replace(/\s*[-–—]\s*$/, '').replace(/^\s*[-–—]\s*/, '')
        .trim().replace(/\s+/g, ' ');
      return rest ? ` (${rest})` : '';
    });
  }
  return title.trim();
}
const bubbleBaseKey = title => String(title).toLowerCase()
  .normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, "'")
  .replace(/[^a-z0-9]+/g, ' ').trim();
/* base da música p/ comparar versões: sem trecho depois do |,
   sem número/parte e sem qualificadores entre parênteses no fim
   (Family Thing (Demo) | July 1993 e Family Thing (Bryan Loren's
   Mix Snippet) são a mesma música) */
const songBaseKey = t => {
  let title = String(t.title).replace(/\s*\|\s*.*$/, '')
    .replace(/\s*#\d+\s*$/, '')
    .replace(/\s+Part\s+(?:I{1,3}|IV|V)\s*$/i, '');
  while (/\s*\([^)]*\)\s*$/.test(title)) title = title.replace(/\s*\([^)]*\)\s*$/, '');
  return bubbleBaseKey(title.replace(/\s+feat\..*$/i, ''));
};
/* ordem do Unreleased Extras de cada álbum e do MJ11 (pedida
   por Luigy em 29/12/2026): 1) músicas completas (completa,
   alternate/extended e demais versões inteiras), 2) remixes
   (remix/mix), 3) demos (versão antiga/Early Version conta
   como demo), 4) demos de escritores, 5) instrumentais/demos
   instrumentais e 6) snippets — dentro de cada grupo, a ordem
   do catálogo. Demo de escritor é a que o título marca como
   writer's/composer's demo (inclusive a grafia "Writter's" do
   catálogo) ou a demo nomeada pelo compositor (nome de
   compositor colado no "Demo" ou sozinho depois da barra;
   "Demo feat. Akon" não conta). Instrumental é o tipo
   Instrumental ou "Instrumental" no título de uma demo.
   Snippet é sempre o último bloco, mesmo snippet de demo de
   escritor/instrumental e mesmo quando a música tem demo na
   mesma lista: nesta ordem o snippet não fica mais colado na
   demo, porque isso quebraria os blocos. A fila de reprodução
   segue esta ordem, porque currentList nasce daqui. */
const extrasNorm = s => String(s || '').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function isWriterDemo(t) {
  const title = extrasNorm(t.title);
  if (/\b(?:writer|writter|composer)'?s?\s+demo\b/.test(title)) return true;
  const composers = split(t.composers)
    .map(extrasNorm).filter(c => c && c !== 'michael jackson');
  return composers.some(c =>
    title.includes(c + ' demo') || title.endsWith('| ' + c));
}
function extrasBucket(t) {
  if (t.type === 'Snippet') return 5;
  if (t.type === 'Remix' || t.type === 'Mix') return 1;
  if (t.type === 'Instrumental') return 4;
  if (t.type === 'Demo' || t.type === 'Early Version') {
    if (/instrumental/i.test(t.title)) return 4;
    if (isWriterDemo(t)) return 3;
    return 2;
  }
  return 0;
}
/* ordem manual de um Unreleased Extras que Luigy já organizou
   faixa a faixa (Dangerous, HIStory, Invincible e MJ11 em 29/12/2026): vale a sequência
   dele, mesmo misturando os blocos acima (snippet no meio das
   demos, writer's demo por último). Faixa nova que entrar
   depois e não estiver na lista cai no fim, na ordem dos
   blocos. As bolhas continuam agrupando na posição da
   primeira faixa da família. */
const EXTRAS_CUSTOM_ORDER = {
  'Dangerous: Unreleased': [
    'DAN28','DAN27','DAN15','DAN29','IND60','DAN24','IND55','DAN26','IND56',
    'IND57','IND59','DAN16','IND58','IND61','IND65','IND66','IND63','IND64',
    'IND67','IND51','IND52','IND53','IND54','IND39','IND34','IND35','IND49',
    'IND46','IND47','IND48','IND62','IND33','IND32','IND38','IND44','DAN30',
    'DAN31','DAN32','IND29','IND50','IND30','IND31','DAN33','IND45','IND40',
    'IND41','IND42','IND37','IND36','DAN25','IND43',
  ],
  'Invincible: Unreleased': [
    'INV33','INV34','INV45','INV35','INV36','IND84','IND85','IND83','INV17',
    'INV48','MIC10','INV38','MTUC1','INV49','MIC11','XSC16','XSC13','XSC18',
    'INV29','INV30','INV31','IND95','IND96','IND82','IND90','INV37','INV42',
    'IND92','IND86','IND87','IND88','INV54','IND97','IND98','IND99','INV55',
    'INV56','INV57','INV50','INV47','INV27','INV32','INV28','IND91','IND93',
    'IND94','INV43','INV44','INV39','IND89','INV40','INV41','CBS21','INV46',
    'INV53','INV51','INV52',
  ],
  'HIStory: Unreleased': [
    'HIS25','IND76','IND77','HIS20','HIS19','HIS21','MIC8','MIC9','HIS23',
    'HIS24','IND69','HIS26','IND68','IND75','IND73','IND74','HIS29','HIS28',
    'HIS27','IND71','HIS22','IND70','IND72',
  ],
  'MJ11': [
    'MJ112','MJ119','MJ1110','IND126','IND127','IND106','IND107','MJ111','MIC12',
    'MIC13','IND101','IND128','IND142','IND105','IND102','IND103','IND104','IND144',
    'IND117','IND118','IND147','IND115','IND116','IND108','IND109','IND110','IND111',
    'IND112','IND113','IND114','MJ1112','MJ1111','MJ1113','MJ1114','IND119','IND120',
    'IND121','IND122','IND123','IND124','IND125','IND133','IND134','IND135','IND136',
    'IND137','IND138','IND139','IND145','MJ115','MJ114','IND141','MJ116','IND149',
    'IND140','MJ117','MJ118','IND129','IND130','IND131','IND132','MJ113','MJ1115',
    'IND146','IND148',
  ],
};
function extrasOrder(list, name) {
  const custom = EXTRAS_CUSTOM_ORDER[name];
  if (custom) {
    const pos = new Map(custom.map((id, i) => [id, i]));
    return list
      .map((t, i) => ({ t, i, bucket: extrasBucket(t), pos: pos.get(t.id) }))
      .sort((a, b) => ((a.pos ?? 9999) - (b.pos ?? 9999))
        || (a.bucket - b.bucket) || (a.i - b.i))
      .map(x => x.t);
  }
  return list
    .map((t, i) => ({ t, i, bucket: extrasBucket(t) }))
    .sort((a, b) => (a.bucket - b.bucket) || (a.i - b.i))
    .map(x => x.t);
}
/* abas de classificação dentro de cada Unreleased Extras e do
   MJ11 (pedidas por Luigy em 29/12/2026): Mix e remix, Demos,
   Instrumentais e Demos dos compositores, além de Todas (a
   lista inteira, na ordem dele). Completas e snippets puros,
   que não caem nas quatro, ganham aba própria quando existem,
   para nenhuma faixa sumir da página. A classificação olha o
   título além do tipo: Extended/Alternate Mix entra em Mix e
   remix mesmo com tipo Extended/Alternate Version, demo de
   compositor em snippet entra em Demos dos compositores,
   instrumental em snippet entra em Instrumentais e snippet de
   demo/mix entra na aba da demo/do mix. Dentro de cada aba vale
   a ordem manual dele (a lista já vem ordenada e o filtro só
   tira as outras), e as bolhas agrupam como antes. Tocar,
   aleatório e + Playlist seguem a aba aberta, porque
   currentList passa a ser a lista filtrada. */
const EXTRAS_CATEGORIES = [
  ['mix', 'Mix e remix'],
  ['demos', 'Demos'],
  ['instrumentais', 'Instrumentais'],
  ['compositores', 'Demos dos compositores'],
  ['completas', 'Completas'],
  ['snippets', 'Snippets'],
];
const isExtrasName = name => name === 'MJ11' || name.endsWith(': Unreleased');
function extrasCategory(t) {
  if (isWriterDemo(t)) return 'compositores';
  if (t.type === 'Instrumental' || /instrumental/i.test(t.title)) return 'instrumentais';
  if (t.type === 'Mix' || t.type === 'Remix') return 'mix';
  if (/\b(?:mix|remix)\b/i.test(t.title)
    && !((t.type === 'Demo' || t.type === 'Early Version') && /\bdemo\b/i.test(t.title))) return 'mix';
  if (t.type === 'Demo' || t.type === 'Early Version' || /\bdemo\b/i.test(t.title)) return 'demos';
  if (t.type === 'Snippet') return 'snippets';
  return 'completas';
}
const extrasTabList = (list, tab) =>
  !tab || tab === 'todas' ? list : list.filter(t => extrasCategory(t) === tab);
function extrasTabsHTML(list, activeTab, attr) {
  const tabs = [['todas', 'Todas', list.length],
    ...EXTRAS_CATEGORIES.map(([key, label]) =>
      [key, label, list.filter(t => extrasCategory(t) === key).length])
      .filter(([, , n]) => n > 0)];
  if (tabs.length < 3) return '';
  return `<div class="extras-tabs" role="tablist" aria-label="Classificações dos extras">${tabs.map(([key, label, n]) =>
    `<button class="extras-tab${key === activeTab ? ' on' : ''}" ${attr}="${key}" role="tab" aria-selected="${key === activeTab}">${esc(label)} <span class="extras-tab-count">${n}</span></button>`).join('')}</div>`;
}
/* família = mesmo tipo de bolha + mesma música no mesmo álbum:
   demo não mistura com snippet nem com remix, Remix e Mix são
   a mesma família, e Hollywood Tonight (2002 Snippet) no
   Invincible: Unreleased não mistura com os snippets do Neff-U
   no MJ11 */
const bubbleFamilyKey = t =>
  ((bubbleKind(t) || {}).kind || t.type) + '|' + songBaseKey(t) + '|' + (split(t.album)[0] || t.era || '');
/* família de versões de uma faixa dentro de um conjunto: mesma
   música, mesmo Unreleased Extras/MJ11, só versões inteiras, e
   pelo menos uma que não seja mix/remix (senão é família de
   remix, como antes). Fora dos extras/MJ11 não há família de
   versões: edição oficial, coletânea e playlist ficam intactas. */
function versionFamily(t, pool) {
  const album = t && extrasAlbumOf(t);
  if (!album || !isVersionTrack(t) || t.placeholder) return [];
  const family = pool.filter(x => !x.placeholder && isVersionTrack(x)
    && extrasAlbumOf(x) === album && songBaseKey(x) === songBaseKey(t));
  return family.length >= 2
    && family.some(x => x.type !== 'Mix' && x.type !== 'Remix') ? family : [];
}
/* mesma família? Remix agrupa quando as versões dividem alguma
   edição (Wanna Be Startin' Somethin' com Akon é do Thriller 25
   e do 40, o Tommy D's Main Mix só do 40 — no Thriller 40 os
   dois são remixes da mesma música); demo/snippet/comentário
   seguem presos ao primeiro álbum, como antes */
const sameBubbleFamily = (a, b) => {
  if (songBaseKey(a) !== songBaseKey(b)) return false;
  /* versões dos extras/MJ11: Captain EO Version, 1985 Session e
     1985 Mix são a mesma família, mesmo com tipos diferentes */
  if (isVersionTrack(a) && isVersionTrack(b)
    && extrasAlbumOf(a) && extrasAlbumOf(a) === extrasAlbumOf(b)
    && versionFamily(a, tracks).length) return true;
  const ka = (bubbleKind(a) || {}).kind, kb = (bubbleKind(b) || {}).kind;
  if (!ka || ka !== kb) return false;
  if (ka === 'remix') {
    const albums = new Set(split(a.album));
    return split(b.album).some(x => albums.has(x));
  }
  return (split(a.album)[0] || a.era || '') === (split(b.album)[0] || b.era || '');
};
/* músicas em que TODA entrada do catálogo é snippet (Boy No,
   Dark Lady, Red Eye…): mesmo um snippet só ganha bolha */
const snippetOnlyBases = (() => {
  const byBase = new Map();
  for (const t of tracks) {
    const base = songBaseKey(t);
    if (!byBase.has(base)) byBase.set(base, []);
    byBase.get(base).push(t);
  }
  return new Set([...byBase.entries()]
    .filter(([, list]) => list.every(t => t.type === 'Snippet'))
    .map(([base]) => base));
})();
const bubbleGroupable = (t, family) =>
  family.length >= 2 || (t.type === 'Snippet' && snippetOnlyBases.has(songBaseKey(t)));
function sortedBubbleItems(items, kind = null) {
  const withIndex = items.map((t, i) => ({ t, i, n: bubbleExplicitNumber(t) }));
  /* versão nomeada segue a ordem da lista (o #2/#3 do título é
     parte do nome da versão, não a ordem das bolhas) */
  if (!kind || kind.kind !== 'versao')
    withIndex.sort((a, b) => ((a.n ?? 999) - (b.n ?? 999)) || (a.i - b.i));
  /* sem número no título: entra depois do maior número explícito
     (ex.: Rocker (Semi-leak) vira #13, depois do #12 — não ocupa o
     #9 que falta no catálogo); grupo sem nenhum número ganha
     #1, #2, #3… na ordem da lista */
  let next = Math.max(0, ...withIndex.map(x => x.n || 0)) + 1;
  const itemsOut = withIndex.map(x => ({ ...x.t, bubbleLabel: x.n || next++ }));
  /* bolha de remix/versão traz o nome do remix/da versão; nome
     repetido no grupo ganha o número junto p/ diferenciar
     (Tempamental #1/#2) */
  if (itemsOut.length && (isRemixBubble(itemsOut[0])
      || (kind && kind.kind === 'versao'))) {
    const names = itemsOut.map(t => kind && kind.kind === 'versao'
      ? versionBubbleName(t) : remixBubbleName(t));
    itemsOut.forEach((t, i) => {
      t.bubbleLabelText = names.filter(n => n === names[i]).length > 1
        ? `${names[i]} #${t.bubbleLabel}` : names[i];
    });
  }
  return itemsOut;
}
function bubbleGroupTitle(items) {
  const candidates = items.map(bubbleBaseTitle);
  const first = candidates[0];
  if (candidates.every(c => bubbleBaseKey(c) === bubbleBaseKey(first))) return first;
  const bare = first.replace(/\s*\([^)]*\)\s*$/, '').trim();
  return items[0].type === 'Demo' ? `${bare} (Demo)` : bare;
}
/* itens de exibição de uma listagem: faixa normal ou grupo com
   bolhas (na posição da primeira faixa da família na lista) */
function bubbleDisplayItems(list, group = true) {
  if (!group || !bubbleGroups) return list.map(t => ({ track: t, bubbles: null }));
  const families = [], familyOf = new Map(), kindOf = new Map();
  for (const t of list) {
    if (t.placeholder) continue;
    /* versão dos extras/MJ11 com irmãs na lista agrupa como
       versão nomeada, mesmo o mix/remix dela; sem irmã de
       versão, vale a família de sempre (remix/demo/snippet) */
    const versions = versionFamily(t, list);
    if (versions.length) {
      let family = families.find(f => kindOf.get(f) === VERSION_BUBBLE_KIND
        && extrasAlbumOf(f[0]) === extrasAlbumOf(t)
        && songBaseKey(f[0]) === songBaseKey(t));
      if (!family) { family = []; families.push(family); kindOf.set(family, VERSION_BUBBLE_KIND); }
      family.push(t);
      familyOf.set(t, family);
      continue;
    }
    if (!bubbleKind(t)) continue;
    let family = families.find(f => kindOf.get(f) !== VERSION_BUBBLE_KIND
      && sameBubbleFamily(t, f[0]));
    if (!family) { family = []; families.push(family); }
    family.push(t);
    familyOf.set(t, family);
  }
  const seen = new Set(), items = [];
  for (const t of list) {
    const family = familyOf.get(t);
    if (!family || t.placeholder) { items.push({ track: t, bubbles: null }); continue; }
    const kind = kindOf.get(family) || bubbleKind(t);
    if (kind !== VERSION_BUBBLE_KIND && !bubbleGroupable(t, family)) {
      items.push({ track: t, bubbles: null }); continue;
    }
    if (seen.has(family)) continue;
    seen.add(family);
    const bubbles = sortedBubbleItems(family, kind);
    items.push({ track: bubbles[0], bubbles, title: bubbleGroupTitle(bubbles), kind });
  }
  return items;
}
/* fila de reprodução: grupo expandido na ordem das bolhas, para
   uma faixa tocar em seguida da outra mesmo se no catálogo elas
   estiverem espalhadas entre outras faixas (ex.: Rocker no MJ11,
   Quincy Jones Commentary na Special Edition) */
const bubbleQueueList = (list, group = true) =>
  bubbleDisplayItems(list, group).flatMap(item => item.bubbles || [item.track]);

/* ---------- organizar as listagens de álbum/extras/MJ11 ----------
   Botão "Organizar" na barra do álbum (pedido de Luigy em
   29/12/2026): ordem original dele (padrão — tracklist oficial
   ou a ordem manual dos extras/MJ11), alfabética, ano de
   lançamento, ano de produção, duração e na coleção
   primeiro. A escolha fica guardada por álbum/versão, só neste
   navegador. Grupo de bolhas anda como uma linha só: a ordem
   dentro do grupo não muda, e a fila de reprodução, o tocar,
   o aleatório e o + Playlist seguem a ordem escolhida. Nas
   abas de classificação dos extras, organiza dentro da aba
   aberta; bloco de versão aberto segue a mesma escolha.
   Ano/duração desconhecidos vão para o fim nos dois
   sentidos (a duração é a do arquivo upado pela pessoa). */
const SORT_OPTIONS = [
  ['original', 'Ordem original', 'Original'],
  ['title-asc', 'Alfabética (A–Z)', 'A–Z'],
  ['title-desc', 'Alfabética (Z–A)', 'Z–A'],
  ['release-asc', 'Lançamento (mais antigo → mais novo)', 'Lançamento ↑'],
  ['release-desc', 'Lançamento (mais novo → mais antigo)', 'Lançamento ↓'],
  ['production-asc', 'Produção (mais antiga → mais nova)', 'Produção ↑'],
  ['production-desc', 'Produção (mais nova → mais antiga)', 'Produção ↓'],
  ['duration-asc', 'Duração (menor → maior)', 'Duração ↑'],
  ['duration-desc', 'Duração (maior → menor)', 'Duração ↓'],
  ['collection', 'Na coleção primeiro', 'Na coleção'],
];
const SORT_MODES = new Set(SORT_OPTIONS.map(([mode]) => mode));
let albumSortByVersion = {};
try {
  const raw = JSON.parse(localStorage.getItem('soh-album-sort') || '{}');
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) albumSortByVersion = raw;
} catch {}
const sortModeForAlbum = name =>
  SORT_MODES.has(albumSortByVersion[name]) ? albumSortByVersion[name] : 'original';
const saveSortModeForAlbum = (name, mode) => {
  if (mode === 'original') delete albumSortByVersion[name];
  else albumSortByVersion[name] = mode;
  save('soh-album-sort', albumSortByVersion);
};
const sortOptionLabel = (mode, short = false) => {
  const opt = SORT_OPTIONS.find(([m]) => m === mode) || SORT_OPTIONS[0];
  return short ? opt[2] : opt[1];
};
function sortControlHTML(mode) {
  return `<span class="sort-control"><button class="chip version-chip sort-btn" data-sort-toggle aria-haspopup="menu" aria-expanded="false" title="Organizar as faixas">${ICON.sort}<span>Organizar</span><span class="sort-current">${esc(sortOptionLabel(mode, true))}</span><span class="sort-chevron" aria-hidden="true">▾</span></button><span class="sort-menu" role="menu" aria-label="Organizar as faixas" hidden>${SORT_OPTIONS.map(([value, label]) =>
    `<button class="sort-option${value === mode ? ' on' : ''}" data-sort-mode="${value}" role="menuitemradio" aria-checked="${value === mode}"><span class="sort-check" aria-hidden="true">${value === mode ? '✓' : ''}</span><span>${esc(label)}</span></button>`).join('')}</span></span>`;
}
function refreshSortControl(mode) {
  const btn = document.querySelector('[data-sort-toggle]');
  if (!btn) return;
  const current = btn.querySelector('.sort-current');
  if (current) current.textContent = sortOptionLabel(mode, true);
  document.querySelectorAll('[data-sort-mode]').forEach(opt => {
    const on = opt.dataset.sortMode === mode;
    opt.classList.toggle('on', on);
    opt.setAttribute('aria-checked', String(on));
    const check = opt.querySelector('.sort-check');
    if (check) check.textContent = on ? '✓' : '';
  });
}
function closeSortMenu() {
  const menu = document.querySelector('.sort-menu');
  const btn = document.querySelector('[data-sort-toggle]');
  if (menu) menu.hidden = true;
  if (btn) btn.setAttribute('aria-expanded', 'false');
}
const sortItemTracks = item => item.bubbles || [item.track];
const sortItemTitle = item => item.bubbles ? item.title : item.track.title;
const sortTitleCompare = (a, b) =>
  sortItemTitle(a).localeCompare(sortItemTitle(b), 'pt-BR',
    { numeric: true, sensitivity: 'base' });
const sortYearOf = (t, field) => {
  const m = String(t[field] ?? '').match(/\b(?:19|20)\d{2}\b/);
  return m ? +m[0] : null;
};
function sortItemValue(item, mode) {
  const list = sortItemTracks(item);
  if (mode.startsWith('release-') || mode.startsWith('production-')) {
    const field = mode.startsWith('release-') ? 'releaseYear' : 'productionYear';
    const years = list.map(t => sortYearOf(t, field)).filter(y => y !== null);
    if (!years.length) return null;
    /* grupo de bolhas: crescente pelo ano mais antigo do grupo,
       decrescente pelo mais novo */
    return mode.endsWith('-asc') ? Math.min(...years) : Math.max(...years);
  }
  if (mode.startsWith('duration-')) {
    /* mesma conta da duração mostrada na linha: bolhas ligadas */
    const counted = item.bubbles ? list.filter(bubbleEnabled) : list;
    if (!counted.length || counted.some(t => !durations[t.id])) return null;
    return counted.reduce((n, t) => n + durations[t.id], 0);
  }
  if (mode === 'collection') {
    const playable = item.bubbles
      ? list.some(t => hasSource(t) && bubbleEnabled(t)) : hasSource(item.track);
    if (playable) return 0;
    return list.some(hasSource) ? 1 : 2;
  }
  return null;
}
function sortedBubbleDisplayItems(list, mode = 'original', group = true) {
  const items = bubbleDisplayItems(list, group);
  if (!SORT_MODES.has(mode) || mode === 'original') return items;
  const decorated = items.map((item, i) => ({ item, i, value: sortItemValue(item, mode) }));
  decorated.sort((a, b) => {
    if (mode === 'title-asc' || mode === 'title-desc') {
      const cmp = sortTitleCompare(a.item, b.item);
      return (mode === 'title-asc' ? cmp : -cmp) || (a.i - b.i);
    }
    if (a.value === null && b.value === null)
      return sortTitleCompare(a.item, b.item) || (a.i - b.i);
    if (a.value === null) return 1;
    if (b.value === null) return -1;
    const dir = mode.endsWith('-desc') ? -1 : 1;
    return dir * (a.value - b.value)
      || sortTitleCompare(a.item, b.item) || (a.i - b.i);
  });
  return decorated.map(x => x.item);
}
/* lista de faixas já na ordem escolhida, com cada grupo de
   bolhas junto e na ordem das bolhas — é a lista que tocar,
   aleatório, clique na linha e + Playlist enxergam */
function sortedTrackList(list, mode = 'original', group = true) {
  if (!SORT_MODES.has(mode) || mode === 'original') return [...list];
  const originalById = new Map(list.map(t => [t.id, t]));
  return sortedBubbleDisplayItems(list, mode, group)
    .flatMap(item => sortItemTracks(item).map(t => originalById.get(t.id) || t));
}
/* grupo global de uma faixa (p/ tocar em seguida mesmo quando a
   lista atual não traz toda a família) */
function bubbleGroupFor(t) {
  if (!bubbleGroups || !t) return null;
  const versions = versionFamily(t, tracks);
  if (versions.length)
    return sortedBubbleItems(extrasOrder(versions, extrasAlbumOf(t)), VERSION_BUBBLE_KIND);
  if (!bubbleKind(t)) return null;
  const family = tracks.filter(x => sameBubbleFamily(t, x));
  if (!bubbleGroupable(t, family)) return null;
  return sortedBubbleItems(family);
}
/* faixas que podem começar a tocar numa lista: na coleção e, fora
   de playlist (ordem preservada, sem bolhas), só bolhas ligadas */
const bubblePlayableList = (list, preserveOrder = false) =>
  bubbleQueueList(list, !preserveOrder)
    .filter(t => hasSource(t) && (preserveOrder || !bubbleGroups || bubbleEnabled(t)));
/* redesenha o estado das bolhas na tela depois de ligar/desligar,
   sem recarregar a página (a mesma faixa pode aparecer em mais
   de uma listagem aberta) */
function refreshBubbleButtons(id = null) {
  document.querySelectorAll('[data-bubble-track]').forEach(b => {
    if (id && b.dataset.bubbleTrack !== id) return;
    const t = byId(b.dataset.bubbleTrack);
    if (!t) return;
    const enabled = bubbleEnabled(t);
    b.classList.toggle('off', !enabled);
    b.setAttribute('aria-pressed', String(enabled));
    b.title = `${t.title} — ${enabled ? 'ligada, clique para desligar' : 'desligada, clique para ligar'}${hasSource(t) ? '' : ' · ainda não está na coleção'}`;
    b.setAttribute('aria-label', `${enabled ? 'Desligar' : 'Ligar'} ${t.title}`);
  });
  document.querySelectorAll('tr[data-bubble-group]').forEach(r => {
    const group = (r.dataset.trackIds || '').split(',').map(byId).filter(Boolean);
    if (!group.length) return;
    const enabled = group.filter(bubbleEnabled);
    const playable = enabled.filter(hasSource);
    r.classList.toggle('bubbles-off', enabled.length === 0);
    r.classList.toggle('dim', playable.length === 0);
    const badge = r.querySelector('.src-badge');
    if (badge) badge.textContent = playable.length ? 'Na coleção'
      : group.some(hasSource) ? 'bolhas desligadas' : 'ainda não tenho';
    const sub = r.querySelector('.t-main .muted');
    if (sub && r.dataset.bubbleSub) {
      sub.textContent = r.dataset.bubbleSub
        + (enabled.length < group.length
          ? ` · ${enabled.length ? `${enabled.length} ${enabled.length === 1 ? 'ligada' : 'ligadas'}` : 'nenhuma ligada'}` : '')
        + (playable.length && playable.length < enabled.length ? ` · ${playable.length} na coleção` : '');
    }
    const dur = r.querySelector('.t-dur');
    if (dur) {
      const fmtSec = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
      dur.textContent = enabled.length && enabled.every(t => durations[t.id])
        ? fmtSec(enabled.reduce((n, t) => n + durations[t.id], 0)) : '—';
    }
  });
}

function trackRows(list, header = true, opts = {}) {
  const fmtSec = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  const fmtDur = id => durations[id] ? fmtSec(durations[id]) : '—';
  const items = sortedBubbleDisplayItems(list, opts.sortMode || 'original',
    !opts.playlistId && opts.groupBubbles !== false);
  return `${header ? `<div class="tracks-head"><span class="th-num">#</span><span>Título</span><span class="th-clock" title="Duração">${ICON.clock}</span></div>` : ''}<table class="tracks"><tbody>${items.map((item, i) => {
    const t = item.track, bubbles = item.bubbles;
    const ids = bubbles ? bubbles.map(x => x.id) : [t.id];
    const enabledBubbles = bubbles ? bubbles.filter(bubbleEnabled) : [];
    const playable = bubbles ? enabledBubbles.filter(hasSource) : (hasSource(t) ? [t] : []);
    const anySource = playable.length > 0;
    const hasAnySource = bubbles ? bubbles.some(hasSource) : hasSource(t);
    const isPlaying = ids.includes(currentId);
    const durIds = bubbles ? enabledBubbles.map(x => x.id) : ids;
    const durText = durIds.length && durIds.every(id => durations[id])
      ? fmtSec(durIds.reduce((n, id) => n + durations[id], 0)) : bubbles ? '—' : fmtDur(t.id);
    const titleHTML = bubbles
      ? `<span class="track-title-row"><strong>${qual(item.title)}</strong><span class="snippet-bubbles" aria-label="${item.kind.aria} de ${esc(item.title)}">${bubbles.map(sn => {
          const enabled = bubbleEnabled(sn);
          return `<button class="snippet-bubble${sn.bubbleLabelText ? ' remix-bubble' : ''}${hasSource(sn) ? '' : ' dim'}${enabled ? '' : ' off'}${currentId === sn.id ? ' on' : ''}" data-bubble-track="${sn.id}" aria-pressed="${enabled}" title="${esc(sn.title)} — ${enabled ? 'ligada, clique para desligar' : 'desligada, clique para ligar'}${hasSource(sn) ? '' : ' · ainda não está na coleção'}" aria-label="${enabled ? 'Desligar' : 'Ligar'} ${esc(sn.title)}">${esc(sn.bubbleLabelText || '#' + sn.bubbleLabel)}</button>`;
        }).join('')}</span></span>`
      : `<strong>${qual(t.title)}</strong>`;
    /* sem aviso embaixo do nome: quem diz é o balão lateral
       ("ainda não tenho") e o esmaecimento da linha; bolha
       desligada aparece na contagem de ligadas */
    const bubbleSub = bubbles
      ? `${t.artist} · ${bubbles.length} ${bubbles.length === 1 ? item.kind.singular : item.kind.plural}` : '';
    const sub = bubbles
      ? `${esc(bubbleSub)}${enabledBubbles.length < bubbles.length ? ` · ${enabledBubbles.length ? `${enabledBubbles.length} ${enabledBubbles.length === 1 ? 'ligada' : 'ligadas'}` : 'nenhuma ligada'}` : ''}${anySource && playable.length < enabledBubbles.length ? ` · ${playable.length} na coleção` : ''}`
      : opts.chrono
        /* cronológica: só artista e álbum de origem, sem o
           tipo/status (Completa etc.) na sublinha — pedido de Luigy */
        ? `${esc(chronoOriginArtist(t))}${chronoOriginAlbum(t) ? ' · ' + esc(chronoOriginAlbum(t)) : ''}`
        : `${esc(t.artist)}`;
    const rowNum = (opts.startIndex || 0) + i + 1;
    return `
    <tr class="${anySource ? '' : 'dim'}${bubbles && !enabledBubbles.length ? ' bubbles-off' : ''}${isPlaying ? ' playing' : ''}" data-track="${t.id}" data-track-ids="${ids.join(',')}" data-row-num="${rowNum}"${bubbles ? ` data-bubble-group="${esc(item.title)}" data-bubble-sub="${esc(bubbleSub)}"` : ''}>
      <td class="num"><span class="n">${isPlaying ? '<span class="row-eq"><i></i><i></i><i></i></span>' : rowNum}</span><span class="tri">${ICON.playSmall}</span></td>
      <td class="t-main">${titleHTML}<div class="muted">${sub}</div></td>
      <td class="t-side">${anySource ? '<span class="src-badge">Na coleção</span>' : hasAnySource ? '<span class="src-badge">bolhas desligadas</span>' : '<span class="src-badge">ainda não tenho</span>'}<span class="t-dur" data-duration-ids="${ids.join(',')}">${durText}</span>${t.placeholder ? '' : `<button class="add-btn" data-addtoplaylist="${ids.join(',')}" title="Adicionar à playlist" aria-label="Adicionar ${esc(bubbles ? item.title : t.title)} à playlist">${ICON.plus}</button>` + `<button class="info-btn" data-info="${t.id}" title="Informações">${ICON.info}</button>`}${opts.playlistId ? `<span class="pl-row-actions"><button data-plmove="${opts.playlistId}:${i}:-1" title="Subir na playlist" aria-label="Subir ${esc(t.title)} na playlist" ${i === 0 ? 'disabled' : ''}>${ICON.up}</button><button data-plmove="${opts.playlistId}:${i}:1" title="Descer na playlist" aria-label="Descer ${esc(t.title)} na playlist" ${i === items.length - 1 ? 'disabled' : ''}>${ICON.down}</button><button data-plremove="${opts.playlistId}:${i}" title="Tirar da playlist" aria-label="Tirar ${esc(t.title)} da playlist">✕</button></span>` : ''}</td>
    </tr>`;
  }).join('')}</tbody></table>`;
}
const PREVIEW = { 'Off the Wall': "Don't Stop 'Til You Get Enough", 'Thriller': 'Billie Jean', 'Bad': 'Smooth Criminal',
  'Dangerous': 'Remember the Time', 'HIStory': "They Don't Care About Us", 'Blood on the Dance Floor': 'Blood on the Dance Floor',
  'Invincible': 'You Rock My World', 'Michael': 'Hold My Hand', 'Xscape': 'Chicago' };
function card(name, sub, action, round=false, previewId='', cat='album', cover=null, dim=false) {
  return `<div class="card${dim ? ' dim' : ''}" role="button" tabindex="0" data-open="${esc(action)}"${previewId ? ` data-preview="${previewId}"` : ''}>
    <div class="cover-wrap">${coverHTML(cover ? cover[0] : name, round ? 'round' : '', cover ? cover[1] : cat)}<span class="eq-pill" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="playbtn">${ICON.play}</span></div>
    <div class="name">${qual(name)}</div><div class="sub">${esc(sub)}</div></div>`;
}

/* lados B reais dos singles (mapa factual, igual ao app) */
const B_SIDES = {
  OTW1:["I Can't Help It",'OTW8'], OTW2:["Workin' Day and Night",'OTW3'], OTW5:['Get on the Floor','OTW4'],
  OTW7:['Get on the Floor','OTW4'], OTW6:['Bless His Soul','LDB1'], THR3:["Can't Get Outta the Rain",'TUC402'],
  THR6:["Can't Get Outta the Rain",'TUC402'], THR5:['Get on the Floor','OTW4'],
  THR1:["Wanna Be Startin' Somethin' (Instrumental)",null], THR7:['Baby Be Mine','THR2'],
  THR8:['Working Day and Night (Live)','UFEC94'], THR4:["Can't Get Outta the Rain",'TUC402'],
  BAD8:['Baby Be Mine','THR2'], BAD1:["I Can't Help It",'OTW8'],
  BAD2:['The Way You Make Me Feel (Instrumental)',null], BAD7:['Man in the Mirror (Instrumental)',null],
  BAD9:['Dirty Diana (Instrumental)','UFEC104'], BAD6:['Another Part of Me (Instrumental)',null],
  BAD10:['Smooth Criminal (Instrumental)','UFEC109'], BAD11:['Human Nature','THR7'], BAD4:['Girlfriend','OTW6'],
  DAN8:['Black or White (Instrumental)','UFEC115'], DAN5:['Come Together','HIS8'],
  DAN3:['In the Closet (The Mission Radio Edit)','LDB2'], DAN1:['Rock with You (Masters at Work Remix)',null],
  DAN9:['Rock with You (Masters at Work Remix)',null], DAN7:['She Drives Me Wild','DAN4'],
  DAN10:['Dirty Diana','BAD9'], DAN11:['Man in the Mirror','BAD7'], DAN13:['Human Nature','THR7'],
  HIS1:['Childhood','HIS10'], HIS10:['Scream','HIS1'], HIS9:['Scream Louder (Flyte Tyme Remix)','BOTDF6'],
  HIS5:["Earth Song (Hani's Club Experience)",'BOTDF10'], HIS2:['Rock with You (Frankie Knuckles Radio Mix)',null],
  HIS3:['Off the Wall (Junior Vasquez Mix)','LDB3'], BOTDF1:["Dangerous (Roger's Dangerous Edit)",null],
  HIS13:['Ghosts','BOTDF4'], BOTDF4:['HIStory','HIS13'], INV6:['You Rock My World (Instrumental)','LDB4'],
  INV13:['Shout','CBS1'],
  HIS4:['This Time Around (D.M. Radio Mix)','BOTDF13'], HIS15:['Is It Scary (Radio Edit)','UFEC135'],
  INV8:['You Rock My World (Track Masters Mix)','LDB5'], TUC2:['One More Chance (R. Kelly Remix)','LDB6'],
  TII5:['This Is It (Orchestra Version)','TII4'],
};
const singleSides = {};
function shownTrack(t) {
  if (singleSides[t.id] === 'B' && B_SIDES[t.id]) {
    const [title, bid] = B_SIDES[t.id];
    const bt = bid ? byId(bid) : null;
    return bt ? { ...bt, singleYear: t.singleYear } : { id: 'bside:' + t.id, title, album: t.album, singleYear: t.singleYear };
  }
  return t;
}
/* categoria de foto de um nome de álbum/coletânea/edição, ou
   null quando o nome não é item de foto nenhum (álbum de outro
   artista numa participação, "Single avulso", "Inédita"…) */
function coverCatForName(name) {
  if (!name) return null;
  const early = earlyAlbumByName(name);
  if (early) return early.coverCat;
  if (name.startsWith('King of Pop —')) return 'kingofpop';
  if (compilations.some(c => c.name === name)) return 'compilation';
  if (Object.entries(EDITIONS).some(([base, list]) => list.includes(name) && name !== base)) return 'edition';
  if (albums.some(a => a.name === name)) return 'album';
  return null;
}
/* foto que representa a faixa nas listagens (recentes, barra do
   reprodutor, estatísticas, mosaico de playlist, roleta,
   adicionar faixa, fundo desfocado): a capa do álbum dela na
   categoria certa — edição/extras, coletânea e Michael &
   Jacksons inclusive. Participação cujo álbum é de outro artista
   (Characters, Pipes of Peace, Full Moon…) não tem item de foto
   pelo nome do álbum: vale a foto da participação, pelo título,
   igual ao cartão dela na tela inicial. Pedir tudo como "album"
   pelo nome do álbum deixava essas faixas no placeholder mesmo
   com a foto upada na categoria certa (30/12/2026). */
function trackCoverOf(track) {
  if (!track) return ['', 'album'];
  const names = split(track.album);
  for (const name of names) {
    const cat = coverCatForName(name);
    if (cat) return [name, cat];
  }
  if ((track.kinds || []).includes('participation')
      || guests.some(g => g.title === track.title)) return [track.title, 'guest'];
  if (singles.some(x => x.title === track.title)
      || (track.kinds || []).includes('single')) return [track.title, 'single'];
  if (promos.some(x => x.title === track.title)
      || (track.kinds || []).includes('promo')) return [track.title, 'promo'];
  return [names[0] || track.title, 'album'];
}
const albumCoverOf = trackCoverOf;
const trackCoverHTML = (t, cls = '') => { const [n, c] = trackCoverOf(t); return coverHTML(n, cls, c); };
function singleCard(t, cat='single') {
  const side = singleSides[t.id] || 'A';
  const shown = shownTrack(t);
  const dim = !hasSource(shown);
  const sub = dim && side === 'B' ? 'Sem faixa na coleção' : `${t.singleYear} · ${split(shown.album)[0] || ''}`;
  /* lado A: capa do single; lado B: foto do álbum da faixa do lado B */
  const [coverName, coverCat] = side === 'B' ? albumCoverOf(shown) : [t.title, cat];
  return `<div class="card${dim ? ' dim' : ''}" role="button" tabindex="0" data-single="${t.id}" data-open="track:${shown.id}" data-preview="${shown.id}">
    <div class="cover-wrap">${coverHTML(coverName, '', coverCat)}<span class="eq-pill" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="playbtn">${ICON.play}</span></div>
    <div class="name-row"><div class="name">${qual(shown.title)}</div>${B_SIDES[t.id] ? `<button class="ab-btn${side === 'B' ? ' on' : ''}" data-flip="${t.id}" aria-pressed="${side === 'B'}" title="Lado ${side}" aria-label="${side === 'A' ? 'Virar ' + esc(t.title) + ' para o lado B' : 'Voltar ' + esc(t.title) + ' para o lado A'}">${side}</button>` : ''}</div>
    <div class="sub">${esc(sub)}</div></div>`;
}
const rowQueue = list => list.map(shownTrack).filter(t => tracks.some(x => x.id === t.id));

/* troca de página com transição suave (fade + deslize), retrigger a cada navegação */
function setView(html, dir = 'forward') {
  currentPlaylistId = null;
  setChronoViewActive(false); /* a tela cronológica religa depois do setView */
  const view = $('#view');
  view.innerHTML = html;
  view.classList.remove('view-enter', 'view-enter-back');
  void view.offsetWidth; /* reinicia a animação */
  view.classList.add(dir === 'back' ? 'view-enter-back' : 'view-enter');
  requestAnimationFrame(() => fitBackground()); /* barra de rolagem pode surgir/sumir na troca de página */
}

/* Álbuns como antes (Off the Wall em diante), com seta para a
   esquerda ao lado do Off the Wall revelando os álbuns da era
   Motown; na exibição Motown, seta para a direita volta (pedido
   de Luigy em 30/12/2026 — muitos álbuns numa fileira só).
   Da mesma forma, Michael e Xscape ficam escondidos atrás de
   uma seta à direita do MJ11: a exibição normal vai do Off the
   Wall ao MJ11, sem eles, e a seta os revela (pedido dele no
   mesmo dia).
   Animação "chega pra lá" (pedido dele no mesmo dia, a exibição
   Motown estava meio vazia): as fileiras moram numa faixa
   contínua [Motown][seta][álbuns normais][seta][Michael e
   Xscape] dentro de uma janela; clicar desliza a faixa inteira
   — os Motown entram da esquerda empurrando os normais para a
   direita, Michael e Xscape entram da direita empurrando os
   normais para a esquerda, e os normais ficam esmaecidos
   preenchendo o resto da janela. Voltar desliza ao contrário. */
let albumsView = 'main'; /* 'main' | 'motown' | 'post' */
function albumsArrowState(side) {
  if (side === 'left') return albumsView === 'motown'
    ? { target: 'main', title: 'Voltar aos álbuns', label: 'Voltar aos álbuns a partir do Off the Wall', hidden: false }
    : { target: 'motown', title: 'Álbuns da era Motown', label: 'Mostrar os álbuns da era Motown', hidden: albumsView === 'post' };
  return albumsView === 'post'
    ? { target: 'main', title: 'Voltar aos álbuns', label: 'Voltar aos álbuns até o MJ11', hidden: false }
    : { target: 'post', title: 'Michael e Xscape', label: 'Mostrar os álbuns Michael e Xscape', hidden: albumsView === 'motown' };
}
function albumsArrowHTML(side) {
  const state = albumsArrowState(side);
  return `<button class="albums-arrow albums-arrow-${side}" data-albums-arrow-side="${side}" data-albums-era="${state.target}" title="${state.title}" aria-label="${state.label}"${state.hidden ? ' inert aria-hidden="true"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>`;
}
function albumsSwitchHTML() {
  const motownCards = EARLY_ALBUMS.filter(a => a.kind === 'motown').map(earlyAlbumCard).join('');
  const albumCard = a => { const pv = tracks.find(t => t.title === PREVIEW[a.name]); return card(a.name, a.year, 'album:' + a.name, false, pv ? pv.id : '', 'album', a.name === 'Xscape' ? ['Xscape Deluxe', 'edition'] : null); };
  const mainCards = albums.filter(a => a.name !== 'Michael' && a.name !== 'Xscape').map(albumCard).join('');
  const postCards = albums.filter(a => a.name === 'Michael' || a.name === 'Xscape').map(albumCard).join('');
  const panelAttrs = view => albumsView === view ? '' : ' inert aria-hidden="true"';
  return `<div class="albums-switch${albumsView === 'main' ? '' : ' ' + albumsView}"><div class="albums-track"><div class="albums-grid row albums-panel albums-panel-motown"${panelAttrs('motown')}>${motownCards}</div>${albumsArrowHTML('left')}<div class="albums-grid row albums-panel albums-panel-main"${panelAttrs('main')}>${mainCards}</div>${albumsArrowHTML('right')}<div class="albums-grid row albums-panel albums-panel-post"${panelAttrs('post')}>${postCards}</div></div></div>`;
}

function home() {
  document.body.classList.add('on-home');
  currentViewRefresh = () => home();
  setView(`
    <h2>Álbuns</h2>${albumsSwitchHTML()}
    ${playlistPos === 'home' ? `<h2>Suas playlists</h2><div class="row playlists-row">${playlists.map(playlistCard).join('')}${newPlaylistCard()}</div>${playlists.length ? '' : '<p class="muted playlists-hint">Crie uma playlist e adicione faixas pelo botão + ao lado de cada música — ou pelo botão + Playlist dentro de um álbum, para adicionar o álbum inteiro.</p>'}` : ''}
    <h2>Singles</h2><div class="row">${singles.map(t => singleCard(t, 'single')).join('')}</div>
    <h2>Singles promocionais</h2><div class="row">${promos.map(t => singleCard(t, 'promo')).join('')}</div>
    <h2>Michael & Jacksons</h2><div class="row">${EARLY_ALBUMS.filter(a => a.kind === 'jackson5' || a.kind === 'jacksons').map(earlyAlbumCard).join('')}</div>
    <h2>Coletâneas</h2><div class="row">${compilations.map(c => { const first = compilationTracks(c.name).find(t => !t.placeholder); return card(c.name, c.year, 'comp:' + c.name, false, first ? first.id : '', 'compilation'); }).join('')}</div>
    <h2>Participações</h2><div class="row">${guests.map(t => card(t.title, `${t.releaseYear} · ${t.artist}`, 'track:' + t.id, false, t.id, 'guest', null, !hasSource(t))).join('')}</div>
    <h2>Produtores</h2><div class="row">${producers.map(p => { const ys = p.list.map(t => +t.releaseYear).filter(Boolean); const span = ys.length ? Math.min(...ys) + (Math.max(...ys) > Math.min(...ys) ? '–' + Math.max(...ys) : '') + ' · ' : ''; return card(p.name, `${span}${p.list.length} faixas`, 'producer:' + p.name, true, '', 'producer'); }).join('')}</div>
    <h2>Compositores</h2><div class="row">${composers.map(p => { const ys = p.list.map(t => +t.releaseYear).filter(Boolean); const span = ys.length ? Math.min(...ys) + (Math.max(...ys) > Math.min(...ys) ? '–' + Math.max(...ys) : '') + ' · ' : ''; return card(p.name, `${span}${p.list.length} faixas`, 'composer:' + p.name, true, '', 'composer'); }).join('')}</div>`, 'back');
  hydrateCovers(); fitRows();
}

const yearOf = name => name.startsWith('King of Pop —') ? 2008 : EDITION_YEARS[name] || (earlyAlbumByName(name) || albums.find(a => a.name === name) || compilations.find(c => c.name === name) || {}).year || '';
function heroHTML(name, kind, list, chips = '', cat = 'album', cover = null) {
  const year = yearOf(name);
  const playable = list.filter(t => hasSource(t) && (!bubbleGroups || bubbleEnabled(t))).length;
  const [coverName, coverCat] = cover || [name, cat];
  return `<div class="album-page"><div class="hero"><div class="hero-bg" data-cover="${esc(coverKey(coverCat, coverName))}"></div><div class="hero-veil"></div>
    <button class="page-close" data-home aria-label="Fechar" title="Fechar">✕</button>
    <div class="hero-row">${coverHTML(coverName, '', coverCat)}<div class="hero-text"><div class="hero-kind">${esc(kind)}</div><h1>${esc(versionLabel(name))}</h1>
    <div class="hero-meta">${year ? year + ' · ' : ''}${list.length} ${list.length === 1 ? 'música' : 'músicas'}</div>${/^(Álbum|Coletânea|Participação)/.test(kind) && wikiAlbumCandidates(name).length ? `<div class="hero-wiki" data-wiki-album="${esc(name)}" hidden></div>` : ''}</div></div></div>
    <div class="album-actions"><button class="big-play" data-playall title="Tocar" aria-label="Tocar">${ICON.play}</button>
    <button class="album-shuffle${shuffleOn ? ' on' : ''}" data-shuffleall title="Aleatório do álbum" aria-label="Aleatório">${ICON.shuffle}</button>
    ${chips}<button class="chip version-chip" data-addlisttoplaylist title="Adicionar estas faixas a uma playlist">+ Playlist</button><span class="tocaveis">${playable}/${list.length} tocáveis</span></div>`;
}

function detail(name, sub, list, cat = 'album') {
  document.body.classList.remove('on-home');
  currentList = list;
  currentViewRefresh = () => detail(name, sub, list, cat);
  /* álbum de outro artista (participação): a foto guardada é a da
     participação, pelo título da faixa — não há item pelo nome
     do álbum dele */
  const cover = coverCatForName(name) ? [name, coverCatForName(name)]
    : cat === 'album' && list.length ? trackCoverOf(list[0]) : [name, cat];
  setView(heroHTML(name, sub, list, '', cat, cover) + trackRows(list) + '</div>');
  fillWikiAlbumHero(name);
  hydrateCovers(); document.querySelector('main').scrollTo(0, 0);
}
/* título limpo na página: sem o ano entre parênteses (o ano vai na
   linha de baixo, junto da quantidade de músicas) */
const versionLabel = v => (v.endsWith(': Unreleased') ? v.replace(': Unreleased', ': Unreleased Extras') : v).replace(/ \(\d{4}\)$/, '');
const baseAlbumOf = v => Object.keys(EDITIONS).find(a => EDITIONS[a].includes(v)) || v;
let albumState = null;
/* lista que tocar/aleatório/+ Playlist enxergam na página do
   álbum: a aba de classificação aberta nos extras (ou a lista
   inteira) mais as exclusivas dos chips de versão abertos,
   também filtradas pela aba do bloco de extras */
function syncAlbumCurrentList() {
  if (!albumState) return;
  const main = isExtrasName(albumState.versionName)
    ? extrasTabList(albumState.list, albumState.extrasTab) : albumState.list;
  currentList = [...sortedTrackList(main, albumState.sortMode),
    ...(albumState.blocksExcl || [])];
}
function renderAlbumTracks() {
  if (!albumState) return;
  const box = $('#album-tracks');
  if (!box) return;
  box.innerHTML = isExtrasName(albumState.versionName)
    ? extrasTabsHTML(albumState.list, albumState.extrasTab, 'data-extras-tab')
      + trackRows(extrasTabList(albumState.list, albumState.extrasTab),
        true, { sortMode: albumState.sortMode })
    : trackRows(albumState.list, true, { sortMode: albumState.sortMode });
  syncAlbumCurrentList();
  hydrateCovers(box);
}
function renderExtrasTab() {
  if (!albumState || !isExtrasName(albumState.versionName)) return;
  renderAlbumTracks();
}
function albumDetail(baseAlbum, versionName = baseAlbum) {
  document.body.classList.remove('on-home');
  const list = editionTracks(versionName).length ? editionTracks(versionName) : albumTracks(baseAlbum);
  const versions = (EDITIONS[baseAlbum] || [baseAlbum]).filter(v => v !== versionName && editionTracks(v).length);
  albumState = { baseAlbum, versionName, list, active: new Set(), extrasTab: 'todas', blockExtrasTab: 'todas', blocksExcl: [], sortMode: sortModeForAlbum(versionName) };
  currentList = sortedTrackList(list, albumState.sortMode);
  currentViewRefresh = () => {
    const prev = albumState || {};
    const active = new Set(prev.active || []);
    const { extrasTab = 'todas', blockExtrasTab = 'todas' } = prev;
    albumDetail(baseAlbum, versionName);
    if (albumState) {
      albumState.active = active;
      albumState.extrasTab = extrasTab;
      albumState.blockExtrasTab = blockExtrasTab;
      document.querySelectorAll('[data-version-chip]').forEach(chip =>
        chip.classList.toggle('on', active.has(chip.dataset.versionChip)));
      renderAlbumTracks();
      renderVersionBlocks();
    }
  };
  const chips = versions.map(v => {
    const excl = editionTracks(v).filter(t => !list.some(x => x.id === t.id));
    const short = pickerLabel(baseAlbum, v);
    return excl.length ? `<button class="chip version-chip" data-version-chip="${esc(v)}">${esc(short)}</button>` : '';
  }).join('') + sortControlHTML(albumState.sortMode);
  setView(heroHTML(versionName, 'Álbum', list, chips, versionName === baseAlbum ? 'album' : 'edition') + '<div id="album-tracks"></div><div id="version-blocks"></div></div>');
  renderAlbumTracks();
  fillWikiAlbumHero(versionName);
  hydrateCovers(); document.querySelector('main').scrollTo(0, 0);
}
function renderVersionBlocks() {
  if (!albumState) return;
  const { list, active } = albumState;
  const seen = new Set(list.map(t => t.id));
  const blocks = [];
  for (const v of (EDITIONS[albumState.baseAlbum] || [])) {
    if (!active.has(v)) continue;
    const excl = editionTracks(v).filter(t => !seen.has(t.id));
    excl.forEach(t => seen.add(t.id));
    if (excl.length) blocks.push({ v, excl });
  }
  albumState.blocksExcl = blocks.flatMap(b => sortedTrackList(
    b.v.endsWith(': Unreleased')
      ? extrasTabList(b.excl, albumState.blockExtrasTab) : b.excl,
    albumState.sortMode));
  syncAlbumCurrentList();
  $('#version-blocks').innerHTML = blocks.map(b => {
    const short = pickerLabel(albumState.baseAlbum, b.v);
    /* Unreleased Extras aberto pelo chip segue a mesma ordem da
       página dele e ganha as mesmas abas de classificação */
    let body;
    if (b.v.endsWith(': Unreleased')) {
      body = extrasTabsHTML(b.excl, albumState.blockExtrasTab, 'data-extras-tab-block')
        + trackRows(extrasTabList(b.excl, albumState.blockExtrasTab),
          false, { sortMode: albumState.sortMode });
    } else if (albumState.sortMode !== 'original') {
      /* organizado: o bloco vira uma lista só na ordem escolhida,
         sem as seções Demos/Snippets/Remixes/Bônus */
      body = trackRows(b.excl, false, { sortMode: albumState.sortMode });
    } else {
      const groups = {};
      for (const t of b.excl) { const g = /demo/i.test(t.type + t.title) ? 'Demos' : /snippet/i.test(t.type + t.title) ? 'Snippets' : /remix|mix/i.test(t.type + t.title) ? 'Remixes' : 'Conteúdo bônus'; (groups[g] ||= []).push(t); }
      body = Object.entries(groups).map(([g, list]) => `<h4 class="track-section">${g}</h4>${trackRows(list, false)}`).join('');
    }
    return `<div class="version-block"><div class="version-block-head">${coverHTML(b.v, '', b.v === albumState.baseAlbum ? 'album' : 'edition')}<div class="vb-text"><h3>${esc(short)}</h3><div class="muted">${b.excl.length} ${b.excl.length === 1 ? 'música exclusiva' : 'músicas exclusivas'} desta versão</div></div><button class="vb-play" data-playblock="${esc(b.v)}" title="Tocar músicas exclusivas" aria-label="Tocar músicas exclusivas">${ICON.play}</button></div>
    ${body}</div>`;
  }).join('');
  hydrateCovers($('#version-blocks'));
}
function searchView(q) {
  document.body.classList.remove('on-home');
  setChronoViewActive(false);
  currentViewRefresh = () => {
    const only = $('#only-playable');
    const checked = Boolean(only && only.checked);
    searchView(q);
    const box = $('#only-playable');
    if (checked && box) { box.checked = true; box.onchange(); }
  };
  const needle = q.toLowerCase();
  const list = tracks.filter(t => [t.title, t.album, t.producers, t.composers, t.artist].join(' ').toLowerCase().includes(needle));
  currentList = list;
  const alb = albums.filter(a => a.name.toLowerCase().includes(needle));
  const earlyAlb = EARLY_ALBUMS.filter(a =>
    a.name.toLowerCase().includes(needle) || a.artist.toLowerCase().includes(needle)
    || (a.kind === 'motown' && 'motown'.includes(needle)));
  const comp = compilations.filter(c => c.name.toLowerCase().includes(needle));
  const peopleHit = [...producers.map(p => ({ ...p, kind: 'producer' })), ...composers.map(p => ({ ...p, kind: 'composer' }))]
    .filter(p => p.name.toLowerCase().includes(needle));
  $('#view').innerHTML = `<button class="chip" data-home>← Voltar</button><h2>Resultados para “${esc(q)}” (${list.length})</h2><label class="muted"><input type="checkbox" id="only-playable"> Só tocáveis</label>
    ${earlyAlb.length || alb.length ? `<div class="row">${earlyAlb.map(earlyAlbumCard).join('')}${alb.map(a => card(a.name, a.year, 'album:' + a.name, false, '', 'album')).join('')}</div>` : ''}
    ${comp.length ? `<div class="row">${comp.map(c => card(c.name, c.year, 'comp:' + c.name, false, '', 'compilation')).join('')}</div>` : ''}
    ${peopleHit.length ? `<div class="row">${peopleHit.map(p => card(p.name, `${p.list.length} faixas`, p.kind + ':' + p.name, true, '', p.kind)).join('')}</div>` : ''}
    ${trackRows(list)}`;
  hydrateCovers(); fitRows();
  const only = $('#only-playable');
  if (only) only.onchange = () => { const rows = only.checked ? list.filter(hasSource) : list; currentList = rows;
    const tbl = document.querySelector('#view .tracks'); if (tbl) tbl.outerHTML = trackRows(rows); };
}

/* ---------- ordem cronológica ----------
   Só as faixas lançadas oficialmente numa jornada só (pedido de
   Luigy em 30/12/2026: nada de MJ11 e nada de extras): ficam
   álbuns e edições oficiais, singles, coletâneas oficiais e
   participações; saem MJ11, todos os Unreleased Extras e as
   inéditas. E sem música repetida (pedido dele no mesmo dia):
   de cada música fica só a versão completa e original — versão
   de single, demo, edit, extended, alternate, ao vivo,
   instrumental, intro, entrevista/comentário, medley/megamix e
   a mesma faixa repetida em coletânea não entram quando a
   original já está na lista. Demo que o espólio lançou e é a
   única versão oficial da música (as originais do Xscape
   Deluxe, Got the Hots, Al Capone e afins) continua, porque
   sem ela a música sumiria da jornada. A ordem é
   pelo ano em que foram feitas
   (ano de produção; sem ele, o ano da era; sem era conhecida, o
   de lançamento): demo do Thriller lançada no Thriller 40 fica
   em 1982, não em 2022, e Jam fica em 1991. Dentro do mesmo ano
   vale a ordem do catálogo (álbum, edições, extras, participações).
   Material produzido depois de 2009 (remixes póstumos, Xscape)
   fecha a lista nas seções póstumas. A fila toca só o que está
   na coleção, na ordem exata da lista, sem agrupar bolhas. */
const CHRONO_END_YEAR = 2009; /* último ano dele: a intro parte daqui */
const CHRONO_ERA_YEAR = {
  'Pré-Off the Wall': 1978, 'Off the Wall': 1979, 'Thriller': 1982,
  'Bad': 1987, 'Dangerous': 1991, 'HIStory': 1995,
  'Blood on the Dance Floor': 1997, 'Invincible': 2001, 'MJ11': 2002,
  'Michael': 2010, 'Xscape': 2014, 'Póstumo': 2010,
};
const CHRONO_ERA_RANK = Object.fromEntries(Object.keys(CHRONO_ERA_YEAR).map((era, i) => [era, i]));
const chronoFirstYear = value => {
  const m = String(value ?? '').match(/\b(?:19|20)\d{2}\b/);
  return m ? +m[0] : null;
};
const chronoYear = t =>
  chronoFirstYear(t.productionYear) || CHRONO_ERA_YEAR[t.era] ||
  chronoFirstYear(t.releaseYear) || CHRONO_END_YEAR;
/* oficial = não está no MJ11 nem num Unreleased Extras, não é
   inédita e não é mix/remix (pedido de Luigy em 30/12/2026:
   sem remixes na jornada — sai Thriller 25, Xscape, Immortal,
   club mixes e afins, pelo mesmo critério da aba Mix e remix);
   faixa de era MJ11 lançada oficialmente sem ser remix
   (One More Chance) continua valendo */
const chronoOfficial = t => extrasCategory(t) !== 'mix'
  && !split(t.album).some(name => isExtrasName(name) || name === 'Inédita');
/* álbum de origem na jornada (pedido de Luigy em 30/12/2026):
   a faixa mostra de onde ela surgiu, não a coletânea onde ela
   está no catálogo — I Want You Back e ABC são dos álbuns dos
   Jackson 5, não do The Ultimate Collection. A origem sai do
   que o próprio site já sabe, nesta ordem: tracklist oficial
   dos álbuns Motown/Jackson 5/The Jacksons (pelo id); álbum
   não-coletânea do catálogo, com edição valendo pelo álbum-base
   (Thriller 40 mostra Thriller, Xscape Deluxe mostra Xscape);
   mesma música num álbum de estúdio/participação; e, para demo
   e bônus que só saíram em coletânea, o álbum da era em que foi
   feita (Fall Again mostra Invincible). Faixa que nasceu na
   coletânea/single (One More Chance no Number Ones, This Is It,
   versões Immortal) continua mostrando ela. */
const CHRONO_ORIGIN_EXCEPTIONS = {
  /* títulos truncados no catálogo e versões Thriller 25 */
  UFEC3: 'Thriller', UFEC8: 'Thriller', UFEC9: 'Thriller',
  UFEC10: 'Thriller', UFEC11: 'Thriller', UFEC13: 'Thriller',
  UFEC19: 'Destiny', UFEC20: 'Destiny', UFEC21: 'Thriller',
  UFEC41: 'Triumph', TUC13: 'Destiny', UFEC94: 'Off the Wall',
  /* saíram no Michael e não têm faixa própria no catálogo */
  UFEC51: 'Michael', UFEC53: 'Michael',
  UFEC139: 'Number Ones', UFEC140: 'Number Ones', UFEC141: 'Number Ones',
  /* nasceu no filme, não na coletânea do catálogo */
  TUC4: 'Captain EO', UFEC26: 'Captain EO',
  UFEC42: 'This Is It', UFEC43: 'This Is It', UFEC48: 'This Is It',
  TII4: 'This Is It', TII5: 'This Is It',
};
const chronoOriginNorm = title => bubbleBaseKey(String(title)
  .replace(/^\s*\([^)]*\)\s*/, '')
  .replace(/\s*\|\s*.*$/, '')
  .replace(/\s*#\d+\s*$/, '')
  .replace(/(?:\s*\([^)]*\))+\s*$/, '')
  .replace(/\s+feat\..*$/i, ''));
let chronoOriginCache = null;
function chronoOriginMaps() {
  if (chronoOriginCache) return chronoOriginCache;
  const compNames = new Set(compilations.map(c => c.name));
  const editionBase = new Map();
  for (const [base, editions] of Object.entries(EDITIONS))
    for (const name of editions) if (!isExtrasName(name)) editionBase.set(name, base);
  editionBase.set('Michael (2022)', 'Michael');
  const studioYear = new Map(albums.filter(a => a.name !== 'MJ11')
    .map(a => [a.name, +a.year || 9999]));
  const earlyById = new Map(), earlyByTitle = new Map();
  for (const album of EARLY_ALBUMS)
    for (const [id, title] of album.tracks) {
      if (!id) continue;
      earlyById.set(id, album);
      const key = chronoOriginNorm(title);
      if (!earlyByTitle.has(key)) earlyByTitle.set(key, album);
    }
  /* mesma música fora de coletânea/extras: o lançamento mais
     antigo manda (Someone in the Dark é do E.T. de 1982, não do
     Thriller 25); no empate, a versão completa antes da demo
     (Behind the Mask é do Michael, não do Thriller 40) */
  const byTitle = new Map();
  for (const x of tracks) {
    const name = split(x.album).find(n => !compNames.has(n) && !isExtrasName(n));
    if (!name) continue;
    const origin = editionBase.get(name) || name;
    const rank = [chronoFirstYear(x.releaseYear) || studioYear.get(origin) || 9999,
      x.type === 'Demo' ? 1 : 0, studioYear.has(origin) ? 0 : 1];
    const key = chronoOriginNorm(x.title);
    const prev = byTitle.get(key);
    if (!prev || rank[0] < prev.rank[0]
      || (rank[0] === prev.rank[0] && (rank[1] < prev.rank[1]
        || (rank[1] === prev.rank[1] && rank[2] < prev.rank[2]))))
      byTitle.set(key, { origin, rank });
  }
  chronoOriginCache = { compNames, editionBase, earlyById, earlyByTitle, byTitle };
  return chronoOriginCache;
}
function chronoOriginAlbum(t) {
  if (!t) return '';
  if (CHRONO_ORIGIN_EXCEPTIONS[t.id]) return CHRONO_ORIGIN_EXCEPTIONS[t.id];
  /* bloco Immortal da Ultimate Fan (títulos truncados no catálogo) */
  const ufec = /^UFEC(\d+)$/.exec(t.id);
  if (/\bimmortal\b/i.test(t.title) || (ufec && +ufec[1] >= 58 && +ufec[1] <= 84))
    return 'Immortal';
  const maps = chronoOriginMaps();
  const early = maps.earlyById.get(t.id);
  if (early) return early.name;
  const names = split(t.album);
  const own = names.find(n => !maps.compNames.has(n) && !isExtrasName(n));
  if (own) return maps.editionBase.get(own) || own;
  const key = chronoOriginNorm(t.title);
  const earlyTitle = maps.earlyByTitle.get(key);
  if (earlyTitle) return earlyTitle.name;
  const same = maps.byTitle.get(key);
  if (same) return same.origin;
  /* demo/bônus que só saiu em coletânea: o álbum da era; single
     novo de coletânea (One More Chance) nasceu nela mesma */
  if (names.some(n => maps.compNames.has(n)) && t.era !== 'MJ11'
    && albums.some(a => a.name === t.era)
    && !(t.type === 'Completa' && (t.kinds || []).includes('single')))
    return t.era;
  return names[0] || t.era || '';
}
function chronoOriginArtist(t) {
  const maps = chronoOriginMaps();
  const early = maps.earlyById.get(t.id)
    || maps.earlyByTitle.get(chronoOriginNorm(t.title));
  return early && chronoOriginAlbum(t) === early.name ? early.artist : t.artist;
}
function chronoOriginCover(t) {
  const name = chronoOriginAlbum(t) || t.title;
  const cat = coverCatForName(name);
  return cat ? [name, cat] : trackCoverOf(t);
}
/* sem repetidas na jornada: a mesma música aparece no catálogo
   em versão de single, demo, edit, ao vivo, instrumental e
   repetida em coletânea (a Ultimate Fan traz até remix com o
   título truncado, tipo Completa). Agrupa pelo nome da música
   sem qualificador e fica uma só, a completa e original:
   completa antes de demo/edit/ao vivo/instrumental, título sem
   qualificador de versão antes do qualificado, álbum/participação
   antes de coletânea (Ultimate Fan por último) e lançamento mais
   antigo no desempate. Entrevista/comentário, intro, medley,
   megamix e o bloco Immortal da Ultimate Fan (UFEC58–84, versões
   Immortal e medleys) não são a música original e saem direto;
   Diamonds Are Invincible é mashup/remix promocional e também
   sai. Versão em outro idioma e regravação contam como a mesma
   música (Todo Mi Amor Eres Tu e Je Ne Veux Pas La Fin De Nous
   são I Just Can't Stop Loving You; We Are the World 25 for
   Haiti é We Are the World; a demo There Must Be More To Life
   é There Must Be More to Life Than This). */
const CHRONO_SONG_ALIAS = {
  BAD259: 'i just can t stop loving you',
  BAD2510: 'i just can t stop loving you',
  PAR36: 'we are the world',
  MBG1: 'there must be more to life than this',
  UFEC8: 'beat it', /* "Beat It Thriller (25th Annivers…" truncado */
};
const chronoNonSong = t => {
  const ufec = /^UFEC(\d+)$/.exec(t.id);
  return t.id === 'PRM3'
    || t.type === 'Entrevista/Comentário' || t.type === 'Intro'
    || /^intro\b/i.test(t.title)
    || /\b(?:megamix|medley)\b/i.test(t.title)
    || (ufec && +ufec[1] >= 58 && +ufec[1] <= 84);
};
function chronoSongKey(t) {
  if (CHRONO_SONG_ALIAS[t.id]) return CHRONO_SONG_ALIAS[t.id];
  if (/\(this is it demo\)/i.test(t.title)) return 'this is it';
  let title = String(t.title)
    .replace(/^\s*\([^)]*\)\s*/, '')
    .replace(/\s*\|\s*.*$/, '')
    .replace(/\s*#\d+\s*$/, '')
    .replace(/\s*-\s*[^-]*\b(?:single edit|radio edit|edit|version|mix|remix)\b[^-]*$/i, '');
  while (/\s*[[(][^\])]*[\])]\s*$/.test(title) || /\s*[[(][^\])]*$/.test(title))
    title = title.replace(/\s*[[(][^\])]*[\])]?\s*$/, '');
  return bubbleBaseKey(title.replace(/\s+feat\..*$/i, ''))
    .replace(/\btill\b/g, 'til')
    .replace(/\bworking\b/g, 'workin');
}
const CHRONO_VERSION_QUALIFIER =
  /\b(?:single version|radio edit|uk edit|special edit|edit|live|instrumental|demo|extended|alternate|orchestra|vocal version|mission|teddy|roger|with intro|original lp|long version|short version|early|leaked|original version|a k a)\b/i;
function chronoOriginalRank({ t, i }) {
  const names = split(t.album);
  const compNames = new Set(compilations.map(c => c.name));
  return [
    t.type === 'Completa' ? 0 : (t.type === 'Demo' || t.type === 'Early Version') ? 3 : 4,
    /[[(]/.test(t.title) && CHRONO_VERSION_QUALIFIER.test(t.title.replace(/^[^\[(]*[[(]/, '')) ? 1 : 0,
    names.some(n => !compNames.has(n) && !isExtrasName(n)) ? 0
      : names.includes('The Ultimate Fan Extras Collection') ? 2 : 1,
    chronoFirstYear(t.releaseYear) || 9999,
    i,
  ];
}
const chronoRankCmp = (a, b) => {
  for (let j = 0; j < a.length; j++) if (a[j] !== b[j]) return a[j] - b[j];
  return 0;
};
let chronoListCache = null;
function chronoTracks() {
  if (!chronoListCache) {
    const best = new Map();
    for (const x of tracks.map((t, i) => ({ t, i, year: chronoYear(t) }))
      .filter(x => chronoOfficial(x.t) && !chronoNonSong(x.t))) {
      const key = chronoSongKey(x.t);
      const prev = best.get(key);
      if (!prev || chronoRankCmp(chronoOriginalRank(x), chronoOriginalRank(prev)) < 0)
        best.set(key, x);
    }
    chronoListCache = [...best.values()]
      .sort((a, b) => a.year - b.year
        || (CHRONO_ERA_RANK[a.t.era] ?? 99) - (CHRONO_ERA_RANK[b.t.era] ?? 99)
        || a.i - b.i)
      .map(x => x.t);
  }
  return chronoListCache;
}
/* onde a jornada está: a faixa guardada (mesmo se o arquivo
   sumiu depois, ela marca o ano da intro) e a primeira tocável
   a partir dela; sem ponto guardado, a primeira tocável da lista */
function chronoPoint() {
  const list = chronoTracks();
  const savedTrack = chronoResume ? byId(chronoResume.trackId) : null;
  const savedIndex = savedTrack ? list.findIndex(t => t.id === savedTrack.id) : -1;
  /* ponto guardado numa faixa fora do escopo (MJ11/extras/remix ou
     repetida de antes desta regra) não vale mais: a jornada recomeça */
  if (savedTrack && savedIndex < 0) clearChronoResume();
  const saved = savedIndex >= 0 ? savedTrack : null;
  const from = savedIndex >= 0 ? savedIndex : 0;
  const start = list.slice(from).find(hasSource) || list.find(hasSource) || null;
  return {
    list,
    saved,
    savedIndex,
    start,
    position: saved && start && saved.id === start.id ? chronoResume.position : 0,
    target: saved || start || list[0],
  };
}
function chronoScrollTo(trackId, smooth = false) {
  const row = document.querySelector(`tr[data-track="${CSS.escape(trackId)}"]`);
  if (row) row.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'center' });
  return row;
}
function startChronoPlayback(track, position = 0) {
  if (!track || !hasSource(track)) { openSettings(track ? track.title : ''); return; }
  shuffleOn = false;
  $('#shuffle').classList.remove('on');
  /* já é a faixa da fila cronológica: só retoma, sem recarregar */
  if (chronoQueueActive && currentId === track.id && audio.src) {
    if (position > 0 && Math.abs(audio.currentTime - position) > 2) {
      try { audio.currentTime = position; } catch {}
    }
    if (audio.paused) audio.play().catch(() => {});
    saveChronoResume(track.id, audio.currentTime || position);
    updateChronoResumeBox(track, audio.currentTime || position);
    return;
  }
  playTrack(track, chronoTracks(), {
    preserveOrder: true, chrono: true,
    startAt: position, noTransition: position > 0,
  });
}
/* informações faltantes vindas da Michael Jackson Wiki (pedido
   de Luigy em 30/12/2026): quando o catálogo não traz compositor,
   produtor ou ano de uma faixa — ou os dados de um álbum além do
   ano — o site busca na wiki (michael-jackson.fandom.com) pela
   API pública do MediaWiki e mostra só o que a página diz, com
   a fonte linkada. Nada é inventado nem gravado no catálogo:
   casamento de título é estrito (título exato ou a página de
   desambiguação "(song)"/"(album)"), campo só entra se estiver
   escrito na infobox da página ou na tracklist do álbum, e sem
   página/campo o "não informada" continua. O resultado fica em
   cache só neste navegador (acerto 30 dias, falta 7 dias). */
const WIKI_BASE = 'https://michael-jackson.fandom.com';
const WIKI_CACHE_KEY = 'soh-wiki-cache-v1';
const WIKI_HIT_TTL = 30 * 24 * 60 * 60 * 1000;
const WIKI_MISS_TTL = 7 * 24 * 60 * 60 * 1000;
const wikiInflight = new Map();
const wikiNorm = s => bubbleBaseKey(String(s || ''));
function wikiCacheRead() {
  try {
    const raw = JSON.parse(localStorage.getItem(WIKI_CACHE_KEY) || '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch { return {}; }
}
function wikiCacheWrite(cache) {
  try { localStorage.setItem(WIKI_CACHE_KEY, JSON.stringify(cache)); return; } catch {}
  const keys = Object.keys(cache).sort((a, b) => (cache[a].at || 0) - (cache[b].at || 0));
  for (const key of keys.slice(0, Math.ceil(keys.length / 2))) delete cache[key];
  try { localStorage.setItem(WIKI_CACHE_KEY, JSON.stringify(cache)); } catch {}
}
function wikiCached(key) {
  const hit = wikiCacheRead()[key];
  if (!hit) return null;
  const ttl = hit.status === 'hit' ? WIKI_HIT_TTL : WIKI_MISS_TTL;
  return Date.now() - (hit.at || 0) < ttl ? hit : null;
}
const wikiPageURL = title =>
  `${WIKI_BASE}/wiki/${encodeURIComponent(String(title).replace(/ /g, '_'))}`;
/* título da faixa p/ procurar na wiki: o inteiro (sem o trecho
   depois da barra e sem o feat.) e a base sem o qualificador da
   versão — "Billie Jean (Demo) #2" procura a página da música,
   "P.Y.T. (Pretty Young Thing)" mantém o parêntese, que é nome */
function wikiTrackTitles(track) {
  const full = String(track.title || '')
    .replace(/\s*\|\s*.*$/, '')
    .replace(/\s+feat\..*$/i, '')
    .replace(/\s*#\d+\s*$/, '')
    .trim();
  let base = full
    .replace(/\s*\((?:[^)]*\b(?:demo|remix|mix|edit|version|live|instrumental|snippet|leaked|early|alternate|extended|session|commercial|duet|with)\b[^)]*)\)\s*$/i, '')
    .replace(/\s*[-–—]\s*[^-–—]*\b(?:mix|remix|edit|version)\b[^-–—]*$/i, '')
    .replace(/\s+(?:19|20)\d{2}\s*$/, '')
    .trim();
  if (!base) base = full;
  const origin = chronoOriginAlbum(track);
  const candidates = wikiNorm(base) === wikiNorm(origin)
    ? [`${base} (song)`, full, base]
    : [full, base, `${base} (song)`];
  return { full, base, candidates: [...new Set(candidates.filter(Boolean))] };
}
/* nome do álbum p/ procurar na wiki: os que a wiki intitula
   diferente do catálogo entram mapeados; edição procura a
   página dela mesma (sem cair na do álbum-base, que descreve
   outro lançamento); extras/MJ11 não têm página própria */
function wikiAlbumCandidates(name) {
  const clean = String(name || '').replace(/\s*\(\d{4}\)\s*$/, '').trim();
  if (!clean || clean === 'MJ11' || clean.endsWith(': Unreleased')) return [];
  if (clean.startsWith('King of Pop')) return ['King of Pop'];
  const mapped = {
    'HIStory': ['HIStory: Past, Present and Future, Book I', 'HIStory'],
    'Blood on the Dance Floor': ['Blood on the Dance Floor: HIStory in the Mix', 'Blood on the Dance Floor'],
    'Michael': ['Michael (album)', 'Michael'],
    'Xscape': ['Xscape', 'Xscape (album)'],
    'Xscape Deluxe': ['Xscape Deluxe', 'Xscape (deluxe edition)'],
    'Thriller: Special Edition (2001)': ['Thriller: Special Edition'],
  }[clean];
  if (mapped) return mapped;
  if (EARLY_ALBUMS.some(a => a.name === clean))
    return [`${clean} (album)`, clean];
  return [clean, `${clean} (album)`];
}
/* ---- leitura do wikitext: templates, infobox e tracklist ---- */
function wikiSplitTopLevel(text) {
  const parts = [];
  let depth = 0, link = 0, start = 0;
  for (let i = 0; i < text.length; i++) {
    const two = text.slice(i, i + 2);
    if (two === '{{') { depth++; i++; }
    else if (two === '}}') { depth = Math.max(0, depth - 1); i++; }
    else if (two === '[[') { link++; i++; }
    else if (two === ']]') { link = Math.max(0, link - 1); i++; }
    else if (text[i] === '|' && depth === 0 && link === 0) {
      parts.push(text.slice(start, i)); start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}
function wikiTemplates(wikitext) {
  const out = [];
  const text = String(wikitext || '');
  for (let i = 0; i < text.length - 1; i++) {
    if (text.slice(i, i + 2) !== '{{' || text[i + 2] === '{') continue;
    let depth = 0, end = -1;
    for (let j = i; j < text.length - 1; j++) {
      const two = text.slice(j, j + 2);
      if (two === '{{') { depth++; j++; }
      else if (two === '}}') { depth--; j++; if (depth === 0) { end = j + 1; break; } }
    }
    if (end < 0) break;
    const inner = text.slice(i + 2, end - 2);
    const parts = wikiSplitTopLevel(inner);
    const params = {};
    const positional = [];
    for (const part of parts.slice(1)) {
      const eq = part.indexOf('=');
      const key = eq > 0 ? part.slice(0, eq).trim().toLowerCase() : '';
      if (key && /^[a-z0-9_ ()-]+$/i.test(key)) params[key] = part.slice(eq + 1).trim();
      else positional.push(part.trim());
    }
    out.push({ name: (parts[0] || '').trim(), params, positional });
  }
  return out;
}
const WIKI_MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function wikiCleanValue(value) {
  let text = String(value || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/<ref[\s\S]*?<\/ref>/gi, '')
    .replace(/<br\s*\/?>/gi, ', ');
  /* templates de dentro para fora: listas viram itens separados
     por vírgula, data vira data legível, o resto some */
  for (let guard = 0; guard < 8 && /\{\{[^{}]*\}\}/.test(text); guard++) {
    text = text.replace(/\{\{([^{}]*)\}\}/g, (whole, inner) => {
      const parts = wikiSplitTopLevel(inner).map(p => p.trim());
      const name = (parts[0] || '').toLowerCase().replace(/_/g, ' ');
      const args = parts.slice(1).map(p => {
        const eq = p.indexOf('=');
        return eq > 0 && /^[a-z0-9_ -]+$/i.test(p.slice(0, eq)) ? p.slice(eq + 1).trim() : p;
      }).filter(Boolean);
      if (/^(start|end) date$/.test(name) && /^\d{4}$/.test(args[0] || '')) {
        const month = WIKI_MONTHS[(+args[1] || 1) - 1];
        return args[2] && month ? `${+args[2]} de ${month} de ${args[0]}`
          : month ? `${month} de ${args[0]}` : args[0];
      }
      if (/^(plainlist|flatlist|ubl|hlist|list|bulleted list)$/.test(name))
        return args.join(', ');
      if (/^(small|nowrap|nobold|not bold)$/.test(name)) return args.join(' ');
      if (name === 'duration' && args.length) return args.join(':');
      return '';
    });
  }
  text = text
    .replace(/\[\[(?:File|Image|Category|Categoria):[^\]]*\]\]/gi, '')
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[(?:https?:)?\/\/\S+\s+([^\]]+)\]/g, '$1')
    .replace(/\[(?:https?:)?\/\/\S+\]/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/'''?/g, '')
    .split(/\r?\n/).map(line => line.replace(/^\s*[*#;:]+\s*/, '').trim())
    .filter(Boolean).join(', ')
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*(?:,\s*)+/g, ', ')
    .replace(/^[\s,;·-]+|[\s,;·-]+$/g, '')
    .trim();
  if (!text || text.length > 300
    || /^(unknown|n\/?a|tba|tbd|none|-|see below|see track listing|various)$/i.test(text))
    return '';
  return text;
}
const WIKI_FIELD_ALIASES = {
  composers: ['writer', 'writers', 'writer(s)', 'songwriter', 'songwriters',
    'composer', 'composers', 'written by', 'author', 'authors'],
  producers: ['producer', 'producers', 'producer(s)', 'produced by'],
  recorded: ['recorded', 'recording', 'recording date', 'recorded date',
    'years recorded', 'production'],
  released: ['released', 'release', 'release date', 'released date',
    'publication date'],
  genre: ['genre', 'genres'],
  label: ['label', 'labels', 'record label'],
  length: ['length', 'duration', 'total length'],
  album: ['album', 'from album', 'from the album'],
  artist: ['artist', 'performer'],
};
function wikiInfoboxFields(wikitext) {
  const fields = {};
  for (const tpl of wikiTemplates(wikitext)) {
    const name = tpl.name.toLowerCase();
    if (/navbox|track listing|reflist|citation|quote|gallery|audio|listen|disambiguation/.test(name))
      continue;
    const relevant = /infobox|song|album|single|ep\b/.test(name)
      || Object.keys(tpl.params).some(k =>
        ['writer', 'writers', 'producer', 'producers', 'released', 'recorded'].includes(k));
    if (!relevant) continue;
    for (const [field, aliases] of Object.entries(WIKI_FIELD_ALIASES)) {
      if (fields[field]) continue;
      for (const alias of aliases) {
        const value = wikiCleanValue(tpl.params[alias]);
        if (value) { fields[field] = value; break; }
      }
    }
  }
  return fields;
}
/* tracklist do álbum na wiki: {{Track listing | title1=... |
   writer1=... | producer1=...}} — só a linha da faixa procurada */
function wikiTracklistFields(wikitext, titleKeys) {
  for (const tpl of wikiTemplates(wikitext)) {
    if (!/track listing/.test(tpl.name.toLowerCase())) continue;
    for (const [key, raw] of Object.entries(tpl.params)) {
      const m = key.match(/^(?:extra_)?title(\d+)$/);
      if (!m) continue;
      const title = wikiCleanValue(raw).replace(/^["“]|["”]$/g, '');
      if (!titleKeys.includes(wikiNorm(title))) continue;
      const n = m[1];
      const fields = {};
      const writer = wikiCleanValue(tpl.params[`writer${n}`] || tpl.params[`writers${n}`]);
      const producer = wikiCleanValue(tpl.params[`producer${n}`] || tpl.params[`producers${n}`]);
      const length = wikiCleanValue(tpl.params[`length${n}`]);
      if (writer) fields.composers = writer;
      if (producer) fields.producers = producer;
      if (length) fields.length = length;
      if (Object.keys(fields).length) return fields;
    }
  }
  return {};
}
const wikiIsDisambiguation = (wikitext, extract) =>
  /\{\{\s*disambiguation/i.test(wikitext || '')
  || /\[\[Category:Disambiguation/i.test(wikitext || '')
  || /\bmay refer to\b/i.test(extract || '');
async function wikiApi(params) {
  const url = `${WIKI_BASE}/api.php?${new URLSearchParams({
    format: 'json', formatversion: '2', origin: '*', ...params,
  })}`;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 12000) : null;
  try {
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!res.ok) throw new Error(`Wiki ${res.status}`);
    return await res.json();
  } finally { if (timer) clearTimeout(timer); }
}
async function wikiFetchPages(titles) {
  if (!titles.length) return [];
  const data = await wikiApi({
    action: 'query', prop: 'revisions|extracts', rvprop: 'content',
    rvslots: 'main', exintro: '1', explaintext: '1', exsentences: '2',
    redirects: '1', titles: titles.join('|'),
  });
  return (data && data.query && data.query.pages) || [];
}
const wikiPageWikitext = page =>
  (page && page.revisions && page.revisions[0]
    && page.revisions[0].slots && page.revisions[0].slots.main
    && page.revisions[0].slots.main.content) || '';
/* acha a página certa: candidato exato primeiro; sem ele, busca
   na wiki e só aceita resultado com o título exato (ou a página
   "(song)"/"(album)") — página parecida não entra */
async function wikiFindPage(candidates, searchTitle) {
  const wanted = candidates.map(wikiNorm);
  const pick = pages => pages.find(p => p && !p.missing
    && wanted.includes(wikiNorm(p.title))
    && !wikiIsDisambiguation(wikiPageWikitext(p), p.extract)) || null;
  let page = pick(await wikiFetchPages(candidates));
  if (page || !searchTitle) return page;
  const data = await wikiApi({
    action: 'query', list: 'search', srnamespace: '0', srlimit: '10',
    srsearch: `intitle:"${searchTitle}"`,
  });
  const found = ((data && data.query && data.query.search) || [])
    .map(r => r.title)
    .filter(title => wanted.includes(wikiNorm(title)));
  if (!found.length) return null;
  page = pick(await wikiFetchPages(found));
  return page;
}
function wikiResultFromPage(page, fields) {
  const summary = String((page && page.extract) || '').replace(/\s+/g, ' ').trim();
  return {
    status: 'hit',
    title: page.title,
    url: wikiPageURL(page.title),
    summary: summary.length > 420 ? summary.slice(0, 417).trim() + '…' : summary,
    fields,
    sources: [{ title: page.title, url: wikiPageURL(page.title) }],
    at: Date.now(),
  };
}
const wikiTrackMissing = track => ({
  composers: !split(track.composers).length,
  producers: !split(track.producers).length,
  recorded: !String(track.productionYear || '').trim(),
  released: !String(track.releaseYear || '').trim(),
});
const wikiTrackEligible = track => track && !track.placeholder
  && !['Entrevista/Comentário', 'Intro'].includes(track.type)
  && Object.values(wikiTrackMissing(track)).some(Boolean);
async function fetchWikiTrackInfo(track) {
  const { full, base, candidates } = wikiTrackTitles(track);
  const missing = wikiTrackMissing(track);
  let result = null;
  const page = await wikiFindPage(candidates, base);
  if (page) {
    const fields = wikiInfoboxFields(wikiPageWikitext(page));
    result = wikiResultFromPage(page, fields);
  }
  /* ainda falta compositor/produtor: a tracklist do álbum na
     wiki traz os dois por faixa */
  const needCredits = (missing.composers && !(result && result.fields.composers))
    || (missing.producers && !(result && result.fields.producers));
  if (needCredits) {
    const albumName = chronoOriginAlbum(track) || split(track.album)[0] || '';
    const albumPage = await wikiFindPage(
      wikiAlbumCandidates(albumName), albumName).catch(() => null);
    if (albumPage) {
      const fromList = wikiTracklistFields(wikiPageWikitext(albumPage),
        [wikiNorm(full), wikiNorm(base)]);
      if (Object.keys(fromList).length) {
        if (!result) result = wikiResultFromPage(albumPage, {});
        for (const [field, value] of Object.entries(fromList))
          if (!result.fields[field]) result.fields[field] = value;
        if (!result.sources.some(s => s.title === albumPage.title))
          result.sources.push({ title: albumPage.title, url: wikiPageURL(albumPage.title) });
      }
    }
  }
  if (!result || (!Object.keys(result.fields).length && !result.summary))
    return { status: 'miss', fields: {}, sources: [], at: Date.now() };
  return result;
}
async function fetchWikiAlbumInfo(name) {
  const candidates = wikiAlbumCandidates(name);
  if (!candidates.length) return { status: 'miss', fields: {}, sources: [], at: Date.now() };
  const page = await wikiFindPage(candidates, candidates[0]);
  if (!page) return { status: 'miss', fields: {}, sources: [], at: Date.now() };
  const fields = wikiInfoboxFields(wikiPageWikitext(page));
  const result = wikiResultFromPage(page, fields);
  return Object.keys(fields).length || result.summary
    ? result : { status: 'miss', fields: {}, sources: [], at: Date.now() };
}
function ensureWikiInfo(key, loader) {
  const cached = wikiCached(key);
  if (cached) return Promise.resolve(cached);
  if (wikiInflight.has(key)) return wikiInflight.get(key);
  const job = (async () => {
    const result = await loader();
    const cache = wikiCacheRead();
    cache[key] = result;
    wikiCacheWrite(cache);
    return result;
  })();
  wikiInflight.set(key, job);
  return job.finally(() => wikiInflight.delete(key));
}
const ensureWikiTrackInfo = track =>
  ensureWikiInfo(`track:${track.id}`, () => fetchWikiTrackInfo(track));
const ensureWikiAlbumInfo = name =>
  ensureWikiInfo(`album:${name}`, () => fetchWikiAlbumInfo(name));
const WIKI_FIELD_LABELS = {
  composers: 'Composição', producers: 'Produção', recorded: 'Gravado',
  released: 'Lançamento', genre: 'Gênero', label: 'Gravadora',
  length: 'Duração', album: 'Álbum', artist: 'Artista',
};
const wikiSourcesHTML = result => (result.sources || []).length
  ? `<p class="wiki-source">Fonte: ${(result.sources || []).map(s =>
      `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Michael Jackson Wiki — ${esc(s.title)}</a>`).join(' · ')}</p>`
  : '';
/* seção da wiki na janela de informações da faixa: só os campos
   que o catálogo não tem (mais gênero/gravadora/duração, que o
   catálogo não guarda), o resumo da página e a fonte */
function wikiTrackSectionHTML(track) {
  if (!wikiTrackEligible(track)) return '';
  return `<div class="wiki-info" data-wiki-track="${esc(track.id)}">
    <h3>Michael Jackson Wiki</h3>
    <p class="muted">Buscando as informações que faltam…</p></div>`;
}
function fillWikiTrackSection(track) {
  const box = document.querySelector(`[data-wiki-track="${CSS.escape(track.id)}"]`);
  if (!box) return;
  ensureWikiTrackInfo(track).then(result => {
    if (!box.isConnected) return;
    const missing = wikiTrackMissing(track);
    const rows = ['composers', 'producers', 'recorded', 'released', 'genre', 'label', 'length']
      .filter(field => result.fields && result.fields[field]
        && (missing[field] === undefined || missing[field]))
      .map(field => `<p><strong>${WIKI_FIELD_LABELS[field]}:</strong> ${esc(result.fields[field])}</p>`);
    box.innerHTML = `<h3>Michael Jackson Wiki</h3>`
      + (rows.length ? rows.join('')
        : '<p class="muted">A wiki não traz o que falta nesta faixa.</p>')
      + (result.summary ? `<p class="wiki-summary">${esc(result.summary)}</p>` : '')
      + wikiSourcesHTML(result);
  }).catch(() => {
    if (!box.isConnected) return;
    const { base } = wikiTrackTitles(track);
    box.innerHTML = `<h3>Michael Jackson Wiki</h3>
      <p class="muted">Não consegui buscar agora. <a href="${WIKI_BASE}/wiki/Special:Search?query=${encodeURIComponent(base)}" target="_blank" rel="noopener noreferrer">Procurar na wiki</a></p>`;
  });
}
/* linha da wiki no cabeçalho do álbum/coletânea: produtor,
   gravadora, gênero e datas que o catálogo não guarda; sem
   página ou sem campo, nada aparece (sem aviso de falta) */
function fillWikiAlbumHero(name) {
  const box = document.querySelector(`[data-wiki-album="${CSS.escape(name)}"]`);
  if (!box || box.dataset.wikiDone) return;
  box.dataset.wikiDone = '1';
  ensureWikiAlbumInfo(name).then(result => {
    if (!box.isConnected || result.status !== 'hit') return;
    const rows = ['producers', 'label', 'genre', 'recorded', 'released', 'length']
      .filter(field => result.fields && result.fields[field])
      .map(field => `${WIKI_FIELD_LABELS[field]}: ${esc(result.fields[field])}`);
    if (!rows.length) return;
    box.innerHTML = `${rows.join(' · ')} · <a href="${esc(result.url)}" target="_blank" rel="noopener noreferrer">Michael Jackson Wiki</a>`;
    box.hidden = false;
  }).catch(() => {});
}
/* palco (cronológica e tela cheia): compositor/produtor que o
   catálogo não tem vem da Michael Jackson Wiki, sem marquinha
   ao lado — a fonte fica creditada no README do projeto */
function wikiStageField(track, field) {
  if (split(track[field]).length) return '';
  const cached = wikiCached(`track:${track.id}`);
  return (cached && cached.status === 'hit' && cached.fields
    && cached.fields[field]) || '';
}
function ensureStageWiki(track) {
  if (!wikiTrackEligible(track)) return;
  if (split(track.composers).length && split(track.producers).length) return;
  if (wikiCached(`track:${track.id}`)) return;
  ensureWikiTrackInfo(track).then(result => {
    if (result.status !== 'hit') return;
    const box = stageRoot().querySelector('.chrono-resume-box');
    if (box && box.dataset.trackId === track.id)
      updateChronoResumeBox(track, chronoResume && chronoResume.trackId === track.id
        ? chronoResume.position : 0);
  }).catch(() => {});
}

/* caixa "Você parou em": informações da faixa do ponto de
   retomada — ano, álbum de origem, compositores e produtores —
   atualizando conforme a música troca na fila cronológica */
function trackStageInfoHTML(track, position = 0, journey = true) {
  const fmtPos = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  const composers = split(track.composers);
  const producers = split(track.producers);
  const wikiComposers = composers.length ? '' : wikiStageField(track, 'composers');
  const wikiProducers = producers.length ? '' : wikiStageField(track, 'producers');
  return `${journey ? '<div class="chrono-resume-label">Você parou em</div>' : ''}
          <strong>${qual(track.title)}</strong>
          <span class="muted">${chronoYear(track)} · ${esc(chronoOriginAlbum(track))}${journey && position > 5 ? ` · parou em ${fmtPos(position)}` : ''}</span>
          <span class="muted chrono-composers">Composição: ${composers.length ? esc(composers.join(', ')) : wikiComposers ? esc(wikiComposers) : 'não informada'}</span>
          <span class="muted chrono-producers">Produtor(es): ${producers.length ? esc(producers.join(', ')) : wikiProducers ? esc(wikiProducers) : 'não informado'}</span>`;
}
const chronoResumeBoxHTML = (track, position = 0) => trackStageInfoHTML(track, position, true);
const expandedInfoHTML = track => trackStageInfoHTML(track, 0, false);
/* ano grande do topo da cronológica (pedido de Luigy em
   30/12/2026): no lugar do "1969 → 2009 +", o ano da música
   tocando, trocando conforme a faixa troca; sem nada tocando,
   o ano do ponto de retomada. Póstumo mantém o "+" ao lado */
const chronoHeroYearHTML = track => {
  const year = chronoYear(track);
  return `${year}${year > CHRONO_END_YEAR ? ' <span class="chrono-post">+</span>' : ''}`;
};
function updateChronoHeroYear(track) {
  if (!track) return;
  const el = document.querySelector('.chrono-page .chrono-hero-year');
  if (!el) return;
  const html = chronoHeroYearHTML(track);
  if (el.innerHTML === html) return;
  el.innerHTML = html;
  el.classList.remove('year-changing');
  void el.offsetWidth;
  el.classList.add('year-changing');
}
let chronoHeroTrackChangeTimer = 0;
function animateChronoHeroTrackChange() {
  const hero = document.querySelector('.chrono-page .chrono-hero');
  if (!hero) return;
  hero.classList.remove('track-changing');
  void hero.offsetWidth;
  hero.classList.add('track-changing');
  clearTimeout(chronoHeroTrackChangeTimer);
  chronoHeroTrackChangeTimer = setTimeout(() => {
    chronoHeroTrackChangeTimer = 0;
    hero.classList.remove('track-changing');
  }, 620);
}
function updateChronoResumeBox(track, position = 0) {
  if (!stageViewActive() || !track) return;
  const root = stageRoot();
  const box = root.querySelector('.chrono-resume-box');
  if (box) {
    /* pequena animação ao mudar de música na tela cheia
       (pedido de Luigy em 30/12/2026): capa, informações e
       letra entram deslizando; só quando a faixa muda de
       verdade, não a cada atualização da caixa */
    const overlay = document.querySelector('#expanded-player');
    const changed = box.dataset.trackId && box.dataset.trackId !== track.id;
    box.dataset.trackId = track.id;
    box.innerHTML = expandedPlayerOpen || expandedPlayerClosing
      ? expandedInfoHTML(track) : chronoResumeBoxHTML(track, position);
    if (changed && expandedPlayerOpen && overlay) {
      overlay.classList.remove('track-changing');
      void overlay.offsetWidth;
      overlay.classList.add('track-changing');
      clearTimeout(expandedTrackChangeTimer);
      expandedTrackChangeTimer = setTimeout(() => {
        expandedTrackChangeTimer = 0;
        overlay.classList.remove('track-changing');
      }, 620);
    } else if (changed) {
      /* mesma animação no topo da cronológica (pedido de Luigy
         em 30/12/2026): ano, capa, informações e letra entram
         deslizando ao trocar de música */
      animateChronoHeroTrackChange();
    }
  }
  const cover = root.querySelector('.chrono-hero-cover');
  if (cover) {
    const [coverName, coverCat] = chronoOriginCover(track);
    cover.innerHTML = coverHTML(coverName, '', coverCat);
    hydrateCovers(cover);
  }
  /* ano grande do topo segue a faixa, mesmo com a tela cheia
     aberta por cima da cronológica */
  updateChronoHeroYear(track);
  ensureStageWiki(track);
  syncChronoLyrics(track, position);
}
/* letra sincronizada à direita do topo da cronológica (pedido
   de Luigy em 30/12/2026): busca a letra com tempos na LRCLIB
   (base gratuita, sem chave), destaca a linha do momento e rola
   junto com a música — pausa, busca e troca de faixa acompanham.
   O resultado fica guardado só neste navegador (cache por faixa
   e duração do arquivo), então reabrir não busca de novo; sem
   letra sincronizada, mostra a letra comum se houver, e sem
   nenhuma, um estado vazio discreto. Clicar numa linha pula
   para aquele ponto da música.
   Tradução (pedido de Luigy em 30/12/2026): botão no painel
   alterna original/traduzido, linha a linha, mantendo os tempos
   e a sincronia. Traduz só as linhas únicas (refrão repetido não
   retraduz), em lotes, e guarda cada linha traduzida neste
   navegador — reabrir, repetir a faixa ou outra música com a
   mesma linha não busca de novo. A escolha original/traduzido
   fica guardada e vale para as próximas faixas. */
const CHRONO_LYRICS_CACHE_KEY = 'soh-lyrics-cache-v1';
const CHRONO_LYRICS_TRANSLATION_CACHE_KEY = 'soh-lyrics-translation-cache-v1';
const CHRONO_LYRICS_MISS_TTL = 7 * 24 * 60 * 60 * 1000;
let chronoLyricsTranslated = localStorage.getItem('soh-lyrics-translated') === '1';
/* idioma da interface (engrenagem, aba Interface, primeira opção;
   camada em i18n.js): a tradução da letra vai para esse idioma */
const uiLang = () => (window.SOH_I18N ? window.SOH_I18N.lang : 'pt');
const lyricsTargetLang = () => (uiLang() === 'pt' ? 'pt-BR' : uiLang());
const lyricCacheKey = text => (uiLang() === 'pt' ? text : uiLang() + ':' + text);
let chronoLyricsState = {
  trackId: null, status: 'idle', lines: [], active: -1, position: 0, title: '',
  translatedTexts: null, translationStatus: 'idle', translationProgress: 0,
  translationError: '', translationSource: '',
};
let chronoLyricsToken = 0;
let chronoLyricsTranslationToken = 0;
const chronoLyricsInflight = new Map();
const chronoLyricsTranslationInflight = new Map();
function chronoLyricsCacheRead(key = CHRONO_LYRICS_CACHE_KEY) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch { return {}; }
}
function chronoLyricsCacheWrite(cache, key = CHRONO_LYRICS_CACHE_KEY) {
  try { localStorage.setItem(key, JSON.stringify(cache)); return; } catch {}
  /* sem espaço: descarta as entradas mais antigas e tenta de novo */
  const keys = Object.keys(cache).sort((a, b) => (cache[a].at || 0) - (cache[b].at || 0));
  for (const k of keys.slice(0, Math.ceil(keys.length / 2))) delete cache[k];
  try { localStorage.setItem(key, JSON.stringify(cache)); } catch {}
}
function chronoLyricsDuration(track) {
  if (typeof currentId !== 'undefined' && currentId === track.id
    && typeof audio !== 'undefined' && audio && isFinite(audio.duration) && audio.duration > 0)
    return Math.round(audio.duration);
  return durations[track.id] ? Math.round(durations[track.id]) : 0;
}
function chronoLyricsQuery(track) {
  const title = String(track.title || '')
    .replace(/\s*\|\s*.*$/, '')
    .replace(/\s+feat\..*$/i, '')
    .replace(/\s*\((?:[^)]*\b(?:demo|remix|mix|edit|version|live|instrumental|snippet|leaked|early|alternate|extended)\b[^)]*)\)\s*$/i, '')
    .replace(/\s*-\s*[^-]*\b(?:single edit|radio edit|edit|version|mix|remix)\b[^-]*$/i, '')
    .trim();
  return {
    title: title || track.title,
    artist: chronoOriginArtist(track) || track.artist || 'Michael Jackson',
    album: chronoOriginAlbum(track) || split(track.album)[0] || '',
    duration: chronoLyricsDuration(track),
  };
}
function parseSyncedLyrics(text) {
  if (!text || typeof text !== 'string') return [];
  let offset = 0;
  const offsetMatch = text.match(/\[offset:\s*([+-]?\d+)\s*\]/i);
  if (offsetMatch) offset = parseInt(offsetMatch[1], 10) / 1000;
  const lines = [];
  for (const raw of text.split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    if (!stamps.length) continue;
    const lyric = raw.replace(/\[[^\]]*\]/g, '').replace(/<[^>]*>/g, '').trim();
    for (const m of stamps) {
      const frac = m[3] ? parseInt(m[3].padEnd(3, '0'), 10) / 1000 : 0;
      const time = Math.max(0, (+m[1]) * 60 + (+m[2]) + frac - offset);
      lines.push({ t: time, text: lyric });
    }
  }
  lines.sort((a, b) => a.t - b.t);
  return lines.filter((line, i) => i === 0
    || line.t !== lines[i - 1].t || line.text !== lines[i - 1].text);
}
function parsePlainLyrics(text) {
  if (!text || typeof text !== 'string') return [];
  const lines = [];
  for (const raw of text.split(/\r?\n/)) {
    const lyric = raw.trim();
    if (!lyric && (!lines.length || !lines[lines.length - 1].text)) continue;
    lines.push({ t: null, text: lyric });
  }
  while (lines.length && !lines[lines.length - 1].text) lines.pop();
  return lines;
}
function chronoLyricsFromRecord(record) {
  if (!record || typeof record !== 'object') return null;
  if (record.instrumental) return { status: 'instrumental', lines: [] };
  const synced = parseSyncedLyrics(record.syncedLyrics);
  if (synced.length) return { status: 'synced', lines: synced };
  const plain = parsePlainLyrics(record.plainLyrics);
  if (plain.length) return { status: 'plain', lines: plain };
  return null;
}
function chronoLyricsScore(record, query) {
  if (!record || typeof record !== 'object') return -Infinity;
  const titleKey = bubbleBaseKey(query.title);
  const bareTitleKey = bubbleBaseKey(query.title.replace(/\s*\([^)]*\)\s*$/, ''));
  const recordTitleKey = bubbleBaseKey(record.trackName || record.name || '');
  const recordBareKey = bubbleBaseKey(String(record.trackName || record.name || '')
    .replace(/\s*\([^)]*\)\s*$/, ''));
  if (recordTitleKey !== titleKey && recordBareKey !== bareTitleKey
    && !recordTitleKey.startsWith(titleKey) && !titleKey.startsWith(recordTitleKey))
    return -Infinity;
  let score = recordTitleKey === titleKey ? 40 : 25;
  const artistKey = bubbleBaseKey(record.artistName || '');
  const queryArtistKey = bubbleBaseKey(query.artist);
  if (artistKey && (artistKey === queryArtistKey
    || artistKey.includes(queryArtistKey) || queryArtistKey.includes(artistKey))) score += 30;
  else if (/michael jackson|jackson 5|the jacksons/.test(artistKey)) score += 18;
  if (query.album && bubbleBaseKey(record.albumName || '') === bubbleBaseKey(query.album)) score += 12;
  if (query.duration && record.duration) {
    const diff = Math.abs(record.duration - query.duration);
    if (diff > 20) return -Infinity;
    score += diff <= 2 ? 30 : diff <= 5 ? 20 : diff <= 10 ? 10 : 0;
  }
  if (record.syncedLyrics) score += 100;
  else if (record.instrumental) score += 50;
  else if (record.plainLyrics) score += 10;
  else return -Infinity;
  return score;
}
async function lrclibFetch(path, params) {
  const url = `https://lrclib.net${path}?${new URLSearchParams(params)}`;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 12000) : null;
  try {
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (res.status === 404) return { status: 404, data: null };
    if (!res.ok) throw new Error(`LRCLIB ${res.status}`);
    return { status: res.status, data: await res.json() };
  } finally { if (timer) clearTimeout(timer); }
}
async function fetchChronoLyrics(track) {
  const query = chronoLyricsQuery(track);
  const cacheKey = `${track.id}:${query.duration || 'x'}`;
  const cache = chronoLyricsCacheRead();
  const cached = cache[cacheKey];
  if (cached && (cached.status !== 'miss'
    || Date.now() - (cached.at || 0) < CHRONO_LYRICS_MISS_TTL)) {
    return {
      status: cached.status,
      lines: (cached.lines || []).map(([t, text]) => ({ t, text })),
    };
  }
  if (chronoLyricsInflight.has(cacheKey)) return chronoLyricsInflight.get(cacheKey);
  const job = (async () => {
    let plainFallback = null;
    const consider = record => {
      const result = chronoLyricsFromRecord(record);
      if (!result) return null;
      if (result.status === 'plain') { plainFallback = plainFallback || result; return null; }
      return result;
    };
    /* 1) casamento exato artista + título + álbum + duração */
    if (query.duration) {
      const exact = await lrclibFetch('/api/get', {
        artist_name: query.artist, track_name: query.title,
        album_name: query.album, duration: String(query.duration),
      });
      const hit = exact.data && consider(exact.data);
      if (hit) return hit;
    }
    /* 2) busca, escolhendo o resultado mais parecido (sincronizado
       e com a duração mais próxima da do arquivo da pessoa) */
    const artists = [query.artist];
    if (bubbleBaseKey(query.artist) !== 'michael jackson') artists.push('Michael Jackson');
    for (const artist of artists) {
      const found = await lrclibFetch('/api/search', {
        artist_name: artist, track_name: query.title,
      });
      const records = Array.isArray(found.data) ? found.data : [];
      const ranked = records
        .map(record => ({ record, score: chronoLyricsScore(record, query) }))
        .filter(x => isFinite(x.score))
        .sort((a, b) => b.score - a.score);
      for (const { record } of ranked) {
        const hit = consider(record);
        if (hit) return hit;
      }
      if (plainFallback) break;
    }
    return plainFallback || { status: 'miss', lines: [] };
  })();
  chronoLyricsInflight.set(cacheKey, job);
  try {
    const result = await job;
    const fresh = chronoLyricsCacheRead();
    fresh[cacheKey] = {
      status: result.status,
      lines: result.lines.map(line => [line.t, line.text]),
      at: Date.now(),
    };
    chronoLyricsCacheWrite(fresh);
    return result;
  } finally {
    chronoLyricsInflight.delete(cacheKey);
  }
}
/* tradução da letra, linha a linha: cache por linha original
   (refrão e linhas repetidas entre músicas reaproveitam), lotes
   curtos para a tradução não embaralhar a ordem, e o resultado
   só entra se voltar com o mesmo número de linhas — senão o
   lote é refeito linha a linha. Via principal: Google Translate
   (idioma detectado -> pt-BR); reserva: MyMemory (gratuita, sem
   chave, com limite diário). Se as duas falharem, a letra fica
   no original e o botão volta a oferecer a tradução; as linhas
   já traduzidas ficam no cache, então tentar de novo retoma de
   onde parou em vez de retraduzir tudo. */
function chronoLyricsTranslationCacheRead() {
  const raw = chronoLyricsCacheRead(CHRONO_LYRICS_TRANSLATION_CACHE_KEY);
  return raw.lines && typeof raw.lines === 'object' && !Array.isArray(raw.lines)
    ? raw : { lines: {} };
}
function chronoLyricsTranslationCacheSave(cache) {
  const keys = Object.keys(cache.lines);
  if (keys.length > 6000) {
    keys.sort((a, b) => (cache.lines[a][1] || 0) - (cache.lines[b][1] || 0));
    for (const key of keys.slice(0, keys.length - 6000)) delete cache.lines[key];
  }
  chronoLyricsCacheWrite(cache, CHRONO_LYRICS_TRANSLATION_CACHE_KEY);
}
function chronoLyricsLinesKey(lines) {
  let hash = 5381;
  const text = lines.map(line => `${line.t}:${line.text}`).join('\n');
  for (let i = 0; i < text.length; i++)
    hash = ((hash << 5) + hash + text.charCodeAt(i)) >>> 0;
  return hash.toString(36);
}
function chronoLyricsTranslatedFromCache(lines) {
  const { lines: cached } = chronoLyricsTranslationCacheRead();
  const missing = [];
  const seen = new Set();
  const texts = lines.map(line => {
    if (!line.text) return '';
    const hit = cached[lyricCacheKey(line.text)];
    if (hit && typeof hit[0] === 'string' && hit[0]) return hit[0];
    if (!seen.has(line.text)) { seen.add(line.text); missing.push(line.text); }
    return null;
  });
  return { texts, missing };
}
function splitLongLyricLine(text, max = 420) {
  if (text.length <= max) return [text];
  const pieces = [];
  let current = '';
  for (const word of text.split(/\s+/)) {
    if (word.length > max) {
      if (current) { pieces.push(current); current = ''; }
      for (let i = 0; i < word.length; i += max) pieces.push(word.slice(i, i + max));
    } else if (!current) current = word;
    else if (current.length + 1 + word.length <= max) current += ` ${word}`;
    else { pieces.push(current); current = word; }
  }
  if (current) pieces.push(current);
  return pieces.length ? pieces : [text];
}
function decodeLyricEntities(text) {
  if (!text || !text.includes('&')) return text || '';
  const el = document.createElement('textarea');
  el.innerHTML = text;
  return el.value;
}
async function chronoLyricsFetchJson(url) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 15000) : null;
  try {
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally { if (timer) clearTimeout(timer); }
}
async function translateLyricChunkGoogle(texts) {
  const data = await chronoLyricsFetchJson(
    'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' + lyricsTargetLang() + '&dt=t&q='
    + encodeURIComponent(texts.join('\n')));
  const segments = Array.isArray(data) && Array.isArray(data[0]) ? data[0] : [];
  const joined = segments.map(seg => (Array.isArray(seg) ? seg[0] || '' : '')).join('');
  if (!joined.trim()) throw new Error('tradução vazia');
  return joined.split(/\r?\n/).map(s => decodeLyricEntities(s).trim());
}
async function translateLyricChunkMyMemory(texts) {
  const data = await chronoLyricsFetchJson(
    'https://api.mymemory.translated.net/get?langpair=en%7C' + lyricsTargetLang() + '&q='
    + encodeURIComponent(texts.join('\n')));
  const translated = data && data.responseData
    ? String(data.responseData.translatedText || '') : '';
  const status = String((data && data.responseStatus) || '');
  if ((data && data.quotaFinished) || /YOU USED ALL AVAILABLE FREE TRANSLATIONS/i.test(translated))
    throw new Error('limite diário do serviço de tradução atingido');
  if (status && status !== '200'
    || /QUERY LENGTH LIMIT|INVALID (?:EMAIL|SOURCE|TARGET)|NO QUERY SPECIFIED|MYMEMORY WARNING/i.test(translated)
    || !translated.trim())
    throw new Error('serviço de tradução indisponível');
  return translated.split(/\r?\n/).map(s => decodeLyricEntities(s).trim());
}
async function translateLyricChunk(texts) {
  let lastError = null;
  for (const translate of [translateLyricChunkGoogle, translateLyricChunkMyMemory]) {
    try {
      const result = await translate(texts);
      const filled = result.filter(Boolean);
      if (filled.length === texts.length) return filled;
      if (texts.length === 1 && filled.length) return [filled.join(' ')];
      lastError = new Error('tradução fora de ordem');
    } catch (err) { lastError = err; }
  }
  /* lote voltou com número de linhas diferente nas duas vias:
     refaz linha a linha para não desalinhar da sincronia */
  if (texts.length > 1) {
    const out = [];
    for (const text of texts) out.push((await translateLyricChunk([text]))[0]);
    return out;
  }
  throw lastError || new Error('tradução indisponível');
}

/* tradução para português vinda do Letras.mus.br (pedido de Luigy
   em 30/12/2026): a página /traducao.html da música traz original
   e tradução verso a verso, feita por pessoas. O site não tem API
   nem libera leitura de outra origem, então tenta direto e por
   proxies públicos de CORS; se nada responder, cai para a
   tradução automática de sempre. O casamento é pela linha
   original: cada verso do LRCLIB procura o mesmo verso na página
   (em ordem, para refrão repetido casar com a ocorrência certa) e
   guarda a tradução correspondente no mesmo cache por linha —
   linha que não casar segue para a via automática. */
const letrasSlug = text => String(text || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/&/g, ' e ').replace(/['’]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
async function letrasFetchText(url) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 15000) : null;
  try {
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!res.ok) throw new Error(`Letras ${res.status}`);
    const text = await res.text();
    if (!text || text.length < 500) throw new Error('página vazia');
    return text;
  } finally { if (timer) clearTimeout(timer); }
}
function letrasBlockLines(el) {
  if (!el) return [];
  return el.innerHTML
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n')
    .split('\n')
    .map(chunk => decodeLyricEntities(chunk.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}
function letrasParsePairs(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const pick = pattern => [...doc.querySelectorAll('[class]')]
    .filter(el => pattern.test(el.className || ''))
    .sort((a, b) => (b.textContent || '').length - (a.textContent || '').length)[0] || null;
  const translation = letrasBlockLines(pick(/lyric-translation|traducao|translation/i));
  const original = letrasBlockLines(pick(/lyric-original|original/i));
  if (translation.length < 4) return null;
  return { original, translation };
}
async function fetchLetrasTranslation(track) {
  if (!track) return null;
  const query = chronoLyricsQuery(track);
  const titleSlug = letrasSlug(query.title);
  if (!titleSlug) return null;
  const artists = [...new Set([query.artist, 'Michael Jackson'].filter(Boolean))];
  for (const artist of artists) {
    const page = `https://www.letras.mus.br/${letrasSlug(artist)}/${titleSlug}/traducao.html`;
    const routes = [
      page,
      'https://api.allorigins.win/raw?url=' + encodeURIComponent(page),
      'https://corsproxy.io/?url=' + encodeURIComponent(page),
    ];
    try {
      const html = await Promise.any(routes.map(letrasFetchText));
      const pairs = letrasParsePairs(html);
      if (pairs) return pairs;
    } catch { /* tenta o próximo artista / cai para a via automática */ }
  }
  return null;
}
/* guarda no cache as linhas que casaram com a página do Letras;
   devolve quantas foram */
function applyLetrasTranslation(lines, pairs) {
  if (!pairs || !pairs.translation.length) return 0;
  const cache = chronoLyricsTranslationCacheRead();
  let applied = 0;
  const save = (text, translated) => {
    if (!text || !translated) return;
    cache.lines[lyricCacheKey(text)] = [translated, Date.now()];
    applied += 1;
  };
  if (pairs.original.length >= 4) {
    const originalKeys = pairs.original.map(bubbleBaseKey);
    let pointer = 0;
    for (const line of lines) {
      if (!line.text) continue;
      const key = bubbleBaseKey(line.text);
      if (!key) continue;
      let found = -1;
      for (let i = pointer; i < Math.min(originalKeys.length, pointer + 12); i++)
        if (originalKeys[i] === key) { found = i; break; }
      if (found < 0) found = originalKeys.indexOf(key);
      if (found >= 0 && pairs.translation[found]) {
        save(line.text, pairs.translation[found]);
        pointer = Math.max(pointer, found + 1);
      }
    }
  } else {
    /* sem bloco original: casa pela ordem, se as contagens batem */
    const filled = lines.filter(line => line.text);
    if (Math.abs(filled.length - pairs.translation.length) <= Math.max(2, filled.length * 0.15))
      filled.forEach((line, i) => save(line.text, pairs.translation[i]));
  }
  if (applied) chronoLyricsTranslationCacheSave(cache);
  return applied;
}
async function translateChronoLyricsLines(lines, onProgress, track) {
  /* português: primeiro a tradução do Letras.mus.br; o que ela
     não cobrir segue para a tradução automática abaixo */
  if (uiLang() === 'pt' && track) {
    const pairs = await fetchLetrasTranslation(track).catch(() => null);
    if (pairs && applyLetrasTranslation(lines, pairs))
      chronoLyricsState.translationSource = 'letras';
  }
  const { texts, missing } = chronoLyricsTranslatedFromCache(lines);
  if (!missing.length) return texts;
  /* linha longa demais para um lote vira pedaços, remontada depois */
  const piecesByOwner = new Map(missing.map(text => [text, splitLongLyricLine(text)]));
  const uniquePieces = [...new Set([...piecesByOwner.values()].flat())];
  const translatedPieces = new Map();
  const chunks = [];
  let chunk = [], chunkLength = 0;
  for (const piece of uniquePieces) {
    if (chunk.length && chunkLength + 1 + piece.length > 420) {
      chunks.push(chunk); chunk = []; chunkLength = 0;
    }
    chunk.push(piece);
    chunkLength += (chunkLength ? 1 : 0) + piece.length;
  }
  if (chunk.length) chunks.push(chunk);
  let done = 0;
  for (const part of chunks) {
    const result = await translateLyricChunk(part);
    part.forEach((piece, i) => translatedPieces.set(piece, result[i]));
    done += part.length;
    /* guarda o que já veio: se o próximo lote falhar, a próxima
       tentativa retoma daqui */
    const cache = chronoLyricsTranslationCacheRead();
    for (const owner of missing) {
      const pieces = piecesByOwner.get(owner);
      if (pieces.every(piece => translatedPieces.has(piece)))
        cache.lines[lyricCacheKey(owner)] = [pieces.map(piece => translatedPieces.get(piece)).join(' '), Date.now()];
    }
    chronoLyricsTranslationCacheSave(cache);
    if (onProgress) onProgress(Math.round(done / uniquePieces.length * 100));
  }
  return chronoLyricsTranslatedFromCache(lines).texts
    .map((text, i) => text || lines[i].text);
}
function chronoLyricsRenderKey() {
  const s = chronoLyricsState;
  return `${s.trackId}:${s.status}:`
    + `${chronoLyricsTranslated && s.translationStatus === 'ready' ? uiLang() : 'orig'}:`
    + s.translationStatus;
}
function updateChronoLyricsTranslateButton() {
  const btn = stageRoot().querySelector('.chrono-lyrics-translate');
  if (!btn) return;
  const s = chronoLyricsState;
  const hasLines = ['synced', 'plain'].includes(s.status) && s.lines.length > 0;
  btn.disabled = !hasLines;
  btn.classList.toggle('on', chronoLyricsTranslated);
  btn.setAttribute('aria-pressed', String(chronoLyricsTranslated));
  btn.textContent = s.translationStatus === 'loading'
    ? `Traduzindo… ${s.translationProgress || 0}%`
    : chronoLyricsTranslated ? 'Original' : 'Tradução';
  btn.title = s.translationStatus === 'loading'
    ? 'Cancelar a tradução e voltar ao original'
    : chronoLyricsTranslated
      ? 'Mostrar a letra no idioma original'
      : 'Traduzir a letra, linha a linha';
}
function ensureChronoLyricsTranslation() {
  const s = chronoLyricsState;
  if (!chronoLyricsTranslated || !['synced', 'plain'].includes(s.status)
    || !s.lines.length || s.translationStatus === 'ready') return;
  const key = `${s.trackId}:${chronoLyricsLinesKey(s.lines)}`;
  if (s.translationStatus === 'loading'
    && chronoLyricsTranslationInflight.has(key)) return;
  const { missing } = chronoLyricsTranslatedFromCache(s.lines);
  if (!missing.length) {
    s.translatedTexts = chronoLyricsTranslatedFromCache(s.lines).texts;
    s.translationStatus = 'ready';
    s.translationError = '';
    if (stageViewActive()) renderChronoLyrics();
    return;
  }
  const token = ++chronoLyricsTranslationToken;
  const trackId = s.trackId;
  s.translationStatus = 'loading';
  s.translationProgress = 0;
  s.translationError = '';
  if (stageViewActive()) renderChronoLyrics();
  let job = chronoLyricsTranslationInflight.get(key);
  if (!job) {
    job = translateChronoLyricsLines(s.lines, progress => {
      if (token !== chronoLyricsTranslationToken
        || chronoLyricsState.trackId !== trackId) return;
      chronoLyricsState.translationProgress = progress;
      updateChronoLyricsTranslateButton();
    }, byId(trackId));
    chronoLyricsTranslationInflight.set(key, job);
    job.catch(() => {}).finally(() => {
      if (chronoLyricsTranslationInflight.get(key) === job)
        chronoLyricsTranslationInflight.delete(key);
    });
  }
  job.then(texts => {
    if (token !== chronoLyricsTranslationToken
      || chronoLyricsState.trackId !== trackId) return;
    chronoLyricsState.translatedTexts = texts;
    chronoLyricsState.translationStatus = 'ready';
    chronoLyricsState.translationProgress = 100;
    if (stageViewActive()) renderChronoLyrics();
  }).catch(err => {
    if (token !== chronoLyricsTranslationToken
      || chronoLyricsState.trackId !== trackId) return;
    chronoLyricsState.translatedTexts = null;
    chronoLyricsState.translationStatus = 'error';
    chronoLyricsState.translationError =
      `Não consegui traduzir agora (${err && err.message ? err.message : 'erro de rede'}). `
      + 'Toque em Tradução para tentar de novo.';
    /* volta ao original para não repetir a falha a cada faixa */
    chronoLyricsTranslated = false;
    localStorage.setItem('soh-lyrics-translated', '0');
    if (stageViewActive()) renderChronoLyrics();
  });
}
function toggleChronoLyricsTranslation() {
  const s = chronoLyricsState;
  if (!['synced', 'plain'].includes(s.status) || !s.lines.length) return;
  if (s.translationStatus === 'loading') {
    chronoLyricsTranslationToken += 1; /* cancela a pintura; o cache aproveita o que vier */
    s.translationStatus = 'idle';
    s.translationProgress = 0;
    chronoLyricsTranslated = false;
    localStorage.setItem('soh-lyrics-translated', '0');
    renderChronoLyrics();
    return;
  }
  chronoLyricsTranslated = !chronoLyricsTranslated;
  localStorage.setItem('soh-lyrics-translated', chronoLyricsTranslated ? '1' : '0');
  s.translationError = '';
  if (chronoLyricsTranslated) {
    if (s.translationStatus === 'error') s.translationStatus = 'idle';
    ensureChronoLyricsTranslation();
    /* ensure já pinta quando busca ou acha no cache; se a
       tradução já estava pronta, pinta aqui */
    if (s.translationStatus === 'ready') renderChronoLyrics();
  } else renderChronoLyrics();
}
document.addEventListener('soh-langchange', () => {
  chronoLyricsTranslationToken += 1;
  chronoLyricsState.translatedTexts = null;
  chronoLyricsState.translationStatus = 'idle';
  chronoLyricsState.translationProgress = 0;
  chronoLyricsState.translationError = '';
  chronoLyricsState.translationSource = '';
  if (chronoLyricsTranslated) ensureChronoLyricsTranslation();
  if (stageViewActive()) renderChronoLyrics();
});
function chronoLyricsPanelHTML() {
  return `<div class="chrono-lyrics-head">
      <span class="chrono-lyrics-label">Letra</span>
      <button type="button" class="chrono-lyrics-translate${
        chronoLyricsTranslated ? ' on' : ''}" aria-pressed="${chronoLyricsTranslated}"
        title="Traduzir a letra, linha a linha" disabled>${
        chronoLyricsTranslated ? 'Original' : 'Tradução'}</button>
      <span class="chrono-lyrics-source">LRCLIB</span>
    </div>
    <div class="chrono-lyrics-body" aria-live="off">
      <p class="chrono-lyrics-empty">Buscando a letra…</p>
    </div>`;
}
function renderChronoLyrics() {
  const panel = stageRoot().querySelector('.chrono-lyrics');
  if (!panel) return;
  const body = panel.querySelector('.chrono-lyrics-body');
  if (!body) return;
  const { status, lines } = chronoLyricsState;
  const showTranslated = chronoLyricsTranslated
    && chronoLyricsState.translationStatus === 'ready'
    && Array.isArray(chronoLyricsState.translatedTexts);
  body.lang = showTranslated ? lyricsTargetLang() : 'en';
  const source = panel.querySelector('.chrono-lyrics-source');
  if (source) source.textContent = showTranslated
      ? (chronoLyricsState.translationSource === 'letras'
        ? 'LRCLIB + Letras.mus.br' : 'LRCLIB + tradução')
      : 'LRCLIB';
  if (status === 'loading') {
    body.innerHTML = '<p class="chrono-lyrics-empty">Buscando a letra…</p>';
  } else if (status === 'instrumental') {
    body.innerHTML = '<p class="chrono-lyrics-empty">Faixa instrumental.</p>';
  } else if (status === 'error') {
    body.innerHTML = '<p class="chrono-lyrics-empty">Não consegui buscar a letra agora.</p>';
  } else if (!lines.length) {
    body.innerHTML = '<p class="chrono-lyrics-empty">Sem letra sincronizada para esta faixa.</p>';
  } else {
    body.innerHTML = lines.map((line, i) => {
      const text = showTranslated
        ? chronoLyricsState.translatedTexts[i] || line.text : line.text;
      return `<div class="chrono-lyric-line${line.text ? '' : ' blank'}" data-lyric-index="${i}"${
        line.t !== null && line.t !== undefined ? ` data-lyric-time="${line.t}" title="Ir para este ponto"` : ''
      }>${esc(text || '♪')}</div>`;
    }).join('');
    if (status === 'plain') {
      const note = document.createElement('p');
      note.className = 'chrono-lyrics-note';
      note.textContent = 'Letra sem sincronia.';
      body.appendChild(note);
    }
    if (chronoLyricsState.translationStatus === 'error'
      && chronoLyricsState.translationError) {
      const note = document.createElement('p');
      note.className = 'chrono-lyrics-note';
      note.textContent = chronoLyricsState.translationError;
      body.appendChild(note);
    }
  }
  updateChronoLyricsTranslateButton();
  body.dataset.lyricsRendered = chronoLyricsRenderKey();
  body.dataset.lyricsStatus = status;
  panel.dataset.lyricsStatus = status;
  /* sem letra na tela cheia (pedido de Luigy em 30/12/2026): o
     painel some e as informações centram no palco; quando a
     próxima faixa tem letra, o painel volta sozinho */
  const overlay = panel.closest('#expanded-player');
  if (overlay) {
    const noLyrics = ['miss', 'error', 'instrumental'].includes(status);
    overlay.classList.toggle('no-lyrics', noLyrics);
    panel.inert = noLyrics || !expandedLyricsOn;
    panel.setAttribute('aria-hidden', String(noLyrics || !expandedLyricsOn));
  }
  chronoLyricsState.active = -1;
  updateChronoLyricsPosition(true);
}
function updateChronoLyricsPosition(force = false) {
  if (!stageViewActive() || chronoLyricsState.status !== 'synced') return;
  const body = stageRoot().querySelector('.chrono-lyrics-body');
  if (!body) return;
  const time = typeof currentId !== 'undefined' && currentId === chronoLyricsState.trackId
    && typeof audio !== 'undefined' && audio && audio.src
    ? audio.currentTime : chronoLyricsState.position || 0;
  const lines = chronoLyricsState.lines;
  let lo = 0, hi = lines.length - 1, active = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].t <= time) { active = mid; lo = mid + 1; } else hi = mid - 1;
  }
  if (!force && active === chronoLyricsState.active) return;
  const jump = Math.abs(active - chronoLyricsState.active) > 1;
  chronoLyricsState.active = active;
  body.querySelectorAll('.chrono-lyric-line').forEach((el, i) => {
    el.classList.toggle('active', i === active);
    el.classList.toggle('near', Math.abs(i - active) === 1);
    el.classList.toggle('past', i < active);
  });
  const line = active >= 0 ? body.querySelector(`[data-lyric-index="${active}"]`) : null;
  /* layout "só linha atual": as outras somem e a atual fica
     centrada pelo flex, sem rolagem para acompanhar */
  const onlyCurrent = document.querySelector(
    '#expanded-player.lyrics-layout-atual .chrono-lyrics-body') === body;
  const top = line && !onlyCurrent
    ? Math.max(0, line.offsetTop - body.clientHeight / 2 + line.clientHeight / 2)
    : 0;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  body.scrollTo({ top, behavior: jump || reduced ? 'auto' : 'smooth' });
}
function prefetchChronoLyrics(track) {
  if (!track) return;
  /* próxima da fila que está tocando; fora dela, a próxima da jornada */
  let next = null;
  if (typeof queue !== 'undefined' && queue.length && currentId === track.id)
    next = queue.slice(qi + 1).find(hasSource) || null;
  if (!next) {
    const list = chronoTracks();
    const index = list.findIndex(t => t.id === track.id);
    next = index >= 0 ? list.slice(index + 1).find(hasSource) : null;
  }
  if (!next) return;
  setTimeout(() => {
    if (stageViewActive()) fetchChronoLyrics(next).catch(() => {});
  }, 3000);
}
function syncChronoLyrics(track, position = 0) {
  if (!stageViewActive() || !track) return;
  if (!stageRoot().querySelector('.chrono-lyrics')) return;
  updateChronoSpectrumColor(track);
  const duration = chronoLyricsDuration(track);
  if (chronoLyricsState.trackId === track.id
    && ['loading', 'synced', 'plain', 'instrumental', 'miss'].includes(chronoLyricsState.status)
    && (chronoLyricsState.status !== 'miss' || chronoLyricsState.durationUsed === duration)) {
    chronoLyricsState.position = position;
    /* painel recém-aberto (expandido sobre a cronológica ou o
       contrário) ainda não tem a letra pintada: pinta agora */
    const body = stageRoot().querySelector('.chrono-lyrics-body');
    if (body && body.dataset.lyricsRendered !== chronoLyricsRenderKey())
      renderChronoLyrics();
    else updateChronoLyricsPosition(true);
    /* tradução ligada e ainda não buscada nesta faixa (painel
       reaberto, por exemplo): busca agora */
    if (chronoLyricsState.translationStatus === 'idle')
      ensureChronoLyricsTranslation();
    return;
  }
  const token = ++chronoLyricsToken;
  chronoLyricsTranslationToken += 1;
  chronoLyricsState = {
    trackId: track.id, status: 'loading', lines: [], active: -1,
    position, title: track.title, durationUsed: duration,
    translatedTexts: null, translationStatus: 'idle',
    translationProgress: 0, translationError: '', translationSource: '',
  };
  renderChronoLyrics();
  fetchChronoLyrics(track)
    .then(result => {
      if (token !== chronoLyricsToken || !stageViewActive()) return;
      chronoLyricsState = {
        ...chronoLyricsState, status: result.status, lines: result.lines, active: -1,
      };
      renderChronoLyrics();
      ensureChronoLyricsTranslation();
      prefetchChronoLyrics(track);
    })
    .catch(() => {
      if (token !== chronoLyricsToken || !stageViewActive()) return;
      chronoLyricsState = { ...chronoLyricsState, status: 'error', lines: [] };
      renderChronoLyrics();
    });
}
function bindChronoLyrics() {
  const translateBtn = stageRoot().querySelector('.chrono-lyrics-translate');
  if (translateBtn && !translateBtn.dataset.translateBound) {
    translateBtn.dataset.translateBound = '1';
    translateBtn.addEventListener('click', toggleChronoLyricsTranslation);
  }
  updateChronoLyricsTranslateButton();
  const body = stageRoot().querySelector('.chrono-lyrics-body');
  if (!body || body.dataset.lyricsBound) return;
  body.dataset.lyricsBound = '1';
  body.addEventListener('click', event => {
    const line = event.target.closest('[data-lyric-time]');
    if (!line || chronoLyricsState.status !== 'synced') return;
    const track = byId(chronoLyricsState.trackId);
    if (!track) return;
    const time = parseFloat(line.dataset.lyricTime) || 0;
    if (typeof currentId !== 'undefined' && currentId === track.id
      && typeof audio !== 'undefined' && audio && audio.src) {
      try { audio.currentTime = time; } catch {}
      if (audio.paused) audio.play().catch(() => {});
      updateChronoLyricsPosition(true);
    } else if (chronoViewActive && chronoTracks().some(t => t.id === track.id)) {
      startChronoPlayback(track, time);
    } else if (typeof queue !== 'undefined' && queue.some(t => t.id === track.id)) {
      playTrack(track, queue, { startAt: time, noTransition: time > 0 });
    }
  });
}
/* audio spectrum atrás do topo da cronológica (pedido de Luigy em
   30/12/2026, corrigido no mesmo dia: barras de frequência, não
   espectrograma em cascata): barras verticais atrás da capa e da
   caixa "Você parou em", grave à esquerda e agudo à direita
   (escala log), altura e cor reagindo à música tocando, com
   tampinha de pico que cai devagar. Os dois elementos do player
   (ativo e reserva do crossfade) passam pelo mesmo analisador; o
   grafo só é criado ao abrir a cronológica (gesto da pessoa, para
   o navegador liberar o contexto) e, se algo falhar, o canvas fica
   só no degradê do topo e a música segue como era. Pausado, as
   barras descem até a base; fora da cronológica, o desenho para.
   A cor das barras acompanha a capa do álbum da faixa (pedido de
   Luigy em 30/12/2026): extrai a cor dominante da capa exibida no
   topo e tinge o degradê, mudando suave na troca de faixa; sem
   capa de verdade ou se a leitura falhar, volta ao vermelho do
   site. */
let chronoSpecGraph = null; /* { ctx, analyser } criado uma vez */
let chronoSpecRAF = 0;
const CHRONO_SPEC_RED = { r: 227, g: 6, b: 19 };
let chronoSpecColor = { ...CHRONO_SPEC_RED };       /* cor exibida agora */
let chronoSpecColorTarget = { ...CHRONO_SPEC_RED }; /* cor da capa atual */
let chronoSpecColorToken = 0;
const chronoSpecColorCache = new Map(); /* chave da capa -> rgb | null */
const chronoSpecRgba = (c, alpha) =>
  `rgba(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)},${alpha})`;
const chronoSpecShade = (c, factor) => ({
  r: c.r * factor, g: c.g * factor, b: c.b * factor,
});
const chronoSpecTint = (c, amount) => ({
  r: c.r + (255 - c.r) * amount,
  g: c.g + (255 - c.g) * amount,
  b: c.b + (255 - c.b) * amount,
});
/* cor dominante de uma imagem: histograma quantizado com peso
   maior para pixel saturado (preto/branco da capa não manda na
   cor), depois normaliza brilho/saturação para a barra continuar
   viva sobre o fundo escuro. Capa quase cinza não tem cor para
   extrair: devolve null e o spectrum fica no vermelho. */
function chronoDominantColor(img) {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  g.drawImage(img, 0, 0, size, size);
  const data = g.getImageData(0, 0, size, size).data;
  const buckets = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], gg = data[i + 1], b = data[i + 2], a = data[i + 3];
    if (a < 128) continue;
    const max = Math.max(r, gg, b), min = Math.min(r, gg, b);
    if (max < 28 || min > 238) continue; /* preto/branco puros fora */
    const sat = max ? (max - min) / max : 0;
    const key = ((r >> 4) << 8) | ((gg >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key) || { r: 0, g: 0, b: 0, weight: 0 };
    const weight = 0.3 + sat * 1.7;
    bucket.r += r * weight; bucket.g += gg * weight; bucket.b += b * weight;
    bucket.weight += weight;
    buckets.set(key, bucket);
  }
  let best = null;
  for (const bucket of buckets.values())
    if (!best || bucket.weight > best.weight) best = bucket;
  if (!best || !best.weight) return null;
  let r = best.r / best.weight, gg = best.g / best.weight, b = best.b / best.weight;
  const max = Math.max(r, gg, b), min = Math.min(r, gg, b);
  const sat = max ? (max - min) / max : 0;
  if (sat < 0.1) return null; /* capa cinza: sem cor dominante */
  /* levanta cor escura demais e segura cor clara demais */
  const lum = (0.2126 * r + 0.7152 * gg + 0.0722 * b) / 255;
  const factor = lum < 0.3 ? 0.3 / Math.max(lum, 0.05)
    : lum > 0.62 ? 0.62 / lum : 1;
  r = Math.min(255, r * factor); gg = Math.min(255, gg * factor); b = Math.min(255, b * factor);
  /* saturação mínima para a barra não ficar lavada */
  const avg = (r + gg + b) / 3;
  const boost = sat < 0.45 ? 1.35 : 1.12;
  return {
    r: Math.max(0, Math.min(255, avg + (r - avg) * boost)),
    g: Math.max(0, Math.min(255, avg + (gg - avg) * boost)),
    b: Math.max(0, Math.min(255, avg + (b - avg) * boost)),
  };
}
async function updateChronoSpectrumColor(track) {
  if (!track) return;
  const [coverName, coverCat] = chronoOriginCover(track);
  const key = coverKey(coverCat, coverName);
  const token = ++chronoSpecColorToken;
  const apply = color => {
    if (token !== chronoSpecColorToken) return;
    chronoSpecColorTarget = color ? { ...color } : { ...CHRONO_SPEC_RED };
    /* o fundo desfocado do reprodutor tinge junto, na cor do
       álbum (pedido de Luigy em 30/12/2026) */
    const overlay = document.querySelector('#expanded-player');
    if (overlay) overlay.style.setProperty('--expanded-tint',
      chronoSpecRgba(chronoSpecColorTarget, 1));
  };
  if (chronoSpecColorCache.has(key)) { apply(chronoSpecColorCache.get(key)); return; }
  let color = null;
  try {
    const url = await coverURL(key);
    if (url) {
      const img = new Image();
      img.src = url;
      await img.decode();
      color = chronoDominantColor(img);
    }
  } catch { color = null; }
  chronoSpecColorCache.set(key, color);
  apply(color);
}
/* equalizador integrado (pedido de Luigy em 30/12/2026): 10
   bandas de oitava no caminho Web Audio do player — os dois
   elementos (ativo e reserva do crossfade) passam pela cadeia de
   filtros antes do analisador do spectrum, então o spectrum já
   mostra o som equalizado. Presets prontos, ajuste manual vira
   "Personalizado", pré-amplificação e liga/desliga, tudo guardado
   neste navegador (engrenagem, aba Reprodutor). Desligado, as
   bandas voltam a 0 dB sem desmontar o grafo. Uma compensação
   suave de volume acompanha o maior reforço, para reforçar grave
   ou agudo não estourar o som. */
const EQ_BANDS = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const EQ_BAND_LABELS = ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];
const EQ_MIN = -12, EQ_MAX = 12;
const EQ_PRESETS = [
  { id: 'plano', label: 'Plano', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'graves', label: 'Graves', gains: [7, 6, 5, 3, 1, 0, 0, 0, 0, 0] },
  { id: 'agudos', label: 'Agudos', gains: [0, 0, 0, 0, 0, 1, 2, 4, 6, 7] },
  { id: 'curva-v', label: 'Curva em V', gains: [6, 5, 3, 0, -2, -2, 0, 3, 5, 6] },
  { id: 'vocal', label: 'Vocal', gains: [-2, -1, 0, 2, 4, 4, 3, 2, 0, -1] },
  { id: 'pop', label: 'Pop', gains: [3, 2, 0, -1, 0, 2, 3, 2, 1, 2] },
  { id: 'rock', label: 'Rock', gains: [5, 4, 2, 0, -1, 0, 2, 3, 4, 5] },
  { id: 'jazz', label: 'Jazz', gains: [4, 3, 1, 2, -1, -1, 0, 2, 3, 4] },
  { id: 'classico', label: 'Clássico', gains: [4, 3, 2, 1, 0, 0, 0, 1, 2, 3] },
  { id: 'eletronica', label: 'Eletrônica', gains: [7, 6, 3, 0, -1, 1, 2, 3, 5, 6] },
];
const eqClamp = v => Math.min(EQ_MAX, Math.max(EQ_MIN, Math.round(Number(v) || 0)));
let eqOn = false, eqPreset = 'plano', eqPreamp = 0;
let eqGains = EQ_BANDS.map(() => 0);
try {
  const raw = JSON.parse(localStorage.getItem('soh-equalizer') || 'null');
  if (raw && Array.isArray(raw.gains)) {
    eqOn = Boolean(raw.on);
    eqGains = EQ_BANDS.map((_, i) => eqClamp(raw.gains[i]));
    eqPreamp = Math.min(6, Math.max(-12, Math.round(Number(raw.preamp) || 0)));
    eqPreset = EQ_PRESETS.some(p => p.id === raw.preset) || raw.preset === 'personalizado'
      ? raw.preset : 'personalizado';
  }
} catch {}
const saveEq = () => save('soh-equalizer',
  { on: eqOn, preset: eqPreset, gains: eqGains, preamp: eqPreamp });
/* ganho efetivo da pré-amplificação, em dB: o ajuste da pessoa
   menos a compensação do maior reforço (só com o equalizador
   ligado; desligado é 0 dB, som como era) */
function eqEffectivePreampDb() {
  if (!eqOn) return 0;
  const maxBoost = Math.max(0, ...eqGains);
  return eqPreamp - Math.min(6, maxBoost * 0.4);
}
function applyEqToGraph() {
  if (!chronoSpecGraph || !chronoSpecGraph.eqFilters) return;
  const { ctx, eqFilters, eqPreampNode } = chronoSpecGraph;
  const t = ctx.currentTime;
  eqFilters.forEach((filter, i) => {
    filter.gain.setTargetAtTime(eqOn ? eqGains[i] : 0, t, 0.03);
  });
  eqPreampNode.gain.setTargetAtTime(Math.pow(10, eqEffectivePreampDb() / 20), t, 0.03);
}
/* mexer no equalizador é gesto da pessoa: cria o grafo na hora
   para valer já na música tocando, mesmo sem abrir cronológica,
   tela cheia ou spectrum da interface */
function ensureEqGraph() {
  if (ensureChronoSpecGraph()) applyEqToGraph();
}
function setEqPreset(id) {
  const preset = EQ_PRESETS.find(p => p.id === id);
  if (!preset) return;
  eqPreset = preset.id;
  eqGains = [...preset.gains];
  eqOn = true;
  saveEq();
  ensureEqGraph();
}
function setEqBand(index, value) {
  if (index < 0 || index >= EQ_BANDS.length) return;
  eqGains[index] = eqClamp(value);
  eqPreset = 'personalizado';
  eqOn = true;
  saveEq();
  ensureEqGraph();
}
/* equalizador guardado ligado: o grafo nasce no primeiro
   toque/tecla (gesto que libera o contexto de áudio), antes de
   a pessoa apertar o play — sem isso o som passaria direto pelo
   elemento, sem equalizar, até abrir alguma tela com spectrum */
const eqGestureInit = () => { if (eqOn && !chronoSpecGraph) ensureEqGraph(); };
window.addEventListener('pointerdown', eqGestureInit);
window.addEventListener('keydown', eqGestureInit);
function ensureChronoSpecGraph() {
  if (chronoSpecGraph) {
    chronoSpecGraph.ctx.resume().catch(() => {});
    return chronoSpecGraph.analyser;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    const ctx = new Ctx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.82;
    /* janela de decibéis mais estreita que o padrão (-100/-30):
       a música comum enche mais a barra em vez de ficar baixinha */
    analyser.minDecibels = -92;
    analyser.maxDecibels = -24;
    /* cadeia do equalizador: entrada -> 10 bandas (extremos em
       prateleira, meios em sino) -> pré-amplificação -> analisador.
       Montada inteira antes de ligar os elementos, já com os
       ganhos guardados, para o primeiro som sair equalizado */
    const eqInput = ctx.createGain();
    const eqFilters = EQ_BANDS.map((freq, i) => {
      const filter = ctx.createBiquadFilter();
      filter.type = i === 0 ? 'lowshelf'
        : i === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking';
      filter.frequency.value = freq;
      filter.Q.value = 1.1;
      filter.gain.value = eqOn ? eqGains[i] : 0;
      return filter;
    });
    const eqPreampNode = ctx.createGain();
    eqPreampNode.gain.value = Math.pow(10, eqEffectivePreampDb() / 20);
    let node = eqInput;
    for (const filter of eqFilters) { node.connect(filter); node = filter; }
    node.connect(eqPreampNode);
    eqPreampNode.connect(analyser);
    analyser.connect(ctx.destination);
    /* guarda o grafo ANTES de ligar os elementos: se ligar um deles
       falhar (ex.: já ligado a outro nó), o grafo continua valendo
       e a próxima tentativa não morre tentando religar o mesmo
       elemento para sempre — era um caminho para o spectrum nunca
       desenhar, mesmo com o botão ligado */
    chronoSpecGraph = { ctx, analyser, eqFilters, eqPreampNode };
    for (const el of [audio, reserveAudio]) {
      try { ctx.createMediaElementSource(el).connect(eqInput); } catch {}
      el.addEventListener('play', () => ctx.resume().catch(() => {}));
    }
    /* contexto criado fora de um gesto nasce suspenso e o
       analisador só devolve zero: qualquer toque/clique/tecla
       seguinte destrava, sem a pessoa precisar fazer nada */
    const unlock = () => { if (ctx.state !== 'running') ctx.resume().catch(() => {}); };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    ctx.onstatechange = () => {
      if (ctx.state !== 'running' && (stageViewActive() || interfaceSpectrumOn)) unlock();
    };
    ctx.resume().catch(() => {});
    return analyser;
  } catch { return null; }
}
let chronoSpecRetry = 0;
/* alvos do spectrum: o palco (cronológica ou tela cheia) e, se o
   interruptor da aba Interface estiver ligado, o canvas da
   interface principal. Um laço só desenha todos, com o mesmo
   analisador e a mesma cor da capa; cada canvas guarda suas
   barras/níveis/picos. Na tela cheia o canvas da interface fica
   atrás do palco, então não desenha à toa — ao recolher, o
   refresh o traz de volta. */
const chronoSpecStates = new WeakMap(); /* canvas -> { bars, levels, peaks } */
function spectrumCanvases() {
  const list = [];
  if (stageViewActive()) {
    const stage = stageRoot().querySelector('.chrono-spectrum');
    /* tela cheia com spectrum desligado: o palco não desenha
       (o fade de saída é segurado pelo timer de quem desligou,
       que só chama o refresh depois que ele some) */
    if (stage && !(expandedPlayerOpen && !expandedSpectrumOn))
      list.push(stage);
  }
  if (interfaceSpectrumOn && !expandedPlayerOpen && !expandedPlayerClosing) {
    const canvas = document.querySelector('#interface-spectrum');
    if (canvas) list.push(canvas);
  }
  return list;
}
function cancelChronoSpectrumLoop() {
  if (chronoSpecRAF) cancelAnimationFrame(chronoSpecRAF);
  chronoSpecRAF = 0;
  if (chronoSpecRetry) clearTimeout(chronoSpecRetry);
  chronoSpecRetry = 0;
}
/* "parar" virou refresh: quem chama quer dizer "o palco saiu de
   cena" — se o spectrum da interface estiver ligado, ele continua
   desenhando; sem nenhum alvo, o laço para de verdade. */
function stopChronoSpectrum() { startChronoSpectrum(); }
function applyInterfaceSpectrum() {
  document.body.classList.toggle('interface-spectrum-on', interfaceSpectrumOn);
  if (interfaceSpectrumOn && typeof currentId !== 'undefined' && currentId) {
    const track = byId(currentId);
    if (track) updateChronoSpectrumColor(track);
  }
  startChronoSpectrum();
}
function startChronoSpectrum() {
  cancelChronoSpectrumLoop();
  /* sem trava de prefers-reduced-motion aqui: o spectrum é função
     que a pessoa pediu e ligou no botão; com as animações do
     sistema desligadas ele simplesmente nunca aparecia */
  if (!spectrumCanvases().length) {
    /* palco ainda montando (ex.: entrando no fullscreen): tenta de
       novo em vez de desistir com o botão ligado */
    const expectingStage = (chronoViewActive
        && !document.querySelector('#expanded-player'))
      || ((expandedPlayerOpen || expandedPlayerClosing) && expandedSpectrumOn);
    if (expectingStage)
      chronoSpecRetry = setTimeout(() => {
        chronoSpecRetry = 0;
        startChronoSpectrum();
      }, 400);
    return;
  }
  const analyser = ensureChronoSpecGraph();
  if (!analyser) return;
  const data = new Uint8Array(analyser.frequencyBinCount);
  const sampleRate = chronoSpecGraph.ctx.sampleRate || 44100;
  const binHz = sampleRate / 2 / data.length;
  const stateFor = canvas => {
    let state = chronoSpecStates.get(canvas);
    if (!state) {
      state = { bars: [], levels: [], peaks: [] };
      chronoSpecStates.set(canvas, state);
    }
    return state;
  };
  const resize = (canvas, state) => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(2, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(2, Math.round(canvas.clientHeight * dpr));
    if (canvas.width === w && canvas.height === h && state.bars.length) return;
    canvas.width = w; canvas.height = h;
    /* ~uma barra a cada 18px CSS, entre 28 e 96 barras */
    const count = Math.max(28, Math.min(96, Math.round(canvas.clientWidth / 18)));
    state.bars = Array.from({ length: count }, (_, i) => {
      const f0 = 30 * Math.pow(16000 / 30, i / count);
      const f1 = 30 * Math.pow(16000 / 30, (i + 1) / count);
      return {
        lo: Math.max(1, Math.floor(f0 / binHz)),
        hi: Math.min(data.length - 1, Math.max(Math.floor(f0 / binHz) + 1, Math.round(f1 / binHz))),
      };
    });
    state.levels = state.bars.map((_, i) => state.levels[i] || 0);
    state.peaks = state.bars.map((_, i) => state.peaks[i] || 0);
  };
  let lastResumeTry = 0;
  const drawCanvas = (canvas, playing) => {
    const g = canvas.getContext('2d');
    if (!g) return;
    const state = stateFor(canvas);
    resize(canvas, state);
    const { bars, levels, peaks } = state;
    const { width: w, height: h } = canvas;
    g.clearRect(0, 0, w, h);
    const slot = w / bars.length;
    const barW = Math.max(2, slot * 0.62);
    const base = chronoSpecColor;
    const grad = g.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, chronoSpecRgba(chronoSpecShade(base, 0.45), 0.85));
    grad.addColorStop(0.45, chronoSpecRgba(base, 0.9));
    grad.addColorStop(0.78, chronoSpecRgba(chronoSpecTint(base, 0.35), 0.95));
    grad.addColorStop(1, chronoSpecRgba(chronoSpecTint(base, 0.75), 1));
    g.fillStyle = grad;
    bars.forEach((bar, i) => {
      let target = 0;
      if (playing) {
        let peak = 0;
        for (let b = bar.lo; b <= bar.hi; b++) if (data[b] > peak) peak = data[b];
        /* agudo naturalmente mais fraco: compensa subindo a direita */
        const boost = 1 + 0.7 * (i / Math.max(1, bars.length - 1));
        target = Math.min(1, Math.pow(peak / 255, 1.15) * boost);
        /* tocando, a base nunca some de vez: dá para ver que o
           spectrum está vivo mesmo num trecho quietinho */
        target = Math.max(target, 0.02);
      }
      /* sobe rápido, desce devagar (pausado, tudo volta à base) */
      levels[i] = target > levels[i]
        ? levels[i] + (target - levels[i]) * 0.65
        : levels[i] + (target - levels[i]) * 0.12;
      if (levels[i] >= peaks[i]) peaks[i] = levels[i];
      else peaks[i] = Math.max(levels[i], peaks[i] - 0.004);
      const x = i * slot + (slot - barW) / 2;
      const barH = Math.max(3, levels[i] * h * 0.94);
      /* desvanecimento das pontas feito aqui, barra a barra: a
         máscara CSS de duas camadas com mask-composite era um
         ponto frágil (navegador que não compõe direito apaga o
         canvas inteiro) e saiu do CSS */
      const edge = Math.min(1, i / 4, (bars.length - 1 - i) / 4);
      g.save();
      g.globalAlpha = 0.18 + 0.82 * Math.max(0, edge);
      g.beginPath();
      if (g.roundRect) g.roundRect(x, h - barH, barW, barH, Math.min(barW / 2, 4));
      else g.rect(x, h - barH, barW, barH);
      g.fill();
      if (peaks[i] > 0.02) {
        g.fillStyle = chronoSpecRgba(chronoSpecTint(base, 0.85), 0.95);
        g.fillRect(x, h - peaks[i] * h * 0.94 - 3, barW, 3);
      }
      g.restore();
    });
  };
  const draw = () => {
    /* alvos recalculados a cada quadro: expandir, recolher, sair
       da cronológica ou desligar o interruptor trocam os canvas
       sem o laço morrer nem desenhar em canvas removido */
    const canvases = spectrumCanvases().filter(c => c.isConnected);
    if (!canvases.length) { chronoSpecRAF = 0; return; }
    chronoSpecRAF = requestAnimationFrame(draw);
    if (document.hidden) return;
    /* contexto suspenso = analisador zerado = nenhuma barra:
       tenta destravar de tempos em tempos enquanto há spectrum
       na tela (o gesto da pessoa também destrava, no ensure) */
    const specCtx = chronoSpecGraph && chronoSpecGraph.ctx;
    if (specCtx && specCtx.state !== 'running'
      && performance.now() - lastResumeTry > 1000) {
      lastResumeTry = performance.now();
      specCtx.resume().catch(() => {});
    }
    const playing = [audio, reserveAudio].some(el => !el.paused && !el.ended && el.src);
    if (playing) analyser.getByteFrequencyData(data);
    /* cor da capa atual, chegando suave na troca de faixa */
    for (const channel of ['r', 'g', 'b'])
      chronoSpecColor[channel] +=
        (chronoSpecColorTarget[channel] - chronoSpecColor[channel]) * 0.06;
    for (const canvas of canvases) drawCanvas(canvas, playing);
  };
  chronoSpecRAF = requestAnimationFrame(draw);
}
function chronoDetail(opts = {}) {
  document.body.classList.remove('on-home');
  albumState = null;
  const point = chronoPoint();
  const { list, position, target } = point;
  currentList = list;
  currentViewRefresh = () => {
    const main = document.querySelector('main');
    const scroll = main ? main.scrollTop : 0;
    chronoDetail({ refresh: true });
    if (main) main.scrollTop = scroll;
  };
  /* ano grande: o da música tocando; sem nada tocando, o do
     ponto de retomada (a faixa da caixa "Você parou em") */
  const heroTrack = (currentId && audio.src ? byId(currentId) : null) || target;
  const [coverName, coverCat] = target ? chronoOriginCover(target) : ['Off the Wall', 'album'];
  const years = [];
  for (const t of list) {
    const year = chronoYear(t);
    if (!years.length || years[years.length - 1].year !== year)
      years.push({ year, list: [], startIndex: years.reduce((n, y) => n + y.list.length, 0) });
    years[years.length - 1].list.push(t);
  }
  setView(`<div class="chrono-page">
    <section class="chrono-hero">
      <canvas class="chrono-spectrum" aria-hidden="true"></canvas>
      <div class="chrono-hero-cover">${coverHTML(coverName, '', coverCat)}</div>
      <div class="chrono-hero-text">
        <div class="chrono-kicker">Ordem cronológica</div>
        <h1 class="chrono-hero-year">${heroTrack ? chronoHeroYearHTML(heroTrack) : ''}</h1>
        <p class="muted">Conheça a trajetória do Rei do Pop</p>
        ${target ? `<div class="chrono-resume-box" data-track-id="${esc(target.id)}">${chronoResumeBoxHTML(target, position)}</div>`
        : '<p class="notice">Nenhuma faixa na coleção ainda — upe suas faixas na engrenagem de configurações.</p>'}
      </div>
      <aside class="chrono-lyrics" aria-label="Letra sincronizada">${chronoLyricsPanelHTML()}</aside>
    </section>
    ${years.map(({ year, list: yearList, startIndex }) => `<section class="chrono-year" id="chrono-year-${year}">
      <div class="chrono-year-head"><span class="chrono-year-num">${year}</span>
        <span class="muted">${year > CHRONO_END_YEAR ? 'póstumo · ' : ''}${yearList.length} ${yearList.length === 1 ? 'faixa' : 'faixas'} · ${yearList.filter(hasSource).length} na coleção</span></div>
      ${trackRows(yearList, false, { groupBubbles: false, chrono: true, startIndex })}
    </section>`).join('')}
  </div>`);
  setChronoViewActive(true);
  startChronoSpectrum();
  bindChronoLyrics();
  /* letra e cor do spectrum seguem a faixa tocando; sem nada
     tocando, a faixa do ponto de retomada, na posição guardada */
  const playingTrack = currentId && audio.src ? byId(currentId) : null;
  if (playingTrack) syncChronoLyrics(playingTrack, audio.currentTime || 0);
  else if (target) syncChronoLyrics(target, position);
  if (heroTrack) ensureStageWiki(heroTrack);
  if (target) {
    const row = document.querySelector(`tr[data-track="${CSS.escape(target.id)}"]`);
    if (row) row.classList.add('chrono-resume');
  }
  hydrateCovers();
  if (opts.scrollToTarget && target) chronoScrollTo(target.id);
  else if (!opts.refresh) document.querySelector('main').scrollTo(0, 0);
}
/* capas de cada ano p/ a intro: álbuns, edições, coletâneas,
   singles, King of Pop, participações e a capa do álbum de cada
   faixa daquele ano. Só entra capa que existe de verdade — foto
   upada pela pessoa primeiro; foto do projeto só se carregar
   (sem arquivo no repositório, ela é descartada no preload).
   O carregamento é ao vivo: a intro começa na hora e as capas
   vão entrando conforme chegam. */
function chronoCoverItems(targetYear) {
  const items = new Map();
  const add = (year, name, cat, priority) => {
    if (!name || !year || year < targetYear || year > CHRONO_END_YEAR) return;
    const key = `${year}|${cat}|${name}`;
    if (!items.has(key)) items.set(key, { year, name, cat, priority });
  };
  for (const a of albums) {
    if (a.name === 'MJ11') continue; /* fora do escopo oficial */
    add(+a.year || null, a.name, 'album', 0);
  }
  for (const a of EARLY_ALBUMS) add(a.year, a.name, a.coverCat, 0);
  for (const [base, editions] of Object.entries(EDITIONS))
    for (const v of editions) {
      if (v === base || isExtrasName(v)) continue;
      add(EDITION_YEARS[v] || (albums.find(a => a.name === base) || {}).year || null, v, 'edition', 1);
    }
  add(EDITION_YEARS['Michael (2022)'], 'Michael', 'album', 1);
  for (const c of compilations) add(+c.year || null, c.name, 'compilation', 2);
  for (const t of singles) add(t.singleYear, t.title, 'single', 3);
  for (const t of promos) add(t.singleYear, t.title, 'promo', 3);
  for (const v of KOP) add(2008, v.name, 'kingofpop', 4);
  for (const t of guests) add(chronoYear(t), t.title, 'guest', 5);
  for (const t of chronoTracks()) {
    const [name, cat] = chronoOriginCover(t);
    add(chronoYear(t), name, cat, 6);
  }
  return [...items.values()]
    .filter(item => hasDisplayCover(coverKey(item.cat, item.name)))
    .sort((a, b) => (hasDisplayCover(coverKey(b.cat, b.name)) - hasDisplayCover(coverKey(a.cat, a.name)))
      || a.priority - b.priority || a.year - b.year || a.name.localeCompare(b.name));
}
function chronoCoverPool(targetYear) {
  const byYear = new Map();
  const items = chronoCoverItems(targetYear);
  let next = 0, stopped = false;
  const loadOne = async item => {
    const url = await coverURL(coverKey(item.cat, item.name)).catch(() => null);
    if (!url || stopped) return;
    const ok = await new Promise(res => {
      const img = new Image();
      const timer = setTimeout(() => res(false), 2500);
      img.onload = () => { clearTimeout(timer); res(true); };
      img.onerror = () => { clearTimeout(timer); res(false); };
      img.src = url;
    });
    if (!ok || stopped) return;
    if (!byYear.has(item.year)) byYear.set(item.year, []);
    const pool = byYear.get(item.year);
    if (!pool.some(x => x.url === url)) pool.push({ ...item, url });
  };
  const workers = Array.from({ length: 20 }, async () => {
    while (!stopped && next < items.length) await loadOne(items[next++]);
  });
  return { byYear, done: Promise.all(workers), stop: () => { stopped = true; } };
}
const chronoYearLabel = year => {
  const album = albums.find(a => +a.year === year);
  if (album) return album.name;
  const era = Object.keys(CHRONO_ERA_YEAR).find(name => name !== 'MJ11' && CHRONO_ERA_YEAR[name] === year);
  return era || String(year);
};
/* intro estilo Marvel: os anos descem de 2009 até o ano da faixa
   onde ele parou (ou da primeira faixa), com as capas de cada
   ano passando em painéis atrás do número gigante. Pular (ou
   clicar) vai direto ao fim e retoma; Esc fecha sem tocar. */
function chronoIntro(point, onDone) {
  const token = ++chronoIntroToken;
  document.querySelector('#chrono-intro')?.remove();
  const targetYear = Math.min(CHRONO_END_YEAR, chronoYear(point.target));
  const pool = chronoCoverPool(targetYear);
  const tileCount = 24;
  const overlay = document.createElement('div');
  overlay.id = 'chrono-intro';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', `Ordem cronológica: de ${CHRONO_END_YEAR} até ${targetYear}`);
  overlay.innerHTML = `
    <div class="chrono-intro-grid" aria-hidden="true">${Array.from({ length: tileCount }, (_, i) =>
      `<div class="chrono-intro-tile" style="animation-delay:${(i % 8) * 90}ms"><span>${esc(chronoYearLabel(CHRONO_END_YEAR))}</span><img alt="" hidden></div>`).join('')}</div>
    <div class="chrono-intro-shade" aria-hidden="true"></div>
    <div class="chrono-intro-center">
      <div class="chrono-intro-kicker">Ordem cronológica</div>
      <div class="chrono-intro-year">${CHRONO_END_YEAR}</div>
      <div class="chrono-intro-track">Você parou em <strong>${qual(point.target.title)}</strong></div>
    </div>
    <button class="chrono-intro-skip" type="button">Pular</button>`;
  document.body.appendChild(overlay);
  const yearEl = overlay.querySelector('.chrono-intro-year');
  const centerEl = overlay.querySelector('.chrono-intro-center');
  const tiles = [...overlay.querySelectorAll('.chrono-intro-tile')];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const span = CHRONO_END_YEAR - targetYear;
  /* teto de 4,2s: a intro não pode passar da janela do clique,
     senão o navegador bloqueia o play automático no fim dela */
  const duration = reduced ? 450 : Math.min(4200, Math.max(2200, 1300 + span * 75));
  let shownYear = CHRONO_END_YEAR, cycle = 0, lastCycleAt = 0, finished = false;
  const paintTiles = year => {
    const covers = pool.byYear.get(year) || [];
    tiles.forEach((tile, i) => {
      const img = tile.querySelector('img');
      const label = tile.querySelector('span');
      if (covers.length) {
        const cover = covers[(cycle * 5 + i * 3) % covers.length];
        if (img.dataset.src !== cover.url) { img.src = cover.url; img.dataset.src = cover.url; }
        img.hidden = false; label.hidden = true;
        tile.classList.add('has-cover');
      } else {
        img.hidden = true; label.hidden = false;
        label.textContent = chronoYearLabel(year);
        tile.classList.remove('has-cover');
      }
    });
  };
  paintTiles(shownYear);
  const finish = (play = true) => {
    if (finished || token !== chronoIntroToken) return;
    finished = true;
    pool.stop();
    document.removeEventListener('keydown', onKey, true);
    overlay.classList.add('leaving');
    setTimeout(() => overlay.remove(), reduced ? 30 : 300);
    onDone(play);
  };
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish(true); }
  };
  document.addEventListener('keydown', onKey, true);
  overlay.addEventListener('click', () => finish(true));
  overlay.querySelector('.chrono-intro-skip').focus({ preventScroll: true });
  const startedAt = performance.now();
  const frame = now => {
    if (finished || token !== chronoIntroToken) return;
    const progress = Math.min(1, (now - startedAt) / duration);
    const travel = Math.min(1, progress / 0.86);
    const eased = 1 - Math.pow(1 - travel, 2.1);
    const year = Math.round(CHRONO_END_YEAR - eased * span);
    if (year !== shownYear) {
      shownYear = year;
      yearEl.textContent = String(year);
      yearEl.classList.remove('tick'); void yearEl.offsetWidth; yearEl.classList.add('tick');
      cycle += 1; paintTiles(year); lastCycleAt = now;
    } else if (!reduced && now - lastCycleAt > 110) {
      cycle += 1; paintTiles(year); lastCycleAt = now;
    }
    if (progress >= 0.86) centerEl.classList.add('landed');
    if (progress >= 1) { finish(true); return; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
function openChrono() {
  if (document.querySelector('#chrono-intro')) return;
  $('#search').value = '';
  const point = chronoPoint();
  chronoDetail();
  chronoIntro(point, play => {
    if (!chronoViewActive) return;
    if (point.target) chronoScrollTo(point.target.id, true);
    if (play && point.start) startChronoPlayback(point.start, point.position);
  });
}

/* ---------- player ----------
   Dois elementos de áudio: o ativo (`audio`) e um reserva. Com
   fade in/crossfade, a próxima faixa entra no reserva e os dois
   trocam de papel, para a atual poder sair baixando o volume
   enquanto a próxima entra subindo. Sem transição (padrão), tudo
   toca no elemento ativo, como era. */
let audio = $('#audio');
const reserveAudio = document.createElement('audio');
reserveAudio.preload = 'auto'; reserveAudio.hidden = true;
document.body.appendChild(reserveAudio);
let inactiveAudio = reserveAudio; /* o elemento que não está tocando agora */
let queue = [], qi = -1, currentList = tracks, shuffleOn = false, repeatOn = 0, currentId = null;
/* histórico real do que tocou (correção de Luigy em 30/12/2026):
   no aleatório, "anterior" volta para a faixa que tocou antes de
   verdade — não para a anterior da fila — e "próxima" refaz o
   caminho de volta antes de sortear outra. Cada entrada guarda a
   fila da época, para voltar também ao contexto dela. */
let playHistory = [], playHistoryPos = -1;
function recordPlayHistory(t) {
  const entry = { id: t.id, queue, qi, queueRespectBubbles, chronoQueueActive };
  const cur = playHistory[playHistoryPos];
  if (cur && cur.id === t.id) { playHistory[playHistoryPos] = entry; return; }
  playHistory = playHistory.slice(0, playHistoryPos + 1);
  playHistory.push(entry);
  if (playHistory.length > 200)
    playHistory.splice(0, playHistory.length - 200);
  playHistoryPos = playHistory.length - 1;
}
function navigatePlayHistory(dir) {
  while (playHistoryPos + dir >= 0
    && playHistoryPos + dir < playHistory.length) {
    playHistoryPos += dir;
    const entry = playHistory[playHistoryPos];
    const t = byId(entry.id);
    if (!t || !hasSource(t)) continue; /* arquivo sumiu: pula */
    queue = entry.queue;
    qi = entry.qi;
    queueRespectBubbles = entry.queueRespectBubbles;
    chronoQueueActive = entry.chronoQueueActive;
    if (!queue[qi] || queue[qi].id !== t.id) {
      qi = queue.findIndex(x => x.id === t.id);
      if (qi < 0) { queue = [t, ...queue]; qi = 0; }
    }
    transitionToTrack(t, { manual: true, historyNav: dir });
    return true;
  }
  return false;
}
let queueRespectBubbles = true; /* fila de álbum/extras pula bolha desligada; playlist não */
let baseVolume = Math.min(1, Math.max(0, (parseInt($('#volume').value, 10) || 90) / 100));
const fadeTimers = new Map();
let loadToken = 0, transitionToken = 0, transitionPending = false;
let scheduledTransitionFor = null, fadeOutStartedFor = null;
const currentGain = el => {
  const g = parseFloat(el.dataset.gain || '1');
  return isFinite(g) ? Math.min(1, Math.max(0, g)) : 1;
};
function setGain(el, gain) {
  const g = Math.min(1, Math.max(0, gain));
  el.dataset.gain = String(g);
  el.volume = Math.min(1, Math.max(0, baseVolume * g));
}
function cancelFade(el) {
  if (fadeTimers.has(el)) { clearInterval(fadeTimers.get(el)); fadeTimers.delete(el); }
}
/* rampa de volume (ganho 0–1 sobre o volume da pessoa).
   shape 'cross-in'/'cross-out' usa curva senoidal complementar,
   para o cruzamento não dar barriga nem pico de volume. */
function fadeGain(el, from, to, seconds, onDone = null, shape = 'linear') {
  cancelFade(el);
  if (!seconds || seconds <= 0.05) { setGain(el, to); if (onDone) onDone(); return; }
  const start = performance.now();
  const timer = setInterval(() => {
    const p = Math.min(1, (performance.now() - start) / (seconds * 1000));
    const gain = shape === 'cross-in' ? Math.sin(p * Math.PI / 2)
      : shape === 'cross-out' ? Math.cos(p * Math.PI / 2)
      : from + (to - from) * p;
    setGain(el, gain);
    if (p >= 1) { cancelFade(el); setGain(el, to); if (onDone) onDone(); }
  }, 40);
  fadeTimers.set(el, timer);
}
function resetTransitionFades() {
  cancelFade(audio); cancelFade(inactiveAudio);
  setGain(audio, 1); setGain(inactiveAudio, 0);
  if (!inactiveAudio.paused) inactiveAudio.pause();
  scheduledTransitionFor = null; fadeOutStartedFor = null;
}
setGain(audio, 1); setGain(inactiveAudio, 0);

async function playTrack(t, list, opts = {}) {
  if (!t) return;
  cancelShuffleRoulette(); /* escolha manual vence a roleta em andamento */
  if (!hasSource(t)) { openSettings(t.title); return; }
  /* tocar fora da jornada não apaga o ponto dela, só sai da fila
     cronológica; tocar dentro dela marca o novo ponto */
  chronoQueueActive = Boolean(opts.chrono);
  queueRespectBubbles = !opts.preserveOrder && bubbleGroups;
  queue = bubbleQueueList(list || currentList, !opts.preserveOrder).filter(hasSource);
  /* faixa de família agrupada: garante as outras da família
     logo em seguida na fila, mesmo se a lista atual não
     trouxer todos (ex.: tocando pelo i, recentes ou estatísticas) */
  const group = bubbleGroupFor(t);
  if (group && !opts.preserveOrder) {
    const playableGroup = group.filter(hasSource);
    const groupIds = new Set(playableGroup.map(x => x.id));
    const without = queue.filter(x => !groupIds.has(x.id));
    const pos = queue.findIndex(x => x.id === t.id);
    let insertAt = 0;
    if (pos >= 0) {
      const beforeIds = new Set(queue.slice(0, pos).filter(x => !groupIds.has(x.id)).map(x => x.id));
      insertAt = without.findIndex(x => !beforeIds.has(x.id));
      if (insertAt < 0) insertAt = without.length;
    }
    queue = [...without.slice(0, insertAt), ...playableGroup, ...without.slice(insertAt)];
  }
  if (!queue.some(x => x.id === t.id)) queue = [t, ...queue];
  qi = queue.findIndex(x => x.id === t.id);
  if (opts.chrono) saveChronoResume(t.id, opts.startAt || 0);
  await transitionToTrack(t, {
    manual: true, startAt: opts.startAt || 0, noTransition: Boolean(opts.noTransition),
  });
}
const queueTrackPlayable = t => !queueRespectBubbles || bubbleEnabled(t);
function nextQueueIndex(d = 1) {
  if (!queue.length) return -1;
  if (d > 0 && shuffleOn) {
    /* grupo de bolhas toca em seguida mesmo no aleatório,
       pulando as bolhas desligadas do grupo */
    const cur = queue[qi];
    if (cur && (bubbleKind(cur) || versionFamily(cur, tracks).length)) {
      for (let n = 1; n < queue.length; n++) {
        const idx = (qi + n) % queue.length, nxt = queue[idx];
        if (!sameBubbleFamily(cur, nxt)) break;
        if (queueTrackPlayable(nxt)) return idx;
      }
    }
    const candidates = queue.map((t, i) => i)
      .filter(i => i !== qi && queueTrackPlayable(queue[i]));
    if (!candidates.length) return qi >= 0 ? qi : 0;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  /* sequencial (e anterior): avança pulando bolha desligada;
     se só a atual estiver ligada, volta para ela */
  const dir = d < 0 ? -1 : 1;
  for (let n = 1; n <= queue.length; n++) {
    const idx = ((qi + dir * n) % queue.length + queue.length) % queue.length;
    if (queueTrackPlayable(queue[idx])) return idx;
  }
  return qi;
}
function step(d, opts = {}) {
  cancelShuffleRoulette(); /* próxima/anterior (ou fim da faixa) vence a roleta */
  if (!queue.length) return;
  /* aleatório: anterior/próxima seguem o histórico real do que
     tocou; só sorteia de novo quando o caminho de volta acaba */
  if (shuffleOn && d < 0 && playHistoryPos > 0
    && navigatePlayHistory(-1)) return;
  if (shuffleOn && d > 0 && playHistoryPos < playHistory.length - 1
    && navigatePlayHistory(1)) return;
  const idx = nextQueueIndex(d);
  if (idx < 0) return;
  qi = idx;
  transitionToTrack(queue[qi], { manual: !opts.auto, auto: Boolean(opts.auto) });
}
async function transitionToTrack(t, opts = {}) {
  const token = ++transitionToken;
  transitionPending = true;
  const playing = Boolean(audio.src && currentId && currentId !== t.id && !audio.paused);
  /* retomada cronológica entra direto no ponto guardado, sem fade */
  if (opts.noTransition) { await load(t, { ...opts, token }); return; }
  /* fade out manual: a atual baixa o volume e só então a próxima
     entra (no automático, a rampa acontece no fim da faixa) */
  if (transitionMode === 'fade-out' && playing && opts.manual) {
    fadeGain(audio, currentGain(audio), 0, Math.min(transitionSeconds, 2.5), async () => {
      if (token !== transitionToken) return;
      await load(t, { ...opts, token });
    });
    return;
  }
  await load(t, { ...opts, token, transition: playing || Boolean(opts.auto) });
}
function updatePlayingRows() {
  document.querySelectorAll('tr[data-track]').forEach(r => {
    const ids = (r.dataset.trackIds || r.dataset.track || '').split(',');
    const playing = ids.includes(currentId);
    r.classList.toggle('playing', playing);
    const n = r.querySelector('.n');
    if (n) n.innerHTML = playing
      ? '<span class="row-eq"><i></i><i></i><i></i></span>'
      : esc(r.dataset.rowNum || '');
  });
  document.querySelectorAll('[data-bubble-track]').forEach(b =>
    b.classList.toggle('on', b.dataset.bubbleTrack === currentId));
  if (chronoViewActive && chronoQueueActive && currentId) {
    document.querySelectorAll('tr.chrono-resume').forEach(r =>
      r.classList.toggle('chrono-resume', r.dataset.track === currentId));
    const row = document.querySelector(`tr[data-track="${CSS.escape(currentId)}"]`);
    if (row) row.classList.add('chrono-resume');
  }
}
async function load(t, opts = {}) {
  const token = opts.token ?? ++transitionToken;
  const myLoad = ++loadToken;
  let blob = null;
  if (uploads.has(t.id)) blob = await idb('get', 'audio:' + t.id).catch(() => null);
  if (token !== transitionToken || myLoad !== loadToken) return;
  const oldAudio = audio;
  const prevTrackId = currentId;
  const oldPlaying = Boolean(oldAudio.src && currentId && currentId !== t.id && !oldAudio.paused);
  const useStandby = Boolean(blob && currentId !== t.id && !opts.noTransition
    && (transitionMode === 'crossfade' || transitionMode === 'fade-in'));
  const target = useStandby ? inactiveAudio : oldAudio;
  /* estatísticas: no crossfade, o restinho da faixa atual ainda
     toca durante o cruzamento — conta esses segundos antes de fechar */
  if (transitionMode === 'crossfade' && oldPlaying && isFinite(oldAudio.duration)) {
    const remaining = Math.max(0, oldAudio.duration - oldAudio.currentTime);
    if (remaining > 0 && statsPendingId === currentId) {
      statsPendingSec += Math.min(remaining, opts.fadeSeconds || transitionSeconds);
    }
  }
  flushStatsSeconds(); statsLoadToken += 1; statsLastTime = null;
  scheduledTransitionFor = null; fadeOutStartedFor = null;
  cancelFade(target);
  if (target !== oldAudio && !target.paused) target.pause();
  if (target.dataset.objectUrl) { URL.revokeObjectURL(target.dataset.objectUrl); delete target.dataset.objectUrl; }
  let objectURL = null;
  if (blob) {
    objectURL = URL.createObjectURL(blob);
    target.dataset.objectUrl = objectURL;
    target.src = objectURL;
  } else {
    target.removeAttribute('src');
  }
  target.dataset.trackId = t.id;
  currentId = t.id; audio = target;
  if (!opts.historyNav) recordPlayHistory(t);
  else if (playHistory[playHistoryPos]
    && playHistory[playHistoryPos].id === t.id)
    playHistory[playHistoryPos] = {
      id: t.id, queue, qi, queueRespectBubbles, chronoQueueActive,
    };
  /* fila cronológica: cada faixa que entra vira o ponto de
     retomada (avanço automático incluso), na posição pedida */
  if (chronoQueueActive) { saveChronoResume(t.id, opts.startAt || 0); updateChronoResumeBox(t, opts.startAt || 0); }
  else if (expandedPlayerOpen || expandedPlayerClosing) updateChronoResumeBox(t, opts.startAt || 0);
  else if (chronoViewActive) { updateChronoHeroYear(t); animateChronoHeroTrackChange(); syncChronoLyrics(t, opts.startAt || 0); }
  if (opts.startAt > 0) {
    const seekStart = () => {
      try {
        if (isFinite(target.duration) && target.duration > 0)
          target.currentTime = Math.min(opts.startAt, Math.max(0, target.duration - 0.25));
      } catch {}
    };
    if (target.readyState >= 1) seekStart();
    else target.addEventListener('loadedmetadata', seekStart, { once: true });
  }
  if (target !== oldAudio) inactiveAudio = oldAudio;
  $('#player').classList.remove('empty'); stopPreview();
  if (prevTrackId && prevTrackId !== t.id) animatePlayerTrackChange();
  $('#now-title').textContent = t.title;
  updateFavoriteButton(); updateAddPlaylistButton();
  $('#now-album').textContent = objectURL ? (split(t.album)[0] || t.era || '')
    : 'Arquivo não encontrado neste navegador — upe de novo na engrenagem.';
  const nc = $('#now-cover'); nc.outerHTML = trackCoverHTML(t, 'small').replace('class="cover', 'id="now-cover" class="cover');
  hydrateCovers($('.player'));
  const fadeSeconds = opts.fadeSeconds
    || (opts.auto ? transitionSeconds : Math.min(transitionSeconds, 4));
  if (objectURL) {
    if (transitionMode === 'crossfade' && oldPlaying && target !== oldAudio) {
      setGain(target, 0);
      target.play().catch(() => {});
      fadeGain(target, 0, 1, fadeSeconds, null, 'cross-in');
      fadeGain(oldAudio, currentGain(oldAudio), 0, fadeSeconds, () => {
        oldAudio.pause(); setGain(oldAudio, 0);
      }, 'cross-out');
    } else if ((transitionMode === 'fade-in' || transitionMode === 'crossfade') && target !== oldAudio) {
      cancelFade(oldAudio); oldAudio.pause(); setGain(oldAudio, 0);
      setGain(target, 0);
      target.play().catch(() => {});
      fadeGain(target, 0, 1, fadeSeconds);
    } else {
      if (target === oldAudio) cancelFade(oldAudio);
      if (inactiveAudio !== target) { cancelFade(inactiveAudio); inactiveAudio.pause(); setGain(inactiveAudio, 0); }
      setGain(target, 1);
      target.play().catch(() => {});
    }
  } else {
    cancelFade(oldAudio); cancelFade(inactiveAudio);
    setGain(target, 1);
  }
  if (token === transitionToken) transitionPending = false;
  updatePlayingRows();
  updateBgSync();
  /* spectrum da interface: a cor acompanha a capa da faixa nova
     mesmo fora da cronológica/tela cheia */
  if (interfaceSpectrumOn) updateChronoSpectrumColor(t);
  if (objectURL) {
    const recents = JSON.parse(localStorage.getItem('soh-recents') || '[]').filter(id => id !== t.id);
    recents.unshift(t.id); save('soh-recents', recents.slice(0, 50)); renderRecents();
  }
}
const fmt = s => isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00';
function attachAudio(el) {
  el.addEventListener('loadedmetadata', () => {
    const id = el.dataset.trackId;
    if (id && isFinite(el.duration) && el.duration > 0) {
      durations[id] = Math.round(el.duration); save('soh-durations', durations);
      document.querySelectorAll('.t-dur[data-duration-ids]').forEach(cell => {
        const ids = cell.dataset.durationIds.split(',');
        if (ids.includes(id) && ids.every(x => durations[x])) {
          cell.textContent = fmt(ids.reduce((n, x) => n + durations[x], 0));
        }
      });
      /* duração real conhecida: se a letra não veio sem ela,
         tenta de novo com o casamento exato */
      if (el === audio && stageViewActive() && currentId === id) {
        const track = byId(id);
        if (track) syncChronoLyrics(track, audio.currentTime || 0);
      }
    }
  });
  el.addEventListener('timeupdate', () => {
    if (el !== audio) return;
    if (!audio.paused && currentId && statsLastTime !== null) {
      const delta = audio.currentTime - statsLastTime;
      if (delta > 0 && delta <= 1.5) { statsPendingId = currentId; statsPendingSec += delta; if (statsPendingSec >= 5) flushStatsSeconds(); }
    }
    statsLastTime = audio.currentTime;
    /* ponto cronológico acompanha a posição, gravado a cada ~2s */
    if (chronoQueueActive && currentId && Date.now() - chronoLastSaveAt > 2000)
      saveChronoResume(currentId, audio.currentTime);
    updateChronoLyricsPosition();
    $('#cur').textContent = fmt(audio.currentTime); $('#dur').textContent = fmt(audio.duration);
    if (audio.duration) { const v = audio.currentTime / audio.duration * 100; $('#seek').value = v; $('#seek').style.background = `linear-gradient(90deg,#fff ${v}%,#3a3a4a ${v}%)`; }
    /* transição automática no fim da faixa: crossfade começa a
       próxima antes de a atual acabar; fade out baixa o volume da
       atual até o fim (a próxima entra no 'ended'). A duração é
       limitada a 45% da faixa, para snippet curto não virar só fade. */
    if (!audio.paused && transitionMode !== 'none' && repeatOn !== 2 && queue.length > 1
      && isFinite(audio.duration) && audio.duration > 0) {
      const remaining = audio.duration - audio.currentTime;
      const effective = Math.min(transitionSeconds, audio.duration * 0.45);
      if (remaining <= effective && remaining > 0.25) {
        if (transitionMode === 'crossfade' && scheduledTransitionFor !== statsLoadToken
          && !(chronoQueueActive && repeatOn === 0 && qi >= queue.length - 1)) {
          scheduledTransitionFor = statsLoadToken;
          const idx = nextQueueIndex(1);
          if (idx >= 0) { qi = idx; transitionToTrack(queue[qi], { auto: true, fadeSeconds: remaining }); }
        } else if (transitionMode === 'fade-out' && fadeOutStartedFor !== statsLoadToken) {
          fadeOutStartedFor = statsLoadToken;
          fadeGain(audio, currentGain(audio), 0, remaining);
        }
      }
    }
  });
  el.addEventListener('error', () => {
    if (el !== audio || !currentId || !audio.src) return;
    $('#now-album').textContent = 'Não consegui tocar este arquivo neste navegador.';
  });
  el.addEventListener('seeking', () => {
    if (el !== audio) return;
    statsLastTime = null;
    if (chronoQueueActive && currentId) saveChronoResume(currentId, audio.currentTime);
    updateChronoLyricsPosition(true);
    /* voltou para antes do trecho de fade out: cancela a rampa */
    if (fadeOutStartedFor !== null && isFinite(audio.duration) && audio.duration > 0) {
      const remaining = audio.duration - audio.currentTime;
      const effective = Math.min(transitionSeconds, audio.duration * 0.45);
      if (remaining > effective) { cancelFade(audio); setGain(audio, 1); fadeOutStartedFor = null; }
    }
  });
  el.addEventListener('play', () => {
    if (el !== audio) return;
    recordPlayStart(); statsLastTime = audio.currentTime;
    $('#play').innerHTML = ICON.pause; updatePlayingRows();
    updateChronoLyricsPosition(true);
  });
  el.addEventListener('pause', () => {
    if (el !== audio) return;
    flushStatsSeconds(); statsLastTime = null; $('#play').innerHTML = ICON.play;
    if (chronoQueueActive && currentId) saveChronoResume(currentId, audio.currentTime);
    updateChronoLyricsPosition(true);
  });
  el.addEventListener('ended', () => {
    if (el !== audio) return;
    flushStatsSeconds(); statsLastTime = null;
    if (transitionPending) return; /* a próxima já está a caminho */
    if (repeatOn === 2) {
      statsLoadToken += 1; cancelFade(audio); setGain(audio, 1);
      audio.currentTime = 0; audio.play().catch(() => {});
      if (chronoQueueActive && currentId) saveChronoResume(currentId, 0);
      updateChronoLyricsPosition(true);
    } else if (chronoQueueActive && repeatOn === 0 && qi >= queue.length - 1) {
      /* fim da jornada: para na última, sem voltar ao começo, e
         limpa o ponto — a próxima abertura começa do início */
      clearChronoResume(); chronoQueueActive = false;
    } else step(1, { auto: true });
  });
}
attachAudio(audio); attachAudio(reserveAudio);
$('#play').onclick = () => {
  cancelShuffleRoulette();
  if (!audio.src) { const pool = tracks.filter(t => hasSource(t) && (!bubbleGroups || bubbleEnabled(t))); if (pool.length) playTrack(pool[Math.floor(Math.random() * pool.length)], pool); else openSettings(); return; }
  if (audio.paused) {
    cancelFade(audio); cancelFade(inactiveAudio);
    inactiveAudio.pause(); setGain(inactiveAudio, 0); setGain(audio, 1);
    fadeOutStartedFor = null;
    audio.play().catch(() => {});
  } else {
    cancelFade(audio); cancelFade(inactiveAudio);
    audio.pause(); inactiveAudio.pause();
    setGain(audio, 1); setGain(inactiveAudio, 0);
    fadeOutStartedFor = null;
  }
};
$('#next').onclick = () => step(1); $('#prev').onclick = () => step(-1);
/* ---------- aleatório do player: roleta ----------
   Pedido de Luigy em 30/12/2026: o botão "não funcionava" — ele só
   ligava/desligava o modo aleatório, sem tocar nada na hora, e na
   barra vazia ele é o único botão visível. Agora clicar sorteia uma
   música de verdade: uma roleta passa por várias capas/títulos,
   desacelerando, até pousar na selecionada, que então toca. O modo
   aleatório fica ligado para as próximas (próxima/fim de faixa
   continuam sorteando na fila). Segurar o botão (ou Shift+clique)
   desliga o modo sem sortear. Clicar de novo durante a roleta pousa
   na hora; Esc cancela sem trocar a faixa; escolher outra faixa,
   próxima/anterior ou pausar também cancela a roleta pendente.
   A roleta é só visual: nenhuma faixa intermediária toca nem conta
   nas estatísticas — a atual segue tocando até a selecionada pousar. */
let shuffleRoulette = null; /* {timer, overlay, finish, cancel} enquanto gira */
function cancelShuffleRoulette() {
  if (shuffleRoulette) shuffleRoulette.cancel();
}
function shuffleCandidates() {
  /* contexto atual primeiro: a fila que está tocando (álbum,
     playlist, busca...), sem repetir a faixa atual e respeitando
     bolhas desligadas. Na jornada cronológica o aleatório sai dela
     (a ordem dela é fixa) e sorteia da coleção, sem apagar o ponto.
     Sem fila útil, sorteia da coleção inteira. */
  if (!chronoQueueActive && queue.length > 1) {
    const entries = queue.map((t, i) => ({ t, i }))
      .filter(({ t }) => t.id !== currentId && hasSource(t) && queueTrackPlayable(t));
    if (entries.length) return { entries, fromQueue: true };
  }
  /* da coleção inteira, só música: comentário/entrevista, intro e
     snippet não são sorteados (na fila de um álbum/extras, a lista
     é respeitada como está, com o que ela tiver) */
  let pool = tracks.filter(t => t.id !== currentId && hasSource(t)
    && (!bubbleGroups || bubbleEnabled(t))
    && t.type !== 'Entrevista/Comentário' && t.type !== 'Intro' && t.type !== 'Snippet');
  if (!pool.length) pool = tracks.filter(t => t.id !== currentId && hasSource(t)
    && (!bubbleGroups || bubbleEnabled(t)));
  if (pool.length) return { entries: pool.map(t => ({ t, i: -1 })), fromQueue: false, pool };
  /* só a atual na coleção: sorteia ela mesma e recomeça */
  const cur = currentId ? byId(currentId) : null;
  if (cur && hasSource(cur)) return { entries: [{ t: cur, i: qi }], fromQueue: queue.length > 0, pool: [cur] };
  return { entries: [], fromQueue: false, pool: [] };
}
function paintShuffleButton() {
  const btn = $('#shuffle');
  btn.classList.toggle('on', shuffleOn);
  btn.classList.toggle('rolling', Boolean(shuffleRoulette));
  btn.setAttribute('aria-pressed', String(shuffleOn));
  btn.title = shuffleRoulette
    ? 'Sorteando… clique para pousar agora, Esc para cancelar'
    : 'Aleatório: clique para sortear uma música (segure para desligar)';
}
function startShuffleRoulette() {
  if (shuffleRoulette) { shuffleRoulette.finish(); return; } /* clique pousa na hora */
  const { entries, fromQueue, pool } = shuffleCandidates();
  if (!entries.length) { openSettings(); return; }
  const chosen = entries[Math.floor(Math.random() * entries.length)];
  const land = () => {
    shuffleOn = true;
    if (fromQueue && chosen.i >= 0 && queue[chosen.i] && queue[chosen.i].id === chosen.t.id) {
      qi = chosen.i;
      transitionToTrack(chosen.t, { manual: true });
    } else {
      playTrack(chosen.t, pool && pool.length ? pool : tracks);
    }
    paintShuffleButton();
  };
  /* movimento reduzido: sorteia direto, sem roleta */
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { land(); return; }
  /* sequência que passa na tela: várias músicas do mesmo contexto,
     sem repetir em seguida e sem mostrar a selecionada antes da
     hora (quando há alternativa); a última é a selecionada */
  const passingPool = entries.filter(e => e.t.id !== chosen.t.id);
  const steps = [];
  let lastId = currentId;
  const stepCount = Math.min(17, Math.max(8, entries.length * 3));
  for (let n = 0; n < stepCount; n++) {
    const options = (passingPool.length ? passingPool : entries)
      .filter(e => e.t.id !== lastId);
    const pick = options.length
      ? options[Math.floor(Math.random() * options.length)]
      : entries[0];
    steps.push(pick.t); lastId = pick.t.id;
  }
  steps.push(chosen.t);
  /* intervalos crescentes: começa rápido e desacelera até pousar */
  const delays = [50, 55, 60, 65, 72, 80, 88, 98, 110, 125, 142, 162, 185, 212, 243, 278, 318];
  const overlay = document.createElement('div');
  overlay.id = 'shuffle-roulette';
  overlay.setAttribute('role', 'status');
  overlay.innerHTML = `<div class="shuffle-card">
      <div class="shuffle-label">Sorteando…</div>
      <div class="shuffle-cover-wrap"></div>
      <div class="shuffle-title"></div>
      <div class="shuffle-album muted"></div>
    </div>`;
  document.body.appendChild(overlay);
  const card = overlay.querySelector('.shuffle-card');
  const label = overlay.querySelector('.shuffle-label');
  const coverWrap = overlay.querySelector('.shuffle-cover-wrap');
  const titleEl = overlay.querySelector('.shuffle-title');
  const albumEl = overlay.querySelector('.shuffle-album');
  const wasOn = shuffleOn;
  let index = -1, done = false;
  const show = t => {
    const albumName = split(t.album)[0] || t.era || t.title;
    coverWrap.innerHTML = trackCoverHTML(t, 'shuffle-cover');
    hydrateCovers(coverWrap);
    titleEl.innerHTML = qual(t.title);
    albumEl.textContent = albumName;
    card.classList.remove('tick'); void card.offsetWidth; card.classList.add('tick');
  };
  const cleanup = () => {
    if (shuffleRoulette && shuffleRoulette.overlay === overlay) shuffleRoulette = null;
    document.removeEventListener('keydown', onKey, true);
    paintShuffleButton();
  };
  const finish = () => {
    if (done) return; done = true;
    clearTimeout(shuffleRoulette && shuffleRoulette.timer);
    show(chosen.t);
    label.textContent = 'Selecionada';
    overlay.classList.add('landed');
    overlay.setAttribute('aria-label', `Música selecionada: ${chosen.t.title}`);
    land();
    setTimeout(() => {
      overlay.classList.add('leaving');
      setTimeout(() => overlay.remove(), 220);
    }, 520);
    cleanup();
  };
  const cancel = () => {
    if (done) return; done = true;
    clearTimeout(shuffleRoulette && shuffleRoulette.timer);
    overlay.remove();
    shuffleOn = wasOn; /* cancelar não muda o modo que estava */
    cleanup();
  };
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel(); }
  };
  document.addEventListener('keydown', onKey, true);
  shuffleRoulette = { timer: null, overlay, finish, cancel };
  paintShuffleButton();
  const tick = () => {
    if (done) return;
    index += 1;
    if (index >= steps.length - 1) { finish(); return; }
    show(steps[index]);
    shuffleRoulette.timer = setTimeout(tick, delays[Math.min(index, delays.length - 1)]);
  };
  tick();
}
let shuffleHoldTimer = null, shuffleHoldFired = false;
const shuffleBtn = $('#shuffle');
shuffleBtn.addEventListener('pointerdown', e => {
  shuffleHoldFired = false;
  if (e.button !== undefined && e.button !== 0) return;
  clearTimeout(shuffleHoldTimer);
  shuffleHoldTimer = setTimeout(() => {
    if (shuffleOn && !shuffleRoulette) {
      shuffleHoldFired = true;
      shuffleOn = false;
      paintShuffleButton();
    }
  }, 650);
});
['pointerup', 'pointerleave', 'pointercancel'].forEach(ev =>
  shuffleBtn.addEventListener(ev, () => clearTimeout(shuffleHoldTimer)));
shuffleBtn.onclick = e => {
  if (shuffleHoldFired) { shuffleHoldFired = false; return; } /* segurar já desligou */
  if (e.shiftKey && shuffleOn && !shuffleRoulette) {
    shuffleOn = false; paintShuffleButton(); return;
  }
  startShuffleRoulette();
};
paintShuffleButton();
$('#repeat').onclick = e => { repeatOn = (repeatOn + 1) % 3; e.currentTarget.classList.toggle('on', repeatOn > 0); e.currentTarget.innerHTML = ICON.repeat + (repeatOn === 2 ? '<span class="repeat-one">1</span>' : ''); };
$('#favorite').onclick = () => toggleFavorite();
updateFavoriteButton();
$('#add-playlist').onclick = () => {
  const t = currentId ? byId(currentId) : null;
  if (!t) return;
  /* na tela cheia o modal entra dentro dela, como o das
     Configurações: fora, em fullscreen de verdade, o seletor
     nem apareceria atrás do palco */
  const overlay = document.querySelector('#expanded-player');
  const modal = $('#modal');
  if (overlay && modal.parentElement !== overlay) overlay.appendChild(modal);
  openPlaylistPicker([t.id], t.title);
  const closeBtn = modal.querySelector('[data-close]');
  if (closeBtn) closeBtn.focus({ preventScroll: true });
};
updateAddPlaylistButton();
$('#seek').oninput = e => { if (audio.duration) audio.currentTime = e.target.value / 100 * audio.duration; };
const saveChronoPointNow = () => {
  if (chronoQueueActive && currentId) saveChronoResume(currentId, audio.currentTime);
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { flushStatsSeconds(); saveChronoPointNow(); }
});
window.addEventListener('beforeunload', () => { flushStatsSeconds(); saveChronoPointNow(); });
$('#volume').oninput = e => {
  baseVolume = Math.min(1, Math.max(0, e.target.value / 100));
  e.target.style.background = `linear-gradient(90deg,#fff ${e.target.value}%,#3a3a4a ${e.target.value}%)`;
  if (!fadeTimers.has(audio)) setGain(audio, currentGain(audio));
  if (!fadeTimers.has(inactiveAudio)) setGain(inactiveAudio, currentGain(inactiveAudio));
};

/* ---------- barra expandida em tela cheia ----------
   Pedido de Luigy em 30/12/2026: ele gostou tanto da tela da
   cronológica que quer expandir a barra de reprodução para uma
   tela cheia praticamente igual à do topo dela — capa, audio
   spectrum na cor da capa atrás, caixa de informações e letra
   sincronizada à direita — sem os textos da jornada ("Ordem
   cronológica", "1969 → 2009 +", "Conheça a trajetória do Rei
   do Pop", "Você parou em"). Vale para qualquer faixa tocando,
   de qualquer lista. A própria barra (controles, progresso,
   volume) muda para dentro da tela expandida e volta ao lugar
   ao fechar, então nada é duplicado. Tenta o fullscreen do
   navegador; se ele recusar, a tela cobre a janela do mesmo
   jeito. Fecha no ×, no botão de recolher, no Esc ou saindo do
   fullscreen.
   Dentro da própria tela cheia ficam os botões das opções
   (pedido de Luigy em 30/12/2026): ocultar/mostrar a letra,
   ligar/desligar o spectrum e transformar a capa num vinil ou
   num CD rodando — a imagem do disco é a capa da música
   tocando, girando enquanto toca e parando na pausa. Vinil e
   CD são excludentes; clicar no que está ligado volta à capa
   quadrada. As escolhas ficam guardadas só neste navegador.
   Animações (pedido de Luigy em 30/12/2026): expandir e
   recolher deslizam/desvanecem com os pedaços do palco entrando
   em sequência; a letra desliza e colapsa liberando o espaço, o
   spectrum sobe/desce desvanecendo atrás do palco e a capa
   morfa para o disco (e de volta) com as superfícies do vinil e
   do CD se cruzando, sem salto no ângulo do giro. */
const EXPAND_ICON = svgIcon('<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M16 3h3a2 2 0 0 1 2 2v3"/><path d="M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>', 17);
const COLLAPSE_ICON = svgIcon('<path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/>', 17);
/* opções da tela cheia: letra e spectrum ligados por padrão,
   disco desligado (capa quadrada) até a pessoa escolher */
let expandedLyricsOn = localStorage.getItem('soh-expanded-lyrics') !== '0';
let expandedSpectrumOn = localStorage.getItem('soh-expanded-spectrum') !== '0';
let expandedDiscMode = ['vinyl', 'cd'].includes(localStorage.getItem('soh-expanded-disc'))
  ? localStorage.getItem('soh-expanded-disc') : 'off';
/* layouts da letra na tela cheia (pedido de Luigy em 30/12/2026):
   clássico à direita, karaokê centralizado grande e só a linha
   atual; o botão Layout alterna entre eles ali mesmo */
const EXPANDED_LYRICS_LAYOUTS = [
  { id: 'classico', label: 'Clássico' },
  { id: 'karaoke', label: 'Karaokê' },
  { id: 'atual', label: 'Linha atual' },
];
let expandedLyricsLayout = EXPANDED_LYRICS_LAYOUTS
  .some(l => l.id === localStorage.getItem('soh-expanded-lyrics-layout'))
  ? localStorage.getItem('soh-expanded-lyrics-layout') : 'classico';
const expandedLyricsLayoutLabel = () =>
  (EXPANDED_LYRICS_LAYOUTS.find(l => l.id === expandedLyricsLayout)
    || EXPANDED_LYRICS_LAYOUTS[0]).label;
/* ocultar capa, título ou informações na tela cheia (pedido de
   Luigy em 30/12/2026), cada um pelo seu botão ali mesmo */
let expandedCoverOn = localStorage.getItem('soh-expanded-cover') !== '0';
let expandedTitleOn = localStorage.getItem('soh-expanded-title') !== '0';
let expandedInfoOn = localStorage.getItem('soh-expanded-info') !== '0';
/* onde as informações ficam em relação à foto (pedido de Luigy
   em 30/12/2026): ao lado (padrão), embaixo pequena, em cima ou
   à esquerda da capa */
const EXPANDED_INFO_POSITIONS = ['side', 'below', 'above', 'left'];
/* janela transparente atrás das informações (pedido de Luigy
   em 30/12/2026): desligando, o texto fica direto sobre o
   spectrum, sem a caixa translúcida */
let expandedInfoWindowOn = localStorage.getItem('soh-expanded-info-window') !== '0';
let expandedInfoPos = EXPANDED_INFO_POSITIONS
  .includes(localStorage.getItem('soh-expanded-info-pos'))
  ? localStorage.getItem('soh-expanded-info-pos') : 'side';
let expandedSpectrumStopTimer = 0; /* spectrum desligando: desenha até sumir */
let expandedLyricsCenterTimer = 0; /* recentra a letra ao fim da abertura dela */
let expandedEnterTimer = 0;
let expandedTrackChangeTimer = 0;
let expandedCloseTimer = 0;
const EXPANDED_OPTION_ICONS = {
  lyrics: svgIcon('<path d="M4 6h16"/><path d="M4 11h16"/><path d="M4 16h10"/>', 15),
  layout: svgIcon('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16"/><path d="M17 9h1"/><path d="M17 13h1"/>', 15),
  cover: svgIcon('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.5-4.5L6 21"/>', 15),
  title: svgIcon('<path d="M5 6V4h14v2"/><path d="M12 4v16"/><path d="M9 20h6"/>', 15),
  info: svgIcon('<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>', 15),
  spectrum: svgIcon('<path d="M4 20v-6"/><path d="M9 20V8"/><path d="M14 20v-9"/><path d="M19 20V5"/>', 15),
  vinyl: svgIcon('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>', 15),
  cd: svgIcon('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>', 15),
};
/* para não poluir a interface (pedido de Luigy em 30/12/2026):
   no reprodutor fica só o atalho para as Configurações, e as
   opções dele moram na aba Reprodutor de lá */
const expandedSettingsButtonHTML = () => `
    <button type="button" class="expanded-settings-btn" data-expanded-settings
      title="Configurações do reprodutor" aria-label="Abrir as configurações do reprodutor">${svgIcon('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>', 18)}</button>`;
function openExpandedSettings() {
  const overlay = document.querySelector('#expanded-player');
  const modal = $('#modal');
  /* o modal entra dentro da tela cheia: fora dela, em fullscreen
     de verdade, ele nem apareceria; as opções valem na hora,
     atrás dele, sem recolher o reprodutor */
  if (overlay && modal.parentElement !== overlay) overlay.appendChild(modal);
  openSettings('', 'player-fullscreen');
  const closeBtn = modal.querySelector('[data-close]');
  if (closeBtn) closeBtn.focus({ preventScroll: true });
}
/* disco gira só enquanto a música toca; pausou, parou */
function syncExpandedDiscSpin() {
  const overlay = document.querySelector('#expanded-player');
  if (!overlay) return;
  const playing = [audio, reserveAudio].some(el => !el.paused && !el.ended && el.src);
  overlay.classList.toggle('disc-paused', !playing);
}
/* ângulo atual do giro do disco, para trocar vinil↔CD (velocidade
   diferente) ou voltar à capa quadrada sem o disco dar um salto */
function expandedDiscAngle(overlay) {
  const wrap = overlay && overlay.querySelector('.chrono-hero-cover');
  if (!wrap) return 0;
  const transform = getComputedStyle(wrap).transform || '';
  const parts = transform.match(/matrix(?:3d)?\(([^)]+)\)/);
  if (!parts) return 0;
  const values = parts[1].split(',').map(Number);
  const a = values[0], b = values[1];
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  const angle = Math.atan2(b, a) * 180 / Math.PI;
  return (angle + 360) % 360;
}
function applyExpandedOptions() {
  const overlay = document.querySelector('#expanded-player');
  if (!overlay) return;
  overlay.classList.toggle('hide-lyrics', !expandedLyricsOn);
  for (const { id } of EXPANDED_LYRICS_LAYOUTS)
    overlay.classList.toggle(`lyrics-layout-${id}`,
      expandedLyricsLayout === id);
  overlay.dataset.lyricsLayout = expandedLyricsLayout;
  overlay.classList.toggle('hide-cover', !expandedCoverOn);
  overlay.classList.toggle('hide-title', !expandedTitleOn);
  overlay.classList.toggle('hide-info', !expandedInfoOn);
  overlay.classList.toggle('info-window-off', !expandedInfoWindowOn);
  for (const pos of EXPANDED_INFO_POSITIONS)
    overlay.classList.toggle(`info-pos-${pos}`, expandedInfoPos === pos);
  overlay.classList.toggle('hide-spectrum', !expandedSpectrumOn);
  overlay.classList.toggle('disc-vinyl', expandedDiscMode === 'vinyl');
  overlay.classList.toggle('disc-cd', expandedDiscMode === 'cd');
  /* sem display:none/hidden: quem esconde é a transição no CSS
     (letra colapsando, spectrum desvanecendo); inert/aria-hidden
     tiram o painel escondido do teclado e do leitor de tela */
  const lyrics = overlay.querySelector('.chrono-lyrics');
  if (lyrics) {
    lyrics.hidden = false;
    const lyricsGone = !expandedLyricsOn
      || overlay.classList.contains('no-lyrics');
    lyrics.inert = lyricsGone;
    lyrics.setAttribute('aria-hidden', String(lyricsGone));
  }
  const canvas = overlay.querySelector('.chrono-spectrum');
  if (canvas) canvas.hidden = false;
  syncExpandedDiscSpin();
}
function toggleExpandedOption(option) {
  const overlay = document.querySelector('#expanded-player');
  /* a animação de entrada não pode segurar letra/spectrum/capa
     no estado dela enquanto a pessoa já está mexendo nas opções */
  if (overlay) overlay.classList.remove('entering');
  if (option === 'lyrics') {
    expandedLyricsOn = !expandedLyricsOn;
    localStorage.setItem('soh-expanded-lyrics', expandedLyricsOn ? '1' : '0');
    applyExpandedOptions();
    clearTimeout(expandedLyricsCenterTimer);
    /* reapareceu: centra de novo na linha do momento, já e ao
       fim da abertura do painel (no celular a altura muda junto) */
    if (expandedLyricsOn) {
      updateChronoLyricsPosition(true);
      expandedLyricsCenterTimer = setTimeout(() => {
        expandedLyricsCenterTimer = 0;
        if (expandedPlayerOpen && expandedLyricsOn)
          updateChronoLyricsPosition(true);
      }, 460);
    }
  } else if (option === 'lyrics-layout') {
    const index = EXPANDED_LYRICS_LAYOUTS
      .findIndex(l => l.id === expandedLyricsLayout);
    expandedLyricsLayout = EXPANDED_LYRICS_LAYOUTS[
      (index + 1) % EXPANDED_LYRICS_LAYOUTS.length].id;
    localStorage.setItem('soh-expanded-lyrics-layout', expandedLyricsLayout);
    /* trocar o layout com a letra escondida mostra a letra:
       senão a pessoa clica e não vê nada mudar */
    if (!expandedLyricsOn) {
      expandedLyricsOn = true;
      localStorage.setItem('soh-expanded-lyrics', '1');
    }
    applyExpandedOptions();
    updateChronoLyricsPosition(true);
    clearTimeout(expandedLyricsCenterTimer);
    expandedLyricsCenterTimer = setTimeout(() => {
      expandedLyricsCenterTimer = 0;
      if (expandedPlayerOpen && expandedLyricsOn)
        updateChronoLyricsPosition(true);
    }, 460);
  } else if (option === 'info-window') {
    expandedInfoWindowOn = !expandedInfoWindowOn;
    localStorage.setItem('soh-expanded-info-window', expandedInfoWindowOn ? '1' : '0');
    applyExpandedOptions();
  } else if (option === 'cover' || option === 'title' || option === 'info') {
    if (option === 'cover') {
      expandedCoverOn = !expandedCoverOn;
      localStorage.setItem('soh-expanded-cover', expandedCoverOn ? '1' : '0');
    } else if (option === 'title') {
      expandedTitleOn = !expandedTitleOn;
      localStorage.setItem('soh-expanded-title', expandedTitleOn ? '1' : '0');
    } else {
      expandedInfoOn = !expandedInfoOn;
      localStorage.setItem('soh-expanded-info', expandedInfoOn ? '1' : '0');
    }
    applyExpandedOptions();
  } else if (option === 'spectrum') {
    expandedSpectrumOn = !expandedSpectrumOn;
    localStorage.setItem('soh-expanded-spectrum', expandedSpectrumOn ? '1' : '0');
    applyExpandedOptions();
    clearTimeout(expandedSpectrumStopTimer);
    expandedSpectrumStopTimer = 0;
    if (expandedSpectrumOn) {
      if (expandedPlayerOpen) startChronoSpectrum();
    } else {
      /* segue desenhando enquanto desvanece; só para depois */
      expandedSpectrumStopTimer = setTimeout(() => {
        expandedSpectrumStopTimer = 0;
        if (expandedPlayerOpen && !expandedSpectrumOn)
          stopChronoSpectrum();
      }, 460);
    }
  } else if (option === 'vinyl' || option === 'cd') {
    const previousMode = expandedDiscMode;
    const angle = previousMode === 'off' ? 0 : expandedDiscAngle(overlay);
    expandedDiscMode = expandedDiscMode === option ? 'off' : option;
    localStorage.setItem('soh-expanded-disc', expandedDiscMode);
    applyExpandedOptions();
    if (!overlay) return;
    const wrap = overlay.querySelector('.chrono-hero-cover');
    const cover = overlay.querySelector('.chrono-hero-cover .cover');
    /* pulso curto da capa enquanto ela morfa de forma */
    if (cover) {
      cover.classList.remove('disc-changing');
      void cover.offsetWidth;
      cover.classList.add('disc-changing');
      cover.addEventListener('animationend',
        () => cover.classList.remove('disc-changing'), { once: true });
    }
    if (!wrap) return;
    if (previousMode !== 'off' && expandedDiscMode !== 'off') {
      /* vinil↔CD: reinicia o giro já no ângulo em que estava,
         com a velocidade nova, sem salto */
      const duration = expandedDiscMode === 'cd' ? 7 : 10;
      wrap.classList.add('disc-restart');
      wrap.style.animationDelay = `${-(angle / 360) * duration}s`;
      void wrap.offsetWidth;
      wrap.classList.remove('disc-restart');
    } else if (previousMode !== 'off' && expandedDiscMode === 'off'
      && wrap.animate) {
      /* disco → capa quadrada: gira de volta até alinhar,
         pelo caminho mais curto, enquanto os cantos voltam */
      wrap.style.animationDelay = '';
      const target = angle > 180 ? 360 : 0;
      wrap.animate([
        { transform: `rotate(${angle}deg)` },
        { transform: `rotate(${target}deg)` },
      ], { duration: 560, easing: 'cubic-bezier(.22,.61,.21,1)' });
    } else {
      wrap.style.animationDelay = '';
    }
  }
}
for (const el of [audio, reserveAudio]) {
  el.addEventListener('play', syncExpandedDiscSpin);
  el.addEventListener('pause', syncExpandedDiscSpin);
  el.addEventListener('ended', syncExpandedDiscSpin);
}
function paintExpandButton() {
  const btn = $('#expand-player');
  if (!btn) return;
  btn.innerHTML = expandedPlayerOpen ? COLLAPSE_ICON : EXPAND_ICON;
  btn.title = expandedPlayerOpen ? 'Recolher' : 'Expandir';
  btn.setAttribute('aria-label', expandedPlayerOpen
    ? 'Recolher a barra de reprodução' : 'Expandir a barra de reprodução');
  btn.setAttribute('aria-expanded', String(expandedPlayerOpen));
}
function requestExpandedFullscreen(overlay) {
  /* tela cheia de verdade quando o navegador deixa; sem ela, o
     overlay já cobre a janela inteira do mesmo jeito */
  try {
    const p = overlay.requestFullscreen && overlay.requestFullscreen();
    if (p && p.catch) p.catch(() => {});
  } catch {}
}
function openExpandedPlayer() {
  if (expandedPlayerOpen) return;
  /* clicou de novo no meio do recolhimento: cancela a saída e a
     tela volta deslizando, sem duplicar palco nem barra */
  if (expandedPlayerClosing) {
    const overlay = document.querySelector('#expanded-player');
    if (overlay) {
      clearTimeout(expandedCloseTimer);
      expandedCloseTimer = 0;
      expandedPlayerClosing = false;
      expandedPlayerOpen = true;
      overlay.classList.remove('leaving');
      paintExpandButton();
      overlay.querySelector('.expanded-close')
        .focus({ preventScroll: true });
      if (!document.fullscreenElement)
        requestExpandedFullscreen(overlay);
      return;
    }
    expandedPlayerClosing = false;
  }
  const track = currentId ? byId(currentId) : null;
  if (!track || !audio.src) return; /* nada tocando: não expande */
  expandedPlayerOpen = true;
  const [coverName, coverCat] = chronoOriginCover(track);
  const overlay = document.createElement('div');
  overlay.id = 'expanded-player';
  overlay.className = 'entering pre-enter';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', `Tocando agora: ${track.title}`);
  overlay.innerHTML = `
    <button class="expanded-close" type="button" aria-label="Fechar" title="Fechar">✕</button>
    ${expandedSettingsButtonHTML()}
    <section class="chrono-hero expanded-stage">
      <canvas class="chrono-spectrum" aria-hidden="true"></canvas>
      <div class="chrono-hero-cover">${coverHTML(coverName, '', coverCat)}</div>
      <div class="chrono-hero-text">
        <div class="chrono-resume-box" data-track-id="${esc(track.id)}">${expandedInfoHTML(track)}</div>
      </div>
      <aside class="chrono-lyrics" aria-label="Letra sincronizada">${chronoLyricsPanelHTML()}</aside>
    </section>`;
  overlay.style.setProperty('--expanded-tint',
    chronoSpecRgba(chronoSpecColorTarget, 1));
  document.body.appendChild(overlay);
  /* a barra de verdade entra na tela expandida, embaixo do palco */
  overlay.appendChild($('#player'));
  paintExpandButton();
  overlay.querySelector('.expanded-close').onclick = () => closeExpandedPlayer();
  overlay.querySelector('[data-expanded-settings]').onclick =
    () => openExpandedSettings();
  hydrateCovers(overlay);
  applyExpandedOptions();
  if (expandedSpectrumOn) startChronoSpectrum();
  bindChronoLyrics();
  syncChronoLyrics(track, audio.currentTime || 0);
  ensureStageWiki(track);
  overlay.querySelector('.expanded-close').focus({ preventScroll: true });
  /* nasce deslocado/transparente (.pre-enter) e no quadro
     seguinte desliza para o lugar; os pedaços do palco entram
     em sequência pelas animações de .entering */
  const revealExpanded = () => overlay.classList.remove('pre-enter');
  requestAnimationFrame(() => requestAnimationFrame(revealExpanded));
  setTimeout(revealExpanded, 90); /* rAF atrasado não prende a tela invisível */
  clearTimeout(expandedEnterTimer);
  expandedEnterTimer = setTimeout(() => {
    expandedEnterTimer = 0;
    overlay.classList.remove('entering');
  }, 760);
  requestExpandedFullscreen(overlay);
}
function closeExpandedPlayer() {
  if (!expandedPlayerOpen || expandedPlayerClosing) return;
  expandedPlayerOpen = false;
  expandedPlayerClosing = true;
  const wasFullscreen = expandedFullscreen;
  expandedFullscreen = false;
  const overlay = document.querySelector('#expanded-player');
  paintExpandButton();
  if (wasFullscreen && document.fullscreenElement)
    document.exitFullscreen().catch(() => {});
  if (!overlay) { finishCloseExpandedPlayer(); return; }
  /* recolhe deslizando/desvanecendo; barra, spectrum e letra só
     são desmontados/restaurados quando a animação acaba */
  clearTimeout(expandedEnterTimer);
  expandedEnterTimer = 0;
  overlay.classList.remove('entering', 'pre-enter');
  void overlay.offsetWidth;
  overlay.classList.add('leaving');
  clearTimeout(expandedCloseTimer);
  expandedCloseTimer = setTimeout(finishCloseExpandedPlayer, 400);
}
function finishCloseExpandedPlayer() {
  expandedCloseTimer = 0;
  expandedPlayerClosing = false;
  clearTimeout(expandedSpectrumStopTimer);
  expandedSpectrumStopTimer = 0;
  clearTimeout(expandedLyricsCenterTimer);
  expandedLyricsCenterTimer = 0;
  stopChronoSpectrum();
  chronoLyricsToken += 1; /* busca em andamento não pinta no painel que fechou */
  const overlay = document.querySelector('#expanded-player');
  /* modal das Configurações aberto dentro da tela cheia volta
     para o corpo da página antes de o palco sumir; se o Esc do
     fullscreen recolheu o reprodutor com ele aberto, as
     Configurações reabrem aqui fora, na aba Reprodutor */
  const modal = $('#modal');
  const reopenSettings = Boolean(overlay && modal
    && modal.parentElement === overlay && !modal.hidden
    && modal.querySelector('.settings-sheet'));
  if (modal && overlay && modal.parentElement === overlay) {
    if (reopenSettings) modal.hidden = true;
    document.body.appendChild(modal);
  }
  /* a barra volta ao lugar dela no corpo da página, antes das janelas */
  const player = $('#player');
  if (player) document.body.insertBefore(player, $('#modal'));
  if (overlay) overlay.remove();
  if (reopenSettings) openSettings('', 'player-fullscreen');
  paintExpandButton();
  if (chronoViewActive) {
    /* de volta à cronológica: spectrum e letra no painel dela,
       caixa no ponto da jornada (ou na faixa dela tocando) */
    startChronoSpectrum();
    bindChronoLyrics();
    const playing = currentId && audio.src ? byId(currentId) : null;
    if (chronoQueueActive && playing) {
      updateChronoResumeBox(playing, audio.currentTime || 0);
    } else {
      const point = chronoPoint();
      if (point.target) {
        const box = document.querySelector('.chrono-resume-box');
        if (box) box.innerHTML = chronoResumeBoxHTML(point.target, point.position);
        const cover = document.querySelector('.chrono-hero-cover');
        if (cover) {
          const [coverName, coverCat] = chronoOriginCover(point.target);
          cover.innerHTML = coverHTML(coverName, '', coverCat);
          hydrateCovers(cover);
        }
        syncChronoLyrics(playing || point.target,
          playing ? audio.currentTime || 0 : point.position);
      }
    }
  }
  const btn = $('#expand-player');
  if (btn) btn.focus({ preventScroll: true });
}
const toggleExpandedPlayer = () =>
  expandedPlayerOpen ? closeExpandedPlayer() : openExpandedPlayer();
/* sair do fullscreen (Esc do navegador) recolhe a barra junto */
document.addEventListener('fullscreenchange', () => {
  const overlay = document.querySelector('#expanded-player');
  if (overlay && document.fullscreenElement === overlay) {
    expandedFullscreen = true;
    /* entrou no fullscreen: o canvas mudou de tamanho junto,
       redesenha o spectrum já no tamanho novo */
    if (expandedSpectrumOn) startChronoSpectrum();
  } else if (expandedPlayerOpen && expandedFullscreen) {
    expandedFullscreen = false;
    closeExpandedPlayer();
  }
});
$('#expand-player').onclick = toggleExpandedPlayer;
/* clicar na capa/nome da barra também expande */
$('#player .now').addEventListener('click', () => {
  if (!expandedPlayerOpen) openExpandedPlayer();
});
paintExpandButton();

/* ---------- informações ---------- */
/* "Presente no álbum/coletânea" também é atalho, como produtores,
   compositores e outras versões: clicar leva direto à página daquele
   álbum, edição ou coletânea. Álbum de outro artista (participação)
   abre a página dele com as faixas da coleção que estão nele. */
const presenceCoverCat = (kind, name) => kind === 'compilation' ? 'compilation'
  : coverCatForName(name) || 'album';
const presenceCover = (kind, name) => {
  const cat = presenceCoverCat(kind, name);
  if (coverCatForName(name) || kind === 'compilation') return [name, cat];
  const t = tracks.find(x => split(x.album).includes(name));
  return t ? trackCoverOf(t) : [name, cat];
};
const presenceChips = (kind, names) => names.map(name => { const [cn, cc] = presenceCover(kind, name); return `
  <button class="person-chip presence-chip" data-presence="${kind}:${esc(name)}" title="Abrir ${kind === 'compilation' ? 'a coletânea' : 'o álbum'} ${esc(name)}" aria-label="Abrir ${kind === 'compilation' ? 'a coletânea' : 'o álbum'} ${esc(name)}">${coverHTML(cn, 'small', cc)}${esc(name)}</button>`; }).join(' ');
function openPresence(kind, name) {
  if (earlyAlbumByName(name)) {
    $('#modal').hidden = true;
    earlyAlbumDetail(name);
    return;
  }
  if (kind === 'compilation' || compilations.some(c => c.name === name)) {
    $('#modal').hidden = true;
    compDetail(name);
    return;
  }
  $('#modal').hidden = true;
  const base = baseAlbumOf(name);
  if ((EDITIONS[base] || []).includes(name)) albumDetail(base, name);
  else detail(name, 'Álbum', tracks.filter(t => split(t.album).includes(name)), 'album');
}
function info(t) {
  const modal = $('#modal');
  modal.innerHTML = `<div class="sheet"><button class="chip" data-close aria-label="Fechar" title="Fechar">✕</button>
    <h2>${qual(t.title)}</h2>
    <p class="muted">${esc(t.artist)}${t.type ? ' · ' + esc(t.type) : ''}${t.productionYear ? ' · produzido em ' + esc(t.productionYear) : ''}${t.releaseYear ? ' · lançado em ' + esc(t.releaseYear) : ''}</p>
    ${(() => { const names = [...new Set([...earlyAlbumNamesForTrack(t.id), ...split(t.album)])];
      return names.length ? `<h3>Presente no álbum</h3><p>${presenceChips('album', names)}</p>` : ''; })()}
    ${split(t.compilations).length ? `<h3>Presente na coletânea</h3><p>${presenceChips('compilation', split(t.compilations))}</p>` : ''}
    ${t.producers ? `<h3>Produção</h3><p>${split(t.producers).map(n => `<button class="person-chip" data-person="producer:${esc(n)}">${coverHTML(n, 'round small', 'producer')}${esc(n)}</button>`).join(' ')}</p>` : ''}
    ${t.composers ? `<h3>Composição</h3><p>${split(t.composers).map(n => `<button class="person-chip" data-person="composer:${esc(n)}">${coverHTML(n, 'round small', 'composer')}${esc(n)}</button>`).join(' ')}</p>` : ''}
    ${(() => { const base = t.title.replace(/\s*\([^)]*\)\s*$/, ''); const others = tracks.filter(x => x.id !== t.id && x.title.replace(/\s*\([^)]*\)\s*$/, '') === base); return others.length ? `<h3>Outras versões</h3><p>${others.map(x => `<button class="chip" data-otherversion="${x.id}">${qual(x.title)}</button>`).join(' ')}</p>` : ''; })()}
    ${wikiTrackSectionHTML(t)}
    <p>${hasSource(t) ? '<button class="btn" data-playinfo="' + t.id + '">' + ICON.playSmall + ' Tocar</button>' : 'Ainda não está na sua coleção — adicione na engrenagem de configurações.'}
    <button class="btn ghost" data-addtoplaylist="${t.id}">${ICON.plus} Adicionar à playlist</button></p></div>`;
  modal.hidden = false; hydrateCovers(modal); fillWikiTrackSection(t);
}

/* ---------- estatísticas ---------- */
let statsPeriod = 'all';
const fmtListen = sec => {
  sec = Math.round(sec || 0);
  if (sec < 60) return sec + 's';
  if (sec < 3600) return Math.floor(sec / 60) + ' min';
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60);
  if (h < 48) return h + ' h' + (m ? ' ' + m + ' min' : '');
  return Math.floor(h / 24) + ' d ' + (h % 24) + ' h';
};
const fmtPlays = n => n + (n === 1 ? ' vez' : ' vezes');
/* álbum de origem da faixa p/ estatística: edição e extras contam
   para o álbum-base (Thriller 25 e Thriller: Unreleased -> Thriller) */
function primaryAlbumLabel(t) {
  const first = split(t.album)[0] || t.era || 'Sem álbum';
  const base = baseAlbumOf(first);
  if ((EDITIONS[base] || []).includes(first)) return base;
  return first.replace(/: Unreleased$/, '').replace(/ \(\d{4}\)$/, '');
}
function statsAggregate(period) {
  flushStatsSeconds();
  const today = statsDayKey();
  let cutoff = null;
  if (period !== 'all') {
    const d = new Date(); d.setDate(d.getDate() - (Number(period) - 1));
    cutoff = statsDayKey(d);
  }
  const perTrack = new Map();
  for (const [day, entries] of Object.entries(statsData.days)) {
    if (day > today || (cutoff && day < cutoff)) continue;
    for (const [id, e] of Object.entries(entries)) {
      if (!byId(id)) continue;
      const cur = perTrack.get(id) || { plays: 0, seconds: 0 };
      cur.plays += e.p || 0; cur.seconds += e.s || 0;
      perTrack.set(id, cur);
    }
  }
  const group = labelOf => {
    const map = new Map();
    for (const [id, v] of perTrack) {
      const label = labelOf(byId(id));
      const cur = map.get(label) || { label, plays: 0, seconds: 0, tracks: 0 };
      cur.plays += v.plays; cur.seconds += v.seconds; cur.tracks += 1;
      map.set(label, cur);
    }
    return [...map.values()].sort((a, b) => b.plays - a.plays || b.seconds - a.seconds);
  };
  const trackList = [...perTrack.entries()]
    .map(([id, v]) => ({ track: byId(id), ...v }))
    .sort((a, b) => b.plays - a.plays || b.seconds - a.seconds);
  return {
    perTrack, trackList,
    albums: group(primaryAlbumLabel),
    eras: group(t => t.era || 'Sem era'),
    totalPlays: trackList.reduce((n, x) => n + x.plays, 0),
    totalSeconds: trackList.reduce((n, x) => n + x.seconds, 0),
  };
}
/* calendário das estatísticas: passar o mouse sobre um dia mostra
   quais músicas foram ouvidas nele (dados por dia já guardados) */
let statsCalCursor = null; /* {y, m} mês exibido; null = mês atual */
let statsCalDay = null; /* dia selecionado no painel, 'AAAA-MM-DD' */
const MONTHS_PT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const WEEKDAYS_PT = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira',
  'quinta-feira', 'sexta-feira', 'sábado'];
const calKey = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
function statsDayEntries(key) {
  return Object.entries(statsData.days[key] || {})
    .map(([id, e]) => ({ track: byId(id), plays: e.p || 0, seconds: e.s || 0 }))
    .filter(x => x.track && (x.plays > 0 || x.seconds > 0))
    .sort((a, b) => b.plays - a.plays || b.seconds - a.seconds);
}
function statsDayPanelHTML(key) {
  const [y, m, d] = key.split('-').map(Number);
  const entries = statsDayEntries(key);
  const plays = entries.reduce((n, x) => n + x.plays, 0);
  const seconds = entries.reduce((n, x) => n + x.seconds, 0);
  const weekday = WEEKDAYS_PT[new Date(y, m - 1, d).getDay()];
  return `<div class="cal-panel-head"><strong>${d} de ${MONTHS_PT[m - 1]} de ${y}</strong>
      <span class="muted">${weekday}${key === statsDayKey() ? ' · hoje' : ''}</span></div>
    ${entries.length ? `<p class="muted cal-panel-sum">${entries.length} ${entries.length === 1 ? 'música' : 'músicas'} · ${fmtPlays(plays)} · ${fmtListen(seconds)} ouvidos</p>
    <div class="cal-panel-list">${entries.map(x => `
      <button class="cal-track" data-statstrack="${x.track.id}" title="Tocar ${esc(x.track.title)}">
        ${trackCoverHTML(x.track, 'small')}
        <span class="stat-main"><strong>${qual(x.track.title)}</strong>
          <span class="muted">${esc(primaryAlbumLabel(x.track))}</span></span>
        <span class="stat-meta"><strong>${fmtPlays(x.plays)}</strong><span class="muted">${fmtListen(x.seconds)}</span></span>
      </button>`).join('')}</div>`
    : '<p class="muted">Nenhuma música ouvida neste dia.</p>'}`;
}
function statsCalendarHTML() {
  const now = new Date();
  if (!statsCalCursor) statsCalCursor = { y: now.getFullYear(), m: now.getMonth() };
  const { y, m } = statsCalCursor;
  const today = statsDayKey();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const offset = new Date(y, m, 1).getDay();
  const perDay = new Map();
  let maxSeconds = 0, lastWithData = null;
  for (let d = 1; d <= daysInMonth; d++) {
    const entries = statsDayEntries(calKey(y, m, d));
    if (!entries.length) continue;
    const seconds = entries.reduce((n, x) => n + x.seconds, 0);
    perDay.set(d, { plays: entries.reduce((n, x) => n + x.plays, 0), seconds, tracks: entries.length });
    maxSeconds = Math.max(maxSeconds, seconds);
    lastWithData = calKey(y, m, d);
  }
  if (!statsCalDay || !statsCalDay.startsWith(calKey(y, m, 1).slice(0, 7)))
    statsCalDay = (y === now.getFullYear() && m === now.getMonth()) ? today : (lastWithData || calKey(y, m, 1));
  const isCurrentMonth = y === now.getFullYear() && m === now.getMonth();
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push('<span class="cal-blank"></span>');
  for (let d = 1; d <= daysInMonth; d++) {
    const key = calKey(y, m, d);
    const info = perDay.get(d);
    const future = key > today;
    const alpha = info ? (maxSeconds > 0 ? 0.16 + 0.58 * (info.seconds / maxSeconds) : 0.3) : 0;
    cells.push(`<button class="cal-day${info ? ' has-data' : ''}${key === today ? ' today' : ''}${key === statsCalDay ? ' selected' : ''}${future ? ' future' : ''}"
      data-calday="${key}" ${future ? 'disabled' : ''}
      ${info ? `style="background:rgba(227,6,19,${alpha.toFixed(2)})"` : ''}
      aria-label="${d} de ${MONTHS_PT[m]} de ${y}${info ? `, ${info.tracks} ${info.tracks === 1 ? 'música ouvida' : 'músicas ouvidas'}` : ', nenhuma música ouvida'}">
      <span class="cal-num">${d}</span>${info ? `<span class="cal-plays">${info.plays}×</span>` : ''}</button>`);
  }
  return `<h3 class="stats-title">Calendário</h3>
    <p class="muted cal-hint">Passe o mouse sobre um dia para ver quais músicas você escutou nele. Quanto mais vermelho, mais tempo ouvido.</p>
    <div class="stats-cal-wrap">
      <div class="stats-cal">
        <div class="cal-head">
          <button class="cal-nav" data-calnav="-1" aria-label="Mês anterior" title="Mês anterior">‹</button>
          <strong>${MONTHS_PT[m][0].toUpperCase() + MONTHS_PT[m].slice(1)} de ${y}</strong>
          <button class="cal-nav" data-calnav="1" aria-label="Próximo mês" title="Próximo mês" ${isCurrentMonth ? 'disabled' : ''}>›</button>
          ${isCurrentMonth && statsCalDay === today ? '' : '<button class="chip cal-today-btn" data-caltoday>Hoje</button>'}
        </div>
        <div class="cal-week">${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map(w => `<span>${w}</span>`).join('')}</div>
        <div class="cal-grid">${cells.join('')}</div>
      </div>
      <aside class="cal-panel" id="stats-day-panel" aria-live="polite">${statsDayPanelHTML(statsCalDay)}</aside>
    </div>`;
}
function wireStatsCalendar() {
  const panel = $('#stats-day-panel');
  if (!panel) return;
  document.querySelectorAll('.cal-day:not(:disabled)').forEach(btn => {
    const show = () => {
      if (statsCalDay === btn.dataset.calday) return;
      statsCalDay = btn.dataset.calday;
      document.querySelectorAll('.cal-day.selected').forEach(el => el.classList.remove('selected'));
      btn.classList.add('selected');
      panel.innerHTML = statsDayPanelHTML(statsCalDay);
      hydrateCovers(panel);
    };
    btn.addEventListener('mouseenter', show);
    btn.addEventListener('focus', show);
    btn.addEventListener('click', show);
  });
}
function openStats(period = statsPeriod, keepScroll = false) {
  statsPeriod = period;
  const agg = statsAggregate(period);
  const topTracks = agg.trackList.slice(0, 10);
  const topAlbums = agg.albums.slice(0, 10);
  const maxPlays = Math.max(1, ...topTracks.map(x => x.plays));
  const maxAlbumPlays = Math.max(1, ...topAlbums.map(x => x.plays));
  const maxEraPlays = Math.max(1, ...agg.eras.map(x => x.plays));
  /* últimos 14 dias, sempre (tempo ouvido por dia) */
  const days14 = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = statsDayKey(d);
    const seconds = Object.values(statsData.days[key] || {}).reduce((n, e) => n + (e.s || 0), 0);
    days14.push({ key, day: d.getDate(), seconds, today: i === 0 });
  }
  const maxDay = Math.max(1, ...days14.map(d => d.seconds));
  const modal = $('#modal');
  const prevScroll = keepScroll ? modal.querySelector('.sheet')?.scrollTop : null;
  modal.innerHTML = `<div class="sheet stats-sheet"><button class="chip" data-close aria-label="Fechar" title="Fechar">✕</button>
    <h2>Estatísticas</h2>
    <p class="muted">O que você mais ouviu neste navegador. Reprodução conta quando a faixa começa a tocar; o tempo é o tempo real ouvido. Prévia do hover não conta.</p>
    <p>${[['all', 'Tudo'], ['30', '30 dias'], ['7', '7 dias'], ['1', 'Hoje']]
      .map(([v, l]) => `<button class="chip ${statsPeriod === v ? 'on' : ''}" data-statsperiod="${v}">${l}</button>`).join('')}</p>
    ${agg.totalPlays === 0 && agg.totalSeconds < 1 ? `
    <p class="notice">Ainda nada por aqui neste período. Toque uma faixa da sua coleção e ela aparece nas estatísticas — a mais ouvida, o álbum mais ouvido e o tempo total.</p>` : `
    <div class="stats-summary">
      <div class="stat-card"><div class="stat-value">${fmtListen(agg.totalSeconds)}</div><div class="muted">tempo ouvido</div></div>
      <div class="stat-card"><div class="stat-value">${agg.totalPlays}</div><div class="muted">${agg.totalPlays === 1 ? 'reprodução' : 'reproduções'}</div></div>
      <div class="stat-card"><div class="stat-value">${agg.trackList.length}</div><div class="muted">${agg.trackList.length === 1 ? 'faixa diferente' : 'faixas diferentes'}</div></div>
      <div class="stat-card"><div class="stat-value">${agg.albums.length}</div><div class="muted">${agg.albums.length === 1 ? 'álbum de origem' : 'álbuns de origem'}</div></div>
    </div>
    <h3 class="stats-title">Músicas mais ouvidas</h3>
    <div class="stats-list">${topTracks.map((x, i) => `
      <button class="stat-row" data-statstrack="${x.track.id}" title="Tocar ${esc(x.track.title)}">
        <span class="stat-rank">${i + 1}</span>
        ${trackCoverHTML(x.track, 'small')}
        <span class="stat-main"><strong>${qual(x.track.title)}</strong>
          <span class="muted">${esc(primaryAlbumLabel(x.track))}</span>
          <span class="stat-bar"><i style="width:${Math.max(3, x.plays / maxPlays * 100)}%"></i></span></span>
        <span class="stat-meta"><strong>${fmtPlays(x.plays)}</strong><span class="muted">${fmtListen(x.seconds)}</span></span>
      </button>`).join('')}</div>
    <h3 class="stats-title">Álbuns mais ouvidos</h3>
    <div class="stats-list">${topAlbums.map((x, i) => `
      <button class="stat-row" data-statsalbum="${esc(x.label)}" title="Abrir ${esc(x.label)}">
        <span class="stat-rank">${i + 1}</span>
        ${coverHTML(x.label, 'small', presenceCoverCat('album', x.label))}
        <span class="stat-main"><strong>${esc(x.label)}</strong>
          <span class="muted">${x.tracks} ${x.tracks === 1 ? 'faixa ouvida' : 'faixas ouvidas'}</span>
          <span class="stat-bar"><i style="width:${Math.max(3, x.plays / maxAlbumPlays * 100)}%"></i></span></span>
        <span class="stat-meta"><strong>${fmtPlays(x.plays)}</strong><span class="muted">${fmtListen(x.seconds)}</span></span>
      </button>`).join('')}</div>
    <h3 class="stats-title">Eras mais ouvidas</h3>
    <div class="stats-eras">${agg.eras.map(x => `
      <div class="era-row"><span class="era-name">${esc(x.label)}</span>
        <span class="stat-bar"><i style="width:${Math.max(3, x.plays / maxEraPlays * 100)}%"></i></span>
        <span class="muted">${fmtPlays(x.plays)} · ${fmtListen(x.seconds)}</span></div>`).join('')}</div>
    <h3 class="stats-title">Últimos 14 dias</h3>
    <div class="stats-chart" role="img" aria-label="Tempo ouvido por dia nos últimos 14 dias">${days14.map(d => `
      <div class="chart-col" title="${d.key.split('-').reverse().join('/')} · ${fmtListen(d.seconds)}">
        <div class="chart-bar${d.today ? ' today' : ''}" style="height:${Math.max(2, d.seconds / maxDay * 100)}%"></div>
        <span>${d.day}</span></div>`).join('')}</div>`}
    ${statsCalendarHTML()}
    <div class="stats-danger" id="stats-danger">
      <button class="btn ghost danger" data-clearstats>Apagar estatísticas</button>
      <span class="muted">Apaga só os dados de audição deste navegador — arquivos, playlists e últimos ouvidos ficam.</span>
    </div>
  </div>`;
  modal.hidden = false; hydrateCovers(modal); wireStatsCalendar();
  if (prevScroll != null) modal.querySelector('.sheet').scrollTop = prevScroll;
}

/* ---------- tier list (pedido de Luigy em 30/12/2026) ----------
   Botão ao lado do ícone de informações abre a tier list:
   fileiras S, A, B, C, D e F, com o rótulo em quadrado, e,
   embaixo, o que ainda não foi classificado. Em "Editar
   fileiras" dá para adicionar, renomear, reordenar, trocar a
   cor e tirar os quadrados como bem entender. Dois modos —
   Álbuns (Motown, álbuns solo e Michael & Jacksons) e Músicas
   (o catálogo inteiro, com busca) — cada um com a sua
   arrumação, guardada só neste navegador (soh-tierlist).
   Arrastar com o mouse solta na posição exata da fileira; no
   toque (e no teclado), tocar num item seleciona e tocar numa
   fileira move para ela. */
const TIER_DEFAULT_ROWS = [
  { id: 'S', label: 'S', color: '#ff7f7f' },
  { id: 'A', label: 'A', color: '#ffbf7f' },
  { id: 'B', label: 'B', color: '#ffdf7f' },
  { id: 'C', label: 'C', color: '#ffff7f' },
  { id: 'D', label: 'D', color: '#bfff7f' },
  { id: 'F', label: 'F', color: '#7fd4ff' },
];
const TIER_PALETTE = [
  '#ff7f7f', '#ffbf7f', '#ffdf7f', '#ffff7f', '#bfff7f', '#7fff9e',
  '#7fd4ff', '#b79cff', '#ff9ed2', '#9ee7ff', '#ffd29e', '#c9c9c9',
];
let tierRows = TIER_DEFAULT_ROWS.map(row => ({ ...row }));
const tierEmptyState = () => Object.fromEntries(tierRows.map(row => [row.id, []]));
/* fileiras guardadas: id estável (renomear não perde os itens),
   rótulo livre e cor. Lista vazia vale — tirar todas é escolha
   de quem usa, e o formulário de adicionar continua na tela. */
function tierSanitizeRows(rawRows) {
  if (!Array.isArray(rawRows)) return null;
  if (!rawRows.length) return [];
  const seen = new Set();
  const rows = [];
  rawRows.forEach((rawRow, index) => {
    if (!rawRow || typeof rawRow !== 'object') return;
    const id = typeof rawRow.id === 'string' ? rawRow.id.trim() : '';
    const label = typeof rawRow.label === 'string'
      ? rawRow.label.trim().slice(0, 24) : '';
    if (!id || id === 'pool' || seen.has(id) || !label) return;
    seen.add(id);
    rows.push({
      id, label,
      color: /^#[0-9a-f]{6}$/i.test(rawRow.color || '')
        ? rawRow.color : TIER_PALETTE[index % TIER_PALETTE.length],
    });
  });
  return rows.length ? rows : null;
}
const tierRowById = id => tierRows.find(row => row.id === id);
const tierLabelFontSize = label => {
  const n = [...String(label)].length;
  return n <= 2 ? 28 : n <= 4 ? 22 : n <= 7 ? 17 : n <= 12 ? 14 : 12;
};
/* texto do quadrado legível em qualquer cor escolhida */
const tierLabelTextColor = color => {
  const n = parseInt(String(color).slice(1), 16);
  if (!Number.isFinite(n)) return '#141414';
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map(v => { const s = v / 255; return s <= .03928 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; });
  return .2126 * r + .7152 * g + .0722 * b > .32 ? '#141414' : '#fff';
};
function tierItems(mode) {
  if (mode === 'songs') return tracks.map(t => ({
    id: t.id, title: t.title,
    sub: split(t.album)[0] || t.era || '',
    search: `${t.title} ${t.album} ${t.artist}`,
    cover: trackCoverHTML(t, 'tier-cover'),
  }));
  const early = kind => EARLY_ALBUMS.filter(a => a.kind === kind).map(a => ({
    id: 'album:' + a.name, title: a.name,
    sub: `${a.year} · ${kind === 'motown' ? 'Motown' : a.artist}`,
    search: `${a.name} ${a.artist}`,
    cover: coverHTML(a.name, 'tier-cover', a.coverCat),
  }));
  return [
    ...early('motown'),
    ...albums.map(a => ({
      id: 'album:' + a.name, title: a.name, sub: String(a.year),
      search: a.name,
      cover: a.name === 'Xscape'
        ? coverHTML('Xscape Deluxe', 'tier-cover', 'edition')
        : coverHTML(a.name, 'tier-cover', 'album'),
    })),
    ...early('jackson5'), ...early('jacksons'),
  ];
}
let tierMode = 'albums';
let tierState = { albums: {}, songs: {} };
try {
  const raw = JSON.parse(localStorage.getItem('soh-tierlist') || 'null');
  if (raw && (raw.mode === 'albums' || raw.mode === 'songs')) tierMode = raw.mode;
  const savedRows = raw ? tierSanitizeRows(raw.rows) : null;
  if (savedRows) tierRows = savedRows;
  for (const mode of ['albums', 'songs']) {
    tierState[mode] = tierEmptyState();
    const valid = new Set(tierItems(mode).map(i => i.id));
    const seen = new Set();
    for (const row of tierRows) {
      let list = raw && raw[mode] && Array.isArray(raw[mode][row.id])
        ? raw[mode][row.id] : [];
      /* formato antigo tinha a fileira E: o que estava nela
         entra na F, antes do que já estava lá, sem se perder */
      if (!savedRows && row.id === 'F' && raw && raw[mode]
        && Array.isArray(raw[mode].E)) list = [...raw[mode].E, ...list];
      tierState[mode][row.id] = list.filter(id =>
        typeof id === 'string' && valid.has(id) && !seen.has(id) && seen.add(id));
    }
  }
} catch {
  tierRows = TIER_DEFAULT_ROWS.map(row => ({ ...row }));
  tierState = { albums: tierEmptyState(), songs: tierEmptyState() };
}
const saveTierList = () =>
  save('soh-tierlist', { mode: tierMode, rows: tierRows, ...tierState });
let tierQuery = '';
let tierSelectedId = null;
let tierDragId = null;
let tierClearConfirm = false;
let tierEditing = false;
let tierRemoveConfirmId = null;
let tierNewRowLabel = '';
const tierClassifiedIds = mode =>
  new Set(tierRows.flatMap(row => tierState[mode][row.id] || []));
/* move o item para a fileira (ou de volta ao bolo, zone 'pool'),
   antes de beforeId quando ele está na fileira de destino */
function tierMove(mode, id, zone, beforeId = null) {
  for (const row of tierRows)
    tierState[mode][row.id] = (tierState[mode][row.id] || []).filter(x => x !== id);
  if (zone !== 'pool' && Array.isArray(tierState[mode][zone])) {
    const list = tierState[mode][zone];
    const at = beforeId ? list.indexOf(beforeId) : -1;
    if (at >= 0) list.splice(at, 0, id); else list.push(id);
  }
  saveTierList();
}
const tierNorm = s => String(s || '').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function tierItemHTML(item) {
  const selected = item.id === tierSelectedId;
  return `<div class="tier-item${selected ? ' selected' : ''}" draggable="true" tabindex="0" role="button"
    data-tier-item="${esc(item.id)}" title="${esc(item.title)}"
    aria-label="${esc(item.title)}${item.sub ? ' — ' + esc(item.sub) : ''}" aria-pressed="${selected}">
    ${item.cover}<span class="tier-item-name">${qual(item.title)}</span>
    ${item.sub ? `<span class="tier-item-sub">${esc(item.sub)}</span>` : ''}</div>`;
}
function tierPoolHTML(items) {
  const classified = tierClassifiedIds(tierMode);
  const q = tierNorm(tierQuery.trim());
  const pool = items.filter(i => !classified.has(i.id)
    && (!q || tierNorm(i.search).includes(q)));
  const shown = pool.slice(0, 240);
  return { total: pool.length, html: shown.map(tierItemHTML).join('')
    + (pool.length > shown.length
      ? `<p class="muted tier-pool-note">Mostrando ${shown.length} de ${pool.length} — busque para achar o resto.</p>` : '')
    + (!pool.length
      ? `<p class="muted tier-pool-note">${q ? 'Nada nessa busca.' : 'Tudo classificado.'}</p>` : '') };
}
function openTierList(keepScroll = false) {
  const modal = $('#modal');
  const prevScroll = keepScroll ? modal.querySelector('.sheet')?.scrollTop : null;
  const prevPoolScroll = keepScroll
    ? modal.querySelector('.tier-pool-items')?.scrollTop : null;
  const items = tierItems(tierMode);
  const byTierId = new Map(items.map(i => [i.id, i]));
  const classified = tierClassifiedIds(tierMode).size;
  const pool = tierPoolHTML(items);
  modal.innerHTML = `<div class="sheet tier-sheet"><button class="chip" data-close aria-label="Fechar" title="Fechar">✕</button>
    <h2>Tier list</h2>
    <div class="tier-head">
      <p class="tier-modes">${[['albums', 'Álbuns'], ['songs', 'Músicas']]
        .map(([v, l]) => `<button class="chip ${tierMode === v ? 'on' : ''}" data-tiermode="${v}">${l}</button>`).join('')}</p>
      <span class="muted tier-count">${classified} de ${items.length} classificados</span>
      <button class="btn ghost tier-edit" data-tieredit aria-pressed="${tierEditing}">${tierEditing ? 'Concluir' : 'Editar fileiras'}</button>
      <button class="btn ghost tier-clear" data-tierclear>${tierClearConfirm ? 'Confirmar limpeza?' : 'Limpar'}</button>
    </div>
    <div class="tier-rows">${tierRows.map((row, index) => `
      <div class="tier-row">
        <div class="tier-label-wrap">
          ${tierEditing ? `
          <div class="tier-label editing" style="background:${row.color};color:${tierLabelTextColor(row.color)};font-size:calc(${tierLabelFontSize(row.label)}px * var(--ui-scale,1))">
            <input class="tier-label-input" data-tier-rename="${esc(row.id)}" value="${esc(row.label)}"
              maxlength="24" autocomplete="off" aria-label="Nome da fileira ${esc(row.label)}">
          </div>
          <div class="tier-row-tools">
            <button data-tier-row-up="${esc(row.id)}" ${index === 0 ? 'disabled' : ''}
              title="Mover a fileira ${esc(row.label)} para cima" aria-label="Mover a fileira ${esc(row.label)} para cima">↑</button>
            <button data-tier-row-down="${esc(row.id)}" ${index === tierRows.length - 1 ? 'disabled' : ''}
              title="Mover a fileira ${esc(row.label)} para baixo" aria-label="Mover a fileira ${esc(row.label)} para baixo">↓</button>
            <input type="color" data-tier-color="${esc(row.id)}" value="${row.color}"
              title="Cor do quadrado ${esc(row.label)}" aria-label="Cor do quadrado ${esc(row.label)}">
            <button data-tier-row-remove="${esc(row.id)}" class="${tierRemoveConfirmId === row.id ? 'confirm' : ''}"
              title="Tirar a fileira ${esc(row.label)}" aria-label="Tirar a fileira ${esc(row.label)}">${tierRemoveConfirmId === row.id ? 'Remover?' : '✕'}</button>
          </div>` : `
          <button class="tier-label" data-tierlabel="${esc(row.id)}" style="background:${row.color};color:${tierLabelTextColor(row.color)};font-size:calc(${tierLabelFontSize(row.label)}px * var(--ui-scale,1))"
            title="Mover o item selecionado para a fileira ${esc(row.label)}" aria-label="Fileira ${esc(row.label)}">${esc(row.label)}</button>`}
        </div>
        <div class="tier-zone" data-tier-zone="${esc(row.id)}">${(tierState[tierMode][row.id] || [])
          .map(id => byTierId.get(id)).filter(Boolean).map(tierItemHTML).join('')}</div>
      </div>`).join('')}
    </div>
    ${tierEditing || !tierRows.length ? `
    <div class="tier-add-row">
      ${!tierRows.length ? '<span class="muted">Nenhuma fileira.</span>' : ''}
      <input type="text" id="tier-new-row" placeholder="Nome da nova fileira" maxlength="24"
        autocomplete="off" value="${esc(tierNewRowLabel)}" aria-label="Nome da nova fileira">
      <button class="btn" data-tier-add-row>+ Adicionar fileira</button>
    </div>` : ''}
    <div class="tier-pool">
      <div class="tier-pool-head">
        <button class="tier-pool-label" data-tierlabel="pool"
          title="Mover o item selecionado de volta para cá">Sem classificação</button>
        <span class="muted" id="tier-pool-count">${pool.total}</span>
        <input type="search" id="tier-search" placeholder="Buscar…" autocomplete="off"
          value="${esc(tierQuery)}" aria-label="Buscar na tier list">
      </div>
      <div class="tier-zone tier-pool-items" data-tier-zone="pool">${pool.html}</div>
    </div>
  </div>`;
  modal.hidden = false;
  hydrateCovers(modal);
  if (prevScroll != null) modal.querySelector('.sheet').scrollTop = prevScroll;
  if (prevPoolScroll != null) {
    const el = modal.querySelector('.tier-pool-items');
    if (el) el.scrollTop = prevPoolScroll;
  }
  wireTierList(modal.querySelector('.tier-sheet'));
}
function wireTierList(sheet) {
  if (!sheet) return;
  const clearDropMarks = () => sheet.querySelectorAll(
    '.tier-zone.drop-target,.tier-zone.insert-end,.tier-item.insert-before')
    .forEach(el => el.classList.remove('drop-target', 'insert-end', 'insert-before'));
  /* onde o item arrastado entra: antes do primeiro item cujo
     meio está depois do ponteiro, na ordem das fileiras */
  const dropBefore = (zone, x, y) => {
    for (const el of zone.querySelectorAll('.tier-item:not(.dragging)')) {
      const r = el.getBoundingClientRect();
      if (y < r.top) return el;
      if (y <= r.bottom && x < r.left + r.width / 2) return el;
    }
    return null;
  };
  sheet.addEventListener('dragstart', e => {
    const item = e.target.closest('[data-tier-item]');
    if (!item) return;
    tierDragId = item.dataset.tierItem;
    tierSelectedId = null;
    sheet.querySelectorAll('.tier-item.selected')
      .forEach(el => { el.classList.remove('selected'); el.setAttribute('aria-pressed', 'false'); });
    item.classList.add('dragging');
    if (e.dataTransfer) {
      e.dataTransfer.setData('text/plain', tierDragId);
      e.dataTransfer.effectAllowed = 'move';
    }
  });
  sheet.addEventListener('dragend', () => {
    tierDragId = null; clearDropMarks();
    sheet.querySelectorAll('.tier-item.dragging')
      .forEach(el => el.classList.remove('dragging'));
  });
  sheet.addEventListener('dragover', e => {
    const zone = e.target.closest('[data-tier-zone]');
    if (!zone || !tierDragId) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    clearDropMarks();
    zone.classList.add('drop-target');
    const before = dropBefore(zone, e.clientX, e.clientY);
    if (before) before.classList.add('insert-before');
    else zone.classList.add('insert-end');
  });
  sheet.addEventListener('dragleave', e => {
    const zone = e.target.closest('[data-tier-zone]');
    if (zone && !zone.contains(e.relatedTarget)) clearDropMarks();
  });
  sheet.addEventListener('drop', e => {
    const zone = e.target.closest('[data-tier-zone]');
    if (!zone || !tierDragId) return;
    e.preventDefault();
    const before = dropBefore(zone, e.clientX, e.clientY);
    tierMove(tierMode, tierDragId, zone.dataset.tierZone,
      before ? before.dataset.tierItem : null);
    tierDragId = null; tierClearConfirm = false;
    openTierList(true);
  });
  sheet.addEventListener('click', e => {
    if (e.target.closest('[data-tieredit]')) {
      tierEditing = !tierEditing;
      tierSelectedId = null; tierClearConfirm = false; tierRemoveConfirmId = null;
      openTierList(true);
      return;
    }
    if (e.target.closest('[data-tier-add-row]')) {
      const input = sheet.querySelector('#tier-new-row');
      const label = (input ? input.value : tierNewRowLabel).trim().slice(0, 24);
      if (!label) { if (input) input.focus(); return; }
      let id;
      do {
        id = `row-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      } while (tierRowById(id));
      const color = TIER_PALETTE.find(c => !tierRows.some(row => row.color === c))
        || TIER_PALETTE[tierRows.length % TIER_PALETTE.length];
      tierRows.push({ id, label, color });
      tierState.albums[id] = [];
      tierState.songs[id] = [];
      tierEditing = true; tierNewRowLabel = ''; tierRemoveConfirmId = null;
      saveTierList(); openTierList(true);
      const rename = [...$('#modal').querySelectorAll('[data-tier-rename]')]
        .find(el => el.dataset.tierRename === id);
      if (rename) { rename.focus(); rename.select(); }
      return;
    }
    const removeBtn = e.target.closest('[data-tier-row-remove]');
    if (removeBtn) {
      const id = removeBtn.dataset.tierRowRemove;
      const count = (tierState.albums[id] || []).length
        + (tierState.songs[id] || []).length;
      /* fileira com itens pede confirmação: eles voltam para
         "Sem classificação", nos dois modos */
      if (count && tierRemoveConfirmId !== id) {
        tierRemoveConfirmId = id; openTierList(true); return;
      }
      tierRows = tierRows.filter(row => row.id !== id);
      delete tierState.albums[id];
      delete tierState.songs[id];
      tierRemoveConfirmId = null; tierClearConfirm = false;
      saveTierList(); openTierList(true);
      return;
    }
    const upBtn = e.target.closest('[data-tier-row-up]');
    const downBtn = e.target.closest('[data-tier-row-down]');
    if (upBtn || downBtn) {
      const id = upBtn ? upBtn.dataset.tierRowUp : downBtn.dataset.tierRowDown;
      const index = tierRows.findIndex(row => row.id === id);
      const swap = index + (upBtn ? -1 : 1);
      if (index >= 0 && swap >= 0 && swap < tierRows.length) {
        [tierRows[index], tierRows[swap]] = [tierRows[swap], tierRows[index]];
        tierRemoveConfirmId = null;
        saveTierList(); openTierList(true);
      }
      return;
    }
    const modeBtn = e.target.closest('[data-tiermode]');
    if (modeBtn) {
      tierMode = modeBtn.dataset.tiermode;
      tierSelectedId = null; tierClearConfirm = false; tierQuery = '';
      saveTierList(); openTierList();
      return;
    }
    if (e.target.closest('[data-tierclear]')) {
      if (!tierClearConfirm) { tierClearConfirm = true; openTierList(true); return; }
      tierState[tierMode] = tierEmptyState();
      tierSelectedId = null; tierClearConfirm = false;
      saveTierList(); openTierList(true);
      return;
    }
    const item = e.target.closest('[data-tier-item]');
    if (item) {
      const id = item.dataset.tierItem;
      tierSelectedId = tierSelectedId === id ? null : id;
      sheet.querySelectorAll('.tier-item').forEach(el => {
        const on = el.dataset.tierItem === tierSelectedId;
        el.classList.toggle('selected', on);
        el.setAttribute('aria-pressed', String(on));
      });
      sheet.classList.toggle('has-selection', Boolean(tierSelectedId));
      return;
    }
    /* com item selecionado, tocar na letra da fileira ou no fundo
       dela move o item para lá (caminho do toque e do teclado) */
    const label = e.target.closest('[data-tierlabel]');
    const zone = e.target.closest('[data-tier-zone]');
    const target = label ? label.dataset.tierlabel
      : zone ? zone.dataset.tierZone : null;
    if (target && tierSelectedId) {
      tierMove(tierMode, tierSelectedId, target);
      tierSelectedId = null; tierClearConfirm = false;
      openTierList(true);
    }
  });
  sheet.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.id === 'tier-new-row') {
      e.preventDefault();
      sheet.querySelector('[data-tier-add-row]')?.click();
      return;
    }
    if (e.key === 'Enter' && e.target.closest('[data-tier-rename]')) {
      e.preventDefault(); e.target.blur();
      return;
    }
    const item = e.target.closest('[data-tier-item]');
    if (item && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault(); item.click();
    }
  });
  /* renomear e trocar a cor valem na hora, sem redesenhar a
     janela (senão o campo perde o foco a cada tecla) */
  sheet.addEventListener('input', e => {
    if (e.target.id === 'tier-new-row') { tierNewRowLabel = e.target.value; return; }
    const rename = e.target.closest('[data-tier-rename]');
    if (rename) {
      const row = tierRowById(rename.dataset.tierRename);
      const label = rename.value.trim().slice(0, 24);
      if (row && label) {
        row.label = label;
        rename.closest('.tier-label').style.fontSize =
          `calc(${tierLabelFontSize(label)}px * var(--ui-scale,1))`;
        saveTierList();
      }
      return;
    }
    const color = e.target.closest('[data-tier-color]');
    if (color) {
      const row = tierRowById(color.dataset.tierColor);
      if (row && /^#[0-9a-f]{6}$/i.test(color.value)) {
        row.color = color.value;
        const square = color.closest('.tier-label-wrap')
          ?.querySelector('.tier-label');
        if (square) {
          square.style.background = row.color;
          square.style.color = tierLabelTextColor(row.color);
        }
        saveTierList();
      }
    }
  });
  sheet.addEventListener('change', e => {
    const rename = e.target.closest('[data-tier-rename]');
    if (!rename) return;
    const row = tierRowById(rename.dataset.tierRename);
    if (!row) return;
    const label = rename.value.trim().slice(0, 24);
    if (label) row.label = label;
    saveTierList(); openTierList(true);
  });
  const search = sheet.querySelector('#tier-search');
  if (search) search.addEventListener('input', () => {
    tierQuery = search.value;
    const pool = tierPoolHTML(tierItems(tierMode));
    const box = sheet.querySelector('.tier-pool-items');
    if (box) { box.innerHTML = pool.html; hydrateCovers(box); }
    const count = sheet.querySelector('#tier-pool-count');
    if (count) count.textContent = pool.total;
  });
}

/* ---------- playlists ---------- */
const playlistTracks = pl => pl.trackIds.map(byId).filter(Boolean);
function mosaicHTML(pl, cls = '') {
  const picked = [], seen = new Set();
  for (const t of playlistTracks(pl)) {
    const [name, cat] = trackCoverOf(t);
    const key = coverKey(cat, name);
    if (!seen.has(key)) { seen.add(key); picked.push(t); }
    if (picked.length === 4) break;
  }
  if (!picked.length) return `<div class="mosaic empty ${cls}${pl.auto ? ' favorites-empty' : ''}">${pl.auto ? ICON.heart : ICON.playlist}</div>`;
  if (picked.length === 1) return `<div class="mosaic single ${cls}">${trackCoverHTML(picked[0], 'mosaic-cell')}</div>`;
  const cells = [0, 1, 2, 3].map(i => picked[i % picked.length]);
  return `<div class="mosaic ${cls}">${cells.map(t => trackCoverHTML(t, 'mosaic-cell')).join('')}</div>`;
}
function playlistCard(pl) {
  const list = playlistTracks(pl);
  return `<div class="card playlist-card" role="button" tabindex="0" data-open="playlist:${pl.id}">
    <div class="cover-wrap">${mosaicHTML(pl)}<button class="playbtn" data-playplaylist="${pl.id}" title="Tocar playlist" aria-label="Tocar playlist ${esc(pl.name)}">${ICON.play}</button></div>
    <div class="name">${esc(pl.name)}</div><div class="sub">${pl.auto ? 'Playlist automática' : 'Playlist'} · ${list.length} ${list.length === 1 ? 'música' : 'músicas'}</div></div>`;
}
function newPlaylistCard() {
  return `<div class="card new-playlist-card" role="button" tabindex="0" data-newplaylist aria-label="Criar nova playlist">
    <div class="cover-wrap"><div class="mosaic empty new">${ICON.plus}</div></div>
    <div class="name">Nova playlist</div><div class="sub">Criar a sua</div></div>`;
}
/* janela das playlists, aberta pelo botão da barra superior */
function openPlaylists() {
  const modal = $('#modal');
  modal.innerHTML = `<div class="sheet playlist-sheet"><button class="chip" data-close aria-label="Fechar" title="Fechar">✕</button>
    <h2>Suas playlists</h2>
    ${playlists.length ? `<div class="playlist-pick-list">${playlists.map(pl => {
      const list = playlistTracks(pl);
      return `<div class="playlist-open-row">
        <button class="playlist-open-main" data-viewplaylist="${pl.id}">${mosaicHTML(pl, 'pick-mosaic')}
          <span class="pick-main"><strong>${esc(pl.name)}</strong><span class="muted">${pl.auto ? 'Automática · ' : ''}${list.length} ${list.length === 1 ? 'música' : 'músicas'}</span></span></button>
        <button class="playlist-open-play" data-playplaylist="${pl.id}" title="Tocar playlist" aria-label="Tocar playlist ${esc(pl.name)}">${ICON.play}</button>
      </div>`; }).join('')}</div>`
      : '<p class="notice">Você ainda não tem playlist. Crie a primeira aqui embaixo e adicione faixas pelo botão + ao lado de cada música — ou pelo botão + Playlist dentro de um álbum, para adicionar o álbum inteiro.</p>'}
    <p><button class="btn" data-newplaylist>${ICON.plus} Nova playlist</button></p>
    <p class="muted">Prefere as playlists na tela inicial, embaixo dos álbuns? Troque na engrenagem, aba Interface.</p></div>`;
  modal.hidden = false; hydrateCovers(modal);
}
let confirmDeletePlaylistId = null;
function playlistDetail(id) {
  const pl = playlistById(id); if (!pl) { home(); return; }
  document.body.classList.remove('on-home');
  const list = playlistTracks(pl);
  const playable = list.filter(hasSource).length;
  const knownDur = list.reduce((n, t) => n + (durations[t.id] || 0), 0);
  const allKnown = list.length > 0 && list.every(t => durations[t.id]);
  const firstCover = list.length ? trackCoverOf(list[0]) : null;
  setView(`<div class="album-page"><div class="hero">${firstCover ? `<div class="hero-bg" data-cover="${esc(coverKey(firstCover[1], firstCover[0]))}"></div>` : ''}<div class="hero-veil"></div>
    <button class="page-close" data-home aria-label="Fechar" title="Fechar">✕</button>
    <div class="hero-row">${mosaicHTML(pl, 'hero-mosaic')}<div class="hero-text"><div class="hero-kind">${pl.auto ? 'Playlist automática' : 'Playlist'}</div><h1>${esc(pl.name)}</h1>
    <div class="hero-meta">${list.length} ${list.length === 1 ? 'música' : 'músicas'}${knownDur ? ` · ${allKnown ? '' : 'pelo menos '}${fmtListen(knownDur)}` : ''} · ${playable}/${list.length} tocáveis</div></div></div></div>
    <div class="album-actions"><button class="big-play" data-playall title="Tocar" aria-label="Tocar playlist">${ICON.play}</button>
    <button class="album-shuffle${shuffleOn ? ' on' : ''}" data-shuffleall title="Aleatório da playlist" aria-label="Aleatório">${ICON.shuffle}</button>
    ${pl.auto ? '' : `<button class="chip version-chip" data-addtracks="${pl.id}">+ Adicionar faixas</button>
    <button class="chip version-chip" data-renameplaylist="${pl.id}">Renomear</button>
    <button class="chip version-chip danger-chip" data-deleteplaylist="${pl.id}">${confirmDeletePlaylistId === pl.id ? 'Confirmar exclusão?' : 'Apagar playlist'}</button>`}
    <span class="tocaveis">${playable}/${list.length} tocáveis</span></div>
    ${list.length ? trackRows(list, true, { playlistId: pl.id })
      : `<p class="notice playlist-empty">${pl.auto
        ? 'Nenhuma favorita ainda. Toque uma música e clique no coração do reprodutor para ela entrar aqui.'
        : 'Playlist vazia por enquanto. Clique em <strong>+ Adicionar faixas</strong> para escolher do catálogo, ou use o botão <strong>+</strong> ao lado de qualquer música do site.'}</p>`}
    </div>`);
  currentPlaylistId = pl.id;
  currentList = list;
  currentViewRefresh = () => playlistDetail(pl.id);
  hydrateCovers(); document.querySelector('main').scrollTo(0, 0);
}
function createPlaylist(name) {
  const pl = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    name: String(name || '').trim() || 'Minha playlist', createdAt: Date.now(), trackIds: [] };
  playlists.push(pl); savePlaylists();
  return pl;
}
function openNewPlaylist() {
  const modal = $('#modal');
  modal.innerHTML = `<div class="sheet playlist-sheet"><button class="chip" data-close aria-label="Fechar" title="Fechar">✕</button>
    <h2>Nova playlist</h2>
    <p class="muted">Dê um nome e depois adicione as faixas pelo botão + ao lado de cada música, ou pelo + Playlist dentro de um álbum.</p>
    <p class="playlist-form"><input type="text" id="playlist-name" placeholder="Nome da playlist" maxlength="80" autocomplete="off">
    <button class="btn" data-createplaylist>Criar</button></p></div>`;
  modal.hidden = false;
  const input = $('#playlist-name'); if (input) input.focus();
}
function openRenamePlaylist(id) {
  const pl = playlistById(id); if (!pl || pl.auto) return;
  const modal = $('#modal');
  modal.innerHTML = `<div class="sheet playlist-sheet"><button class="chip" data-close aria-label="Fechar" title="Fechar">✕</button>
    <h2>Renomear playlist</h2>
    <p class="playlist-form"><input type="text" id="playlist-name" value="${esc(pl.name)}" maxlength="80" autocomplete="off">
    <button class="btn" data-saverename="${pl.id}">Salvar</button></p></div>`;
  modal.hidden = false;
  const input = $('#playlist-name'); if (input) { input.focus(); input.select(); }
}
/* seletor: adicionar faixa(s) a uma playlist (cria uma nova se quiser) */
let pickerTrackIds = [], pickerLabelText = '';
function openPlaylistPicker(trackIds, label) {
  pickerTrackIds = [...new Set(trackIds)].filter(id => byId(id));
  pickerLabelText = label || '';
  const modal = $('#modal');
  modal.innerHTML = `<div class="sheet playlist-sheet"><button class="chip" data-close aria-label="Fechar" title="Fechar">✕</button>
    <h2>Adicionar à playlist</h2>
    ${pickerLabelText ? `<p class="muted">${esc(pickerLabelText)}</p>` : ''}
    <div class="playlist-pick-list">${playlists.length ? playlists.map(pl => {
      const missing = pickerTrackIds.filter(id => !pl.trackIds.includes(id)).length;
      return `<button class="playlist-pick" data-pickplaylist="${pl.id}" ${missing ? '' : 'disabled'}>
        ${mosaicHTML(pl, 'pick-mosaic')}
        <span class="pick-main"><strong>${esc(pl.name)}</strong><span class="muted">${pl.auto ? 'Automática · ' : ''}${pl.trackIds.length} ${pl.trackIds.length === 1 ? 'música' : 'músicas'}</span></span>
        <span class="pick-state">${missing ? (pickerTrackIds.length > 1 ? `+${missing} novas` : 'Adicionar') : 'Já está'}</span>
      </button>`; }).join('')
      : '<p class="notice">Você ainda não tem playlist. Crie a primeira aqui embaixo e já adiciono.</p>'}</div>
    <h3 class="stats-title">Nova playlist</h3>
    <p class="playlist-form"><input type="text" id="playlist-name" placeholder="Nome da nova playlist" maxlength="80" autocomplete="off">
    <button class="btn" data-createplaylist-add>Criar e adicionar</button></p></div>`;
  modal.hidden = false; hydrateCovers(modal);
}
function addToPlaylist(pl, trackIds) {
  const missing = [...new Set(trackIds)].filter(id => byId(id) && !pl.trackIds.includes(id));
  pl.trackIds.push(...missing); savePlaylists();
  if (pl.auto) updateFavoriteButton();
  return missing.length;
}
function playlistAddedFeedback(pl, added) {
  const modal = $('#modal');
  modal.innerHTML = `<div class="sheet playlist-sheet"><button class="chip" data-close aria-label="Fechar" title="Fechar">✕</button>
    <h2>Pronto!</h2>
    <p>${added} ${added === 1 ? 'faixa adicionada' : 'faixas adicionadas'} em <strong>${esc(pl.name)}</strong> (${pl.trackIds.length} no total).</p>
    <p><button class="btn" data-viewplaylist="${pl.id}">Ver playlist</button>
    <button class="btn ghost" data-close>Continuar aqui</button></p></div>`;
  modal.hidden = false;
}
/* adicionar faixas do catálogo dentro da playlist, com busca */
let addTracksQuery = '';
function openAddTracks(id) {
  const pl = playlistById(id); if (!pl || pl.auto) return;
  addTracksQuery = '';
  const modal = $('#modal');
  modal.innerHTML = `<div class="sheet playlist-sheet addtracks-sheet"><button class="chip" data-close aria-label="Fechar" title="Fechar">✕</button>
    <h2>Adicionar faixas</h2>
    <p class="muted">Em <strong>${esc(pl.name)}</strong>. Busque pelo nome da música, álbum ou artista e clique em Adicionar — pode adicionar várias seguidas.</p>
    <p><input type="search" id="addtrack-search" placeholder="Buscar faixa…" autocomplete="off"></p>
    <div id="addtrack-list"></div></div>`;
  modal.hidden = false;
  renderAddTrackList(id);
  const input = $('#addtrack-search'); if (input) input.focus();
}
function renderAddTrackList(id) {
  const pl = playlistById(id); if (!pl) return;
  const q = addTracksQuery.toLowerCase();
  const list = tracks.filter(t => !q || [t.title, t.album, t.artist].join(' ').toLowerCase().includes(q)).slice(0, 60);
  $('#addtrack-list').innerHTML = (list.length ? list.map(t => {
    const inside = pl.trackIds.includes(t.id);
    return `<div class="addtrack-row">
      ${trackCoverHTML(t, 'small')}
      <div class="pick-main"><strong>${qual(t.title)}</strong><span class="muted">${esc(split(t.album)[0] || t.era)}${hasSource(t) ? '' : ' · ainda não está na coleção'}</span></div>
      <button class="btn ${inside ? 'ghost' : ''}" data-addtracktoplaylist="${pl.id}:${t.id}" ${inside ? 'disabled' : ''}>${inside ? 'Já está' : 'Adicionar'}</button>
    </div>`; }).join('')
    : '<p class="muted">Nenhuma faixa nessa busca.</p>')
    + (q ? '' : '<p class="muted">Mostrando as primeiras 60 — busque para achar as outras.</p>');
  hydrateCovers($('#addtrack-list'));
}

/* ---------- configurações: Envio de arquivos (Faixas | Imagens |
   Videoclipes) | Interface | Reprodutor | Conta
   (reorganização pedida por Luigy em 30/12/2026) ---------- */
let setFilter = 'all', setType = '', setQuery = '', setTab = 'files', fileTab = 'tracks';
let playerTab = 'standard'; /* subcategoria da aba Reprodutor: padrão | tela cheia */
let photoQuery = '', photoCat = 'all';

/* clipes de fundo enviados pela pessoa (vários, em rotação) */
let bgClips = JSON.parse(localStorage.getItem('soh-bg-videos') || '[]');
if (!bgClips.length && localStorage.getItem('soh-bg-video') === '1') {
  bgClips = [{ id: 'legacy', name: 'Clipe que você enviou' }];
  save('soh-bg-videos', bgClips);
}
let bgBlur = Math.min(40, Math.max(0, parseInt(localStorage.getItem('soh-bg-blur') ?? '18', 10) || 0));
const applyBgBlur = () => { const v = $('#bg-video'); if (v) v.style.filter = `blur(${bgBlur}px) brightness(.55)`; };
/* opacidade do gradiente preto sobre o clipe de fundo (0–100%,
   padrão 100% = como era); guardada neste navegador */
let bgVeilOpacity = Math.min(100, Math.max(0, parseInt(localStorage.getItem('soh-bg-veil-opacity') ?? '100', 10)));
if (!isFinite(bgVeilOpacity)) bgVeilOpacity = 100;
const applyBgVeil = () => document.documentElement.style.setProperty('--bg-veil-opacity', String(bgVeilOpacity / 100));
const bgBlobKey = id => id === 'legacy' ? 'bg-video' : 'bg-video:' + id;
const saveBgClips = () => {
  save('soh-bg-videos', bgClips);
  if (bgClips.length) localStorage.setItem('soh-bg-video', '1');
  else localStorage.removeItem('soh-bg-video');
};
/* todos os videoclipes oficiais ligados a uma faixa do catálogo:
   [título, ano, id da faixa, grupo]. É a lista de Envio de arquivos > Videoclipes —
   cada um tem seu botão de upar, e o upload em lote casa pelo nome
   com traços (billie-jean.mp4). Com a sincronia ligada, quando a
   faixa toca o fundo vira o clipe dela, na mesma posição.
   O 5º item, quando existe, é o parâmetro FIXO de deslocamento da
   sincronia (em segundos), embutido no código e aplicado sempre —
   não há campo manual nem ajuste guardado no navegador que vença
   estes valores. Cada um foi calculado pela duração real da faixa
   do álbum e pela duração do clipe oficial (YouTube/Vision),
   alinhando onde a música entra no clipe com onde ela entra na
   faixa — não é a diferença total das durações, porque vários
   curtas têm créditos, diálogo ou dança depois que a música acaba
   (ex.: Thriller, clipe 13:42 e faixa 5:57, entra na batida aos
   4:13 do clipe contra 0:29 da faixa = 224s). Clipe sem parâmetro
   fixo usa 0. Como vários curtas reordenam ou esticam trechos
   (dance break, narração, refrões no fim), o parâmetro alinha a
   entrada da música; nenhum deslocamento único mantém a faixa
   inteira alinhada nesses casos.
   Thriller vai além: em vez de um deslocamento só, tem um MAPA DE
   TRECHOS (segments: [início na faixa, início no clipe], em
   segundos) e o fundo corta/pula de trecho em trecho conforme a
   música do álbum avança, para encaixar do começo ao fim. Os
   tempos das seções vêm das tabelas de Wiley (2012), "Putting the
   Music Back into Michael Jackson Studies" (álbum: intro, versos,
   refrões, ponte, narração; curta: os três versos seguidos, a
   narração, a dança instrumental e os refrões no fim), calibradas
   no curta de 13:42 do YouTube (batida aos 4:13, voz aos 4:43,
   narração aos 6:31). A ponte ("Night creatures call...") não
   existe no curta: nesse trecho o fundo mostra a dança
   instrumental dos zumbis. Dentro de cada trecho o clipe anda
   junto com a música (1s = 1s); na virada de trecho ele pula
   para o corte certo. */
const MUSIC_VIDEOS = [
  ['I Want You Back', 1969, 'COL1', 'The Jackson 5 / The Jacksons'],
  ['ABC', 1970, 'COL2', 'The Jackson 5 / The Jacksons'],
  ['The Love You Save', 1970, 'COL6', 'The Jackson 5 / The Jacksons'],
  ['Dancing Machine', 1974, 'COL4', 'The Jackson 5 / The Jacksons'],
  ['Enjoy Yourself', 1976, 'UFEC39', 'The Jackson 5 / The Jacksons'],
  ['Blame It on the Boogie', 1978, 'COL7', 'The Jackson 5 / The Jacksons'],
  ['Shake Your Body (Down to the Ground)', 1979, 'COL8', 'The Jackson 5 / The Jacksons'],
  ['Lovely One', 1980, 'UFEC40', 'The Jackson 5 / The Jacksons'],
  ['Can You Feel It', 1981, 'UFEC85', 'The Jackson 5 / The Jacksons'],
  ['Torture', 1984, 'COL9', 'The Jackson 5 / The Jacksons'],
  ['2300 Jackson Street', 1989, 'PAR1', 'The Jackson 5 / The Jacksons'],
  ["Don't Stop 'Til You Get Enough", 1979, 'OTW1', 'Carreira solo'],
  ['Rock with You', 1979, 'OTW2', 'Carreira solo'],
  ["She's Out of My Life", 1980, 'OTW7', 'Carreira solo'],
  ['Billie Jean', 1983, 'THR6', 'Carreira solo'],
  ['Beat It', 1983, 'THR5', 'Carreira solo', { offset: 21, clip: '4:57', track: '4:18' }],
  ['Thriller', 1983, 'THR4', 'Carreira solo', { offset: 224, clip: '13:42', track: '5:57', segments: [
    [0, 224],    /* intro + verso 1: faixa 0:00-1:29 -> clipe 3:44-5:13 (batida 4:13, voz 4:43) */
    [89, 541],   /* refrão 1: faixa 1:29 -> clipe 9:01 (1º refrão do curta) */
    [115, 316],  /* verso 2: faixa 1:55 -> clipe 5:16 */
    [146, 558],  /* refrão 2: faixa 2:26 -> clipe 9:18 (2º refrão) */
    [165, 508],  /* ponte: faixa 2:45 -> clipe 8:28 (dança instrumental; a ponte não existe no curta) */
    [186, 349],  /* verso 3: faixa 3:06 -> clipe 5:49 */
    [217, 577],  /* refrão 3: faixa 3:37 -> clipe 9:37 (3º refrão) */
    [237, 541],  /* repetição do refrão: faixa 3:57 -> clipe 9:01 (volta ao 1º refrão) */
    [264, 392],  /* narração Vincent Price: faixa 4:24 -> clipe 6:32 */
    [314, 452],  /* "The foulest stench...": faixa 5:14 -> clipe 7:32, até o fim (8:15) */
  ] }],
  ['Bad', 1987, 'BAD1', 'Carreira solo', { offset: 529, clip: '18:05', track: '4:07' }],
  ['The Way You Make Me Feel', 1987, 'BAD2', 'Carreira solo', { offset: 55, clip: '6:44', track: '4:58' }],
  ['Man in the Mirror', 1988, 'BAD7', 'Carreira solo'],
  ['Dirty Diana', 1988, 'BAD9', 'Carreira solo'],
  ['Smooth Criminal', 1988, 'BAD10', 'Carreira solo', { offset: 60, clip: '9:27', track: '4:18' }],
  ['Speed Demon', 1988, 'BAD3', 'Carreira solo'],
  ['Come Together', 1988, 'HIS8', 'Carreira solo'],
  ['Another Part of Me', 1988, 'BAD6', 'Carreira solo'],
  ['Leave Me Alone', 1989, 'BAD11', 'Carreira solo'],
  ['Liberian Girl', 1989, 'BAD4', 'Carreira solo'],
  ['Black or White', 1991, 'DAN8', 'Carreira solo', { offset: 84, clip: '11:01', track: '4:16' }],
  ['Remember the Time', 1992, 'DAN5', 'Carreira solo', { offset: 210, clip: '9:16', track: '3:59' }],
  ['In the Closet', 1992, 'DAN3', 'Carreira solo'],
  ['Jam', 1992, 'DAN1', 'Carreira solo'],
  ['Heal the World', 1992, 'DAN7', 'Carreira solo'],
  ['Who Is It', 1992, 'DAN9', 'Carreira solo'],
  ['Give In to Me', 1993, 'DAN10', 'Carreira solo'],
  ['Will You Be There', 1993, 'DAN11', 'Carreira solo'],
  ['Gone Too Soon', 1993, 'DAN13', 'Carreira solo'],
  ['Scream', 1995, 'HIS1', 'Carreira solo'],
  ['Childhood', 1995, 'HIS10', 'Carreira solo'],
  ['You Are Not Alone', 1995, 'HIS9', 'Carreira solo'],
  ['Earth Song', 1995, 'HIS5', 'Carreira solo'],
  ["They Don't Care About Us", 1996, 'HIS2', 'Carreira solo'],
  ['Stranger in Moscow', 1996, 'HIS3', 'Carreira solo'],
  ['Blood on the Dance Floor', 1997, 'BOTDF1', 'Carreira solo'],
  ['Ghosts', 1997, 'BOTDF4', 'Carreira solo'],
  ['HIStory', 1997, 'HIS13', 'Carreira solo'],
  ['You Rock My World', 2001, 'INV6', 'Carreira solo', { offset: 193, clip: '13:30', track: '5:39' }],
  ['Cry', 2001, 'INV13', 'Carreira solo'],
  ['One More Chance', 2003, 'NO1', 'Carreira solo'],
  ['This Is It', 2009, 'TII5', 'Carreira solo'],
  ['Hold My Hand', 2010, 'MIC1', 'Carreira solo'],
  ['Hollywood Tonight', 2011, 'MIC2', 'Carreira solo'],
  ['Behind the Mask', 2011, 'MIC6', 'Carreira solo'],
  ['Love Never Felt So Good', 2014, 'XSC1', 'Carreira solo'],
  ['A Place with No Name', 2014, 'XSC4', 'Carreira solo'],
  ['Slave to the Rhythm', 2014, 'XSC5', 'Carreira solo'],
  ['Say Say Say', 1983, 'POP1', 'Participações'],
  ["Somebody's Watching Me", 1984, 'PAR29', 'Participações'],
  ['We Are the World', 1985, 'PAR35', 'Participações'],
  ['Whatzupwitu', 1993, 'LSA1', 'Participações'],
  ['Why', 1996, 'BRO1', 'Participações'],
  ['We Are the World 25 for Haiti', 2010, 'PAR36', 'Participações'],
  ['All in Your Name', 2011, 'IND100', 'Participações'],
].map(([title, year, trackId, group, sync]) => ({ title, year, trackId, group, sync }));
/* liga/desliga: música em sincronia em tempo real com o fundo.
   Ligado por padrão — só age quando a faixa tocando tem clipe upado
   (ou é Don't Stop 'Til You Get Enough, do clipe padrão do projeto);
   sem clipe correspondente, o fundo segue na rotação normal. */
let syncBg = localStorage.getItem('soh-bg-sync') !== '0';
/* liga/desliga: faixa sem clipe em sincronia mostra a capa do álbum
   desfocada atrás de tudo, mudando levemente a cada faixa.
   Ligado por padrão; com clipe sincronizado, o clipe manda. */
let coverBg = localStorage.getItem('soh-bg-cover') !== '0';
/* desfoque da capa de fundo (slider na aba Interface, pedido de
   Luigy em 30/12/2026): 0–100px, padrão 60 como era fixo. E a
   animação em movimento dessa imagem (deriva lenta com zoom,
   tipo Ken Burns), ligável/desligável no interruptor ao lado —
   ligada por padrão, guardada só neste navegador. */
let coverBgBlur = Math.min(100, Math.max(0,
  parseInt(localStorage.getItem('soh-bg-cover-blur') ?? '60', 10) || 0));
let coverBgMotion = localStorage.getItem('soh-bg-cover-motion') !== '0';
function applyCoverBgOptions() {
  document.documentElement.style.setProperty('--bg-cover-blur', coverBgBlur + 'px');
  document.body.classList.toggle('cover-bg-motion', coverBgMotion);
}
applyCoverBgOptions();
let videoQuery = '', videoFilter = 'all';

function openSettings(prefill = '', tab = 'files') {
  if (prefill) setQuery = prefill;
  /* Faixas/Imagens/Videoclipes viraram subcategorias de Envio de
     arquivos: quem pede uma delas abre já na subcategoria certa */
  if (['tracks', 'photos', 'videos'].includes(tab)) { fileTab = tab; setTab = 'files'; }
  else if (tab === 'player-fullscreen') { playerTab = 'fullscreen'; setTab = 'player'; }
  else if (tab === 'player') { playerTab = 'standard'; setTab = 'player'; }
  else if (tab === 'general') setTab = 'interface'; /* aba antiga, esvaziada na reorganização */
  else setTab = tab;
  const modal = $('#modal');
  modal.innerHTML = `<div class="sheet settings-sheet"><button class="chip" data-close aria-label="Fechar" title="Fechar">✕</button>
    <h2>Configurações — sua coleção</h2>
    <p class="muted">Tudo que você upar fica guardado só neste navegador. A única exceção é opcional: se você configurar a conta na aba Conta, só as estatísticas de audição sincronizam.</p>
    <div class="set-tabs" role="tablist">
      <button class="set-tab ${setTab === 'files' ? 'on' : ''}" data-settab="files" role="tab" aria-selected="${setTab === 'files'}">${ICON.upload} Envio de arquivos</button>
      <button class="set-tab ${setTab === 'interface' ? 'on' : ''}" data-settab="interface" role="tab" aria-selected="${setTab === 'interface'}">${ICON.layout} Interface</button>
      <button class="set-tab ${setTab === 'player' ? 'on' : ''}" data-settab="player" role="tab" aria-selected="${setTab === 'player'}">${ICON.play} Reprodutor</button>
      <button class="set-tab ${setTab === 'account' ? 'on' : ''}" data-settab="account" role="tab" aria-selected="${setTab === 'account'}">${ICON.user} Conta</button>
    </div>
    <div id="set-body"></div></div>`;
  modal.hidden = false;
  renderSettingsTab();
}
function renderSettingsTab() {
  document.querySelectorAll('[data-settab]').forEach(b => {
    b.classList.toggle('on', b.dataset.settab === setTab);
    b.setAttribute('aria-selected', b.dataset.settab === setTab);
  });
  if (setTab === 'interface') renderInterfaceSettings();
  else if (setTab === 'player') renderPlayerSettings();
  else if (setTab === 'account') renderAccountSettings();
  else renderFileSettings();
}


/* --- aba Envio de arquivos: subcategorias Faixas | Imagens |
   Videoclipes (pedido de Luigy em 30/12/2026). Cada subcategoria
   desenha dentro de #file-body, para a barra de subcategorias
   continuar visível quando a lista se redesenha (busca, upload). --- */
const fileBody = () => $('#file-body') || $('#set-body');
function renderFileSettings() {
  const sub = (value, icon, label) => `
      <button class="file-subtab ${fileTab === value ? 'on' : ''}" data-filetab="${value}" role="tab" aria-selected="${fileTab === value}">${icon} ${label}</button>`;
  $('#set-body').innerHTML = `
    <div class="file-subtabs" role="tablist" aria-label="Subcategorias de envio de arquivos">
      ${sub('tracks', ICON.music, 'Faixas')}
      ${sub('photos', ICON.image, 'Imagens')}
      ${sub('videos', ICON.film, 'Videoclipes')}
    </div>
    <div id="file-body"></div>`;
  if (fileTab === 'videos') renderVideoSettings();
  else if (fileTab === 'photos') renderPhotoSettings();
  else renderTrackSettings();
}

/* --- aba Interface (pedido de Luigy em 30/12/2026): onde ficam
   as playlists, tudo do fundo — sincronia, capa desfocada,
   movimento, bolhas, desfoques, gradiente e tamanho da
   interface — e instalar como app. Botões/interruptores antes
   dos sliders, como ele pediu na reorganização anterior. --- */
function renderInterfaceSettings() {
  const opt = (value, title, desc) => `
    <button class="pos-option ${playlistPos === value ? 'on' : ''}" data-playlistpos="${value}" role="radio" aria-checked="${playlistPos === value}">
      <span class="pos-dot" aria-hidden="true"></span>
      <span class="pick-main"><strong>${title}</strong><span class="muted">${desc}</span></span>
    </button>`;
  const switchRow = (attr, label, on) => `
    <p class="sync-row"><span class="sync-label">${label}</span><button class="switch ${on ? 'on' : ''}" ${attr} role="switch" aria-checked="${on}" aria-label="${label}"><span class="switch-knob"></span></button><span class="sync-state">${on ? 'ligado' : 'desligado'}</span></p>`;
  const langOpt = (value, name) => `
    <button class="pos-option ${uiLang() === value ? 'on' : ''}" data-langoption="${value}" data-no-i18n role="radio" aria-checked="${uiLang() === value}">
      <span class="pos-dot" aria-hidden="true"></span>
      <span class="pick-main"><strong>${name}</strong></span>
    </button>`;
  $('#set-body').innerHTML = `
    <h3 class="stats-title">Idioma</h3>
    <div class="pos-options" role="radiogroup" aria-label="Idioma">
      ${langOpt('pt', 'Português')}
      ${langOpt('en', 'English')}
      ${langOpt('es', 'Español')}
      ${langOpt('fr', 'Français')}
      ${langOpt('it', 'Italiano')}
      ${langOpt('ja', '日本語')}
    </div>
    <h3 class="stats-title">Onde você prefere as playlists?</h3>
    <div class="pos-options" role="radiogroup" aria-label="Onde ficam as playlists">
      ${opt('topbar', 'Na barra superior', 'Botão de playlists no topo da tela, ao lado do botão de informações.')}
      ${opt('home', 'Na tela inicial', 'Seção “Suas playlists” na tela inicial, embaixo dos álbuns.')}
    </div>
    ${switchRow('data-syncbg', 'Música em sincronia em tempo real com o fundo', syncBg)}
    ${switchRow('data-coverbg', 'Capa do álbum desfocada no fundo sem clipe', coverBg)}
    ${switchRow('data-coverbgmotion', 'Animação em movimento da capa de fundo', coverBgMotion)}
    ${switchRow('data-interfacespectrum', 'Audio spectrum na interface', interfaceSpectrumOn)}
    <h3 class="stats-title">Bolhas nas listagens</h3>
    ${switchRow('data-bubblegroups', 'Agrupar snippets, demos, comentários, remixes e versões em bolhas', bubbleGroups)}
    ${bubbleDisabled.size ? `<p><button class="btn ghost" data-bubblereset>Religar todas as bolhas (${bubbleDisabled.size} ${bubbleDisabled.size === 1 ? 'desligada' : 'desligadas'})</button></p>` : ''}
    <p class="blur-row"><label for="bg-cover-blur"><strong>Desfoque da capa de fundo</strong></label>
    <input type="range" id="bg-cover-blur" min="0" max="100" step="1" value="${coverBgBlur}" aria-label="Intensidade do desfoque da capa do álbum de fundo">
    <span class="muted" id="bg-cover-blur-val">${coverBgBlur}px</span></p>
    <p class="blur-row"><label for="bg-blur"><strong>Desfoque do fundo</strong></label>
    <input type="range" id="bg-blur" min="0" max="40" step="1" value="${bgBlur}" aria-label="Intensidade do desfoque do vídeo de fundo">
    <span class="muted" id="bg-blur-val">${bgBlur}px</span></p>
    <p class="blur-row"><label for="bg-veil-opacity"><strong>Opacidade do gradiente preto</strong></label>
    <input type="range" id="bg-veil-opacity" min="0" max="100" step="1" value="${bgVeilOpacity}" aria-label="Opacidade do gradiente preto sobre o vídeo de fundo">
    <span class="muted" id="bg-veil-val">${bgVeilOpacity}%</span></p>
    <h3 class="stats-title">Tamanho da interface</h3>
    <div class="ui-scale-row">
      <button class="ui-scale-btn" id="ui-scale-minus" aria-label="Diminuir o tamanho da interface" ${uiScale <= UI_SCALE_MIN ? 'disabled' : ''}>−</button>
      <input type="range" id="ui-scale" min="${UI_SCALE_MIN}" max="${UI_SCALE_MAX}" step="5" value="${uiScale}" aria-label="Tamanho da interface">
      <button class="ui-scale-btn" id="ui-scale-plus" aria-label="Aumentar o tamanho da interface" ${uiScale >= UI_SCALE_MAX ? 'disabled' : ''}>+</button>
      <span class="ui-scale-val" id="ui-scale-val">${uiScale}%</span>
    </div>
    ${installAppHTML()}
`;
  bindInstallButton();
  const setUiScale = v => {
    uiScale = Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, Math.round(v / 5) * 5));
    localStorage.setItem('soh-ui-scale', String(uiScale));
    applyUiScale(true);
    const slider = $('#ui-scale'); if (slider) slider.value = uiScale;
    const val = $('#ui-scale-val'); if (val) val.textContent = uiScale + '%';
    const minus = $('#ui-scale-minus'); if (minus) minus.disabled = uiScale <= UI_SCALE_MIN;
    const plus = $('#ui-scale-plus'); if (plus) plus.disabled = uiScale >= UI_SCALE_MAX;
  };
  const uiSlider = $('#ui-scale');
  if (uiSlider) uiSlider.oninput = e => setUiScale(parseInt(e.target.value, 10) || 100);
  const uiMinus = $('#ui-scale-minus'); if (uiMinus) uiMinus.onclick = () => setUiScale(uiScale - 5);
  const uiPlus = $('#ui-scale-plus'); if (uiPlus) uiPlus.onclick = () => setUiScale(uiScale + 5);
  const blurInput = $('#bg-blur');
  if (blurInput) blurInput.oninput = e => { bgBlur = parseInt(e.target.value, 10) || 0; localStorage.setItem('soh-bg-blur', String(bgBlur)); $('#bg-blur-val').textContent = bgBlur + 'px'; applyBgBlur(); };
  const veilInput = $('#bg-veil-opacity');
  if (veilInput) veilInput.oninput = e => { bgVeilOpacity = Math.min(100, Math.max(0, parseInt(e.target.value, 10) || 0)); localStorage.setItem('soh-bg-veil-opacity', String(bgVeilOpacity)); $('#bg-veil-val').textContent = bgVeilOpacity + '%'; applyBgVeil(); };
  const coverBlurInput = $('#bg-cover-blur');
  if (coverBlurInput) coverBlurInput.oninput = e => { coverBgBlur = Math.min(100, Math.max(0, parseInt(e.target.value, 10) || 0)); localStorage.setItem('soh-bg-cover-blur', String(coverBgBlur)); $('#bg-cover-blur-val').textContent = coverBgBlur + 'px'; applyCoverBgOptions(); };
}

/* --- aba Reprodutor (pedido de Luigy em 30/12/2026), dividida
   em duas subcategorias: Reprodutor padrão (transição entre
   músicas, duração e equalizador) e Tela cheia (letra, layout,
   palco, posição das informações e visualização da capa) —
   para não poluir a interface do reprodutor, lá fica só o atalho
   para cá, que já abre na subcategoria Tela cheia. Valem na
   hora, inclusive com o reprodutor aberto atrás desta janela. --- */
function renderPlayerSettings() {
  const switchRow = (option, label, on) => `
    <p class="sync-row"><span class="sync-label">${label}</span><button class="switch ${on ? 'on' : ''}" data-player-switch="${option}" role="switch" aria-checked="${on}" aria-label="${label}"><span class="switch-knob"></span></button><span class="sync-state">${on ? 'ligado' : 'desligado'}</span></p>`;
  const layoutOpt = (value, title, desc) => `
    <button class="pos-option ${expandedLyricsLayout === value ? 'on' : ''}" data-player-layout="${value}" role="radio" aria-checked="${expandedLyricsLayout === value}">
      <span class="pos-dot" aria-hidden="true"></span>
      <span class="pick-main"><strong>${title}</strong><span class="muted">${desc}</span></span>
    </button>`;
  const infoPosOpt = (value, title, desc) => `
    <button class="pos-option ${expandedInfoPos === value ? 'on' : ''}" data-player-infopos="${value}" role="radio" aria-checked="${expandedInfoPos === value}">
      <span class="pos-dot" aria-hidden="true"></span>
      <span class="pick-main"><strong>${title}</strong><span class="muted">${desc}</span></span>
    </button>`;
  const transOpt = (value, title, desc) => `
    <button class="pos-option ${transitionMode === value ? 'on' : ''}" data-transitionmode="${value}" role="radio" aria-checked="${transitionMode === value}">
      <span class="pos-dot" aria-hidden="true"></span>
      <span class="pick-main"><strong>${title}</strong><span class="muted">${desc}</span></span>
    </button>`;
  const discOpt = (value, title, desc) => `
    <button class="pos-option ${expandedDiscMode === value ? 'on' : ''}" data-player-disc="${value}" role="radio" aria-checked="${expandedDiscMode === value}">
      <span class="pos-dot" aria-hidden="true"></span>
      <span class="pick-main"><strong>${title}</strong><span class="muted">${desc}</span></span>
    </button>`;
  const sub = (value, icon, label) => `
      <button class="file-subtab ${playerTab === value ? 'on' : ''}" data-playertab="${value}" role="tab" aria-selected="${playerTab === value}">${icon} ${label}</button>`;
  const standardHTML = `
    <h3 class="stats-title">Transição entre músicas</h3>
    <div class="pos-options" role="radiogroup" aria-label="Transição entre músicas">
      ${transOpt('none', 'Sem transição', 'Corte seco de uma música para a outra, como era.')}
      ${transOpt('fade-in', 'Fade in', 'A próxima música entra subindo o volume.')}
      ${transOpt('fade-out', 'Fade out', 'A música atual sai baixando o volume antes da próxima.')}
      ${transOpt('crossfade', 'Fade in + fade out (crossfade)', 'As duas se cruzam: a atual sai e a próxima entra ao mesmo tempo.')}
    </div>
    <h3 class="stats-title">Duração da transição</h3>
    <div class="ui-scale-row">
      <label for="transition-seconds" class="muted">Segundos</label>
      <input type="range" id="transition-seconds" min="1" max="12" step="1" value="${transitionSeconds}" aria-label="Duração da transição em segundos" ${transitionMode === 'none' ? 'disabled' : ''}>
      <span class="ui-scale-val" id="transition-seconds-val">${transitionSeconds}s</span>
    </div>
    <h3 class="stats-title">Equalizador</h3>
    <p class="sync-row"><span class="sync-label">Equalizador</span><button class="switch ${eqOn ? 'on' : ''}" data-eq-toggle role="switch" aria-checked="${eqOn}" aria-label="Equalizador"><span class="switch-knob"></span></button><span class="sync-state" id="eq-state">${eqOn ? 'ligado' : 'desligado'}</span></p>
    <div class="eq-wrap ${eqOn ? '' : 'eq-off'}">
      <div class="eq-presets" role="radiogroup" aria-label="Presets do equalizador">
        ${EQ_PRESETS.map(p => `<button class="chip ${eqPreset === p.id ? 'on' : ''}" data-eq-preset="${p.id}" role="radio" aria-checked="${eqPreset === p.id}">${p.label}</button>`).join('')}
        <button class="chip ${eqPreset === 'personalizado' ? 'on' : ''}" data-eq-custom role="radio" aria-checked="${eqPreset === 'personalizado'}" ${eqPreset === 'personalizado' ? '' : 'hidden'} disabled>Personalizado</button>
      </div>
      <div class="eq-bands">
        ${EQ_BANDS.map((freq, i) => `
        <div class="eq-band">
          <span class="eq-val" id="eq-val-${i}">${eqGains[i] > 0 ? '+' : ''}${eqGains[i]}</span>
          <input type="range" class="eq-slider" data-eq-band="${i}" min="${EQ_MIN}" max="${EQ_MAX}" step="1" value="${eqGains[i]}" aria-label="Banda de ${freq >= 1000 ? (freq / 1000) + ' kHz' : freq + ' Hz'}" title="${freq >= 1000 ? (freq / 1000) + ' kHz' : freq + ' Hz'} — clique duas vezes para zerar">
          <span class="eq-freq">${EQ_BAND_LABELS[i]}</span>
        </div>`).join('')}
      </div>
      <p class="blur-row eq-preamp-row"><label for="eq-preamp"><strong>Pré-amplificação</strong></label>
      <input type="range" id="eq-preamp" min="-12" max="6" step="1" value="${eqPreamp}" aria-label="Pré-amplificação em decibéis">
      <span class="muted" id="eq-preamp-val">${eqPreamp > 0 ? '+' : ''}${eqPreamp} dB</span></p>
      <p><button class="btn ghost" data-eq-reset>Zerar bandas</button></p>
    </div>`;
  const fullscreenHTML = `
    <h3 class="stats-title">Letra</h3>
    ${switchRow('lyrics', 'Mostrar a letra sincronizada', expandedLyricsOn)}
    <h3 class="stats-title">Layout da letra</h3>
    <div class="pos-options" role="radiogroup" aria-label="Layout da letra">
      ${layoutOpt('classico', 'Clássico', 'Painel à direita, linha atual em destaque rolando junto.')}
      ${layoutOpt('karaoke', 'Karaokê', 'Centralizada e grande, num painel mais largo.')}
      ${layoutOpt('atual', 'Só a linha atual', 'Só a linha do momento, bem grande no meio do painel.')}
    </div>
    <h3 class="stats-title">Palco</h3>
    ${switchRow('cover', 'Mostrar a capa', expandedCoverOn)}
    ${switchRow('title', 'Mostrar o título', expandedTitleOn)}
    ${switchRow('info', 'Mostrar as informações (ano, álbum, composição e produtor)', expandedInfoOn)}
    ${switchRow('info-window', 'Janela transparente das informações', expandedInfoWindowOn)}
    ${switchRow('spectrum', 'Audio spectrum atrás do palco', expandedSpectrumOn)}
    <h3 class="stats-title">Posição das informações</h3>
    <div class="pos-options" role="radiogroup" aria-label="Posição das informações em relação à foto">
      ${infoPosOpt('side', 'Ao lado da foto', 'À direita da capa, como sempre.')}
      ${infoPosOpt('below', 'Embaixo, pequena', 'Embaixo da capa e da letra, em tamanho menor.')}
      ${infoPosOpt('above', 'Em cima', 'Acima da capa, centrada no palco.')}
      ${infoPosOpt('left', 'À esquerda da foto', 'À esquerda da capa, alinhada para ela.')}
    </div>
    <h3 class="stats-title">Visualização da capa</h3>
    <div class="pos-options" role="radiogroup" aria-label="Visualização da capa">
      ${discOpt('off', 'Capa quadrada', 'A capa do álbum, como sempre.')}
      ${discOpt('vinyl', 'Vinil rodando', 'A capa vira o selo de um vinil girando enquanto toca.')}
      ${discOpt('cd', 'CD rodando', 'A capa vira um CD girando enquanto toca.')}
    </div>`;
  $('#set-body').innerHTML = `
    <div class="file-subtabs" role="tablist" aria-label="Subcategorias do reprodutor">
      ${sub('standard', ICON.play, 'Reprodutor padrão')}
      ${sub('fullscreen', ICON.layout, 'Tela cheia')}
    </div>
    ${playerTab === 'fullscreen' ? fullscreenHTML : standardHTML}`;
  const transSlider = $('#transition-seconds');
  if (transSlider) transSlider.oninput = e => {
    transitionSeconds = Math.min(12, Math.max(1, parseInt(e.target.value, 10) || 4));
    localStorage.setItem('soh-transition-seconds', String(transitionSeconds));
    const val = $('#transition-seconds-val'); if (val) val.textContent = transitionSeconds + 's';
  };
  /* equalizador: arrastar uma banda liga o equalizador e vale na
     hora, sem redesenhar a aba (o arrasto não pode ser cortado);
     só os rótulos e os chips acompanham */
  const paintEqOn = () => {
    const toggle = document.querySelector('[data-eq-toggle]');
    if (toggle) {
      toggle.classList.toggle('on', eqOn);
      toggle.setAttribute('aria-checked', eqOn);
    }
    const state = $('#eq-state');
    if (state) state.textContent = eqOn ? 'ligado' : 'desligado';
    const wrap = document.querySelector('.eq-wrap');
    if (wrap) wrap.classList.toggle('eq-off', !eqOn);
  };
  document.querySelectorAll('[data-eq-band]').forEach(slider => {
    const paintBand = () => {
      const i = Number(slider.dataset.eqBand);
      const val = $('#eq-val-' + i);
      if (val) val.textContent = (eqGains[i] > 0 ? '+' : '') + eqGains[i];
      document.querySelectorAll('[data-eq-preset]').forEach(chip => {
        chip.classList.remove('on');
        chip.setAttribute('aria-checked', 'false');
      });
      const custom = document.querySelector('[data-eq-custom]');
      if (custom) {
        custom.hidden = false;
        custom.classList.add('on');
        custom.setAttribute('aria-checked', 'true');
      }
      paintEqOn();
    };
    slider.oninput = () => {
      setEqBand(Number(slider.dataset.eqBand), slider.value);
      paintBand();
    };
    slider.ondblclick = () => {
      slider.value = '0';
      setEqBand(Number(slider.dataset.eqBand), 0);
      paintBand();
    };
  });
  const eqPreampSlider = $('#eq-preamp');
  if (eqPreampSlider) eqPreampSlider.oninput = () => {
    eqPreamp = Math.min(6, Math.max(-12, parseInt(eqPreampSlider.value, 10) || 0));
    eqOn = true;
    saveEq();
    ensureEqGraph();
    const val = $('#eq-preamp-val');
    if (val) val.textContent = (eqPreamp > 0 ? '+' : '') + eqPreamp + ' dB';
    paintEqOn();
  };
}

/* instalar como app: mora na aba Interface (pedido de Luigy em
   30/12/2026, saindo da aba Conta) */
const installAppHTML = () => `
    <h3 class="stats-title">Instalar como app</h3>
    <p><button class="btn" id="install-app" ${deferredInstallPrompt && !isStandaloneApp() ? '' : 'hidden'}>Instalar o State of HIStory</button></p>
    <p class="muted" id="install-done" ${isStandaloneApp() ? '' : 'hidden'}>Você já está usando o aplicativo instalado.</p>
    <p class="muted" id="install-hint" ${deferredInstallPrompt || isStandaloneApp() ? 'hidden' : ''}>Se o botão não aparecer: no <strong>Android (Chrome)</strong>, menu ⋮ → “Instalar app” ou “Adicionar à tela inicial”. No <strong>Windows (Chrome/Edge)</strong>, ícone de instalar na barra de endereço ou menu → “Instalar State of HIStory”. No <strong>iPhone (Safari)</strong>, Compartilhar → “Adicionar à Tela de Início”.</p>`;
function bindInstallButton() {
  const installBtn = $('#install-app');
  if (installBtn) installBtn.onclick = async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    try { await deferredInstallPrompt.userChoice; } catch {}
    deferredInstallPrompt = null;
    installBtn.hidden = true;
  };
}

/* --- aba Conta --- */
function renderAccountSettings() {
  $('#set-body').innerHTML = `
    <h3 class="stats-title">Conta e sincronização das estatísticas</h3>
    <p class="notice">Opcional: com uma conta gratuita no <strong>Supabase</strong> (projeto seu), as <strong>estatísticas de audição</strong> sincronizam entre celular, computador e perfis — login por <strong>link no e-mail</strong>, sem senha. Só as estatísticas sobem: <strong>áudios, fotos e clipes continuam só neste navegador</strong>. Sem configurar nada, tudo segue como hoje, só local. O passo a passo para criar o projeto está no arquivo <strong>SINCRONIZACAO.md</strong> do repositório; depois é colar aqui a <strong>URL do projeto</strong> e a chave <strong>publishable/anon</strong> (a pública — nunca a secret/service_role).</p>
    <div class="sync-form">
      <label>URL do projeto Supabase
        <input type="url" id="sync-url" placeholder="https://seuprojeto.supabase.co" value="${esc(syncConfig ? syncConfig.url : '')}" autocomplete="off" spellcheck="false">
      </label>
      <label>Chave publishable/anon
        <input type="text" id="sync-key" placeholder="sb_publishable_… ou eyJ…" value="${esc(syncConfig ? syncConfig.key : '')}" autocomplete="off" spellcheck="false">
      </label>
      <p><button class="btn ghost" id="sync-save-config">Guardar configuração neste aparelho</button></p>
      <label>Seu e-mail (o mesmo em todos os aparelhos)
        <input type="email" id="sync-email" placeholder="voce@exemplo.com" value="${esc(syncSession ? syncSession.email || '' : '')}" autocomplete="email">
      </label>
      <p class="sync-actions">
        <button class="btn" id="sync-login">Enviar link de login</button>
        <button class="btn ghost" id="sync-now" ${syncLoggedIn() ? '' : 'hidden'}>Sincronizar agora</button>
        <button class="btn ghost" id="sync-logout" ${syncLoggedIn() ? '' : 'hidden'}>Sair da conta</button>
      </p>
      <p class="muted" id="sync-status">${esc(syncStatus || (syncLoggedIn()
        ? 'Conta conectada' + (syncSession.email ? ' como ' + syncSession.email : '') + '. A sincronização é automática ao ouvir e ao abrir o site.'
        : syncConfigured()
          ? 'Projeto configurado neste aparelho. Envie o link de login para o seu e-mail e abra o link neste aparelho.'
          : 'Ainda não configurado neste aparelho.'))}</p>
    </div>
`;
  const syncSaveBtn = $('#sync-save-config');
  if (syncSaveBtn) syncSaveBtn.onclick = () => {
    const url = ($('#sync-url').value || '').trim().replace(/\/+$/, '');
    const key = ($('#sync-key').value || '').trim();
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) || !key) {
      setSyncStatus('Confira a URL (https://seuprojeto.supabase.co) e a chave publishable/anon do projeto.');
      return;
    }
    if (/service_role|sb_secret_/i.test(key)) {
      setSyncStatus('Essa é a chave secreta — ela nunca vai no site. Use a publishable/anon.');
      return;
    }
    syncConfig = { url, key };
    save('soh-sync-config', syncConfig);
    setSyncStatus('Configuração guardada neste aparelho. Agora envie o link de login para o seu e-mail.');
  };
  const syncLoginBtn = $('#sync-login');
  if (syncLoginBtn) syncLoginBtn.onclick = async () => {
    const email = ($('#sync-email').value || '').trim();
    if (!syncConfigured()) { setSyncStatus('Guarde primeiro a URL e a chave do projeto, aqui em cima.'); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setSyncStatus('Digite um e-mail válido para receber o link de login.'); return; }
    syncLoginBtn.disabled = true;
    try {
      await syncSendMagicLink(email);
      setSyncStatus('Link enviado para ' + email + '. Abra o e-mail neste aparelho e clique no link — você volta para cá já logado e sincroniza.');
    } catch (err) {
      setSyncStatus('Não deu para enviar o link (' + err.message + '). Confira a URL/chave do projeto e se o endereço do site está liberado no Supabase (Authentication → URL Configuration).');
    } finally { syncLoginBtn.disabled = false; }
  };
  const syncNowBtn = $('#sync-now');
  if (syncNowBtn) syncNowBtn.onclick = async () => {
    syncNowBtn.disabled = true;
    setSyncStatus('Sincronizando…');
    await syncStatsNow('manual');
    syncNowBtn.disabled = false;
  };
  const syncLogoutBtn = $('#sync-logout');
  if (syncLogoutBtn) syncLogoutBtn.onclick = async () => {
    await syncSignOut();
    renderAccountSettings();
  };
}


/* --- Envio de arquivos > Faixas --- */
function renderTrackSettings() {
  const types = [...new Set(tracks.map(t => t.type).filter(Boolean))].sort();
  fileBody().innerHTML = `
    ${bulkBoxHTML('tracks')}
    <p>${[['all','Todas'],['missing','Sem arquivo'],['have','Com arquivo']]
      .map(([v, l]) => `<button class="chip ${setFilter === v ? 'on' : ''}" data-filter="${v}">${l}</button>`).join('')}
      <select id="set-type"><option value="">Tipo: todos</option>${types.map(t => `<option ${t === setType ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
      <input type="search" id="set-search" placeholder="Buscar faixa…" value="${esc(setQuery)}"></p>
    <div id="set-list"></div>`;
  renderSettings();
  $('#set-search').oninput = e => { setQuery = e.target.value; renderSettings(); };
  $('#set-type').onchange = e => { setType = e.target.value; renderSettings(); };
}
function renderSettings() {
  const q = setQuery.toLowerCase();
  const list = tracks.filter(t =>
    (!q || [t.title, t.album, t.id].join(' ').toLowerCase().includes(q)) &&
    (!setType || t.type === setType) &&
    (setFilter === 'all' || (setFilter === 'missing' && !hasSource(t)) ||
     (setFilter === 'have' && hasSource(t))));
  $('#set-list').innerHTML = `<p class="muted">${list.length} faixas</p>` + list.slice(0, 300).map(t => `
    <div class="set-row">
      <div><strong>${qual(t.title)}</strong><div class="muted">${esc(split(t.album)[0] || t.era)}${t.type ? ' · ' + esc(t.type) : ''} · ${uploads.has(t.id) ? 'arquivo seu' : 'sem arquivo'}</div></div>
      <label class="file">${uploads.has(t.id) ? 'Trocar áudio' : 'Upar áudio'}<input type="file" accept="audio/*,video/mpeg,.mpeg,.mpg,.mpe,.mpa,.mp2,.mp1" data-audiofile="${t.id}"></label>
      ${hasSource(t) ? `<button class="btn ghost" data-remove="${t.id}">Remover</button>` : '<span></span>'}
    </div>`).join('') + (list.length > 300 ? '<p class="muted">Mostrando 300 — refine a busca.</p>' : '');
}

/* --- Envio de arquivos > Videoclipes --- */
/* clipe upado de um item da lista (por videoKey, ou pelo trackId dos
   clipes upados em lote antes da lista existir) */
function clipForVideo(v) {
  return bgClips.find(c => c.videoKey === musicVideoSlug(v))
    || bgClips.find(c => c.trackId && c.trackId === v.trackId) || null;
}
const musicVideoSlug = v => slugify(v.title);
/* deslocamento que vale na sincronia: só o parâmetro fixo do
   videoclipe, embutido acima. Ajuste manual antigo guardado no
   navegador (offset/offsetManual) é ignorado e apagado em
   normalizeBgClips — nada vence o valor fixo, e ele vale sempre,
   sem depender da duração detectada do arquivo upado. */
function effectiveClipOffset(v) {
  return v && v.sync && isFinite(v.sync.offset) ? v.sync.offset : 0;
}
/* posição do clipe para uma posição da música: com mapa de
   trechos (Thriller), cada trecho da faixa aponta para o corte
   certo do curta e o fundo pula na virada; sem mapa, é a posição
   da música + deslocamento fixo. O mapa só vale para o curta
   completo: se o arquivo upado for uma versão curta (duração
   conhecida menor que 10 min), usa deslocamento 0, porque os
   cortes do mapa não existem nela. Duração desconhecida/infinita
   aplica o mapa (é o arquivo grande do YouTube). */
function clipTimeForTrack(v, trackTime, clipDuration) {
  const seg = v && v.sync && Array.isArray(v.sync.segments) ? v.sync.segments : null;
  if (seg && seg.length) {
    if (isFinite(clipDuration) && clipDuration > 0 && clipDuration < 600) return trackTime;
    let start = seg[0];
    for (const item of seg) { if (trackTime >= item[0]) start = item; else break; }
    return start[1] + (trackTime - start[0]);
  }
  return trackTime + effectiveClipOffset(v);
}
function normalizeBgClips() {
  let changed = false;
  for (const c of bgClips) {
    /* parâmetro de deslocamento é fixo no código: apaga qualquer
       ajuste manual guardado de versões anteriores */
    if ('offset' in c || 'offsetManual' in c) { delete c.offset; delete c.offsetManual; changed = true; }
    if (c.videoKey) continue;
    /* nome do arquivo manda (clipe baixado do YouTube com nome
       completo liga na faixa dele); trackId antigo é o reserva */
    const v = matchMusicVideo(fileSlug(c.name).replace(/^(fundo|background|clipe|videoclipe)-/, ''))
      || MUSIC_VIDEOS.find(x => c.trackId && x.trackId === c.trackId);
    if (v) { c.videoKey = musicVideoSlug(v); c.trackId = v.trackId; changed = true; }
  }
  if (changed) saveBgClips();
}
function renderVideoSettings() {
  normalizeBgClips();
  const withClip = MUSIC_VIDEOS.filter(v => clipForVideo(v));
  const q = videoQuery.toLowerCase();
  const list = MUSIC_VIDEOS.filter(v =>
    (!q || v.title.toLowerCase().includes(q) || v.group.toLowerCase().includes(q)) &&
    (videoFilter === 'all' || (videoFilter === 'have' && clipForVideo(v)) || (videoFilter === 'missing' && !clipForVideo(v))));
  const extras = bgClips.filter(c => !MUSIC_VIDEOS.some(v => clipForVideo(v) === c));
  const row = v => {
    const clip = clipForVideo(v);
    const isDefault = !clip && v.trackId === 'OTW1';
    return `
    <div class="video-row${clip || isDefault ? '' : ' dim'}">
      ${clip ? `<video class="video-thumb" data-bgpreview="${esc(clip.id)}" muted loop playsinline preload="metadata"></video>`
        : isDefault ? '<video class="video-thumb" src="assets/home-background.mp4" poster="assets/home-background-poster.jpg" muted loop playsinline preload="metadata"></video>'
        : `<div class="video-thumb placeholder">${ICON.film}</div>`}
      <div><strong>${qual(v.title)}</strong>
        <div class="muted">${v.year} · ${esc(v.group)} · ${clip ? 'seu clipe, ligado à faixa' : isDefault ? 'clipe padrão do projeto, já acompanha a faixa' : 'sem clipe ainda'} · nome no lote: <code>${musicVideoSlug(v)}.mp4</code></div>
        ${v.sync && v.sync.segments ? `<div class="muted">Sincronia por <strong>trechos com cortes</strong>: ${v.sync.segments.length} trechos mapeados da faixa para o curta (clipe ${v.sync.clip} · faixa ${v.sync.track})</div>`
        : v.sync ? `<div class="muted">Deslocamento fixo da sincronia: <strong>${v.sync.offset}s</strong> (clipe ${v.sync.clip} · faixa ${v.sync.track})</div>` : ''}
        ${clip && !syncBg ? '<div class="muted">Sincronia desligada (aba Interface) — o fundo fica na rotação.</div>' : ''}
        ${clip && syncBg && currentId === v.trackId && audio.src ? `<div class="muted">${bgMode === 'sync' && bgSyncClipId === clip.id
          ? `Sincronia ativa agora: música em ${fmt(audio.currentTime)} · clipe em ${fmt(bgVideo.currentTime)} · alvo ${fmt(clipTimeForTrack(v, audio.currentTime, bgVideo.duration))}`
          : 'Esta faixa está tocando, mas a sincronia não ligou para este clipe.'}</div>` : ''}
      </div>
      <span class="video-actions">
        <label class="file">${clip ? 'Trocar clipe' : 'Upar clipe'}<input type="file" accept="video/*" data-videofile="${musicVideoSlug(v)}"></label>
        ${clip ? `<button class="btn ghost" data-removeclip="${esc(clip.id)}">Remover</button>` : ''}
      </span>
    </div>`;
  };
  fileBody().innerHTML = `
    ${bulkBoxHTML('videos')}
    <p>${[['all', `Todos (${MUSIC_VIDEOS.length})`], ['have', `Com clipe (${withClip.length})`], ['missing', `Sem clipe (${MUSIC_VIDEOS.length - withClip.length})`]]
      .map(([v, l]) => `<button class="chip ${videoFilter === v ? 'on' : ''}" data-videofilter="${v}">${l}</button>`).join('')}
      <input type="search" id="video-search" placeholder="Buscar videoclipe…" value="${esc(videoQuery)}"></p>
    <div id="video-list">${[...new Set(list.map(v => v.group))].map(g =>
      `<h3 class="video-group">${esc(g)}</h3>` + list.filter(v => v.group === g).map(row).join('')).join('')
      || '<p class="muted">Nenhum videoclipe nessa busca.</p>'}</div>
    <h3 class="video-group">Outros clipes de fundo (rotação)</h3>
    <p class="muted">Estes passam atrás da tela inicial um depois do outro quando nenhuma faixa com clipe está tocando em sincronia.</p>
    <p>${bgClips.length ? '<button class="btn ghost" data-removebg>Remover todos os meus clipes e voltar ao padrão</button>' : ''}</p>
    <div class="video-row">
      <video class="video-thumb" src="assets/home-background.mp4" poster="assets/home-background-poster.jpg" muted loop playsinline preload="metadata"></video>
      <div><strong>Clipe padrão do projeto</strong><div class="muted">Don't Stop 'Til You Get Enough · ${bgClips.length ? 'não está na rotação — os seus clipes estão passando' : 'em uso agora, atrás da tela inicial'}</div></div>
      <span></span>
    </div>
    ${extras.map((c, i) => `
    <div class="video-row">
      <video class="video-thumb" data-bgpreview="${esc(c.id)}" muted loop playsinline preload="metadata"></video>
      <div><strong>${esc(c.name)}</strong><div class="muted">clipe de fundo ${i + 1} de ${extras.length} · rotação, sem faixa ligada</div></div>
      <button class="btn ghost" data-removeclip="${esc(c.id)}">Remover</button>
    </div>`).join('')}
    ${extras.length ? '' : '<p class="muted">Nenhum clipe extra de rotação — os da lista acima também entram na rotação quando a sincronia está desligada.</p>'}`;
  document.querySelectorAll('.video-thumb').forEach(v => v.style.filter = `blur(${Math.round(bgBlur / 3)}px)`);
  document.querySelectorAll('[data-bgpreview]').forEach(async v => {
    const blob = await idb('get', bgBlobKey(v.dataset.bgpreview)).catch(() => null);
    if (blob) { v.src = URL.createObjectURL(blob); }
  });
  const search = $('#video-search');
  if (search) search.oninput = e => { videoQuery = e.target.value; const pos = e.target.selectionStart; renderVideoSettings(); const el = $('#video-search'); el.focus(); el.setSelectionRange(pos, pos); };
}

/* --- Envio de arquivos > Imagens --- */
let photoItemsCache = null;
function photoItems() {
  if (photoItemsCache) return photoItemsCache;
  const editions = Object.entries(EDITIONS).flatMap(([base, list]) => list.filter(v => v !== base));
  /* capas que as listagens pedem mas não tinham item p/ upar foto:
     álbum fora da lista principal (The Wiz, Inédita) e single fora
     da fileira de singles (Shout, What More Can I Give, remixes
     de lado B…) — sem item, a foto não tinha onde entrar e a
     faixa ficava no placeholder (30/12/2026) */
  const extraAlbums = tracks.map(t => trackCoverOf(t))
    .filter(([name, cat]) => cat === 'album').map(([name]) => name);
  const extraSingles = tracks.filter(t => (t.kinds || []).includes('single')).map(t => t.title);
  const extraPromos = tracks.filter(t => (t.kinds || []).includes('promo')).map(t => t.title);
  photoItemsCache = [
    ['album', 'Álbuns', [...MOTOWN_ALBUMS.map(a => a.name), ...albums.map(a => a.name), ...extraAlbums]],
    ['guestalbum', 'Michael & Jacksons', [...JACKSON5_ALBUMS, ...THE_JACKSONS_ALBUMS].map(a => a.name)],
    ['edition', 'Edições e extras', editions],
    ['single', 'Singles', [...singles.map(t => t.title), ...extraSingles]],
    ['promo', 'Singles promocionais', [...promos.map(t => t.title), ...extraPromos]],
    ['compilation', 'Coletâneas', compilations.map(c => c.name)],
    ['kingofpop', 'King of Pop (países)', KOP.map(v => v.name)],
    ['guest', 'Participações', guests.map(t => t.title)],
    ['producer', 'Produtores', producers.map(p => p.name)],
    ['composer', 'Compositores', composers.map(p => p.name)],
  ].map(([cat, label, names]) => ({
    cat, label,
    items: [...new Set(names)].map(name => ({ cat, label, name, round: cat === 'producer' || cat === 'composer' })),
  }));
  return photoItemsCache;
}

/* ---------- upload em lote pelo nome do arquivo ----------
   Fotos e videoclipes: nome separado por traços, sem acento, caixa
   baixa — "off-the-wall.jpg", "dont-stop-til-you-get-enough.mp4".
   Faixas: nome separado por espaços, como os arquivos de áudio —
   "Billie Jean.mp3", "Don't Stop 'Til You Get Enough.mp3"
   (traços também são aceitos).
   Maiúsculas e acentos são normalizados nos três casos.
   Nome repetido entre categorias (álbum × single) ou faixas de mesmo
   título NÃO é aplicado em silêncio: entra como ambíguo no resultado,
   com a instrução de renomear com prefixo (single-off-the-wall.jpg,
   album-off-the-wall.jpg, "THR6 Billie Jean.mp3"). */
const batchResults = { tracks: '', videos: '', photos: '' };
const slugify = s => String(s || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/['’`]/g, '')
  .replace(/&/g, ' e ')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const fileSlug = name => slugify(String(name || '').replace(/\.[^.]+$/, ''));
/* candidatos do nome: inteiro, sem número de faixa no começo
   ("01 Billie Jean", "01-billie-jean"), sem "Michael Jackson" no
   começo ou no fim ("Michael Jackson - Billie Jean",
   "Billie Jean - Michael Jackson") */
function slugCandidates(slug) {
  const out = [slug];
  const add = c => { if (c && !out.includes(c)) out.push(c); };
  add(slug.replace(/^\d{1,2}-/, ''));
  /* nomes comuns de arquivo baixado do YouTube: "Michael Jackson's
     Thriller", "Thriller (Official Video)", "Billie Jean (Official
     4K Video)", "Michael Jackson - Thriller (Official Video)
     [sOnqjkJTMaA]" (yt-dlp põe o ID do vídeo no fim),
     "... (Official Video) [4K Remaster]". Limpa artista e
     qualificadores em rodadas, até sobrar só o título — sem isso o
     clipe entra como fundo de rotação, sem faixa ligada, e a
     sincronia nunca liga para ele. */
  for (let round = 0; round < 6; round++) {
    for (const c of [...out]) {
      add(c.replace(/^michael-jacksons?-/, '').replace(/-michael-jacksons?$/, ''));
      /* qualificadores no fim, um por rodada: official, video,
         audio, music, lyric, 4k, hd, remaster, restored… */
      add(c.replace(/-(official|video|audio|music|lyric|lyrics|4k|8k|hd|uhd|remaster|remastered|restored|mv|clip|short|film|full|version|edit)$/, ''));
      /* ID do YouTube no fim: token longo com letra e número, ou
         de 11 caracteres (o slug já perdeu maiúsculas e símbolos) */
      const m = /-([a-z0-9]{8,})$/.exec(c);
      if (m && (/\d/.test(m[1]) && /[a-z]/.test(m[1]) || m[1].length === 11))
        add(c.slice(0, -m[1].length - 1));
    }
  }
  return [...new Set(out)].filter(Boolean);
}
/* casa o nome de um clipe com um videoclipe da lista: primeiro pelos
   candidatos limpos acima; se não der, pelo título como trecho
   inteiro do nome ("...-thriller-..."), valendo o título mais longo
   e só quando é único — nome de download com ruído em volta ainda
   liga na faixa certa, em vez de ficar solto na rotação. */
function matchMusicVideo(slug) {
  const cands = slugCandidates(slug);
  const exact = MUSIC_VIDEOS.find(x => cands.includes(musicVideoSlug(x)) || cands.includes(slugify(x.trackId)));
  if (exact) return exact;
  const padded = '-' + slug + '-';
  const hits = MUSIC_VIDEOS.filter(x => padded.includes('-' + musicVideoSlug(x) + '-'));
  if (!hits.length) return null;
  hits.sort((a, b) => musicVideoSlug(b).length - musicVideoSlug(a).length);
  if (hits.length > 1 && musicVideoSlug(hits[0]).length === musicVideoSlug(hits[1]).length) return null;
  return hits[0];
}
function aliasIndex(entries) {
  /* entries: [{item, aliases, weak}] -> {strong, weak} Map slug -> [item,...].
     Nome exato (strong) vence apelido (weak: arquivo do projeto, título
     sem o qualificador): billie-jean.mp3 é a Billie Jean, não as versões. */
  const build = pick => {
    const map = new Map();
    for (const e of entries) for (const a of pick(e) || []) {
      if (!a) continue;
      if (!map.has(a)) map.set(a, []);
      if (!map.get(a).includes(e.item)) map.get(a).push(e.item);
    }
    return map;
  };
  return { strong: build(e => e.aliases), weak: build(e => e.weak) };
}
/* casa um arquivo: {status:'ok',item} | {status:'ambiguous',items} | {status:'unknown'} */
function matchBySlug(index, slug, filter = null) {
  for (const map of [index.strong, index.weak]) {
    for (const cand of slugCandidates(slug)) {
      let hits = map.get(cand);
      if (filter && hits) hits = hits.filter(filter);
      if (hits && hits.length === 1) return { status: 'ok', item: hits[0] };
      if (hits && hits.length > 1) return { status: 'ambiguous', items: hits };
    }
  }
  return { status: 'unknown' };
}
const CAT_PREFIXES = {
  album: ['album', 'albuns'], edition: ['edicao', 'edition', 'edicoes'],
  single: ['single', 'singles'], promo: ['promo', 'promocional', 'single-promocional'],
  compilation: ['coletanea', 'compilation', 'coletaneas'],
  kingofpop: ['king-of-pop', 'kop'], guest: ['participacao', 'guest', 'participacoes'],
  producer: ['produtor', 'producer', 'produtores'], composer: ['compositor', 'composer', 'compositores'],
};
function photoAliasIndex() {
  const entries = [];
  /* título sem o qualificador entre parênteses/barra: a foto
     costuma vir nomeada pelo título puro ("get-it.jpg" para
     "Get It (Stevie Wonder Song)", "say-say-say.jpg", "cheater.jpg")
     — sem isso ela entrava como não reconhecida e a capa ficava
     no placeholder (30/12/2026) */
  const baseName = name => name.split('|')[0].replace(/\s*\([^)]*\)\s*$/, '').trim();
  for (const c of photoItems()) for (const i of c.items) {
    const key = coverKey(i.cat, i.name);
    const weak = [];
    const bundled = bundledCover(key);
    if (bundled) weak.push(fileSlug(bundled.split('/').pop()));
    if (i.cat === 'kingofpop') weak.push(slugify(i.name.replace(/^King of Pop — /, '')));
    const base = baseName(i.name);
    if (base && base !== i.name) weak.push(slugify(base));
    /* participação: a foto também vem nomeada pelo álbum de onde
       a faixa saiu ou por artista + título/álbum ("characters.jpg",
       "stevie-wonder-get-it.jpg", "stevie-wonder-characters.jpg").
       Álbum com duas participações (Pipes of Peace) fica ambíguo,
       como deve ser */
    if (i.cat === 'guest') for (const t of guests.filter(x => x.title === i.name)) {
      for (const alb of split(t.album)) {
        weak.push(slugify(alb), slugify(baseName(alb)));
        if (t.artist) weak.push(slugify(t.artist + '-' + alb), slugify(t.artist + '-' + baseName(alb)));
      }
      if (t.artist) weak.push(slugify(t.artist + '-' + i.name), slugify(t.artist + '-' + base));
    }
    entries.push({ item: i, aliases: [slugify(i.name)], weak });
  }
  return aliasIndex(entries);
}
function matchPhoto(slug) {
  const index = photoAliasIndex();
  for (const cand of slugCandidates(slug)) {
    for (const [cat, prefixes] of Object.entries(CAT_PREFIXES)) {
      for (const pre of prefixes) {
        if (cand.startsWith(pre + '-')) {
          const rest = cand.slice(pre.length + 1);
          const m = matchBySlug(index, rest, i => i.cat === cat);
          if (m.status !== 'unknown') return m;
          /* king-of-pop-hungria: o nome já começa com king-of-pop */
          if (cat === 'kingofpop') {
            const full = matchBySlug(index, cand, i => i.cat === cat);
            if (full.status !== 'unknown') return full;
          }
        }
      }
    }
  }
  return matchBySlug(index, slug);
}
function trackAliasIndex() {
  return aliasIndex(tracks.map(t => {
    const aliases = [slugify(t.title), slugify(t.id), slugify(t.id + '-' + t.title)];
    const base = t.title.split('|')[0].replace(/\s*\([^)]*\)\s*$/, '');
    const weak = base && base !== t.title ? [slugify(base)] : [];
    for (const alb of split(t.album)) aliases.push(slugify(alb + '-' + t.title));
    if (t.artist && t.artist !== 'Michael Jackson') aliases.push(slugify(t.artist + '-' + t.title));
    return { item: t, aliases, weak };
  }));
}
const matchTrack = slug => matchBySlug(trackAliasIndex(), slug);
function batchResultHTML(kind, applied, ambiguous, unknown) {
  const list = (title, rows) => rows.length
    ? `<details ${rows.length <= 12 ? 'open' : ''}><summary>${title} (${rows.length})</summary><ul>${rows.map(r => `<li>${r}</li>`).join('')}</ul></details>` : '';
  batchResults[kind] = `<div class="batch-result" role="status">
    <p><strong>Resultado do lote:</strong> ${applied.length} aplicado(s) · ${ambiguous.length} ambíguo(s), não aplicado(s) · ${unknown.length} não reconhecido(s).</p>
    ${list('Aplicados', applied)}${list('Ambíguos — renomeie com prefixo e upe de novo', ambiguous)}${list('Não reconhecidos', unknown)}
  </div>`;
  return batchResults[kind];
}
function bulkBoxHTML(kind) {
  const conf = {
    photos: {
      label: 'Upar várias fotos de uma vez', accept: 'image/*', attr: 'data-bulk-photos',
      help: `Selecione várias imagens de uma vez: cada uma vai para o item do nome do arquivo, separado por traços — <code>off-the-wall.jpg</code>, <code>dont-stop-til-you-get-enough.jpg</code>, <code>quincy-jones.jpg</code>, <code>king-of-pop-hungria.jpg</code>. Nome que existe em mais de uma categoria (álbum e single <em>Off the Wall</em>, <em>Thriller</em>, <em>Bad</em>…) não é aplicado sozinho: renomeie com a categoria na frente — <code>album-off-the-wall.jpg</code>, <code>single-off-the-wall.jpg</code>, <code>produtor-quincy-jones.jpg</code>.`,
    },
    tracks: {
      label: 'Upar várias faixas de uma vez', accept: 'audio/*,video/mpeg,.mpeg,.mpg,.mpe,.mpa,.mp2,.mp1', attr: 'data-bulk-tracks',
      help: `Selecione vários áudios de uma vez: cada um vai para a faixa do nome do arquivo, separado por espaços — <code>Billie Jean.mp3</code>, <code>Don't Stop 'Til You Get Enough.mp3</code>, <code>Billie Jean (Demo).mp3</code>. Número no começo pode ficar (<code>01 Billie Jean.mp3</code>), e nome com traços também é aceito (<code>billie-jean.mp3</code>). Faixa com título repetido não é aplicada sozinha: renomeie com o ID ou o álbum na frente — <code>THR6 Billie Jean.mp3</code>, <code>Thriller Billie Jean.mp3</code>.`,
    },
    videos: {
      label: 'Upar vários videoclipes de uma vez', accept: 'video/*', attr: 'data-bulk-videos',
      help: `Selecione vários vídeos de uma vez: cada um vai para o videoclipe do nome do arquivo, separado por traços — <code>dont-stop-til-you-get-enough.mp4</code>, <code>billie-jean.mp4</code>, <code>thriller.mp4</code> — e fica ligado à faixa, para a sincronia com o fundo. Clipe que já existe é substituído. Nome sem videoclipe correspondente entra do mesmo jeito, como clipe de fundo na rotação.`,
    },
  }[kind];
  return `<div class="bulk-box">
    <p><label class="file">${conf.label}<input type="file" accept="${conf.accept}" multiple ${conf.attr}></label></p>
    <p class="muted">${conf.help}</p>
    ${batchResults[kind]}
  </div>`;
}
async function bulkPhotos(files) {
  const applied = [], ambiguous = [], unknown = [], seen = new Set();
  for (const file of files) {
    const m = matchPhoto(fileSlug(file.name));
    if (m.status === 'unknown') { unknown.push(esc(file.name)); continue; }
    if (m.status === 'ambiguous') {
      ambiguous.push(`${esc(file.name)} → pode ser ${m.items.map(i => esc(i.label) + ': ' + esc(i.name)).join(' ou ')}`);
      continue;
    }
    const key = coverKey(m.item.cat, m.item.name);
    if (seen.has(key)) { ambiguous.push(`${esc(file.name)} → repetido no lote para ${esc(m.item.label)}: ${esc(m.item.name)} (vale o primeiro)`); continue; }
    seen.add(key);
    await materializeLegacyCover(m.item.name, key);
    await idb('put', 'cover:' + key, file);
    covers.add(key);
    applied.push(`${esc(file.name)} → ${esc(m.item.label)}: ${esc(m.item.name)}`);
  }
  coverURLs.clear(); chronoSpecColorCache.clear();
  save('soh-covers', [...covers]);
  batchResultHTML('photos', applied, ambiguous, unknown);
  hydrateCovers(); updateCoverBg(true); renderPhotoSettings();
}
async function bulkTracks(files) {
  const applied = [], ambiguous = [], unknown = [], seen = new Set();
  for (const file of files) {
    const m = matchTrack(fileSlug(file.name));
    if (m.status === 'unknown') { unknown.push(esc(file.name)); continue; }
    if (m.status === 'ambiguous') {
      ambiguous.push(`${esc(file.name)} → pode ser ${m.items.map(t => esc(t.id) + ' ' + esc(t.title) + ' (' + esc(split(t.album)[0] || t.era) + ')').join(' ou ')}`);
      continue;
    }
    if (seen.has(m.item.id)) { ambiguous.push(`${esc(file.name)} → repetido no lote para ${esc(m.item.id)} ${esc(m.item.title)} (vale o primeiro)`); continue; }
    seen.add(m.item.id);
    const replaced = hasSource(m.item);
    await idb('put', 'audio:' + m.item.id, file);
    uploads.add(m.item.id);
    applied.push(`${esc(file.name)} → ${esc(m.item.id)} ${esc(m.item.title)}${replaced ? ' (substituiu o arquivo anterior)' : ''}`);
  }
  save('soh-uploads', [...uploads]);
  batchResultHTML('tracks', applied, ambiguous, unknown);
  renderTrackSettings();
}
async function bulkVideos(files) {
  normalizeBgClips();
  const applied = [], ambiguous = [], unknown = [];
  for (const file of files) {
    const slug = fileSlug(file.name).replace(/^(fundo|background|clipe|videoclipe)-/, '');
    const v = matchMusicVideo(slug);
    if (v) {
      const existing = clipForVideo(v);
      const id = existing ? existing.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      await idb('put', bgBlobKey(id), file);
      if (existing) { existing.name = file.name; existing.videoKey = musicVideoSlug(v); existing.trackId = v.trackId; }
      else bgClips.push({ id, name: file.name, videoKey: musicVideoSlug(v), trackId: v.trackId });
      applied.push(`${esc(file.name)} → clipe de ${esc(v.title)}${existing ? ' (substituiu o anterior)' : ''}`);
      continue;
    }
    if (bgClips.some(c => c.name.toLowerCase() === file.name.toLowerCase())) {
      ambiguous.push(`${esc(file.name)} → já está na rotação, não duplicado`);
      continue;
    }
    const m = matchTrack(slug);
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    await idb('put', bgBlobKey(id), file);
    bgClips.push({ id, name: file.name, ...(m.status === 'ok' ? { trackId: m.item.id } : {}) });
    if (m.status === 'ok') applied.push(`${esc(file.name)} → clipe de fundo ligado a ${esc(m.item.title)}`);
    else if (m.status === 'ambiguous') { applied.push(`${esc(file.name)} → clipe de fundo`); ambiguous.push(`${esc(file.name)} → título repetido (${m.items.map(t => esc(t.id)).join(', ')}); entrou como fundo sem faixa ligada`); }
    else unknown.push(`${esc(file.name)} → sem videoclipe correspondente; entrou como clipe de fundo na rotação mesmo assim`);
  }
  saveBgClips();
  batchResultHTML('videos', applied, ambiguous, unknown);
  await applyBgVideo(); renderVideoSettings();
}

function renderPhotoSettings() {
  const cats = photoItems();
  fileBody().innerHTML = `
    ${bulkBoxHTML('photos')}
    <p><button class="chip ${photoCat === 'all' ? 'on' : ''}" data-photocat="all">Todas</button>${cats.map(c =>
      `<button class="chip ${photoCat === c.cat ? 'on' : ''}" data-photocat="${c.cat}">${c.label} (${c.items.length})</button>`).join('')}
      <input type="search" id="photo-search" placeholder="Buscar foto…" value="${esc(photoQuery)}"></p>
    <div id="photo-list"></div>`;
  renderPhotoList();
  $('#photo-search').oninput = e => { photoQuery = e.target.value; renderPhotoList(); };
}
function renderPhotoList() {
  const q = photoQuery.toLowerCase();
  const list = photoItems()
    .filter(c => photoCat === 'all' || c.cat === photoCat)
    .flatMap(c => c.items)
    .filter(i => !q || i.name.toLowerCase().includes(q) || i.label.toLowerCase().includes(q));
  $('#photo-list').innerHTML = `<p class="muted">${list.length} fotos</p>` + list.slice(0, 240).map(i => { const key = coverKey(i.cat, i.name); return `
    <div class="photo-row">
      ${coverHTML(i.name, (i.round ? 'round ' : '') + 'photo-thumb', i.cat, true)}
      <div><strong>${qual(i.name)}</strong><div class="muted">${i.label} · ${hasUserCover(key) ? 'foto sua' : bundledCover(key) ? 'foto do projeto' : 'sem foto'}</div></div>
      <label class="file">${hasUserCover(key) ? 'Trocar foto' : 'Upar foto'}<input type="file" accept="image/*" data-coverfile="${esc(key)}"></label>
      ${hasUserCover(key) ? `<button class="btn ghost" data-removecover="${esc(key)}">Remover</button>` : '<span></span>'}
    </div>`; }).join('') + (list.length > 240 ? '<p class="muted">Mostrando 240 — refine a busca ou escolha uma categoria.</p>' : '');
  hydrateCovers($('#photo-list'));
}

$('#open-settings').onclick = () => openSettings();
$('#open-tierlist').onclick = () => {
  tierClearConfirm = false; tierEditing = false; tierRemoveConfirmId = null;
  openTierList();
};
$('#open-stats').onclick = () => openStats();
$('#open-playlists').onclick = () => openPlaylists();
applyPlaylistPos();
function closeModal() {
  $('#modal').hidden = true;
  if (currentPlaylistId) playlistDetail(currentPlaylistId);
}
$('#logo-home').onclick = () => { $('#search').value = ''; home(); };
$('#open-chrono').onclick = () => openChrono();
$('#open-info').onclick = () => { const modal = $('#modal');
  modal.innerHTML = `<div class="sheet"><button class="chip" data-close aria-label="Fechar" title="Fechar">✕</button><div class="logo logo-large" aria-label="State of HIStory"><span class="logo-state">STATE OF</span><span class="logo-history" aria-hidden="true"></span></div><h2>Sobre a coleção</h2>
  <p>${tracks.length} faixas · ${tracks.filter(hasSource).length} na sua coleção · ${albums.length + MOTOWN_ALBUMS.length} álbuns · ${JACKSON5_ALBUMS.length + THE_JACKSONS_ALBUMS.length} álbuns dos Jackson 5/The Jacksons · ${singles.length} singles · ${promos.length} singles promocionais · ${compilations.length} coletâneas · ${guests.length} participações · ${producers.length} produtores · ${composers.length} compositores.</p>
  <p class="muted">Projeto de fã, sem afiliação com o espólio. Nenhum áudio vem embutido: cada pessoa coloca as próprias faixas na engrenagem de configurações, guardadas só no navegador dela.</p></div>`;
  modal.hidden = false; };
$('#search').addEventListener('input', e => e.target.value.trim() ? searchView(e.target.value.trim()) : home());

/* ---------- cliques ---------- */
document.addEventListener('click', async e => {
  if (!e.target.closest('.sort-control')) closeSortMenu();
  const sortToggle = e.target.closest('[data-sort-toggle]');
  if (sortToggle) {
    const menu = sortToggle.closest('.sort-control')?.querySelector('.sort-menu');
    if (menu) {
      menu.hidden = !menu.hidden;
      if (!menu.hidden) {
        const rect = sortToggle.getBoundingClientRect();
        menu.classList.toggle('align-right', rect.left + 320 > window.innerWidth);
      }
      sortToggle.setAttribute('aria-expanded', String(!menu.hidden));
    }
    return;
  }
  const sortOption = e.target.closest('[data-sort-mode]');
  if (sortOption && albumState) {
    const mode = sortOption.dataset.sortMode;
    if (SORT_MODES.has(mode)) {
      albumState.sortMode = mode;
      saveSortModeForAlbum(albumState.versionName, mode);
      refreshSortControl(mode);
      closeSortMenu();
      renderAlbumTracks();
      renderVersionBlocks();
      document.querySelector('[data-sort-toggle]')?.focus();
    }
    return;
  }
  const close = e.target.closest('[data-close]'); if (close) { closeModal(); return; }
  if (e.target.id === 'modal') { closeModal(); return; }
  const statsPeriodBtn = e.target.closest('[data-statsperiod]');
  if (statsPeriodBtn) { openStats(statsPeriodBtn.dataset.statsperiod); return; }
  const calNav = e.target.closest('[data-calnav]');
  if (calNav && !calNav.disabled) {
    if (!statsCalCursor) { const n = new Date(); statsCalCursor = { y: n.getFullYear(), m: n.getMonth() }; }
    const next = new Date(statsCalCursor.y, statsCalCursor.m + Number(calNav.dataset.calnav), 1);
    statsCalCursor = { y: next.getFullYear(), m: next.getMonth() };
    statsCalDay = null;
    openStats(statsPeriod, true); return;
  }
  if (e.target.closest('[data-caltoday]')) {
    const n = new Date();
    statsCalCursor = { y: n.getFullYear(), m: n.getMonth() };
    statsCalDay = statsDayKey();
    openStats(statsPeriod, true); return;
  }
  if (e.target.closest('[data-clearstats]')) {
    $('#stats-danger').innerHTML = `<strong>Apagar todas as estatísticas?</strong>
      <button class="btn danger" data-clearstats-confirm>Apagar</button>
      <button class="btn ghost" data-clearstats-cancel>Cancelar</button>`;
    return;
  }
  if (e.target.closest('[data-clearstats-confirm]')) {
    statsData = { days: {}, last: {} }; saveStats(); openStats(); return;
  }
  if (e.target.closest('[data-clearstats-cancel]')) { openStats(); return; }
  const statsTrack = e.target.closest('[data-statstrack]');
  if (statsTrack) { $('#modal').hidden = true; playTrack(byId(statsTrack.dataset.statstrack)); return; }
  const statsAlbum = e.target.closest('[data-statsalbum]');
  if (statsAlbum) { openPresence('album', statsAlbum.dataset.statsalbum); return; }
  if (e.target.closest('[data-newplaylist]')) { openNewPlaylist(); return; }
  const playPlaylist = e.target.closest('[data-playplaylist]');
  if (playPlaylist) {
    $('#modal').hidden = true;
    const pl = playlistById(playPlaylist.dataset.playplaylist);
    const list = pl ? playlistTracks(pl) : [];
    const pool = bubblePlayableList(list, true);
    if (pool.length) playTrack(pool[0], list, { preserveOrder: true }); else if (pl) playlistDetail(pl.id);
    return;
  }
  const addToPl = e.target.closest('[data-addtoplaylist]');
  if (addToPl) {
    const ids = addToPl.dataset.addtoplaylist.split(',').filter(id => byId(id));
    if (!ids.length) return;
    const label = ids.length > 1
      ? `${bubbleGroupTitle(ids.map(byId))} (${ids.length} ${(bubbleKind(byId(ids[0])) || {}).plural || 'faixas'})`
      : byId(ids[0]).title;
    openPlaylistPicker(ids, label); return;
  }
  if (e.target.closest('[data-addlisttoplaylist]')) {
    const ids = currentList.filter(t => !t.placeholder).map(t => t.id);
    openPlaylistPicker(ids, `${ids.length} ${ids.length === 1 ? 'faixa' : 'faixas'} desta página`);
    return;
  }
  const pickPl = e.target.closest('[data-pickplaylist]');
  if (pickPl) { const pl = playlistById(pickPl.dataset.pickplaylist); playlistAddedFeedback(pl, addToPlaylist(pl, pickerTrackIds)); return; }
  if (e.target.closest('[data-createplaylist-add]')) {
    const pl = createPlaylist(($('#playlist-name') || {}).value);
    playlistAddedFeedback(pl, addToPlaylist(pl, pickerTrackIds)); return;
  }
  if (e.target.closest('[data-createplaylist]')) {
    const pl = createPlaylist(($('#playlist-name') || {}).value);
    $('#modal').hidden = true; playlistDetail(pl.id); return;
  }
  const viewPl = e.target.closest('[data-viewplaylist]');
  if (viewPl) { $('#modal').hidden = true; playlistDetail(viewPl.dataset.viewplaylist); return; }
  const addTracksBtn = e.target.closest('[data-addtracks]');
  if (addTracksBtn) { openAddTracks(addTracksBtn.dataset.addtracks); return; }
  const addTrackBtn = e.target.closest('[data-addtracktoplaylist]');
  if (addTrackBtn) {
    const [plId, trackId] = addTrackBtn.dataset.addtracktoplaylist.split(':');
    const pl = playlistById(plId);
    if (pl) { addToPlaylist(pl, [trackId]); renderAddTrackList(plId); }
    return;
  }
  const renamePl = e.target.closest('[data-renameplaylist]');
  if (renamePl) { openRenamePlaylist(renamePl.dataset.renameplaylist); return; }
  const saveRename = e.target.closest('[data-saverename]');
  if (saveRename) {
    const pl = playlistById(saveRename.dataset.saverename);
    const name = (($('#playlist-name') || {}).value || '').trim();
    if (pl && name) { pl.name = name; savePlaylists(); }
    $('#modal').hidden = true; if (pl) playlistDetail(pl.id); return;
  }
  const deletePl = e.target.closest('[data-deleteplaylist]');
  if (deletePl) {
    const id = deletePl.dataset.deleteplaylist;
    if (playlistById(id)?.auto) return;
    if (confirmDeletePlaylistId !== id) { confirmDeletePlaylistId = id; playlistDetail(id); return; }
    confirmDeletePlaylistId = null;
    playlists = playlists.filter(pl => pl.id !== id); savePlaylists();
    home(); return;
  }
  const plRemove = e.target.closest('[data-plremove]');
  if (plRemove) {
    const [plId, idx] = plRemove.dataset.plremove.split(':');
    const pl = playlistById(plId);
    if (pl) { pl.trackIds.splice(Number(idx), 1); savePlaylists(); if (pl.auto) updateFavoriteButton(); playlistDetail(plId); }
    return;
  }
  const plMove = e.target.closest('[data-plmove]');
  if (plMove) {
    const [plId, idx, delta] = plMove.dataset.plmove.split(':');
    const pl = playlistById(plId); const i = Number(idx), j = i + Number(delta);
    if (pl && j >= 0 && j < pl.trackIds.length) {
      [pl.trackIds[i], pl.trackIds[j]] = [pl.trackIds[j], pl.trackIds[i]];
      savePlaylists(); playlistDetail(plId);
    }
    return;
  }
  const settab = e.target.closest('[data-settab]');
  if (settab) { setTab = settab.dataset.settab; renderSettingsTab(); return; }
  const playertab = e.target.closest('[data-playertab]');
  if (playertab) { playerTab = playertab.dataset.playertab === 'fullscreen' ? 'fullscreen' : 'standard'; renderPlayerSettings(); return; }
  const filetab = e.target.closest('[data-filetab]');
  if (filetab) { fileTab = filetab.dataset.filetab; renderFileSettings(); return; }
  const langBtn = e.target.closest('[data-langoption]');
  if (langBtn) {
    if (window.SOH_I18N) window.SOH_I18N.setLang(langBtn.dataset.langoption);
    renderInterfaceSettings();
    return;
  }
  const posBtn = e.target.closest('[data-playlistpos]');
  if (posBtn) {
    playlistPos = posBtn.dataset.playlistpos === 'home' ? 'home' : 'topbar';
    localStorage.setItem('soh-playlist-pos', playlistPos);
    applyPlaylistPos(); renderInterfaceSettings();
    if (document.body.classList.contains('on-home')) home();
    return;
  }
  if (e.target.closest('[data-bubblegroups]')) {
    bubbleGroups = !bubbleGroups;
    localStorage.setItem('soh-bubble-groups', bubbleGroups ? '1' : '0');
    const main = document.querySelector('main');
    const scroll = main ? main.scrollTop : 0;
    if (currentViewRefresh) currentViewRefresh();
    if (main) main.scrollTop = scroll;
    renderInterfaceSettings();
    return;
  }
  if (e.target.closest('[data-bubblereset]')) {
    bubbleDisabled.clear();
    saveBubbleDisabled();
    const main = document.querySelector('main');
    const scroll = main ? main.scrollTop : 0;
    if (currentViewRefresh) currentViewRefresh();
    if (main) main.scrollTop = scroll;
    renderInterfaceSettings();
    return;
  }
  const transBtn = e.target.closest('[data-transitionmode]');
  if (transBtn) {
    transitionMode = TRANSITION_MODES.includes(transBtn.dataset.transitionmode)
      ? transBtn.dataset.transitionmode : 'none';
    localStorage.setItem('soh-transition-mode', transitionMode);
    if (transitionMode === 'none') resetTransitionFades();
    renderPlayerSettings();
    return;
  }
  const playerSwitch = e.target.closest('[data-player-switch]');
  if (playerSwitch) {
    toggleExpandedOption(playerSwitch.dataset.playerSwitch);
    renderPlayerSettings();
    return;
  }
  if (e.target.closest('[data-eq-toggle]')) {
    eqOn = !eqOn;
    saveEq();
    ensureEqGraph();
    renderPlayerSettings();
    return;
  }
  const eqPresetBtn = e.target.closest('[data-eq-preset]');
  if (eqPresetBtn) {
    setEqPreset(eqPresetBtn.dataset.eqPreset);
    renderPlayerSettings();
    return;
  }
  if (e.target.closest('[data-eq-reset]')) {
    eqGains = EQ_BANDS.map(() => 0);
    eqPreset = 'plano';
    saveEq();
    ensureEqGraph();
    renderPlayerSettings();
    return;
  }
  const playerLayout = e.target.closest('[data-player-layout]');
  if (playerLayout) {
    expandedLyricsLayout = EXPANDED_LYRICS_LAYOUTS
      .some(l => l.id === playerLayout.dataset.playerLayout)
      ? playerLayout.dataset.playerLayout : 'classico';
    localStorage.setItem('soh-expanded-lyrics-layout', expandedLyricsLayout);
    if (!expandedLyricsOn) {
      expandedLyricsOn = true;
      localStorage.setItem('soh-expanded-lyrics', '1');
    }
    applyExpandedOptions();
    updateChronoLyricsPosition(true);
    renderPlayerSettings();
    return;
  }
  const playerInfoPos = e.target.closest('[data-player-infopos]');
  if (playerInfoPos) {
    expandedInfoPos = EXPANDED_INFO_POSITIONS
      .includes(playerInfoPos.dataset.playerInfopos)
      ? playerInfoPos.dataset.playerInfopos : 'side';
    localStorage.setItem('soh-expanded-info-pos', expandedInfoPos);
    applyExpandedOptions();
    renderPlayerSettings();
    return;
  }
  const playerDisc = e.target.closest('[data-player-disc]');
  if (playerDisc) {
    const target = playerDisc.dataset.playerDisc;
    if (target !== expandedDiscMode)
      toggleExpandedOption(target === 'off' ? expandedDiscMode : target);
    renderPlayerSettings();
    return;
  }
  const photocat = e.target.closest('[data-photocat]');
  if (photocat) { photoCat = photocat.dataset.photocat; renderPhotoSettings(); return; }
  if (e.target.closest('[data-syncbg]')) {
    syncBg = !syncBg;
    localStorage.setItem('soh-bg-sync', syncBg ? '1' : '0');
    if (syncBg) updateBgSync(true); else applyBgVideo(bgIndex);
    renderInterfaceSettings(); return;
  }
  if (e.target.closest('[data-coverbg]')) {
    coverBg = !coverBg;
    localStorage.setItem('soh-bg-cover', coverBg ? '1' : '0');
    updateCoverBg(true);
    renderInterfaceSettings(); return;
  }
  if (e.target.closest('[data-coverbgmotion]')) {
    coverBgMotion = !coverBgMotion;
    localStorage.setItem('soh-bg-cover-motion', coverBgMotion ? '1' : '0');
    applyCoverBgOptions();
    renderInterfaceSettings(); return;
  }
  if (e.target.closest('[data-interfacespectrum]')) {
    interfaceSpectrumOn = !interfaceSpectrumOn;
    localStorage.setItem('soh-interface-spectrum', interfaceSpectrumOn ? '1' : '0');
    applyInterfaceSpectrum();
    renderInterfaceSettings(); return;
  }
  const videoFilterBtn = e.target.closest('[data-videofilter]');
  if (videoFilterBtn) { videoFilter = videoFilterBtn.dataset.videofilter; renderVideoSettings(); return; }
  const removeClip = e.target.closest('[data-removeclip]');
  if (removeClip) {
    const id = removeClip.dataset.removeclip;
    await idb('delete', bgBlobKey(id)).catch(() => {});
    bgClips = bgClips.filter(c => c.id !== id); saveBgClips();
    await applyBgVideo(); renderVideoSettings(); return;
  }
  if (e.target.closest('[data-removebg]')) {
    for (const c of bgClips) await idb('delete', bgBlobKey(c.id)).catch(() => {});
    bgClips = []; saveBgClips();
    await applyBgVideo(); renderVideoSettings(); return;
  }
  const removeCover = e.target.closest('[data-removecover]');
  if (removeCover) {
    const key = removeCover.dataset.removecover;
    await materializeLegacyCover(splitCoverKey(key)[1], key);
    await idb('delete', 'cover:' + key).catch(() => {});
    covers.delete(key); save('soh-covers', [...covers]); coverURLs.clear(); chronoSpecColorCache.clear();
    hydrateCovers(); updateCoverBg(true); renderPhotoList(); return;
  }
  const filter = e.target.closest('[data-filter]');
  if (filter) { setFilter = filter.dataset.filter; renderTrackSettings(); return; }
  const presence = e.target.closest('[data-presence]');
  if (presence) { const [kind, ...rest] = presence.dataset.presence.split(':'); openPresence(kind, rest.join(':')); return; }
  const person = e.target.closest('[data-person]');
  if (person) { const [kind, ...rest] = person.dataset.person.split(':'); const name = rest.join(':');
    $('#modal').hidden = true;
    detail(name, kind === 'producer' ? 'Produtor' : 'Compositor', (kind === 'producer' ? producers : composers).find(p => p.name === name).list, kind); return; }
  const other = e.target.closest('[data-otherversion]');
  if (other) { $('#modal').hidden = true; playTrack(tracks.find(t => t.id === other.dataset.otherversion)); return; }
  const infoBtn = e.target.closest('[data-info]');
  if (infoBtn) { info(tracks.find(t => t.id === infoBtn.dataset.info)); return; }
  const playInfo = e.target.closest('[data-playinfo]');
  if (playInfo) {
    $('#modal').hidden = true;
    const t = tracks.find(x => x.id === playInfo.dataset.playinfo);
    if (chronoViewActive) startChronoPlayback(t, 0); else playTrack(t);
    return;
  }
  const remove = e.target.closest('[data-remove]');
  if (remove) {
    const id = remove.dataset.remove;
    uploads.delete(id); save('soh-uploads', [...uploads]);
    await idb('delete', 'audio:' + id).catch(() => {});
    renderSettings(); return;
  }
  const albumsEra = e.target.closest('[data-albums-era]');
  if (albumsEra) {
    /* "chega pra lá": só troca a classe e a faixa desliza (CSS);
       os botões ficam no lugar (foco preservado) e só viram as
       setas; a seta do lado oposto sai da janela e fica inerte */
    albumsView = albumsEra.dataset.albumsEra;
    const wrap = albumsEra.closest('.albums-switch');
    if (wrap) {
      wrap.classList.toggle('motown', albumsView === 'motown');
      wrap.classList.toggle('post', albumsView === 'post');
      wrap.querySelectorAll('[data-albums-arrow-side]').forEach(arrow => {
        const state = albumsArrowState(arrow.dataset.albumsArrowSide);
        arrow.dataset.albumsEra = state.target;
        arrow.title = state.title;
        arrow.setAttribute('aria-label', state.label);
        arrow.toggleAttribute('inert', state.hidden);
        arrow.setAttribute('aria-hidden', String(state.hidden));
      });
      for (const view of ['motown', 'main', 'post']) {
        const panel = wrap.querySelector('.albums-panel-' + view);
        if (panel) {
          panel.toggleAttribute('inert', albumsView !== view);
          panel.setAttribute('aria-hidden', String(albumsView !== view));
        }
      }
    }
    return;
  }
  if (e.target.closest('[data-home]')) { home(); return; }
  if (e.target.closest('[data-playall]')) { const preserve = Boolean(currentPlaylistId); const pool = bubblePlayableList(currentList, preserve); if (pool.length) playTrack(pool[0], currentList, { preserveOrder: preserve }); else if (currentPlaylistId && currentPlaylistId !== FAVORITES_ID) openAddTracks(currentPlaylistId); else if (!currentPlaylistId) openSettings(); return; }
  if (e.target.closest('[data-shuffleall]')) { const preserve = Boolean(currentPlaylistId); const pool = bubblePlayableList(currentList, preserve); if (pool.length) { shuffleOn = true; $('#shuffle').classList.add('on'); playTrack(pool[Math.floor(Math.random() * pool.length)], currentList, { preserveOrder: preserve }); } else if (currentPlaylistId && currentPlaylistId !== FAVORITES_ID) openAddTracks(currentPlaylistId); else if (!currentPlaylistId) openSettings(); return; }
  const flip = e.target.closest('[data-flip]');
  if (flip) {
    const single = [...singles, ...promos].find(x => x.id === flip.dataset.flip);
    const wasPlaying = currentId && shownTrack(single).id === currentId && !audio.paused;
    singleSides[single.id] = singleSides[single.id] === 'B' ? 'A' : 'B';
    const cardEl = flip.closest('[data-single]');
    const tmp = document.createElement('div'); tmp.innerHTML = singleCard(single, singles.includes(single) ? 'single' : 'promo');
    const fresh = tmp.firstElementChild;
    fresh.querySelector('.cover-wrap').classList.add('anim-flip');
    cardEl.replaceWith(fresh); hydrateCovers(fresh);
    const shown = shownTrack(single);
    if (wasPlaying && hasSource(shown)) {
      const list = singles.includes(single) ? singles : promos;
      playTrack(shown, rowQueue(list));
    }
    return;
  }
  const open = e.target.closest('[data-open]');
  if (open) {
    const [kind, ...rest] = open.dataset.open.split(':'); const name = rest.join(':');
    if (kind === 'playlist') playlistDetail(name);
    else if (kind === 'motown' || kind === 'jackson5' || kind === 'jacksons') earlyAlbumDetail(name);
    else if (kind === 'album') versionPicker(name);
    else if (kind === 'comp') compDetail(name);
    else if (kind === 'producer') detail(name, 'Produtor', producers.find(p => p.name === name).list, 'producer');
    else if (kind === 'composer') detail(name, 'Compositor', composers.find(p => p.name === name).list, 'composer');
    else if (kind === 'track') {
      const cardEl = open.closest('[data-single]');
      if (cardEl) {
        const single = [...singles, ...promos].find(x => x.id === cardEl.dataset.single);
        const list = singles.includes(single) ? singles : promos;
        const shown = shownTrack(single);
        if (currentId === shown.id && audio.src) { audio.paused ? audio.play() : audio.pause(); return; }
        playTrack(shown, rowQueue(list));
      } else playTrack(tracks.find(x => x.id === name));
    }
    return;
  }
  const extrasTabBtn = e.target.closest('[data-extras-tab]');
  if (extrasTabBtn && albumState) {
    albumState.extrasTab = extrasTabBtn.dataset.extrasTab;
    renderExtrasTab(); return;
  }
  const extrasTabBlockBtn = e.target.closest('[data-extras-tab-block]');
  if (extrasTabBlockBtn && albumState) {
    albumState.blockExtrasTab = extrasTabBlockBtn.dataset.extrasTabBlock;
    renderVersionBlocks(); return;
  }
  const chip = e.target.closest('[data-version-chip]');
  if (chip && albumState) {
    const v = chip.dataset.versionChip;
    albumState.active.has(v) ? albumState.active.delete(v) : albumState.active.add(v);
    chip.classList.toggle('on', albumState.active.has(v));
    renderVersionBlocks(); const blk = $('#version-blocks .version-block:last-child'); if (chip.classList.contains('on') && blk) blk.scrollIntoView({ behavior: 'smooth', block: 'start' }); return;
  }
  const playBlock = e.target.closest('[data-playblock]');
  if (playBlock && albumState) { let excl = editionTracks(playBlock.dataset.playblock).filter(t => !albumState.list.some(x => x.id === t.id)); if (playBlock.dataset.playblock.endsWith(': Unreleased')) excl = extrasTabList(excl, albumState.blockExtrasTab); excl = sortedTrackList(excl, albumState.sortMode); const pool = bubblePlayableList(excl); if (pool.length) playTrack(pool[0], excl); else openSettings(); return; }
  const kop = e.target.closest('[data-kop]');
  if (kop) { $('#modal').hidden = true; kopDetail(kop.dataset.kop); return; }
  const version = e.target.closest('[data-version]');
  if (version) { $('#modal').hidden = true; albumDetail(baseAlbumOf(version.dataset.version), version.dataset.version); return; }
  const recToggle = e.target.closest('[data-recents-toggle]');
  if (recToggle) {
    const nowHidden = document.body.classList.toggle('recents-hidden');
    localStorage.setItem('soh-recents-hidden', nowHidden ? '1' : '0');
    recToggle.setAttribute('aria-expanded', String(!nowHidden));
    recToggle.title = (nowHidden ? 'Mostrar' : 'Esconder') + ' últimos ouvidos';
    return;
  }
  const recent = e.target.closest('[data-recent]');
  if (recent) { playTrack(tracks.find(t => t.id === recent.dataset.recent)); return; }
  const bubbleBtn = e.target.closest('[data-bubble-track]');
  if (bubbleBtn) {
    /* bolha ativável: clicar liga/desliga, não toca direto —
       quem toca é a linha (primeira bolha ligada) ou o álbum */
    const t = byId(bubbleBtn.dataset.bubbleTrack);
    if (t) {
      if (bubbleEnabled(t)) bubbleDisabled.add(t.id); else bubbleDisabled.delete(t.id);
      saveBubbleDisabled();
      refreshBubbleButtons(t.id);
    }
    return;
  }
  const row = e.target.closest('[data-track]');
  if (row) {
    if (row.dataset.bubbleGroup) {
      const group = (row.dataset.trackIds || '').split(',').map(byId).filter(Boolean);
      const first = group.find(t => hasSource(t) && bubbleEnabled(t));
      if (first) playTrack(first, currentList);
      else if (!group.some(hasSource)) openSettings(row.dataset.bubbleGroup);
      /* nenhuma bolha ligada: o grupo é pulado, não toca */
      return;
    }
    const t = tracks.find(t => t.id === row.dataset.track) || currentList.find(t => t.id === row.dataset.track);
    if (t && t.placeholder) openSettings(t.title);
    else if (t && chronoViewActive) startChronoPlayback(t, 0);
    else if (t) playTrack(t, currentList, { preserveOrder: Boolean(currentPlaylistId) });
  }
});
document.addEventListener('change', async e => {
  const audioFile = e.target.closest('[data-audiofile]');
  if (audioFile && audioFile.files[0]) {
    await idb('put', 'audio:' + audioFile.dataset.audiofile, audioFile.files[0]);
    uploads.add(audioFile.dataset.audiofile); save('soh-uploads', [...uploads]);
    renderSettings(); return;
  }
  const videoFile = e.target.closest('[data-videofile]');
  if (videoFile && videoFile.files[0]) {
    const v = MUSIC_VIDEOS.find(x => musicVideoSlug(x) === videoFile.dataset.videofile);
    if (v) {
      normalizeBgClips();
      const existing = clipForVideo(v);
      const id = existing ? existing.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      await idb('put', bgBlobKey(id), videoFile.files[0]);
      if (existing) { existing.name = videoFile.files[0].name; existing.videoKey = musicVideoSlug(v); existing.trackId = v.trackId; }
      else bgClips.push({ id, name: videoFile.files[0].name, videoKey: musicVideoSlug(v), trackId: v.trackId });
      saveBgClips();
      await applyBgVideo(); renderVideoSettings();
    }
    return;
  }
  const bulkVideo = e.target.closest('[data-bulk-videos]');
  if (bulkVideo && bulkVideo.files.length) { await bulkVideos([...bulkVideo.files]); return; }
  const bulkPhoto = e.target.closest('[data-bulk-photos]');
  if (bulkPhoto && bulkPhoto.files.length) { await bulkPhotos([...bulkPhoto.files]); return; }
  const bulkTrack = e.target.closest('[data-bulk-tracks]');
  if (bulkTrack && bulkTrack.files.length) { await bulkTracks([...bulkTrack.files]); return; }
  const coverFile = e.target.closest('[data-coverfile]');
  if (coverFile && coverFile.files[0]) {
    const key = coverFile.dataset.coverfile;
    await materializeLegacyCover(splitCoverKey(key)[1], key);
    await idb('put', 'cover:' + key, coverFile.files[0]);
    covers.add(key); save('soh-covers', [...covers]); coverURLs.clear(); chronoSpecColorCache.clear();
    hydrateCovers(); updateCoverBg(true); if ($('#photo-list')) renderPhotoList(); return;
  }
});
renderRecents();
/* largura das fileiras ajustada a cartões inteiros: nada cortado na borda direita */
function fitRows() {
  document.querySelectorAll('#view .row').forEach(row => { row.style.width = ''; });
}
/* fundo (clipe + gradiente) fixo na janela do conteúdo, sem vazar ao rolar */
function fitBackground() {
  const main = document.querySelector('main'); if (!main) return;
  const r = main.getBoundingClientRect();
  ['#bg-wrap'].forEach(sel => {
    const el = $(sel); if (!el) return;
    el.style.left = r.left + 'px'; el.style.top = r.top + 'px';
    /* área útil, sem a faixa da barra de rolagem: o fundo termina
       exatamente onde o conteúdo termina, sem vazar deslocado */
    el.style.width = main.clientWidth + 'px'; el.style.height = main.clientHeight + 'px';
  });
  /* spectrum da interface: mesma janela do conteúdo, ancorado na
     parte de baixo dela (46% da altura), sem vazar para a barra
     de reprodução nem para os recentes */
  const spec = $('#interface-spectrum');
  if (spec) {
    const h = Math.round(main.clientHeight * 0.46);
    spec.style.left = r.left + 'px';
    spec.style.top = (r.top + main.clientHeight - h) + 'px';
    spec.style.width = main.clientWidth + 'px';
    spec.style.height = h + 'px';
  }
}
let fitQueued = false;
function queueFitRows() { if (fitQueued) return; fitQueued = true; requestAnimationFrame(() => { fitQueued = false; fitRows(); fitBackground(); }); }
window.addEventListener('resize', queueFitRows);
if (window.ResizeObserver) new ResizeObserver(queueFitRows).observe(document.querySelector('main'));

home(); fitBackground(); applyInterfaceSpectrum();
/* conta/sincronização: volta do link mágico e sync de abertura */
captureSyncRedirect();
if (syncLoggedIn()) setTimeout(() => syncStatsNow('abertura'), 1500);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && syncLoggedIn()) scheduleSync();
});

/* rolagem lateral das fileiras: arrastar pro lado com deslize suave (inércia) e roda do mouse, igual ao app */
let dragRow = null, dragX = 0, dragScroll = 0, dragged = false, dragVel = 0, dragLastX = 0, dragLastT = 0, glideRAF = 0;
function glide(row, vel) {
  cancelAnimationFrame(glideRAF);
  const step = () => {
    if (Math.abs(vel) < 0.02) return;
    row.scrollLeft -= vel * 16;
    vel *= 0.94;
    glideRAF = requestAnimationFrame(step);
  };
  glideRAF = requestAnimationFrame(step);
}
document.addEventListener('pointerdown', e => {
  const row = e.target.closest('.row');
  if (!row || e.pointerType !== 'mouse') return;
  cancelAnimationFrame(glideRAF);
  dragRow = row; dragX = e.clientX; dragScroll = row.scrollLeft; dragged = false;
  dragVel = 0; dragLastX = e.clientX; dragLastT = performance.now();
});
document.addEventListener('pointermove', e => {
  if (!dragRow) return;
  const dx = e.clientX - dragX;
  if (Math.abs(dx) > 6) { dragged = true; dragRow.classList.add('dragging'); }
  if (dragged) {
    dragRow.scrollLeft = dragScroll - dx;
    const now = performance.now(), dt = Math.max(1, now - dragLastT);
    dragVel = (e.clientX - dragLastX) / dt;
    dragLastX = e.clientX; dragLastT = now;
  }
});
document.addEventListener('pointerup', () => {
  if (dragRow) {
    dragRow.classList.remove('dragging');
    if (dragged && Math.abs(dragVel) > 0.05) glide(dragRow, dragVel);
  }
  dragRow = null;
  if (dragged) setTimeout(() => dragged = false, 0);
});
document.addEventListener('click', e => {
  if (dragged && e.target.closest('.row')) { e.preventDefault(); e.stopPropagation(); }
}, true);
document.addEventListener('wheel', e => {
  const row = e.target.closest && e.target.closest('.row');
  if (!row || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
  if (row.scrollWidth > row.clientWidth) { row.scrollBy({ left: e.deltaY, behavior: 'smooth' }); e.preventDefault(); }
}, { passive: false });

/* prévia do refrão ao ficar mais de 3 segundos em cima da
   faixa (pedido de Luigy em 30/12/2026): vale na linha da
   listagem, no cartão e no item da tier list, só com arquivo
   da própria pessoa e nada tocando. Sair de cima, clicar ou
   rolar a página para a prévia. O ponto do refrão vem de
   tempos conhecidos, da letra sincronizada já guardada
   (primeiro bloco que se repete) ou de uma estimativa pela
   duração; a prévia dura 20 segundos, com fade de entrada e
   de saída, e não conta como audição. */
const previewAudio = $('#preview');
const PREVIEW_HOVER_MS = 3000;
const PREVIEW_SECONDS = 20;
const CHORUS_STARTS = {
  "Don't Stop 'Til You Get Enough": 69, 'Billie Jean': 82,
  'Smooth Criminal': 47, 'Remember the Time': 50,
  "They Don't Care About Us": 63, 'Blood on the Dance Floor': 85,
  'You Rock My World': 111, 'Hold My Hand': 49, 'Chicago': 20,
};
let previewTimer = null, previewStopTimer = null, previewFadeTimer = null;
let previewPending = null, previewEl = null, previewTrackId = null;
let previewToken = 0, previewObjectURL = null;
const mainAudioPaused = () => [...document.querySelectorAll('audio')]
  .every(a => a === previewAudio || a.paused);
function stopPreview() {
  previewToken += 1;
  clearTimeout(previewTimer); clearTimeout(previewStopTimer);
  clearInterval(previewFadeTimer);
  previewTimer = previewStopTimer = previewFadeTimer = null;
  previewPending = null; previewTrackId = null;
  previewAudio.pause(); previewAudio.removeAttribute('src');
  if (previewObjectURL) { URL.revokeObjectURL(previewObjectURL); previewObjectURL = null; }
  $('#preview-pill').hidden = true;
  if (previewEl) previewEl.classList.remove('previewing');
  previewEl = null;
}
/* primeiro bloco de linhas que se repete depois = refrão */
function previewCachedChorusStart(track, duration) {
  try {
    const cache = chronoLyricsCacheRead();
    let best = null;
    for (const [key, entry] of Object.entries(cache)) {
      if (!key.startsWith(track.id + ':') || !entry
        || entry.status !== 'synced' || !Array.isArray(entry.lines)
        || !entry.lines.length) continue;
      const cachedDuration = Number(key.slice(track.id.length + 1));
      const diff = isFinite(cachedDuration) && duration
        ? Math.abs(cachedDuration - duration) : 999;
      if (!best || diff < best.diff) best = { entry, diff };
    }
    if (!best) return null;
    const norm = s => tierNorm(s).replace(/[^a-z0-9 ]/g, ' ')
      .replace(/\s+/g, ' ').trim();
    const lines = best.entry.lines
      .map(([t, text]) => ({ t, text: norm(text) }))
      .filter(line => isFinite(line.t) && line.text.length >= 8);
    const candidates = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.t < 18 || (duration && line.t > duration * .55)) continue;
      for (let j = i + 2; j < lines.length; j++) {
        if (lines[j].t - line.t < 25) continue;
        if (lines[j].text !== line.text) continue;
        let block = 1;
        while (lines[i + block] && lines[j + block]
          && lines[i + block].text === lines[j + block].text) block += 1;
        if (block >= 2 || line.text.length >= 18)
          candidates.push({ t: line.t, block });
        break;
      }
    }
    if (!candidates.length) return null;
    const strong = candidates.filter(c => c.block >= 2);
    const chosen = (strong.length ? strong : candidates)
      .sort((a, b) => a.t - b.t)[0];
    return Math.max(0, chosen.t - .3);
  } catch { return null; }
}
function previewChorusStart(track, duration) {
  if (!isFinite(duration) || duration <= 0)
    return CHORUS_STARTS[track.title] || 45;
  const maxStart = Math.max(0,
    duration - Math.min(PREVIEW_SECONDS, duration * .5));
  if (CHORUS_STARTS[track.title] != null)
    return Math.min(CHORUS_STARTS[track.title], maxStart);
  const cached = previewCachedChorusStart(track, duration);
  if (cached != null) return Math.min(cached, maxStart);
  const start = duration < 40 ? duration * .3
    : duration < 90 ? Math.max(20, duration * .35)
    : Math.min(75, Math.max(40, duration * .28));
  return Math.min(start, maxStart);
}
function previewTarget(e) {
  if (!e.target.closest) return null;
  const bubble = e.target.closest('[data-bubble-track]');
  const row = e.target.closest('tr[data-track]');
  if (row) {
    if (e.target.closest('button') && !bubble) return null;
    let track = bubble ? byId(bubble.dataset.bubbleTrack) : null;
    if (!track) {
      const ids = (row.dataset.trackIds || row.dataset.track || '')
        .split(',').map(byId).filter(Boolean);
      track = ids.find(t => hasSource(t) && bubbleEnabled(t))
        || ids.find(hasSource) || byId(row.dataset.track);
    }
    return track ? { el: row, track, key: `row:${track.id}` } : null;
  }
  const tier = e.target.closest('[data-tier-item]');
  if (tier) {
    const id = tier.dataset.tierItem;
    let track = byId(id);
    if (!track && id.startsWith('album:')) {
      const name = id.slice('album:'.length);
      track = tracks.find(t => t.title === PREVIEW[name]);
      if (!track) {
        const early = earlyAlbumByName(name);
        if (early) track = early.tracks.map(([trackId]) => byId(trackId))
          .find(t => t && hasSource(t));
      }
      if (!track) track = tracks.find(t =>
        split(t.album)[0] === name && hasSource(t));
    }
    return track ? { el: tier, track, key: `tier:${id}:${track.id}` } : null;
  }
  const card = e.target.closest('[data-preview]');
  if (card) {
    const track = byId(card.dataset.preview);
    return track ? { el: card, track, key: `card:${track.id}` } : null;
  }
  return null;
}
async function startPreview(target, token) {
  if (token !== previewToken || !mainAudioPaused()) return;
  const blob = await idb('get', 'audio:' + target.track.id).catch(() => null);
  if (!blob || token !== previewToken || !mainAudioPaused()) return;
  previewObjectURL = URL.createObjectURL(blob);
  previewAudio.src = previewObjectURL;
  previewAudio.volume = 0;
  await new Promise(resolve => {
    const done = () => {
      clearTimeout(timer);
      previewAudio.removeEventListener('loadedmetadata', done);
      previewAudio.removeEventListener('error', done);
      resolve();
    };
    const timer = setTimeout(done, 5000);
    previewAudio.addEventListener('loadedmetadata', done);
    previewAudio.addEventListener('error', done);
    previewAudio.load();
  });
  if (token !== previewToken || !mainAudioPaused()) return;
  try {
    previewAudio.currentTime =
      previewChorusStart(target.track, previewAudio.duration);
  } catch {}
  try {
    await previewAudio.play();
  } catch {
    if (token !== previewToken) return;
    const pill = $('#preview-pill');
    const r = target.el.getBoundingClientRect();
    pill.textContent = 'Clique para ativar a prévia';
    pill.style.left = Math.max(8, Math.min(r.left + 8, innerWidth - 240)) + 'px';
    pill.style.top = (r.bottom + 44 < innerHeight ? r.bottom + 6 : r.top - 40) + 'px';
    pill.hidden = false;
    return;
  }
  if (token !== previewToken) { previewAudio.pause(); return; }
  previewEl = target.el; previewTrackId = target.track.id;
  target.el.classList.add('previewing');
  $('#preview-pill').hidden = true;
  /* guarda a letra para a próxima prévia acertar o refrão */
  fetchChronoLyrics(target.track).catch(() => {});
  previewFadeTimer = setInterval(() => {
    previewAudio.volume = Math.min(.85, previewAudio.volume + .08);
    if (previewAudio.volume >= .85) {
      clearInterval(previewFadeTimer); previewFadeTimer = null;
    }
  }, 120);
  previewStopTimer = setTimeout(() => {
    if (token !== previewToken) return;
    clearInterval(previewFadeTimer);
    previewFadeTimer = setInterval(() => {
      previewAudio.volume = Math.max(0, previewAudio.volume - .12);
      if (previewAudio.volume <= 0) stopPreview();
    }, 100);
  }, PREVIEW_SECONDS * 1000);
}
document.addEventListener('pointerover', e => {
  if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen')
    return;
  const target = previewTarget(e);
  if (!target) {
    /* mirando num botão da linha: cancela a prévia pendente */
    if (previewPending && previewPending.el.contains(e.target)) {
      clearTimeout(previewTimer); previewTimer = null; previewPending = null;
    }
    return;
  }
  if ((previewEl === target.el && previewTrackId === target.track.id)
    || (previewPending && previewPending.el === target.el
      && previewPending.key === target.key)) return;
  stopPreview();
  if (!mainAudioPaused() || !hasSource(target.track)) return;
  previewPending = target;
  const token = previewToken;
  previewTimer = setTimeout(() => {
    if (previewPending !== target) return;
    previewPending = null;
    startPreview(target, token);
  }, PREVIEW_HOVER_MS);
});
document.addEventListener('pointerout', e => {
  if (!e.target.closest) return;
  const el = e.target.closest('tr[data-track],[data-tier-item],[data-preview]');
  if (el && (el === previewPending?.el || el === previewEl)
    && !(e.relatedTarget && el.contains(e.relatedTarget))) stopPreview();
});
document.addEventListener('pointerdown', () => {
  if (previewPending || previewEl) stopPreview();
});
document.addEventListener('wheel', () => {
  if (previewPending || previewEl) stopPreview();
}, { passive: true });

const bgVideo = $('#bg-video');
let bgObjectURL = null, bgIndex = 0;
/* sincronia em tempo real: com a opção ligada e a faixa tocando tendo
   clipe upado, o fundo vira o clipe dela na mesma posição da música
   (+ deslocamento do clipe); pausa, avanço e volta acompanham, e a
   deriva é corrigida no timeupdate. Sem clipe ou desligado, volta à
   rotação normal. Clipe mais curto que a música recomeça no ponto
   correspondente (posição módulo duração do clipe). */
let bgMode = 'rotation', bgSyncClipId = null, bgSyncVideo = null, bgSyncClip = null, bgSyncToken = 0, bgSyncLastSeekAt = 0;
function videoForTrack(t) {
  if (!t) return null;
  return MUSIC_VIDEOS.find(v => v.trackId === t.id)
    || MUSIC_VIDEOS.find(v => !/demo|snippet/i.test(t.title)
      && slugify(t.title.split('|')[0].replace(/\s*\([^)]*\)\s*$/, '')) === musicVideoSlug(v))
    || null;
}
function syncBgPosition(force = false) {
  if (bgMode !== 'sync' || !bgVideo) return;
  /* duração ainda desconhecida (NaN) ou infinita (webm sem índice):
     busca mesmo assim — o navegador guarda a posição pedida e
     aplica quando os metadados chegam; desistir aqui deixava o
     fundo parado no começo do clipe */
  let target = clipTimeForTrack(bgSyncVideo, audio.currentTime, bgVideo.duration);
  if (target < 0) target = 0;
  if (isFinite(bgVideo.duration) && bgVideo.duration > 0 && target >= bgVideo.duration) target %= bgVideo.duration;
  /* arquivo grande (o curta de 13 min do YouTube): buscar de novo a
     cada timeupdate enquanto a busca anterior ainda não terminou
     reinicia a busca e o fundo nunca sai do lugar. Só busca com a
     anterior concluída e no máximo 1x a cada 1,5s na correção de
     deriva; o evento seeked do vídeo chama de volta se ainda
     estiver fora. */
  const drift = Math.abs(bgVideo.currentTime - target);
  if ((force || drift > 0.75) && !bgVideo.seeking
    && (force || Date.now() - bgSyncLastSeekAt > 1500)) {
    bgSyncLastSeekAt = Date.now();
    try { bgVideo.currentTime = target; } catch {}
  }
  bgVideo.playbackRate = audio.playbackRate || 1;
  if (audio.paused) { if (!bgVideo.paused) bgVideo.pause(); }
  else if (bgVideo.paused) bgVideo.play().catch(() => {});
}
/* capa do álbum desfocada atrás de tudo quando a faixa tocando não
   tem clipe em sincronia (interruptor na engrenagem, aba
   Videoclipes): duas camadas cruzam em fade a cada troca de álbum,
   o véu por cima mantém o texto legível. Com clipe sincronizado o
   clipe manda e a capa sai; sem imagem de capa (só placeholder),
   o fundo segue como era. Pausado, a capa fica, como o quadro do
   clipe sincronizado. */
let bgCoverKey = null, bgCoverToken = 0, bgCoverLayer = 0;
function hideCoverBg() {
  bgCoverToken += 1; bgCoverKey = null;
  const wasOn = document.body.classList.contains('cover-bg');
  document.body.classList.remove('cover-bg');
  document.querySelectorAll('.bg-cover-layer').forEach(el => el.classList.remove('on'));
  /* rotação volta a aparecer: retoma o clipe que ficou pausado
     atrás da capa (na sincronia quem manda é o syncBgPosition) */
  if (wasOn && bgMode === 'rotation' && bgVideo && bgVideo.paused) bgVideo.play().catch(() => {});
}
async function updateCoverBg(force = false) {
  const layers = document.querySelectorAll('.bg-cover-layer');
  if (!layers.length) return;
  const t = currentId ? byId(currentId) : null;
  if (!coverBg || !t || !audio.src || bgMode === 'sync') { hideCoverBg(); return; }
  const [name, cat] = albumCoverOf(t);
  const key = coverKey(cat, name);
  if (key === bgCoverKey && !force && document.body.classList.contains('cover-bg')) return;
  const token = ++bgCoverToken;
  const url = await coverURL(key).catch(() => null);
  if (token !== bgCoverToken) return; /* outra faixa assumiu no meio */
  if (!coverBg || bgMode === 'sync' || currentId !== t.id) { hideCoverBg(); return; }
  if (!url) { hideCoverBg(); return; }
  /* pré-carrega antes do fade para não cruzar para imagem vazia */
  const img = new Image(); img.src = url;
  try { await img.decode(); } catch { if (token === bgCoverToken) hideCoverBg(); return; }
  if (token !== bgCoverToken) return;
  if (!coverBg || bgMode === 'sync' || currentId !== t.id) { hideCoverBg(); return; }
  bgCoverLayer = 1 - bgCoverLayer;
  const next = layers[bgCoverLayer], prev = layers[1 - bgCoverLayer];
  next.style.backgroundImage = `url(${url})`;
  next.classList.add('on'); prev.classList.remove('on');
  bgCoverKey = key;
  document.body.classList.add('cover-bg');
  if (bgVideo && !bgVideo.paused) bgVideo.pause(); /* rotação escondida atrás da capa */
}
async function updateBgSync(force = false) {
  if (!bgVideo) return false;
  const token = ++bgSyncToken;
  normalizeBgClips();
  const t = currentId ? byId(currentId) : null;
  const v = syncBg && t && audio.src ? videoForTrack(t) : null;
  const clip = v ? clipForVideo(v) : null;
  const useDefault = Boolean(v && !clip && v.trackId === 'OTW1');
  if (!v || (!clip && !useDefault)) {
    if (bgMode === 'sync') { bgMode = 'rotation'; bgSyncClipId = null; bgSyncVideo = null; bgSyncClip = null; document.body.classList.remove('sync-clip'); await applyBgVideo(bgIndex); }
    else updateCoverBg(); /* faixa sem clipe: capa do álbum no fundo */
    return false;
  }
  const key = clip ? clip.id : 'default';
  if (bgMode === 'sync' && bgSyncClipId === key && !force) { syncBgPosition(); return true; }
  bgMode = 'sync'; bgSyncClipId = key; bgSyncVideo = v; bgSyncClip = clip;
  document.body.classList.add('sync-clip');
  hideCoverBg(); /* clipe sincronizado manda no fundo */
  if (bgObjectURL) { URL.revokeObjectURL(bgObjectURL); bgObjectURL = null; }
  bgVideo.muted = true; bgVideo.loop = false; bgVideo.preload = 'auto'; bgVideo.removeAttribute('poster');
  if (clip) {
    const blob = await idb('get', bgBlobKey(clip.id)).catch(() => null);
    if (token !== bgSyncToken) return true; /* outra faixa assumiu no meio */
    if (!blob) { bgMode = 'rotation'; bgSyncClipId = null; bgSyncVideo = null; bgSyncClip = null; document.body.classList.remove('sync-clip'); await applyBgVideo(bgIndex); return false; }
    bgObjectURL = URL.createObjectURL(blob);
    bgVideo.innerHTML = ''; bgVideo.src = bgObjectURL; bgVideo.load();
  } else {
    bgVideo.removeAttribute('src');
    bgVideo.innerHTML = '<source src="assets/home-background.mp4" type="video/mp4">';
    bgVideo.load();
  }
  const start = () => {
    if (token !== bgSyncToken || bgMode !== 'sync') return;
    syncBgPosition(true);
    if (!audio.paused) bgVideo.play().catch(() => {}); else bgVideo.pause();
  };
  /* readyState aqui pode ser do clipe anterior (a fonte acabou de
     trocar): esperar os metadados DESTA fonte, senão a posição é
     aplicada na duração velha e se perde quando o arquivo carrega */
  bgVideo.addEventListener('loadedmetadata', start, { once: true });
  if (bgVideo.readyState >= 1 && bgVideo.currentSrc === (bgObjectURL || bgVideo.currentSrc)) {
    /* fonte já com metadados (ex.: mesmo arquivo): não esperar à toa */
    setTimeout(() => { if (bgVideo.readyState >= 1) start(); }, 0);
  }
  return true;
}
async function applyBgVideo(index = 0) {
  if (!bgVideo) return;
  if (await updateBgSync(true)) return;
  bgMode = 'rotation'; bgSyncClipId = null; bgSyncVideo = null; bgSyncClip = null;
  document.body.classList.remove('sync-clip');
  if (bgObjectURL) { URL.revokeObjectURL(bgObjectURL); bgObjectURL = null; }
  if (bgClips.length) {
    bgIndex = ((index % bgClips.length) + bgClips.length) % bgClips.length;
    const blob = await idb('get', bgBlobKey(bgClips[bgIndex].id)).catch(() => null);
    if (blob) {
      bgObjectURL = URL.createObjectURL(blob);
      bgVideo.innerHTML = '';
      bgVideo.src = bgObjectURL;
      bgVideo.removeAttribute('poster');
      bgVideo.loop = bgClips.length === 1;
      bgVideo.play().catch(() => {});
      updateCoverBg();
      return;
    }
  }
  bgVideo.loop = true;
  bgVideo.removeAttribute('src');
  bgVideo.innerHTML = '<source src="assets/home-background.mp4" type="video/mp4">';
  bgVideo.poster = 'assets/home-background-poster.jpg';
  bgVideo.load(); bgVideo.play().catch(() => {});
  updateCoverBg();
}
if (bgVideo) {
  bgVideo.addEventListener('ended', () => {
    if (bgMode === 'sync') { syncBgPosition(true); if (!audio.paused) bgVideo.play().catch(() => {}); }
    else if (bgClips.length > 1) applyBgVideo(bgIndex + 1);
  });
  bgVideo.addEventListener('loadedmetadata', () => { if (!bgObjectURL && bgMode !== 'sync') { try { bgVideo.currentTime = 32; } catch {} } }, { once: true });
  /* os dois elementos do reprodutor (fade in/crossfade troca o
     ativo): só o ativo manda na posição do clipe de fundo */
  for (const el of [audio, reserveAudio])
    for (const ev of ['play', 'pause', 'seeking', 'seeked', 'timeupdate', 'ratechange'])
      el.addEventListener(ev, () => { if (el === audio && bgMode === 'sync') syncBgPosition(ev !== 'timeupdate'); });
  bgVideo.addEventListener('seeked', () => { if (bgMode === 'sync') syncBgPosition(); });
  bgVideo.addEventListener('canplay', () => { if (bgMode === 'sync') syncBgPosition(); });
  bgVideo.addEventListener('loadeddata', () => { if (bgMode === 'sync') syncBgPosition(true); });
  /* vigia: arquivo grande pode demorar a buscar, travar no
     buffering ou recusar o play — a cada 2s confere e corrige,
     sem depender só dos eventos da música */
  setInterval(() => { if (bgMode === 'sync') syncBgPosition(); }, 2000);
  applyBgBlur();
  applyBgVeil();
  applyBgVideo();
}
document.addEventListener('input', e => {
  if (e.target.id === 'addtrack-search') {
    addTracksQuery = e.target.value;
    const pl = playlists.find(p => p.id === currentPlaylistId);
    if (pl) renderAddTrackList(pl.id);
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#modal').hidden) { closeModal(); return; }
  if (e.key === 'Escape' && expandedPlayerOpen) { closeExpandedPlayer(); return; }
  if (e.key === 'Escape') { closeSortMenu(); closeModal(); }
  if (e.key === 'Enter' && e.target.id === 'playlist-name') {
    const btn = document.querySelector('[data-createplaylist-add],[data-createplaylist],[data-saverename]');
    if (btn) btn.click();
  }
  if (e.key === 'Enter' && e.target.closest && e.target.closest('[data-newplaylist]')) openNewPlaylist();
});
