'use strict';
// ---------- 코디 탭: 자리(구분)마다 옷을 하나씩 골라 한 화면에 맞춰 보고 저장 ----------
// 맞춰 보는 중인 코디(board)는 저장 전까지 이 화면에만 있음. 저장한 코디를 누르면 불러와서 고침
let board = { id: null, name: '', slots: {} };
const boardItems = b => SLOTS.map(c => [c, itemById(b.slots?.[c])]).filter(([, it]) => it);

function renderOutfits() {
  for (const c of Object.keys(board.slots)) if (!itemById(board.slots[c])) delete board.slots[c]; // 지운 옷은 빠짐
  $('boardTitle').textContent = board.id ? '코디 고치기' : '새 코디';
  $('board').replaceChildren(...SLOTS.map(c => {
    const it = itemById(board.slots[c]);
    const b = h('button', 'slot' + (it ? ' filled' : ''), it ? thumb(it) : h('span', 'slot-plus', '+'), h('span', 'slot-label', it ? itemName(it) : c));
    b.type = 'button';
    b.title = it ? `${c}: ${itemName(it)} — 눌러서 바꾸기` : `${c} 고르기`;
    b.onclick = () => pickFor(c);
    return b;
  }));
  if (document.activeElement !== $('outfitName')) $('outfitName').value = board.name;
  $('outfitSave').textContent = board.id ? '고친 대로 저장' : '저장';

  const list = live('outfit').map(o => [o, boardItems(o)]).sort((a, b) => b[0].updatedAt - a[0].updatedAt);
  $('outfitCount').textContent = list.length ? `${list.length}개` : '';
  $('outfitGrid').replaceChildren(...(list.length ? list.map(([o, its]) => {
    const card = h('button', 'card outfit' + (o.id === board.id ? ' on' : ''), h('div', 'collage', its.slice(0, 4).map(([, it]) => thumb(it, 'thumb mini'))),
      h('span', 'card-name', o.name), h('span', 'card-sub', its.length ? its.map(([c]) => c).join(' · ') : '옷이 다 지워졌어요'));
    card.type = 'button';
    card.onclick = () => { board = { id: o.id, name: o.name, slots: { ...o.slots } }; renderOutfits(); scrollTo({ top: 0, behavior: 'smooth' }); };
    const del = h('button', 'icon-btn small card-x', '✕');
    del.type = 'button';
    del.setAttribute('aria-label', `${o.name} 코디 지우기`);
    del.onclick = () => {
      if (!confirm(`'${o.name}' 코디를 지울까요?`)) return;
      o.deleted = true;
      touch(o);
      if (board.id === o.id) board = { id: null, name: '', slots: {} };
      save();
      toast('지웠어요');
    };
    return h('div', 'card-wrap', card, del);
  }) : [h('p', 'hint', items().length ? '위에서 옷을 골라 맞춰 보고 저장해요.' : '옷 탭에서 옷을 먼저 넣어요.')]));
}

// 자리에 넣을 옷 고르기: 그 구분의 옷만
let pickCat = null;
function pickFor(cat) {
  pickCat = cat;
  const list = items().filter(it => it.cat === cat);
  $('pickTitle').textContent = `${cat} 고르기`;
  $('pickEmpty').hidden = !board.slots[cat];
  $('pickGrid').replaceChildren(...(list.length ? list.map(it => {
    const b = h('button', 'card' + (board.slots[cat] === it.id ? ' on' : ''), thumb(it), h('span', 'card-name', swatchDot(it.color), itemName(it)));
    b.type = 'button';
    b.onclick = () => { board.slots[cat] = it.id; $('pickDlg').close(); renderOutfits(); };
    return b;
  }) : [h('p', 'hint', `적어 둔 ${cat}이(가) 없어요. 옷 탭에서 넣어요.`)]));
  openDlg($('pickDlg'));
}
$('pickClose').onclick = () => $('pickDlg').close();
$('pickEmpty').onclick = () => { delete board.slots[pickCat]; $('pickDlg').close(); renderOutfits(); };

$('outfitName').oninput = () => { board.name = $('outfitName').value; };
$('boardClear').onclick = () => { board = { id: null, name: '', slots: {} }; renderOutfits(); };
$('outfitSave').onclick = () => {
  if (!boardItems(board).length) return toast('옷을 하나 이상 골라요');
  const o = live('outfit').find(x => x.id === board.id) || { id: uid(), type: 'outfit', createdAt: Date.now() };
  const isNew = !db.recs.includes(o);
  o.name = board.name.trim() || `코디 ${live('outfit').length + (isNew ? 1 : 0)}`;
  o.slots = { ...board.slots };
  if (isNew) db.recs.push(o);
  touch(o);
  board = { id: null, name: '', slots: {} };
  save();
  toast(isNew ? '코디를 저장했어요' : '고쳤어요');
};
