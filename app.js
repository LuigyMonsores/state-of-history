'use strict';
/* State of HIStory — versão limpa.
   Só código e tracklists factuais. Nenhuma capa, áudio ou link vem
   embutido: cada pessoa coloca o próprio conteúdo na engrenagem ⚙,
   guardado apenas no navegador dela (IndexedDB + localStorage). */
const { albums, compilations, tracks } = window.CATALOG;
const $ = (s, el=document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const split = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);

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
const links = JSON.parse(localStorage.getItem('soh-links') || '{}');       // trackId -> url colada
const ratings = JSON.parse(localStorage.getItem('soh-ratings') || '{}');   // trackId -> 0.5..5
const uploads = new Set(JSON.parse(localStorage.getItem('soh-uploads') || '[]'));
const covers = new Set(JSON.parse(localStorage.getItem('soh-covers') || '[]'));
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const coverURLs = new Map();
async function coverURL(name) {
  if (coverURLs.has(name)) return coverURLs.get(name);
  if (!covers.has(name)) return null;
  const blob = await idb('get', 'cover:' + name).catch(() => null);
  const url = blob ? URL.createObjectURL(blob) : null;
  coverURLs.set(name, url); return url;
}
const hasSource = t => Boolean(links[t.id] || uploads.has(t.id));

/* ---------- placeholders ---------- */
const PALETTES = [['#7c2d12','#f59e0b'],['#111827','#e5e7eb'],['#7f1d1d','#ef4444'],['#713f12','#facc15'],
  ['#450a0a','#b91c1c'],['#3b0764','#a855f7'],['#082f49','#38bdf8'],['#052e16','#22c55e'],
  ['#500724','#ec4899'],['#1e3a8a','#60a5fa'],['#134e4a','#2dd4bf'],['#581c87','#f472b6']];
function coverHTML(name, cls='') {
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0;
  const [a, b] = PALETTES[Math.abs(h) % PALETTES.length];
  return `<div class="cover ${cls}" data-cover="${esc(name)}" style="background:linear-gradient(140deg,${a},${b})"><span>${esc(name)}</span></div>`;
}
async function hydrateCovers(root=document) {
  for (const el of root.querySelectorAll('[data-cover]')) {
    const url = await coverURL(el.dataset.cover);
    if (url) { el.style.backgroundImage = `url(${url})`; el.innerHTML = ''; }
  }
}
const qual = title => esc(title).replace(/(\([^)]*(?:demo|intro|mix|remix|edit|live|instrumental|version|snippet)[^)]*\)|\|[^|]+)$/i,
  m => `<span class="qual">${m}</span>`);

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
const singles = tracks.filter(t => t.kinds.includes('single'));
const promos = tracks.filter(t => t.kinds.includes('promo'));
const guests = tracks.filter(t => t.kinds.includes('participation'));

function stars(t) {
  const r = ratings[t.id] || 0;
  return `<span class="stars">${[1,2,3,4,5].map(i =>
    `<button data-rate="${t.id}:${i}" class="${r >= i ? 'on' : ''}" title="Sua nota">★</button>`).join('')}</span>`;
}
function trackRows(list) {
  return `<table class="tracks"><tbody>${list.map((t, i) => `
    <tr class="${hasSource(t) ? '' : 'dim'}" data-track="${t.id}">
      <td class="num">${i + 1}</td>
      <td><strong>${qual(t.title)}</strong><div class="muted">${esc(t.artist)}${t.type ? ' · ' + esc(t.type) : ''}${hasSource(t) ? '' : ' · ainda não está na sua coleção'}</div></td>
      <td class="muted">${esc(t.releaseYear)}</td>
      <td>${stars(t)}</td>
      <td><button data-info="${t.id}" title="Informações">ⓘ</button></td>
    </tr>`).join('')}</tbody></table>`;
}
function card(name, sub, action, round=false) {
  return `<button class="card" data-open="${esc(action)}">${coverHTML(name, round ? 'round' : '')}
    <div class="name">${esc(name)}</div><div class="sub">${esc(sub)}</div></button>`;
}
function home() {
  $('#view').innerHTML = `
    <h2>Álbuns</h2><div class="row">${albums.map(a => card(a.name, a.year, 'album:' + a.name)).join('')}</div>
    <h2>Singles</h2><div class="row">${singles.map(t => card(t.title, `${t.releaseYear} · ${split(t.album)[0] || ''}`, 'track:' + t.id)).join('')}</div>
    <h2>Singles promocionais</h2><div class="row">${promos.map(t => card(t.title, `${t.releaseYear} · ${split(t.album)[0] || ''}`, 'track:' + t.id)).join('')}</div>
    <h2>Coletâneas</h2><div class="row">${compilations.map(c => card(c.name, c.year, 'comp:' + c.name)).join('')}</div>
    <h2>Participações</h2><div class="row">${guests.map(t => card(t.title, `${t.releaseYear} · ${t.artist}`, 'track:' + t.id)).join('')}</div>
    <h2>Produtores</h2><div class="row">${producers.map(p => card(p.name, `${p.list.length} faixas`, 'producer:' + p.name, true)).join('')}</div>
    <h2>Compositores</h2><div class="row">${composers.map(p => card(p.name, `${p.list.length} faixas`, 'composer:' + p.name, true)).join('')}</div>`;
  hydrateCovers();
}
function detail(name, sub, list) {
  currentList = list;
  $('#view').innerHTML = `<button class="chip" data-home>← Voltar</button>
    <div class="hero">${coverHTML(name)}<div><div class="muted">${esc(sub)}</div><h1>${esc(name)}</h1>
    <div class="muted">Michael Jackson · ${list.length} músicas · ${list.filter(hasSource).length} na sua coleção</div>
    <p><button class="btn" data-playall>▶ Tocar</button>
    <label class="file">Adicionar capa<input type="file" accept="image/*" data-coverfile="${esc(name)}"></label></p></div></div>
    ${trackRows(list)}`;
  hydrateCovers(); window.scrollTo(0, 0);
}
function searchView(q) {
  const needle = q.toLowerCase();
  const list = tracks.filter(t => [t.title, t.album, t.producers, t.composers, t.artist].join(' ').toLowerCase().includes(needle));
  currentList = list;
  $('#view').innerHTML = `<button class="chip" data-home>← Voltar</button><h2>Resultados para “${esc(q)}” (${list.length})</h2>${trackRows(list)}`;
}

/* ---------- player ---------- */
const audio = $('#audio');
let queue = [], qi = -1, currentList = tracks, shuffleOn = false, repeatOn = false, objectURL = null;
function driveURL(url) {
  const m = String(url).match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?[^#]*id=)([\w-]+)/);
  return m ? `https://drive.google.com/uc?export=download&id=${m[1]}` : url;
}
async function playTrack(t, list) {
  if (!hasSource(t)) { openSettings(t.title); return; }
  queue = (list || currentList).filter(hasSource);
  qi = queue.findIndex(x => x.id === t.id);
  await load(t);
}
async function load(t) {
  if (objectURL) { URL.revokeObjectURL(objectURL); objectURL = null; }
  if (uploads.has(t.id)) {
    const blob = await idb('get', 'audio:' + t.id).catch(() => null);
    if (blob) { objectURL = URL.createObjectURL(blob); audio.src = objectURL; }
  }
  if (!objectURL) audio.src = driveURL(links[t.id]);
  $('#now-title').textContent = t.title;
  $('#now-album').textContent = split(t.album)[0] || t.era || '';
  const nc = $('#now-cover'); nc.outerHTML = coverHTML(split(t.album)[0] || t.title, 'small').replace('class="cover', 'id="now-cover" class="cover');
  hydrateCovers($('.player'));
  audio.play().catch(() => {});
  const recents = JSON.parse(localStorage.getItem('soh-recents') || '[]').filter(id => id !== t.id);
  recents.unshift(t.id); save('soh-recents', recents.slice(0, 50));
}
const fmt = s => isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00';
audio.addEventListener('timeupdate', () => {
  $('#cur').textContent = fmt(audio.currentTime); $('#dur').textContent = fmt(audio.duration);
  if (audio.duration) $('#seek').value = audio.currentTime / audio.duration * 100;
});
audio.addEventListener('play', () => $('#play').textContent = '⏸');
audio.addEventListener('pause', () => $('#play').textContent = '▶');
audio.addEventListener('ended', () => { if (repeatOn) { audio.currentTime = 0; audio.play(); } else step(1); });
function step(d) {
  if (!queue.length) return;
  qi = shuffleOn ? Math.floor(Math.random() * queue.length) : (qi + d + queue.length) % queue.length;
  load(queue[qi]);
}
$('#play').onclick = () => {
  if (!audio.src) { const pool = tracks.filter(hasSource); if (pool.length) playTrack(pool[Math.floor(Math.random() * pool.length)], pool); else openSettings(); return; }
  audio.paused ? audio.play() : audio.pause();
};
$('#next').onclick = () => step(1); $('#prev').onclick = () => step(-1);
$('#shuffle').onclick = e => { shuffleOn = !shuffleOn; e.currentTarget.classList.toggle('on', shuffleOn); };
$('#repeat').onclick = e => { repeatOn = !repeatOn; e.currentTarget.classList.toggle('on', repeatOn); };
$('#seek').oninput = e => { if (audio.duration) audio.currentTime = e.target.value / 100 * audio.duration; };
$('#volume').oninput = e => audio.volume = e.target.value / 100;

/* ---------- informações ---------- */
function info(t) {
  const modal = $('#modal');
  modal.innerHTML = `<div class="sheet"><button class="chip" data-close>✕ Fechar</button>
    <h2>${qual(t.title)}</h2>
    <p class="muted">${esc(t.artist)}${t.type ? ' · ' + esc(t.type) : ''}${t.productionYear ? ' · produzido em ' + esc(t.productionYear) : ''}${t.releaseYear ? ' · lançado em ' + esc(t.releaseYear) : ''}</p>
    ${split(t.album).length ? `<h3>Presente no álbum</h3><p>${split(t.album).map(esc).join('<br>')}</p>` : ''}
    ${split(t.compilations).length ? `<h3>Presente na coletânea</h3><p>${split(t.compilations).map(esc).join('<br>')}</p>` : ''}
    ${t.producers ? `<h3>Produção</h3><p>${esc(t.producers)}</p>` : ''}
    ${t.composers ? `<h3>Composição</h3><p>${esc(t.composers)}</p>` : ''}
    <p>${hasSource(t) ? '<button class="btn" data-playinfo="' + t.id + '">▶ Tocar</button>' : 'Ainda não está na sua coleção — adicione na engrenagem ⚙.'}</p></div>`;
  modal.hidden = false;
}

/* ---------- configurações ---------- */
let setFilter = 'all', setType = '', setQuery = '';
function openSettings(prefill = '') {
  setQuery = prefill;
  const types = [...new Set(tracks.map(t => t.type).filter(Boolean))].sort();
  const modal = $('#modal');
  modal.innerHTML = `<div class="sheet"><button class="chip" data-close>✕ Fechar</button>
    <h2>Configurações — sua coleção</h2>
    <p class="notice">Cole o link do arquivo no <strong>seu</strong> Google Drive (compartilhado como “qualquer pessoa com o link”) ou de um áudio direto, ou upe o arquivo. Tudo fica guardado só neste navegador — nada é enviado para servidor nenhum.</p>
    <p>${[['all','Todas'],['missing','Sem arquivo'],['have','Com arquivo'],['mine','Link ou upload meu']]
      .map(([v, l]) => `<button class="chip ${setFilter === v ? 'on' : ''}" data-filter="${v}">${l}</button>`).join('')}
      <select id="set-type"><option value="">Tipo: todos</option>${types.map(t => `<option ${t === setType ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
      <input type="search" id="set-search" placeholder="Buscar faixa…" value="${esc(setQuery)}"></p>
    <div id="set-list"></div></div>`;
  modal.hidden = false;
  renderSettings();
  $('#set-search').oninput = e => { setQuery = e.target.value; renderSettings(); };
  $('#set-type').onchange = e => { setType = e.target.value; renderSettings(); };
}
function renderSettings() {
  const q = setQuery.toLowerCase();
  const list = tracks.filter(t =>
    (!q || t.title.toLowerCase().includes(q)) &&
    (!setType || t.type === setType) &&
    (setFilter === 'all' || (setFilter === 'missing' && !hasSource(t)) ||
     (setFilter === 'have' && hasSource(t)) || (setFilter === 'mine' && hasSource(t))));
  $('#set-list').innerHTML = `<p class="muted">${list.length} faixas</p>` + list.slice(0, 300).map(t => `
    <div class="set-row">
      <div><strong>${qual(t.title)}</strong><div class="muted">${esc(split(t.album)[0] || t.era)}${t.type ? ' · ' + esc(t.type) : ''} · ${uploads.has(t.id) ? 'upload seu' : links[t.id] ? 'link seu' : 'sem arquivo'}</div></div>
      <input type="text" placeholder="Link do Drive ou do áudio" value="${esc(links[t.id] || '')}" data-link="${t.id}">
      <label class="file">Upar áudio<input type="file" accept="audio/*" data-audiofile="${t.id}"></label>
      ${hasSource(t) ? `<button class="btn ghost" data-remove="${t.id}">Remover</button>` : '<span></span>'}
    </div>`).join('') + (list.length > 300 ? '<p class="muted">Mostrando 300 — refine a busca.</p>' : '');
}
$('#open-settings').onclick = () => openSettings();
$('#search').addEventListener('input', e => e.target.value.trim() ? searchView(e.target.value.trim()) : home());

/* ---------- cliques ---------- */
document.addEventListener('click', async e => {
  const close = e.target.closest('[data-close]'); if (close) { $('#modal').hidden = true; return; }
  if (e.target.id === 'modal') { $('#modal').hidden = true; return; }
  const filter = e.target.closest('[data-filter]');
  if (filter) { setFilter = filter.dataset.filter; openSettings(setQuery); return; }
  const rate = e.target.closest('[data-rate]');
  if (rate) { const [id, v] = rate.dataset.rate.split(':'); ratings[id] = ratings[id] === +v ? 0 : +v; save('soh-ratings', ratings); rate.parentElement.outerHTML = stars(tracks.find(t => t.id === id)); return; }
  const infoBtn = e.target.closest('[data-info]');
  if (infoBtn) { info(tracks.find(t => t.id === infoBtn.dataset.info)); return; }
  const playInfo = e.target.closest('[data-playinfo]');
  if (playInfo) { $('#modal').hidden = true; playTrack(tracks.find(t => t.id === playInfo.dataset.playinfo)); return; }
  const remove = e.target.closest('[data-remove]');
  if (remove) {
    const id = remove.dataset.remove;
    delete links[id]; save('soh-links', links);
    uploads.delete(id); save('soh-uploads', [...uploads]);
    await idb('delete', 'audio:' + id).catch(() => {});
    renderSettings(); return;
  }
  if (e.target.closest('[data-home]')) { home(); return; }
  if (e.target.closest('[data-playall]')) { const pool = currentList.filter(hasSource); if (pool.length) playTrack(pool[0], currentList); else openSettings(); return; }
  const open = e.target.closest('[data-open]');
  if (open) {
    const [kind, ...rest] = open.dataset.open.split(':'); const name = rest.join(':');
    if (kind === 'album') detail(name, 'Álbum', albumTracks(name));
    else if (kind === 'comp') detail(name, 'Coletânea', compTracks(name));
    else if (kind === 'producer') detail(name, 'Produtor', producers.find(p => p.name === name).list);
    else if (kind === 'composer') detail(name, 'Compositor', composers.find(p => p.name === name).list);
    else if (kind === 'track') { const t = tracks.find(x => x.id === name); detail(t.title, t.artist, [t]); }
    return;
  }
  const row = e.target.closest('[data-track]');
  if (row) playTrack(tracks.find(t => t.id === row.dataset.track));
});
document.addEventListener('change', async e => {
  const link = e.target.closest('[data-link]');
  if (link) {
    const v = link.value.trim();
    if (v) links[link.dataset.link] = v; else delete links[link.dataset.link];
    save('soh-links', links); renderSettings(); return;
  }
  const audioFile = e.target.closest('[data-audiofile]');
  if (audioFile && audioFile.files[0]) {
    await idb('put', 'audio:' + audioFile.dataset.audiofile, audioFile.files[0]);
    uploads.add(audioFile.dataset.audiofile); save('soh-uploads', [...uploads]);
    renderSettings(); return;
  }
  const coverFile = e.target.closest('[data-coverfile]');
  if (coverFile && coverFile.files[0]) {
    const name = coverFile.dataset.coverfile;
    await idb('put', 'cover:' + name, coverFile.files[0]);
    covers.add(name); save('soh-covers', [...covers]); coverURLs.delete(name);
    hydrateCovers(); return;
  }
});
home();
