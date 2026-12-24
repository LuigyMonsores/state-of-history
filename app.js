'use strict';
/* State of HIStory — versão completa visual.
   Capas, fotos e clipe de fundo acompanham o projeto; nenhum áudio,
   link ou ID pessoal vem embutido: cada pessoa coloca as próprias
   faixas na engrenagem de configurações, guardadas só no navegador dela. */
const { albums, compilations, tracks } = window.CATALOG;
const BUNDLED_COVERS = window.COVERS || {};
const $ = (s, el=document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ícones minimalistas: traço fino, como no app (nada de emoji detalhado) */
const svgIcon = (paths, size=20, filled=false) => `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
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
};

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
const durations = JSON.parse(localStorage.getItem('soh-durations') || '{}'); // trackId -> segundos do arquivo da pessoa
const covers = new Set(JSON.parse(localStorage.getItem('soh-covers') || '[]'));
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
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
const coverURLs = new Map();
async function coverURL(key) {
  if (coverURLs.has(key)) return coverURLs.get(key);
  const name = splitCoverKey(key)[1];
  if (!hasUserCover(key)) return bundledCover(key);
  const blob = await idb('get', 'cover:' + (covers.has(key) ? key : name)).catch(() => null);
  const url = blob ? URL.createObjectURL(blob) : bundledCover(key);
  coverURLs.set(key, url); return url;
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
      covers.add(key); coverURLs.delete(key);
    }
  }
  await idb('delete', 'cover:' + name).catch(() => {});
  covers.delete(name); coverURLs.forEach((u, k) => { if (splitCoverKey(k)[1] === name) coverURLs.delete(k); });
}
const hasSource = t => Boolean(links[t.id] || uploads.has(t.id));

/* ---------- placeholders ---------- */
const PALETTES = [['#7c2d12','#f59e0b'],['#111827','#e5e7eb'],['#7f1d1d','#ef4444'],['#713f12','#facc15'],
  ['#450a0a','#b91c1c'],['#3b0764','#a855f7'],['#082f49','#38bdf8'],['#052e16','#22c55e'],
  ['#500724','#ec4899'],['#1e3a8a','#60a5fa'],['#134e4a','#2dd4bf'],['#581c87','#f472b6']];
function coverHTML(name, cls='', cat='album') {
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0;
  const [a, b] = PALETTES[Math.abs(h) % PALETTES.length];
  return `<div class="cover ${cls}" data-cover="${esc(coverKey(cat, name))}" data-cover-name="${esc(name)}" style="background-image:linear-gradient(140deg,${a},${b})"><span>${esc(name)}</span></div>`;
}
async function hydrateCovers(root=document) {
  for (const el of root.querySelectorAll('[data-cover]')) {
    const url = await coverURL(el.dataset.cover);
    if (url) { el.style.backgroundImage = `url(${url})`; el.style.backgroundSize = el.classList.contains('hero-bg') ? 'cover' : 'contain'; el.style.backgroundPosition = 'center'; el.style.backgroundRepeat = 'no-repeat'; el.innerHTML = ''; }
    else if (!el.classList.contains('hero-bg')) { const name = el.dataset.coverName || splitCoverKey(el.dataset.cover)[1]; let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0; const [a, b] = PALETTES[Math.abs(h) % PALETTES.length]; el.style.backgroundImage = `linear-gradient(140deg,${a},${b})`; el.innerHTML = `<span>${esc(name)}</span>`; }
  }
}
const qual = title => esc(title).replace(/(\([^)]*(?:demo|intro|mix|remix|edit|live|instrumental|version|snippet|feat|with|duet)[^)]*\)|\[[^\]]*\]|\|[^|]+| (?:Long Version|Extended Version|Single Version|Radio Edit))$/i,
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
  setView(heroHTML(name, 'Coletânea', list, '', 'compilation')
    + discs.map(d => `${d.section ? `<h4 class="track-section">${esc(d.section)}</h4>` : ''}${trackRows(d.list, !d.section)}`).join('')
    + '</div>');
  hydrateCovers(); document.querySelector('main').scrollTo(0, 0);
}
const byId = id => tracks.find(t => t.id === id);
const SINGLES = [['OTW1',1979],['OTW2',1979],['OTW5',1980],['OTW7',1980],['OTW6',1980],['THR3',1982],['THR6',1983],['THR5',1983],['THR1',1983],['THR7',1983],['THR8',1983],['THR4',1983],['BAD8',1987],['BAD1',1987],['BAD2',1987],['BAD7',1988],['BAD9',1988],['BAD6',1988],['BAD10',1988],['BAD11',1989],['BAD4',1989],['DAN8',1991],['DAN5',1992],['DAN3',1992],['DAN1',1992],['DAN9',1992],['DAN7',1992],['DAN10',1993],['DAN11',1993],['DAN13',1993],['HIS1',1995],['HIS10',1995],['HIS9',1995],['HIS5',1995],['HIS2',1996],['HIS3',1996],['BOTDF1',1997],['HIS13',1997],['BOTDF4',1997],['INV6',2001],['INV13',2001],['NO1',2003],['THR18',2008],['THR25403',2008],['SR1',2010],['MIC1',2010],['MIC3',2011],['MIC2',2011],['MIC6',2011],['XSC1',2014],['XSC4',2014]];
const PROMOS = [['ET1',1982],['BAD3',1989],['TUC5',1992],['HIS4',1995],['BOTDF5',1997],['HIS15',1997],['INV8',2001],['INV7',2001],['INV1',2002],['TUC2',2004],['TII5',2009],['BAD16',2012],['BAD255',2012],['XSC2',2014],['XSC3',2014],['XSC5',2014],['PRM1',2017],['PRM2',2017],['PRM3',2018]];
const singles = SINGLES.map(([id, year]) => ({ ...byId(id), singleYear: year })).filter(t => t.id);
const promos = PROMOS.map(([id, year]) => ({ ...byId(id), singleYear: year })).filter(t => t.id);
const guests = tracks.filter(t => t.kinds.includes('participation'));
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
  : tracks.filter(t => split(t.album).includes(name));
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
  setView(heroHTML(v.name, 'Coletânea', list, '', 'kingofpop')
    + discs.map(d => `${d.section ? `<h4 class="track-section">${esc(d.section)}</h4>` : ''}${trackRows(d.list, !d.section)}`).join('')
    + '</div>');
  hydrateCovers(); document.querySelector('main').scrollTo(0, 0);
}

function renderRecents() {
  const ids = JSON.parse(localStorage.getItem('soh-recents') || '[]');
  const hidden = localStorage.getItem('soh-recents-hidden') === '1';
  document.body.classList.toggle('recents-hidden', hidden);
  const list = ids.map(id => tracks.find(t => t.id === id)).filter(Boolean);
  $('#recents').innerHTML = `<button class="toggle" data-recents-toggle aria-expanded="${!hidden}" title="${hidden ? 'Mostrar' : 'Esconder'} últimos ouvidos">‹</button>
    <div class="clock" title="Últimos ouvidos">${ICON.clock}</div>` +
    list.map(t => `<button class="recent" data-recent="${t.id}" aria-label="${esc(t.title)}">${coverHTML(split(t.album)[0] || t.title, '', 'album')}<span class="balloon">${esc(t.title)}</span></button>`).join('');
  hydrateCovers($('#recents'));
}

function stars(t) {
  const r = ratings[t.id] || 0;
  return `<button class="stars" data-rateopen="${t.id}" title="Sua nota"><span class="stars-bg">★★★★★</span><span class="stars-fg" style="width:${r / 5 * 100}%">★★★★★</span></button>`;
}
function ratingWindow(t) {
  const r = ratings[t.id] || 0;
  const modal = $('#modal');
  modal.innerHTML = `<div class="sheet rating-sheet"><button class="chip" data-close>✕ Fechar</button>
    <h2>Sua nota</h2><p>${qual(t.title)}</p>
    <div class="rating-stars">${[0.5,1,1.5,2,2.5,3,3.5,4,4.5,5].map(v =>
      `<button data-rate="${t.id}:${v}" class="${r >= v ? 'on' : ''}" title="${String(v).replace('.', ',')}">${Number.isInteger(v) ? '★' : '☆'}</button>`).join('')}</div></div>`;
  modal.hidden = false;
}
function trackRows(list, header = true) {
  const fmtDur = id => durations[id] ? `${Math.floor(durations[id] / 60)}:${String(Math.floor(durations[id] % 60)).padStart(2, '0')}` : '—';
  return `${header ? `<div class="tracks-head"><span class="th-num">#</span><span>Título</span><span class="th-clock" title="Duração">${ICON.clock}</span></div>` : ''}<table class="tracks"><tbody>${list.map((t, i) => `
    <tr class="${hasSource(t) ? '' : 'dim'}${currentId === t.id ? ' playing' : ''}" data-track="${t.id}">
      <td class="num"><span class="n">${currentId === t.id ? '<span class="row-eq"><i></i><i></i><i></i></span>' : i + 1}</span><span class="tri">${ICON.playSmall}</span></td>
      <td class="t-main"><strong>${qual(t.title)}</strong><div class="muted">${esc(t.artist)}${hasSource(t) ? '' : ' · ainda não está na coleção'}</div></td>
      <td class="t-side">${hasSource(t) ? '<span class="src-badge">Na coleção</span>' : '<span class="src-badge">ainda não tenho</span>'}<span class="t-dur">${fmtDur(t.id)}</span>${t.placeholder ? '' : stars(t) + `<button class="info-btn" data-info="${t.id}" title="Informações">${ICON.info}</button>`}</td>
    </tr>`).join('')}</tbody></table>`;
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
/* foto do álbum de onde a faixa vem (lado B): categoria certa p/
   respeitar a foto guardada (álbum, edição ou coletânea) */
function albumCoverOf(track) {
  const name = split(track.album)[0] || track.title;
  const cat = compilations.some(c => c.name === name) ? 'compilation'
    : Object.entries(EDITIONS).some(([base, list]) => list.includes(name) && name !== base) ? 'edition' : 'album';
  return [name, cat];
}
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
  const view = $('#view');
  view.innerHTML = html;
  view.classList.remove('view-enter', 'view-enter-back');
  void view.offsetWidth; /* reinicia a animação */
  view.classList.add(dir === 'back' ? 'view-enter-back' : 'view-enter');
  requestAnimationFrame(() => fitBackground()); /* barra de rolagem pode surgir/sumir na troca de página */
}

function home() {
  document.body.classList.add('on-home');
  setView(`
    <h2>Álbuns</h2><div class="albums-grid row">${albums.map(a => { const pv = tracks.find(t => t.title === PREVIEW[a.name]); return card(a.name, a.year, 'album:' + a.name, false, pv ? pv.id : '', 'album', a.name === 'Xscape' ? ['Xscape Deluxe', 'edition'] : null); }).join('')}</div>
    <h2>Singles</h2><div class="row">${singles.map(t => singleCard(t, 'single')).join('')}</div>
    <h2>Singles promocionais</h2><div class="row">${promos.map(t => singleCard(t, 'promo')).join('')}</div>
    <h2>Coletâneas</h2><div class="row">${compilations.map(c => { const first = compilationTracks(c.name).find(t => !t.placeholder); return card(c.name, c.year, 'comp:' + c.name, false, first ? first.id : '', 'compilation'); }).join('')}</div>
    <h2>Participações</h2><div class="row">${guests.map(t => card(t.title, `${t.releaseYear} · ${t.artist}`, 'track:' + t.id, false, t.id, 'guest', null, !hasSource(t))).join('')}</div>
    <h2>Produtores</h2><div class="row">${producers.map(p => { const ys = p.list.map(t => +t.releaseYear).filter(Boolean); const span = ys.length ? Math.min(...ys) + (Math.max(...ys) > Math.min(...ys) ? '–' + Math.max(...ys) : '') + ' · ' : ''; return card(p.name, `${span}${p.list.length} faixas`, 'producer:' + p.name, true, '', 'producer'); }).join('')}</div>
    <h2>Compositores</h2><div class="row">${composers.map(p => { const ys = p.list.map(t => +t.releaseYear).filter(Boolean); const span = ys.length ? Math.min(...ys) + (Math.max(...ys) > Math.min(...ys) ? '–' + Math.max(...ys) : '') + ' · ' : ''; return card(p.name, `${span}${p.list.length} faixas`, 'composer:' + p.name, true, '', 'composer'); }).join('')}</div>`, 'back');
  hydrateCovers(); fitRows();
}

const yearOf = name => name.startsWith('King of Pop —') ? 2008 : EDITION_YEARS[name] || (albums.find(a => a.name === name) || compilations.find(c => c.name === name) || {}).year || '';
function heroHTML(name, kind, list, chips = '', cat = 'album') {
  const year = yearOf(name);
  const playable = list.filter(hasSource).length;
  return `<div class="album-page"><div class="hero"><div class="hero-bg" data-cover="${esc(coverKey(cat, name))}"></div><div class="hero-veil"></div>
    <button class="page-close" data-home aria-label="Fechar" title="Fechar">✕</button>
    <div class="hero-row">${coverHTML(name, '', cat)}<div class="hero-text"><div class="hero-kind">${esc(kind)}</div><h1>${esc(versionLabel(name))}</h1>
    <div class="hero-meta">${year ? year + ' · ' : ''}${list.length} ${list.length === 1 ? 'música' : 'músicas'}</div></div></div></div>
    <div class="album-actions"><button class="big-play" data-playall title="Tocar" aria-label="Tocar">${ICON.play}</button>
    <button class="album-shuffle${shuffleOn ? ' on' : ''}" data-shuffleall title="Aleatório do álbum" aria-label="Aleatório">${ICON.shuffle}</button>
    ${chips}<span class="tocaveis">${playable}/${list.length} tocáveis</span></div>`;
}

function detail(name, sub, list, cat = 'album') {
  document.body.classList.remove('on-home');
  currentList = list;
  setView(heroHTML(name, sub, list, '', cat) + trackRows(list) + '</div>');
  hydrateCovers(); document.querySelector('main').scrollTo(0, 0);
}
/* título limpo na página: sem o ano entre parênteses (o ano vai na
   linha de baixo, junto da quantidade de músicas) */
const versionLabel = v => (v.endsWith(': Unreleased') ? v.replace(': Unreleased', ': Unreleased Extras') : v).replace(/ \(\d{4}\)$/, '');
const baseAlbumOf = v => Object.keys(EDITIONS).find(a => EDITIONS[a].includes(v)) || v;
let albumState = null;
function albumDetail(baseAlbum, versionName = baseAlbum) {
  document.body.classList.remove('on-home');
  const list = editionTracks(versionName).length ? editionTracks(versionName) : albumTracks(baseAlbum);
  const versions = (EDITIONS[baseAlbum] || [baseAlbum]).filter(v => v !== versionName && editionTracks(v).length);
  albumState = { baseAlbum, versionName, list, active: new Set() };
  currentList = list;
  const chips = versions.map(v => {
    const excl = editionTracks(v).filter(t => !list.some(x => x.id === t.id));
    const short = pickerLabel(baseAlbum, v);
    return excl.length ? `<button class="chip version-chip" data-version-chip="${esc(v)}">${esc(short)}</button>` : '';
  }).join('');
  setView(heroHTML(versionName, 'Álbum', list, chips, versionName === baseAlbum ? 'album' : 'edition') + trackRows(list) + '<div id="version-blocks"></div></div>');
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
  currentList = [...list, ...blocks.flatMap(b => b.excl)];
  $('#version-blocks').innerHTML = blocks.map(b => {
    const groups = {};
    for (const t of b.excl) { const g = /demo/i.test(t.type + t.title) ? 'Demos' : /snippet/i.test(t.type + t.title) ? 'Snippets' : /remix|mix/i.test(t.type + t.title) ? 'Remixes' : 'Conteúdo bônus'; (groups[g] ||= []).push(t); }
    const short = pickerLabel(albumState.baseAlbum, b.v);
    return `<div class="version-block"><div class="version-block-head">${coverHTML(b.v, '', b.v === albumState.baseAlbum ? 'album' : 'edition')}<div class="vb-text"><h3>${esc(short)}</h3><div class="muted">${b.excl.length} ${b.excl.length === 1 ? 'música exclusiva' : 'músicas exclusivas'} desta versão</div></div><button class="vb-play" data-playblock="${esc(b.v)}" title="Tocar músicas exclusivas" aria-label="Tocar músicas exclusivas">${ICON.play}</button></div>
    ${Object.entries(groups).map(([g, list]) => `<h4 class="track-section">${g}</h4>${trackRows(list, false)}`).join('')}</div>`;
  }).join('');
  hydrateCovers($('#version-blocks'));
}
function searchView(q) {
  document.body.classList.remove('on-home');
  const needle = q.toLowerCase();
  const list = tracks.filter(t => [t.title, t.album, t.producers, t.composers, t.artist].join(' ').toLowerCase().includes(needle));
  currentList = list;
  const alb = albums.filter(a => a.name.toLowerCase().includes(needle));
  const comp = compilations.filter(c => c.name.toLowerCase().includes(needle));
  const peopleHit = [...producers.map(p => ({ ...p, kind: 'producer' })), ...composers.map(p => ({ ...p, kind: 'composer' }))]
    .filter(p => p.name.toLowerCase().includes(needle));
  $('#view').innerHTML = `<button class="chip" data-home>← Voltar</button><h2>Resultados para “${esc(q)}” (${list.length})</h2><label class="muted"><input type="checkbox" id="only-playable"> Só tocáveis</label>
    ${alb.length ? `<div class="row">${alb.map(a => card(a.name, a.year, 'album:' + a.name, false, '', 'album')).join('')}</div>` : ''}
    ${comp.length ? `<div class="row">${comp.map(c => card(c.name, c.year, 'comp:' + c.name, false, '', 'compilation')).join('')}</div>` : ''}
    ${peopleHit.length ? `<div class="row">${peopleHit.map(p => card(p.name, `${p.list.length} faixas`, p.kind + ':' + p.name, true, '', p.kind)).join('')}</div>` : ''}
    ${trackRows(list)}`;
  hydrateCovers(); fitRows();
  const only = $('#only-playable');
  if (only) only.onchange = () => { const rows = only.checked ? list.filter(hasSource) : list; currentList = rows;
    const tbl = document.querySelector('#view .tracks'); if (tbl) tbl.outerHTML = trackRows(rows); };
}

/* ---------- player ---------- */
const audio = $('#audio');
let queue = [], qi = -1, currentList = tracks, shuffleOn = false, repeatOn = 0, objectURL = null, currentId = null;
/* Link do Drive: extrai o ID do arquivo (não de pasta) e monta o
   download direto. O endereço antigo (drive.google.com/uc) devolve a
   página de confirmação antivírus em arquivo grande; o
   drive.usercontent com confirm=t entrega o arquivo. Mesmo assim o
   Google pode bloquear a reprodução embutida em outro site (403) —
   por isso o aviso nas configurações e a mensagem de erro no player:
   upar o arquivo é o jeito garantido. */
function driveURL(url) {
  const m = String(url || '').match(/(?:drive|docs)\.google\.com\/(?:file\/d\/|open\?[^#]*\bid=|uc\?[^#]*\bid=)([\w-]+)/)
    || String(url || '').match(/drive\.usercontent\.google\.com\/download\?[^#]*\bid=([\w-]+)/);
  return m ? `https://drive.usercontent.google.com/download?id=${m[1]}&export=download&confirm=t` : url;
}
const isDriveLink = url => /(?:drive|docs)\.google\.com\/|drive\.usercontent\.google\.com\//.test(String(url || ''));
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
  currentId = t.id; $('#player').classList.remove('empty'); stopPreview();
  $('#now-title').textContent = t.title;
  $('#now-album').textContent = split(t.album)[0] || t.era || '';
  const nc = $('#now-cover'); nc.outerHTML = coverHTML(split(t.album)[0] || t.title, 'small', 'album').replace('class="cover', 'id="now-cover" class="cover');
  hydrateCovers($('.player'));
  audio.play().catch(() => {});
  updateBgSync();
  const recents = JSON.parse(localStorage.getItem('soh-recents') || '[]').filter(id => id !== t.id);
  recents.unshift(t.id); save('soh-recents', recents.slice(0, 50)); renderRecents();
}
const fmt = s => isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00';
audio.addEventListener('loadedmetadata', () => { if (currentId && isFinite(audio.duration) && audio.duration > 0) { durations[currentId] = Math.round(audio.duration); save('soh-durations', durations); document.querySelectorAll(`tr[data-track="${currentId}"] .t-dur`).forEach(el => el.textContent = fmt(audio.duration)); } });
audio.addEventListener('timeupdate', () => {
  $('#cur').textContent = fmt(audio.currentTime); $('#dur').textContent = fmt(audio.duration);
  if (audio.duration) { const v = audio.currentTime / audio.duration * 100; $('#seek').value = v; $('#seek').style.background = `linear-gradient(90deg,#fff ${v}%,#3a3a4a ${v}%)`; }
});
audio.addEventListener('error', () => {
  if (!currentId || !audio.src) return;
  const link = links[currentId];
  $('#now-album').textContent = link && !objectURL
    ? (isDriveLink(link)
      ? 'Não consegui tocar este link do Drive — confira se é o arquivo (não a pasta) e se está como “qualquer pessoa com o link”. O Google pode bloquear link do Drive em outro site; upar o arquivo na engrenagem é o jeito garantido.'
      : 'Não consegui tocar este link — confira se ele aponta direto para um áudio que o navegador toca (MP3, M4A, OGG, WAV, FLAC).')
    : 'Não consegui tocar este arquivo neste navegador.';
});
audio.addEventListener('play', () => { $('#play').innerHTML = ICON.pause; document.querySelectorAll('tr[data-track]').forEach(r => r.classList.toggle('playing', r.dataset.track === currentId)); });
audio.addEventListener('pause', () => $('#play').innerHTML = ICON.play);
audio.addEventListener('ended', () => { if (repeatOn === 2) { audio.currentTime = 0; audio.play(); } else if (repeatOn === 1 && qi >= queue.length - 1) { qi = -1; step(1); } else step(1); });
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
$('#repeat').onclick = e => { repeatOn = (repeatOn + 1) % 3; e.currentTarget.classList.toggle('on', repeatOn > 0); e.currentTarget.innerHTML = ICON.repeat + (repeatOn === 2 ? '<span class="repeat-one">1</span>' : ''); };
$('#seek').oninput = e => { if (audio.duration) audio.currentTime = e.target.value / 100 * audio.duration; };
$('#volume').oninput = e => { audio.volume = e.target.value / 100; e.target.style.background = `linear-gradient(90deg,#fff ${e.target.value}%,#3a3a4a ${e.target.value}%)`; };

/* ---------- informações ---------- */
/* "Presente no álbum/coletânea" também é atalho, como produtores,
   compositores e outras versões: clicar leva direto à página daquele
   álbum, edição ou coletânea. Álbum de outro artista (participação)
   abre a página dele com as faixas da coleção que estão nele. */
const presenceCoverCat = (kind, name) => kind === 'compilation' || compilations.some(c => c.name === name) ? 'compilation'
  : Object.entries(EDITIONS).some(([base, list]) => list.includes(name) && name !== base) ? 'edition' : 'album';
const presenceChips = (kind, names) => names.map(name =>
  `<button class="person-chip presence-chip" data-presence="${kind}:${esc(name)}" title="Abrir ${kind === 'compilation' ? 'a coletânea' : 'o álbum'} ${esc(name)}" aria-label="Abrir ${kind === 'compilation' ? 'a coletânea' : 'o álbum'} ${esc(name)}">${coverHTML(name, 'small', presenceCoverCat(kind, name))}${esc(name)}</button>`).join(' ');
function openPresence(kind, name) {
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
  modal.innerHTML = `<div class="sheet"><button class="chip" data-close>✕ Fechar</button>
    <h2>${qual(t.title)}</h2>
    <p class="muted">${esc(t.artist)}${t.type ? ' · ' + esc(t.type) : ''}${t.productionYear ? ' · produzido em ' + esc(t.productionYear) : ''}${t.releaseYear ? ' · lançado em ' + esc(t.releaseYear) : ''}</p>
    ${split(t.album).length ? `<h3>Presente no álbum</h3><p>${presenceChips('album', split(t.album))}</p>` : ''}
    ${split(t.compilations).length ? `<h3>Presente na coletânea</h3><p>${presenceChips('compilation', split(t.compilations))}</p>` : ''}
    ${t.producers ? `<h3>Produção</h3><p>${split(t.producers).map(n => `<button class="person-chip" data-person="producer:${esc(n)}">${coverHTML(n, 'round small', 'producer')}${esc(n)}</button>`).join(' ')}</p>` : ''}
    ${t.composers ? `<h3>Composição</h3><p>${split(t.composers).map(n => `<button class="person-chip" data-person="composer:${esc(n)}">${coverHTML(n, 'round small', 'composer')}${esc(n)}</button>`).join(' ')}</p>` : ''}
    ${(() => { const base = t.title.replace(/\s*\([^)]*\)\s*$/, ''); const others = tracks.filter(x => x.id !== t.id && x.title.replace(/\s*\([^)]*\)\s*$/, '') === base); return others.length ? `<h3>Outras versões</h3><p>${others.map(x => `<button class="chip" data-otherversion="${x.id}">${qual(x.title)}</button>`).join(' ')}</p>` : ''; })()}
    <p>${hasSource(t) ? '<button class="btn" data-playinfo="' + t.id + '">' + ICON.playSmall + ' Tocar</button>' : 'Ainda não está na sua coleção — adicione na engrenagem de configurações.'}</p></div>`;
  modal.hidden = false; hydrateCovers(modal);
}

/* ---------- configurações: Faixas | Videoclipes | Fotos ---------- */
let setFilter = 'all', setType = '', setQuery = '', setTab = 'tracks';
let photoQuery = '', photoCat = 'all';

/* clipes de fundo enviados pela pessoa (vários, em rotação) */
let bgClips = JSON.parse(localStorage.getItem('soh-bg-videos') || '[]');
if (!bgClips.length && localStorage.getItem('soh-bg-video') === '1') {
  bgClips = [{ id: 'legacy', name: 'Clipe que você enviou' }];
  save('soh-bg-videos', bgClips);
}
let bgBlur = Math.min(40, Math.max(0, parseInt(localStorage.getItem('soh-bg-blur') ?? '18', 10) || 0));
const applyBgBlur = () => { const v = $('#bg-video'); if (v) v.style.filter = `blur(${bgBlur}px) brightness(.55)`; };
const bgBlobKey = id => id === 'legacy' ? 'bg-video' : 'bg-video:' + id;
const saveBgClips = () => {
  save('soh-bg-videos', bgClips);
  if (bgClips.length) localStorage.setItem('soh-bg-video', '1');
  else localStorage.removeItem('soh-bg-video');
};
/* todos os videoclipes oficiais ligados a uma faixa do catálogo:
   [título, ano, id da faixa, grupo]. É a lista da aba Videoclipes —
   cada um tem seu botão de upar, e o upload em lote casa pelo nome
   com traços (billie-jean.mp4). Com a sincronia ligada, quando a
   faixa toca o fundo vira o clipe dela, na mesma posição. */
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
  ['Beat It', 1983, 'THR5', 'Carreira solo'],
  ['Thriller', 1983, 'THR4', 'Carreira solo'],
  ['Bad', 1987, 'BAD1', 'Carreira solo'],
  ['The Way You Make Me Feel', 1987, 'BAD2', 'Carreira solo'],
  ['Man in the Mirror', 1988, 'BAD7', 'Carreira solo'],
  ['Dirty Diana', 1988, 'BAD9', 'Carreira solo'],
  ['Smooth Criminal', 1988, 'BAD10', 'Carreira solo'],
  ['Speed Demon', 1988, 'BAD3', 'Carreira solo'],
  ['Come Together', 1988, 'HIS8', 'Carreira solo'],
  ['Another Part of Me', 1988, 'BAD6', 'Carreira solo'],
  ['Leave Me Alone', 1989, 'BAD11', 'Carreira solo'],
  ['Liberian Girl', 1989, 'BAD4', 'Carreira solo'],
  ['Black or White', 1991, 'DAN8', 'Carreira solo'],
  ['Remember the Time', 1992, 'DAN5', 'Carreira solo'],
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
  ['You Rock My World', 2001, 'INV6', 'Carreira solo'],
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
].map(([title, year, trackId, group]) => ({ title, year, trackId, group }));
/* liga/desliga: música em sincronia em tempo real com o fundo.
   Ligado por padrão — só age quando a faixa tocando tem clipe upado
   (ou é Don't Stop 'Til You Get Enough, do clipe padrão do projeto);
   sem clipe correspondente, o fundo segue na rotação normal. */
let syncBg = localStorage.getItem('soh-bg-sync') !== '0';
let videoQuery = '', videoFilter = 'all';

function openSettings(prefill = '', tab = 'tracks') {
  if (prefill) setQuery = prefill;
  setTab = tab;
  const modal = $('#modal');
  modal.innerHTML = `<div class="sheet settings-sheet"><button class="chip" data-close>✕ Fechar</button>
    <h2>Configurações — sua coleção</h2>
    <p class="muted">Tudo que você upar fica guardado só neste navegador — nada é enviado para servidor nenhum.</p>
    <div class="set-tabs" role="tablist">
      <button class="set-tab ${setTab === 'tracks' ? 'on' : ''}" data-settab="tracks" role="tab" aria-selected="${setTab === 'tracks'}">${ICON.music} Faixas</button>
      <button class="set-tab ${setTab === 'videos' ? 'on' : ''}" data-settab="videos" role="tab" aria-selected="${setTab === 'videos'}">${ICON.film} Videoclipes</button>
      <button class="set-tab ${setTab === 'photos' ? 'on' : ''}" data-settab="photos" role="tab" aria-selected="${setTab === 'photos'}">${ICON.image} Fotos</button>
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
  if (setTab === 'videos') renderVideoSettings();
  else if (setTab === 'photos') renderPhotoSettings();
  else renderTrackSettings();
}

/* --- aba Faixas --- */
function renderTrackSettings() {
  const types = [...new Set(tracks.map(t => t.type).filter(Boolean))].sort();
  $('#set-body').innerHTML = `
    <p class="notice">Aqui vão os <strong>áudios</strong>: upe o arquivo de cada faixa (o jeito garantido), cole um link direto de áudio, ou cole o link do <strong>arquivo</strong> no seu Google Drive — não da pasta — compartilhado como “qualquer pessoa com o link”. Sendo sincero: o Google pode bloquear link do Drive tocando em outro site, então essa opção nem sempre funciona; se não tocar, upe o arquivo.</p>
    ${bulkBoxHTML('tracks')}
    <p>${[['all','Todas'],['missing','Sem arquivo'],['have','Com arquivo'],['mine','Link ou upload meu']]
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
     (setFilter === 'have' && hasSource(t)) || (setFilter === 'mine' && hasSource(t))));
  $('#set-list').innerHTML = `<p class="muted">${list.length} faixas</p>` + list.slice(0, 300).map(t => `
    <div class="set-row">
      <div><strong>${qual(t.title)}</strong><div class="muted">${esc(split(t.album)[0] || t.era)}${t.type ? ' · ' + esc(t.type) : ''} · ${uploads.has(t.id) ? 'upload seu' : links[t.id] ? 'link seu' : 'sem arquivo'}</div></div>
      <input type="text" placeholder="Link do Drive ou do áudio" value="${esc(links[t.id] || '')}" data-link="${t.id}">
      <label class="file">Upar áudio<input type="file" accept="audio/*" data-audiofile="${t.id}"></label>
      ${hasSource(t) ? `<button class="btn ghost" data-remove="${t.id}">Remover</button>` : '<span></span>'}
    </div>`).join('') + (list.length > 300 ? '<p class="muted">Mostrando 300 — refine a busca.</p>' : '');
}

/* --- aba Videoclipes --- */
/* clipe upado de um item da lista (por videoKey, ou pelo trackId dos
   clipes upados em lote antes da lista existir) */
function clipForVideo(v) {
  return bgClips.find(c => c.videoKey === musicVideoSlug(v))
    || bgClips.find(c => c.trackId && c.trackId === v.trackId) || null;
}
const musicVideoSlug = v => slugify(v.title);
function normalizeBgClips() {
  let changed = false;
  for (const c of bgClips) {
    if (c.videoKey) continue;
    const v = MUSIC_VIDEOS.find(x => (c.trackId && x.trackId === c.trackId)
      || slugCandidates(fileSlug(c.name).replace(/^(fundo|background|clipe|videoclipe)-/, '')).includes(musicVideoSlug(x)));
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
        ${clip ? `<label class="muted">Deslocamento (s) <input type="number" class="offset-input" step="0.5" value="${clip.offset || 0}" data-clipoffset="${esc(clip.id)}" title="Segundos somados à posição da música no clipe — útil em clipe com introdução longa, como Thriller"></label>` : ''}
      </div>
      <span class="video-actions">
        <label class="file">${clip ? 'Trocar clipe' : 'Upar clipe'}<input type="file" accept="video/*" data-videofile="${musicVideoSlug(v)}"></label>
        ${clip ? `<button class="btn ghost" data-removeclip="${esc(clip.id)}">Remover</button>` : ''}
      </span>
    </div>`;
  };
  $('#set-body').innerHTML = `
    <p class="notice">Aqui vão <strong>todos os videoclipes do Michael Jackson</strong>, um por faixa, para você upar cada um. Com a sincronia ligada, quando a faixa daquele clipe estiver tocando, o fundo muda sozinho para o clipe dela e acompanha em tempo real — pausa, avanço e volta na música acompanham no clipe. Sem clipe para a faixa tocando, o fundo segue na rotação normal. O clipe fica desfocado e mudo atrás da janela, como o de fundo; a sincronia é posição por posição desde o começo, então clipe com introdução longa (como <em>Thriller</em>) fica deslocado da parte cantada — ajuste no campo <strong>Deslocamento</strong> de cada clipe.</p>
    <p class="sync-row"><span class="sync-label">Música em sincronia em tempo real com o fundo</span><button class="switch ${syncBg ? 'on' : ''}" data-syncbg role="switch" aria-checked="${syncBg}" aria-label="Música em sincronia em tempo real com o fundo"><span class="switch-knob"></span></button><span class="sync-state">${syncBg ? 'ligado' : 'desligado'}</span></p>
    <p class="blur-row"><label for="bg-blur"><strong>Desfoque do fundo</strong></label>
    <input type="range" id="bg-blur" min="0" max="40" step="1" value="${bgBlur}" aria-label="Intensidade do desfoque do vídeo de fundo">
    <span class="muted" id="bg-blur-val">${bgBlur}px</span></p>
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
  const blurInput = $('#bg-blur');
  if (blurInput) blurInput.oninput = e => { bgBlur = parseInt(e.target.value, 10) || 0; localStorage.setItem('soh-bg-blur', String(bgBlur)); $('#bg-blur-val').textContent = bgBlur + 'px'; applyBgBlur(); document.querySelectorAll('.video-thumb').forEach(v => v.style.filter = `blur(${Math.round(bgBlur / 3)}px)`); };
  document.querySelectorAll('.video-thumb').forEach(v => v.style.filter = `blur(${Math.round(bgBlur / 3)}px)`);
  document.querySelectorAll('[data-bgpreview]').forEach(async v => {
    const blob = await idb('get', bgBlobKey(v.dataset.bgpreview)).catch(() => null);
    if (blob) { v.src = URL.createObjectURL(blob); }
  });
  const search = $('#video-search');
  if (search) search.oninput = e => { videoQuery = e.target.value; const pos = e.target.selectionStart; renderVideoSettings(); const el = $('#video-search'); el.focus(); el.setSelectionRange(pos, pos); };
}

/* --- aba Fotos --- */
function photoItems() {
  const editions = Object.entries(EDITIONS).flatMap(([base, list]) => list.filter(v => v !== base));
  return [
    ['album', 'Álbuns', albums.map(a => a.name)],
    ['edition', 'Edições e extras', editions],
    ['single', 'Singles', singles.map(t => t.title)],
    ['promo', 'Singles promocionais', promos.map(t => t.title)],
    ['compilation', 'Coletâneas', compilations.map(c => c.name)],
    ['kingofpop', 'King of Pop (países)', KOP.map(v => v.name)],
    ['guest', 'Participações', guests.map(t => t.title)],
    ['producer', 'Produtores', producers.map(p => p.name)],
    ['composer', 'Compositores', composers.map(p => p.name)],
  ].map(([cat, label, names]) => ({
    cat, label,
    items: [...new Set(names)].map(name => ({ cat, label, name, round: cat === 'producer' || cat === 'composer' })),
  }));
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
  const noNum = slug.replace(/^\d{1,2}-/, '');
  if (noNum !== slug) out.push(noNum);
  for (const c of [...out]) {
    const noArtist = c.replace(/^michael-jackson-/, '').replace(/-michael-jackson$/, '');
    if (noArtist !== c) out.push(noArtist);
  }
  return [...new Set(out)].filter(Boolean);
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
  for (const c of photoItems()) for (const i of c.items) {
    const key = coverKey(i.cat, i.name);
    const weak = [];
    const bundled = bundledCover(key);
    if (bundled) weak.push(fileSlug(bundled.split('/').pop()));
    if (i.cat === 'kingofpop') weak.push(slugify(i.name.replace(/^King of Pop — /, '')));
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
      label: 'Upar várias faixas de uma vez', accept: 'audio/*', attr: 'data-bulk-tracks',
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
    covers.add(key); coverURLs.delete(key);
    applied.push(`${esc(file.name)} → ${esc(m.item.label)}: ${esc(m.item.name)}`);
  }
  save('soh-covers', [...covers]);
  batchResultHTML('photos', applied, ambiguous, unknown);
  hydrateCovers(); renderPhotoSettings();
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
    applied.push(`${esc(file.name)} → ${esc(m.item.id)} ${esc(m.item.title)}${replaced ? ' (substituiu a fonte anterior)' : ''}`);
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
    const cands = slugCandidates(slug);
    const v = MUSIC_VIDEOS.find(x => cands.includes(musicVideoSlug(x)) || cands.includes(slugify(x.trackId)));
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
  $('#set-body').innerHTML = `
    <p class="notice">Aqui vão as <strong>fotos e capas</strong>: álbuns, edições, singles, singles promocionais, coletâneas, participações, produtores e compositores. Ache o item, clique em <strong>Upar foto</strong> ou <strong>Trocar foto</strong> e escolha a imagem — ela passa a valer no lugar da foto do projeto. <strong>Remover</strong> volta à foto do projeto.</p>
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
      ${coverHTML(i.name, (i.round ? 'round ' : '') + 'photo-thumb', i.cat)}
      <div><strong>${qual(i.name)}</strong><div class="muted">${i.label} · ${hasUserCover(key) ? 'foto sua' : bundledCover(key) ? 'foto do projeto' : 'sem foto'}</div></div>
      <label class="file">${hasUserCover(key) ? 'Trocar foto' : 'Upar foto'}<input type="file" accept="image/*" data-coverfile="${esc(key)}"></label>
      ${hasUserCover(key) ? `<button class="btn ghost" data-removecover="${esc(key)}">Remover</button>` : '<span></span>'}
    </div>`; }).join('') + (list.length > 240 ? '<p class="muted">Mostrando 240 — refine a busca ou escolha uma categoria.</p>' : '');
  hydrateCovers($('#photo-list'));
}

$('#open-settings').onclick = () => openSettings();
$('#go-home').onclick = () => { $('#search').value = ''; home(); };
$('#open-info').onclick = () => { const modal = $('#modal');
  modal.innerHTML = `<div class="sheet"><button class="chip" data-close>✕ Fechar</button><h2>Sobre a coleção</h2>
  <p>${tracks.length} faixas · ${tracks.filter(hasSource).length} na sua coleção · ${albums.length} álbuns · ${singles.length} singles · ${promos.length} singles promocionais · ${compilations.length} coletâneas · ${guests.length} participações · ${producers.length} produtores · ${composers.length} compositores.</p>
  <p class="muted">Projeto de fã, sem afiliação com o espólio. Nenhum áudio vem embutido: cada pessoa coloca as próprias faixas na engrenagem de configurações, guardadas só no navegador dela.</p></div>`;
  modal.hidden = false; };
$('#search').addEventListener('input', e => e.target.value.trim() ? searchView(e.target.value.trim()) : home());

/* ---------- cliques ---------- */
document.addEventListener('click', async e => {
  const close = e.target.closest('[data-close]'); if (close) { $('#modal').hidden = true; return; }
  if (e.target.id === 'modal') { $('#modal').hidden = true; return; }
  const settab = e.target.closest('[data-settab]');
  if (settab) { setTab = settab.dataset.settab; renderSettingsTab(); return; }
  const photocat = e.target.closest('[data-photocat]');
  if (photocat) { photoCat = photocat.dataset.photocat; renderPhotoSettings(); return; }
  if (e.target.closest('[data-syncbg]')) {
    syncBg = !syncBg;
    localStorage.setItem('soh-bg-sync', syncBg ? '1' : '0');
    if (syncBg) updateBgSync(true); else applyBgVideo(bgIndex);
    renderVideoSettings(); return;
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
    covers.delete(key); save('soh-covers', [...covers]); coverURLs.delete(key);
    hydrateCovers(); renderPhotoList(); return;
  }
  const filter = e.target.closest('[data-filter]');
  if (filter) { setFilter = filter.dataset.filter; renderTrackSettings(); return; }
  const rateOpen = e.target.closest('[data-rateopen]');
  if (rateOpen) { ratingWindow(tracks.find(t => t.id === rateOpen.dataset.rateopen)); return; }
  const rate = e.target.closest('[data-rate]');
  if (rate) { const [id, v] = rate.dataset.rate.split(':'); ratings[id] = ratings[id] === +v ? 0 : +v; save('soh-ratings', ratings); ratingWindow(tracks.find(t => t.id === id)); return; }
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
  if (e.target.closest('[data-shuffleall]')) { const pool = currentList.filter(hasSource); if (pool.length) { shuffleOn = true; $('#shuffle').classList.add('on'); playTrack(pool[Math.floor(Math.random() * pool.length)], currentList); } else openSettings(); return; }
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
    if (kind === 'album') versionPicker(name);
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
  const chip = e.target.closest('[data-version-chip]');
  if (chip && albumState) {
    const v = chip.dataset.versionChip;
    albumState.active.has(v) ? albumState.active.delete(v) : albumState.active.add(v);
    chip.classList.toggle('on', albumState.active.has(v));
    renderVersionBlocks(); const blk = $('#version-blocks .version-block:last-child'); if (chip.classList.contains('on') && blk) blk.scrollIntoView({ behavior: 'smooth', block: 'start' }); return;
  }
  const playBlock = e.target.closest('[data-playblock]');
  if (playBlock && albumState) { const excl = editionTracks(playBlock.dataset.playblock).filter(t => !albumState.list.some(x => x.id === t.id)); const pool = excl.filter(hasSource); if (pool.length) playTrack(pool[0], excl); else openSettings(); return; }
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
  const row = e.target.closest('[data-track]');
  if (row) { const t = tracks.find(t => t.id === row.dataset.track) || currentList.find(t => t.id === row.dataset.track);
    if (t && t.placeholder) openSettings(t.title); else if (t) playTrack(t); }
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
  const clipOffset = e.target.closest('[data-clipoffset]');
  if (clipOffset) {
    const clip = bgClips.find(c => c.id === clipOffset.dataset.clipoffset);
    if (clip) { clip.offset = parseFloat(clipOffset.value) || 0; saveBgClips(); if (bgMode === 'sync' && bgSyncClipId === clip.id) { bgSyncOffset = clip.offset; syncBgPosition(true); } }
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
    covers.add(key); save('soh-covers', [...covers]); coverURLs.delete(key);
    hydrateCovers(); if ($('#photo-list')) renderPhotoList(); return;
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
}
let fitQueued = false;
function queueFitRows() { if (fitQueued) return; fitQueued = true; requestAnimationFrame(() => { fitQueued = false; fitRows(); fitBackground(); }); }
window.addEventListener('resize', queueFitRows);
if (window.ResizeObserver) new ResizeObserver(queueFitRows).observe(document.querySelector('main'));

home(); fitBackground();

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

/* prévia do refrão no hover (só com fonte da própria pessoa e nada tocando) */
const previewAudio = $('#preview'); let previewTimer = null, previewCard = null;
function stopPreview() { clearTimeout(previewTimer); previewAudio.pause(); previewAudio.removeAttribute('src'); $('#preview-pill').hidden = true; if (previewCard) previewCard.classList.remove('previewing'); previewCard = null; }
document.addEventListener('mouseover', e => {
  const card = e.target.closest && e.target.closest('[data-preview]');
  if (!card || card === previewCard || !audio.paused) return;
  const t = tracks.find(x => x.id === card.dataset.preview);
  if (!t || !hasSource(t)) return;
  clearTimeout(previewTimer);
  previewTimer = setTimeout(async () => {
    if (!audio.paused) return;
    if (uploads.has(t.id)) { const blob = await idb('get', 'audio:' + t.id).catch(() => null); if (blob) previewAudio.src = URL.createObjectURL(blob); }
    if (!previewAudio.src) previewAudio.src = driveURL(links[t.id]);
    const STARTS = { "Don't Stop 'Til You Get Enough": 69, 'Billie Jean': 82, 'Smooth Criminal': 47, 'Remember the Time': 50, "They Don't Care About Us": 63, 'Blood on the Dance Floor': 85, 'You Rock My World': 111, 'Hold My Hand': 49, 'Chicago': 20 };
    previewAudio.onloadedmetadata = () => { previewAudio.currentTime = Math.min(STARTS[t.title] || 45, Math.max(0, previewAudio.duration - 21)); };
    previewAudio.volume = 0; previewAudio.play().then(() => { previewCard = card; card.classList.add('previewing'); $('#preview-pill').hidden = true; const fade = setInterval(() => { previewAudio.volume = Math.min(0.85, previewAudio.volume + 0.08); if (previewAudio.volume >= 0.85) clearInterval(fade); }, 120); setTimeout(stopPreview, 20000); }).catch(() => { const pill = $('#preview-pill'); const r = card.querySelector('.cover-wrap').getBoundingClientRect(); pill.textContent = 'Clique para ativar a prévia'; pill.style.left = (r.left + 8) + 'px'; pill.style.top = (r.bottom - 40) + 'px'; pill.hidden = false; });
  }, 450);
});
document.addEventListener('mouseout', e => { const card = e.target.closest && e.target.closest('[data-preview]'); if (card && !(e.relatedTarget && card.contains(e.relatedTarget))) stopPreview(); });

const bgVideo = $('#bg-video');
let bgObjectURL = null, bgIndex = 0;
/* sincronia em tempo real: com a opção ligada e a faixa tocando tendo
   clipe upado, o fundo vira o clipe dela na mesma posição da música
   (+ deslocamento do clipe); pausa, avanço e volta acompanham, e a
   deriva é corrigida no timeupdate. Sem clipe ou desligado, volta à
   rotação normal. Clipe mais curto que a música recomeça no ponto
   correspondente (posição módulo duração do clipe). */
let bgMode = 'rotation', bgSyncClipId = null, bgSyncOffset = 0;
function videoForTrack(t) {
  if (!t) return null;
  return MUSIC_VIDEOS.find(v => v.trackId === t.id)
    || MUSIC_VIDEOS.find(v => !/demo|snippet/i.test(t.title)
      && slugify(t.title.split('|')[0].replace(/\s*\([^)]*\)\s*$/, '')) === musicVideoSlug(v))
    || null;
}
function syncBgPosition(force = false) {
  if (bgMode !== 'sync' || !bgVideo || !bgVideo.duration) return;
  let target = audio.currentTime + (bgSyncOffset || 0);
  if (target < 0) target = 0;
  if (target >= bgVideo.duration) target %= bgVideo.duration;
  if (force || Math.abs(bgVideo.currentTime - target) > 0.35) {
    try { bgVideo.currentTime = target; } catch {}
  }
  bgVideo.playbackRate = audio.playbackRate || 1;
  if (audio.paused) { if (!bgVideo.paused) bgVideo.pause(); }
  else if (bgVideo.paused) bgVideo.play().catch(() => {});
}
async function updateBgSync(force = false) {
  if (!bgVideo) return false;
  normalizeBgClips();
  const t = currentId ? byId(currentId) : null;
  const v = syncBg && t && audio.src ? videoForTrack(t) : null;
  const clip = v ? clipForVideo(v) : null;
  const useDefault = Boolean(v && !clip && v.trackId === 'OTW1');
  if (!v || (!clip && !useDefault)) {
    if (bgMode === 'sync') { bgMode = 'rotation'; bgSyncClipId = null; document.body.classList.remove('sync-clip'); await applyBgVideo(bgIndex); }
    return false;
  }
  const key = clip ? clip.id : 'default';
  if (bgMode === 'sync' && bgSyncClipId === key && !force) { syncBgPosition(); return true; }
  bgMode = 'sync'; bgSyncClipId = key; bgSyncOffset = clip ? (clip.offset || 0) : 0;
  document.body.classList.add('sync-clip');
  if (bgObjectURL) { URL.revokeObjectURL(bgObjectURL); bgObjectURL = null; }
  bgVideo.muted = true; bgVideo.loop = false; bgVideo.removeAttribute('poster');
  if (clip) {
    const blob = await idb('get', bgBlobKey(clip.id)).catch(() => null);
    if (!blob) { bgMode = 'rotation'; bgSyncClipId = null; document.body.classList.remove('sync-clip'); await applyBgVideo(bgIndex); return false; }
    bgObjectURL = URL.createObjectURL(blob);
    bgVideo.innerHTML = ''; bgVideo.src = bgObjectURL;
  } else {
    bgVideo.removeAttribute('src');
    bgVideo.innerHTML = '<source src="assets/home-background.mp4" type="video/mp4">';
    bgVideo.load();
  }
  const start = () => { syncBgPosition(true); if (!audio.paused) bgVideo.play().catch(() => {}); else bgVideo.pause(); };
  if (bgVideo.readyState >= 1) start();
  else bgVideo.addEventListener('loadedmetadata', start, { once: true });
  return true;
}
async function applyBgVideo(index = 0) {
  if (!bgVideo) return;
  if (await updateBgSync(true)) return;
  bgMode = 'rotation'; bgSyncClipId = null;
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
      return;
    }
  }
  bgVideo.loop = true;
  bgVideo.removeAttribute('src');
  bgVideo.innerHTML = '<source src="assets/home-background.mp4" type="video/mp4">';
  bgVideo.poster = 'assets/home-background-poster.jpg';
  bgVideo.load(); bgVideo.play().catch(() => {});
}
if (bgVideo) {
  bgVideo.addEventListener('ended', () => {
    if (bgMode === 'sync') { syncBgPosition(true); if (!audio.paused) bgVideo.play().catch(() => {}); }
    else if (bgClips.length > 1) applyBgVideo(bgIndex + 1);
  });
  bgVideo.addEventListener('loadedmetadata', () => { if (!bgObjectURL && bgMode !== 'sync') { try { bgVideo.currentTime = 32; } catch {} } }, { once: true });
  for (const ev of ['play', 'pause', 'seeking', 'seeked', 'timeupdate', 'ratechange'])
    audio.addEventListener(ev, () => { if (bgMode === 'sync') syncBgPosition(ev !== 'timeupdate'); });
  applyBgBlur();
  applyBgVideo();
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#modal').hidden = true; });
