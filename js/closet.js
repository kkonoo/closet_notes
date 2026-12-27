'use strict';
// ---------- 옷 탭: 구분·세부 구분 칩·검색·보관 위치로 거르는 목록 + 옷 추가·고치기 창 ----------
let catFilter = '', subFilter = '', placeFilter = '', query = '';

// 사진 칸: 사진이 있으면 사진, 없으면 색 점과 구분 이름
function thumb(it, cls = 'thumb') {
  const box = h('div', cls), d = it?.photo && photos.get(it.photo);
  if (d) { const img = h('img'); img.src = d; img.alt = ''; img.loading = 'lazy'; box.append(img); }
  else if (it) box.append(h('span', 'thumb-empty', swatchDot(it.color), it.sub || it.cat));
  return box;
}
function swatchDot(color) {
  if (!color) return null;
  const hex = colorHex(color), dot = h('i', 'dot' + (hex ? '' : ' pattern'), hex ? null : '▦');
  if (hex) dot.style.setProperty('--c', hex);
  return dot;
}

function renderItems() {
  const all = items(), q = query.trim().toLowerCase(), places = allPlaces();
  if (placeFilter && !places.includes(placeFilter)) placeFilter = '';
  $('placeFilter').replaceChildren(...[['', '모든 위치'], ...places.map(p => [p, p])].map(([v, l]) => { const o = h('option', null, l); o.value = v; o.selected = v === placeFilter; return o; }));
  $('placeFilter').hidden = !places.length;

  const inPlace = all.filter(it => !placeFilter || it.place === placeFilter);
  $('catChips').replaceChildren(...[['', '전체', inPlace.length], ...CATS.map(c => [c, c, inPlace.filter(it => it.cat === c).length]).filter(x => x[2])].map(([v, l, n]) => {
    const b = h('button', 'chip-btn' + (v === catFilter ? ' on' : ''), l, h('span', 'num', n));
    b.type = 'button';
    b.onclick = () => { catFilter = v; subFilter = ''; renderItems(); };
    return b;
  }));
  // 구분을 고르면 그 안의 세부 구분 칩 (적어 둔 것이 있을 때만)
  const inCat = inPlace.filter(it => !catFilter || it.cat === catFilter);
  const subs = (SUBS[catFilter] || []).map(s => [s, s, inCat.filter(it => it.sub === s).length]).filter(x => x[2]);
  if (!subs.some(x => x[0] === subFilter)) subFilter = '';
  $('subChips').hidden = !subs.length;
  $('subChips').replaceChildren(...(subs.length ? [['', '전체', inCat.length], ...subs] : []).map(([v, l, n]) => {
    const b = h('button', 'chip-btn' + (v === subFilter ? ' on' : ''), l, h('span', 'num', n));
    b.type = 'button';
    b.onclick = () => { subFilter = v; renderItems(); };
    return b;
  }));
  const list = inCat
    .filter(it => !subFilter || it.sub === subFilter)
    .filter(it => !q || [itemName(it), it.cat, it.sub, it.color, it.material, it.blend, it.place, it.memo].some(s => (s || '').toLowerCase().includes(q)))
    .sort((a, b) => CATS.indexOf(a.cat) - CATS.indexOf(b.cat) || (b.createdAt || 0) - (a.createdAt || 0));
  if (!all.length) {
    const img = h('img'); img.src = 'icons/icon.svg'; img.alt = '';
    $('itemGrid').replaceChildren(h('div', 'empty', img, h('p', null, '아직 적어 둔 옷이 없어요.'), h('p', 'hint', '‘+ 옷 추가’로 사진 한 장과 구분만 넣어도 돼요.')));
    return;
  }
  $('itemGrid').replaceChildren(...(list.length ? list.map(itemCard) : [h('p', 'hint', '맞는 옷이 없어요.')]));
}
const allPlaces = () => [...new Set(items().map(it => it.place).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
function itemCard(it) {
  const b = h('button', 'card', thumb(it),
    h('span', 'card-name', swatchDot(it.color), itemName(it)),
    h('span', 'card-sub', [it.material, it.place].filter(Boolean).join(' · ') || ' '));
  b.type = 'button';
  b.onclick = () => editItem(it);
  return b;
}
$('itemSearch').oninput = () => { query = $('itemSearch').value; renderItems(); };
$('placeFilter').onchange = () => { placeFilter = $('placeFilter').value; renderItems(); };
$('addItemBtn').onclick = () => editItem(null);

// ---------- 옷 추가·고치기 ----------
const itemForm = $('itemForm');
let editing = null, draftPhoto = null; // draftPhoto: 창에서 새로 고른 사진 dataURL (저장할 때 올림), '' = 뺌, null = 그대로
const fill = (sel, opts) => sel.replaceChildren(...opts.map(([v, l]) => { const o = h('option', null, l); o.value = v; return o; }));
fill(itemForm.cat, CATS.map(c => [c, c]));
fill(itemForm.material, [['', '모름'], ...CARE.map(c => [c.name, c.name])]);
fill(itemForm.wash, [['', '모름'], ...WASHES.map(w => [w, w])]);
$('colorPick').append(...[['', null], ...COLORS].map(([name, hex]) => {
  const r = h('input');
  r.type = 'radio'; r.name = 'color'; r.value = name;
  const s = h('span', 'swatch' + (name ? (hex ? '' : ' pattern') : ' none'), name ? (hex ? null : '▦') : '없음');
  if (hex) s.style.setProperty('--c', hex);
  const l = h('label', 'swatch-wrap', r, s);
  l.title = name || '색 없음';
  return l;
}));
$('seasonPick').append(...SEASONS.map(s => { const c = h('input'); c.type = 'checkbox'; c.name = 'season'; c.value = s; return h('label', 'check-chip', c, h('span', null, s)); }));

function showPhoto() {
  const d = draftPhoto != null ? draftPhoto : editing?.photo && photos.get(editing.photo);
  const box = $('photoBox');
  box.replaceChildren();
  if (d) { const img = h('img'); img.src = d; img.alt = '옷 사진'; box.append(img); } else box.append(h('span', 'hint', '사진 없음'));
  $('photoDrop').hidden = !d;
}
// 액세서리는 빨지 않으니 혼용률·세탁법 칸과 관리법 안내를 숨김 (저장할 때 그 값도 비움)
const noWash = () => itemForm.cat.value === '액세서리';
function showFields() {
  itemForm.blend.closest('label').hidden = itemForm.wash.closest('label').hidden = noWash();
  showCare();
}
// 세부 구분 목록은 구분에 따라 바뀜. 세부 구분이 없는 구분(기타)이면 칸을 숨김
function showSubs(cur = '') {
  const subs = SUBS[itemForm.cat.value] || [];
  fill(itemForm.sub, [['', '없음'], ...subs.map(s => [s, s])]);
  itemForm.sub.value = subs.includes(cur) ? cur : '';
  itemForm.sub.closest('label').hidden = !subs.length;
}
itemForm.cat.onchange = () => { showSubs(); showFields(); };
// 보관 위치: 적어 둔 위치를 칩으로 보여 주고 누르면 그 위치로 (새 위치는 칸에 직접 적음)
function showPlaces() {
  $('placePick').replaceChildren(...allPlaces().map(p => {
    const b = h('button', 'chip-btn' + (p === itemForm.place.value.trim() ? ' on' : ''), p);
    b.type = 'button';
    b.onclick = () => { itemForm.place.value = p; showPlaces(); };
    return b;
  }));
}
itemForm.place.oninput = showPlaces;
function showCare() {
  const c = noWash() ? null : careOf(itemForm.material.value);
  $('careBox').hidden = !c;
  if (c) $('careBox').replaceChildren(h('b', null, `${c.name} 관리법`), h('dl', 'care-dl', careRows(c).map(([k, v]) => [h('dt', null, k), h('dd', null, v)])));
}
function editItem(it) {
  editing = it;
  draftPhoto = null;
  $('itemDlgTitle').textContent = it ? '옷 고치기' : '옷 추가';
  $('itemDelete').hidden = !it;
  $('labelStatus').textContent = '';
  itemForm.reset();
  const v = it || { cat: catFilter || '상의', place: placeFilter };
  itemForm.cat.value = v.cat;
  showSubs(v.sub || (it ? '' : subFilter));
  itemForm.name.value = v.name || '';
  itemForm.material.value = v.material || '';
  itemForm.blend.value = v.blend || '';
  itemForm.wash.value = v.wash || '';
  itemForm.bought.value = v.bought || '';
  itemForm.place.value = v.place || '';
  itemForm.memo.value = v.memo || '';
  for (const r of itemForm.querySelectorAll('[name=color]')) r.checked = r.value === (v.color || '');
  for (const c of itemForm.querySelectorAll('[name=season]')) c.checked = (v.seasons || []).includes(c.value);
  showPhoto();
  showFields();
  showPlaces();
  openDlg($('itemDlg'));
}
$('photoBox').onclick = $('photoPick').onclick = () => $('photoFile').click();
$('photoFile').onchange = async () => {
  const f = $('photoFile').files[0];
  $('photoFile').value = '';
  if (!f) return;
  try { draftPhoto = await shrink(f); showPhoto(); } catch { toast('사진을 읽지 못했어요. 다른 사진으로 해 보세요.'); }
};
$('photoDrop').onclick = () => { draftPhoto = ''; showPhoto(); };
// 소재를 고르면 세탁법이 비어 있을 때만 그 소재의 기본 세탁법을 넣음
itemForm.material.onchange = () => { const c = careOf(itemForm.material.value); if (c && !itemForm.wash.value && !noWash()) itemForm.wash.value = c.wash; showCare(); };

// 케어라벨 사진으로 소재·혼용률·세탁법 채우기 (care.js readLabel). 라벨 사진은 저장하지 않음
$('labelFill').onclick = () => {
  if (!prefs.aiKey) return toast('설정에서 Anthropic API 키를 먼저 넣어요', 3000);
  $('labelFile').click();
};
$('labelFile').onchange = async () => {
  const f = $('labelFile').files[0];
  $('labelFile').value = '';
  if (!f) return;
  const st = $('labelStatus');
  st.textContent = '라벨을 읽는 중이에요…';
  $('labelFill').disabled = true;
  try {
    const out = await readLabel(await shrink(f, 1600, 0.85)), got = [];
    if (out.material) { itemForm.material.value = out.material; got.push('소재'); }
    if (out.blend && !noWash()) { itemForm.blend.value = out.blend; got.push('혼용률'); }
    if (out.wash && !noWash()) { itemForm.wash.value = out.wash; got.push('세탁법'); }
    if (out.note && !itemForm.memo.value.includes(out.note)) { itemForm.memo.value = [itemForm.memo.value.trim(), out.note].filter(Boolean).join('\n'); got.push('메모'); }
    showCare();
    st.textContent = got.length ? `${got.join('·')}을(를) 채웠어요. 맞는지 확인해요.` : '라벨에서 읽은 내용이 없어요. 더 가까이 찍어 보세요.';
  } catch (e) {
    console.error(e);
    st.textContent = `읽지 못했어요: ${e.status === 401 ? 'API 키가 맞지 않아요' : e.message || '인터넷 연결을 확인해요'}`;
  }
  $('labelFill').disabled = false;
};

$('itemDlg').addEventListener('close', () => {
  if ($('itemDlg').returnValue !== 'ok') return;
  const f = itemForm, it = editing || { id: uid(), type: 'item', createdAt: Date.now() };
  Object.assign(it, {
    cat: f.cat.value, sub: f.sub.value, name: f.name.value.trim(), color: f.querySelector('[name=color]:checked')?.value || '',
    material: f.material.value, blend: noWash() ? '' : f.blend.value.trim(), wash: noWash() ? '' : f.wash.value, bought: f.bought.value,
    place: f.place.value.trim(), seasons: [...f.querySelectorAll('[name=season]:checked')].map(c => c.value), memo: f.memo.value.trim(),
  });
  if (draftPhoto != null) { dropPhoto(it.photo); it.photo = draftPhoto ? putPhoto(draftPhoto) : null; }
  if (!editing) db.recs.push(it);
  touch(it);
  save();
  toast(editing ? '고쳤어요' : '옷을 넣었어요');
});
$('itemDelete').onclick = () => {
  const it = editing, used = live('outfit').filter(o => Object.values(o.slots || {}).includes(it.id)).length;
  if (!confirm(`'${itemName(it)}'을(를) 지울까요?${used ? `\n이 옷이 든 코디 ${used}개에서도 빠져요.` : ''}`)) return;
  dropPhoto(it.photo);
  it.photo = null;
  it.deleted = true;
  touch(it);
  $('itemDlg').close('cancel');
  save();
  toast('지웠어요');
};
