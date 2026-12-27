'use strict';
// 옷장노트 — 가진 옷을 사진과 함께 적어 두고(옷), 자리마다 골라 맞춰 보고(코디), 소재별 관리법을 봄(관리법).
// db.recs = 한 건씩 { id, type, updatedAt, deleted? … } — sync.js가 한 건씩 올리고 받음 (늦게 고친 쪽이 남음)
//   type 'item'   옷: { cat 구분, sub 세부 구분, name, color, material 소재, blend 혼용률, wash 세탁법, bought 'YYYY-MM', place 보관 위치, seasons [], memo, photo 사진 id }
//   type 'outfit' 코디: { name, slots: { 구분: 옷 id } }
// 사진은 db 밖에 따로: 기기에선 IndexedDB 'photos' 칸(id → 줄인 JPEG dataURL), 화면에선 photos(Map). 사진을 바꾸면 새 id (고치지 않음)
// 같은 주소(kkonoo.github.io)의 다른 앱과 저장소를 같이 쓰므로 이름은 closet-notes* 로만

const $ = id => document.getElementById(id);
function h(tag, cls, ...kids) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  el.append(...kids.flat(9).filter(k => k != null && k !== false).map(k => typeof k === 'number' ? String(k) : k));
  return el;
}
const uid = () => Math.random().toString(36).slice(2, 10);

const KEY = 'closet-notes';        // IndexedDB 이름, localStorage 대신 쓸 때의 키
const PKEY = 'closet-notes-prefs'; // 테마·글씨 크기·마지막 탭·AI 키 (이 기기에만)
const VERSION = 1;

// 구분 = 코디의 자리. 순서 = 화면 순서
const CATS = ['아우터', '상의', '하의', '원피스', '신발', '가방', '액세서리', '기타'];
const SLOTS = CATS.filter(c => c !== '기타');
// 세부 구분: 구분마다 고를 수 있는 것 (안 골라도 됨)
const SUBS = {
  아우터: ['코트', '자켓', '패딩', '점퍼', '가디건', '조끼'],
  상의: ['티셔츠', '셔츠', '블라우스', '니트', '맨투맨', '후드'],
  하의: ['청바지', '바지', '반바지', '스커트', '레깅스'],
  원피스: ['원피스', '점프수트'],
  신발: ['운동화', '구두', '부츠', '샌들', '슬리퍼'],
  가방: ['백팩', '토트백', '크로스백', '숄더백', '에코백', '클러치'],
  액세서리: ['모자', '목도리', '장갑', '벨트', '양말', '귀걸이', '목걸이', '시계', '안경'],
};
const SEASONS = ['봄', '여름', '가을', '겨울'];
const WASHES = ['세탁기 (일반)', '세탁기 (울 코스·세탁망)', '손세탁', '드라이클리닝', '물세탁 안 됨'];
const COLORS = [['검정', '#222222'], ['흰색', '#FFFFFF'], ['회색', '#9AA0A6'], ['네이비', '#26365F'], ['파랑', '#3B78D8'], ['하늘', '#9CC7EC'],
  ['초록', '#3F8F5B'], ['카키', '#6B6B3A'], ['베이지', '#D9C7A3'], ['브라운', '#7A5236'], ['빨강', '#D2433E'], ['분홍', '#F0A8C0'],
  ['보라', '#8663B8'], ['노랑', '#F2CF4A'], ['주황', '#EC8A3A'], ['무늬', null]];
const colorHex = name => COLORS.find(c => c[0] === name)?.[1] ?? null;

let db = { version: VERSION, recs: [] }, idb = null;
const photos = new Map();
const readJSON = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let prefs = readJSON(PKEY) || { theme: 'auto', fs: 1 };
const savePrefs = () => { try { localStorage.setItem(PKEY, JSON.stringify(prefs)); } catch { /* 저장 못 해도 화면은 그대로 */ } };

// ---------- 저장 ----------
const dbReady = new Promise(ok => {
  let r;
  try { r = indexedDB.open(KEY, 1); } catch { return ok(fallback()); }
  r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('photos'); };
  r.onsuccess = () => {
    idb = r.result;
    const t = idb.transaction(['kv', 'photos']), get = t.objectStore('kv').get('db'), cur = t.objectStore('photos').openCursor();
    get.onsuccess = () => { if (get.result) db = migrate(JSON.parse(get.result)); };
    cur.onsuccess = () => { const c = cur.result; if (c) { photos.set(c.key, c.value); c.continue(); } };
    t.oncomplete = () => ok();
    t.onerror = () => ok();
  };
  r.onerror = () => ok(fallback());
});
function fallback() { const v = readJSON(KEY); if (v) db = migrate(v); } // IndexedDB를 못 쓰면 글만 localStorage에 (사진은 이번에 연 동안만)
function migrate(v) { v.version = VERSION; v.recs ||= []; return v; }

function persist() {
  const s = JSON.stringify(db);
  const done = idb
    ? new Promise(ok => { const t = idb.transaction('kv', 'readwrite'); t.objectStore('kv').put(s, 'db'); t.oncomplete = ok; t.onerror = ok; })
    : Promise.resolve((() => { try { localStorage.setItem(KEY, s); } catch { /* 없음 */ } })());
  window.onSave?.(); // sync.js가 바뀐 것만 올림
  return done;
}
function save() { persist(); render(); }
const touch = r => { r.updatedAt = Date.now(); return r; };

// 사진: local = 서버에서 받은 것이라 다시 올리지 않음
function storePhoto(id, d) {
  if (d) photos.set(id, d); else photos.delete(id);
  if (!idb) return;
  try { const s = idb.transaction('photos', 'readwrite').objectStore('photos'); if (d) s.put(d, id); else s.delete(id); } catch { /* 없음 */ }
}
function putPhoto(d) { const id = uid(); storePhoto(id, d); window.onPhoto?.(id, d); return id; }
function dropPhoto(id) { if (!id) return; storePhoto(id, null); window.onPhoto?.(id, null); }

// 고른 사진 파일 → 긴 변 max 픽셀 JPEG dataURL (폰 사진의 회전 정보는 반영)
async function shrink(file, max = 900, q = 0.8) {
  let img;
  try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(file); });
  }
  const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; // 투명 PNG는 흰 바탕으로
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}

// ---------- 데이터 보기 ----------
const live = type => db.recs.filter(r => r.type === type && !r.deleted);
const items = () => live('item');
const itemById = id => db.recs.find(r => r.id === id && r.type === 'item' && !r.deleted);
const itemName = it => it.name || [it.color, it.sub || it.cat].filter(Boolean).join(' ');

// ---------- 화면 ----------
const TABS = ['items', 'outfits', 'care'];
let tab = TABS.includes(prefs.tab) ? prefs.tab : 'items';
function setTab(t) { tab = t; prefs.tab = t; savePrefs(); render(); }
function render() {
  for (const b of $('tabSeg').querySelectorAll('[data-tab]')) b.classList.toggle('on', b.dataset.tab === tab);
  for (const t of TABS) $(`tab-${t}`).hidden = t !== tab;
  if (tab === 'items') renderItems();
  if (tab === 'outfits') renderOutfits();
  if (tab === 'care') renderCare();
}
for (const b of $('tabSeg').querySelectorAll('[data-tab]')) b.onclick = () => setTab(b.dataset.tab);

function applyTheme() {
  const t = prefs.theme;
  if (!t || t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  document.documentElement.style.setProperty('--fs', prefs.fs || 1);
  $('themeColor')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
}

let toastTimer;
function toast(text, ms = 2000) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), ms);
}

// 폰 뒤로 가기: 열린 창부터 닫음
function openDlg(d) {
  d.showModal();
  history.pushState({ dlg: d.id }, '');
  d.addEventListener('close', () => { if (history.state?.dlg === d.id) history.back(); }, { once: true });
}
addEventListener('popstate', () => document.querySelectorAll('dialog[open]').forEach(d => d.close()));

// ---------- 설정 ----------
const FONT_SIZES = [['0.9', '작게'], ['1', '보통'], ['1.1', '조금 크게'], ['1.2', '크게'], ['1.3', '아주 크게']];
$('fsSel').append(...FONT_SIZES.map(([v, l]) => { const o = h('option', null, l); o.value = v; return o; }));
$('settingsBtn').onclick = () => {
  $('fsSel').value = String(prefs.fs || 1);
  $('themeSel').value = prefs.theme || 'auto';
  $('aiKeyInput').value = prefs.aiKey || '';
  openDlg($('setDlg'));
};
$('fsSel').onchange = () => { prefs.fs = +$('fsSel').value; savePrefs(); applyTheme(); };
$('themeSel').onchange = () => { prefs.theme = $('themeSel').value; savePrefs(); applyTheme(); };
$('aiKeyInput').onchange = () => { prefs.aiKey = $('aiKeyInput').value.trim(); savePrefs(); };
$('setClose').onclick = () => $('setDlg').close();

// 백업 파일: 옷·코디와 사진을 한 파일로. 불러오면 지금 것을 통째로 바꿈
$('exportBtn').onclick = () => {
  const data = { version: VERSION, recs: db.recs, photos: Object.fromEntries(photos) };
  const a = h('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = `closet-notes-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
$('importBtn').onclick = () => $('importFile').click();
$('importFile').onchange = async () => {
  const file = $('importFile').files[0];
  $('importFile').value = '';
  if (!file) return;
  try {
    const v = JSON.parse(await file.text());
    if (v?.version !== VERSION || !Array.isArray(v.recs)) throw new Error('옷장노트에서 저장한 백업 파일이 아니에요');
    if (!confirm(`지금 옷·코디를 '${file.name}' 내용으로 바꿀까요?${db.owner ? '\n로그인한 계정의 데이터도 같이 바뀌어요.' : ''}`)) return;
    const now = Date.now(), ids = new Set(v.recs.map(r => r.id));
    for (const r of db.recs) if (!ids.has(r.id) && !r.deleted) { r.deleted = true; r.updatedAt = now; } // 파일에 없는 것은 지움 (다른 기기에도 전해지게 표시만)
    for (const r of v.recs) {
      const old = db.recs.find(x => x.id === r.id);
      if (old) Object.assign(old, r, { updatedAt: now }); else db.recs.push({ ...r, updatedAt: now });
    }
    for (const id of [...photos.keys()]) if (!(id in (v.photos || {}))) dropPhoto(id);
    for (const [id, d] of Object.entries(v.photos || {})) if (!photos.has(id)) { storePhoto(id, d); window.onPhoto?.(id, d); }
    $('setDlg').close();
    save();
    toast('불러왔어요');
  } catch (e) { alert(`불러오지 못했어요: ${e.message}`); }
};

applyTheme();
addEventListener('DOMContentLoaded', () => dbReady.then(render));
