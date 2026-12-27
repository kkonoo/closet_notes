// 구글 계정 로그인 + 기기 간 동기화 (Firebase Auth + Firestore). 캘린더x플래너·살림노트와 같은 Firebase 프로젝트·계정.
// firebase-config.js 가 비어 있으면 아무것도 하지 않음 → 이 브라우저에만 저장.
// 저장 위치
//   users/{uid}/closet/{rec id}        옷·코디 한 건 — updatedAt이 늦은 쪽이 이김 (살림노트와 같은 방식)
//   users/{uid}/closetPhotos/{사진 id}  { d: 줄인 JPEG dataURL } — 사진은 고치지 않고 새 id로 바꾸므로 넣기·지우기만
// app.js 의 db, photos, persist, render, storePhoto 등을 그대로 사용.
import { firebaseConfig } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.4.0';
const COL = 'closet', PCOL = 'closetPhotos';

if (firebaseConfig) start();

async function start() {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`), import(`${SDK}/firebase-firestore.js`),
  ]);
  await dbReady; // 기기에 저장된 데이터를 다 읽은 뒤에 (그 전엔 db가 빈 값)
  const app = initializeApp(firebaseConfig);
  const auth = A.getAuth(app);
  // 같은 주소의 다른 앱과 기기 캐시(IndexedDB)를 같이 쓰므로 여러 탭 방식
  const fs = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });

  let uid = null, unsubs = [], synced = {}, onServer = new Set(), ready = false, photosReady = false;
  const clean = v => JSON.parse(JSON.stringify(v)); // Firestore는 undefined 값을 못 받음
  const fail = e => console.error('동기화 실패', e);

  // ---------- 화면 ----------
  const accountBtn = $('accountBtn');
  $('accountSection').hidden = false;
  accountBtn.hidden = false;
  const login = () => A.signInWithPopup(auth, new A.GoogleAuthProvider()).catch(e => {
    if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') alert(`로그인하지 못했어요: ${e.code}`);
  });
  accountBtn.addEventListener('click', () => (auth.currentUser ? $('settingsBtn').click() : login()));
  $('loginBtn').addEventListener('click', login);
  $('logoutBtn').addEventListener('click', () => A.signOut(auth));
  function showAccount(user) {
    accountBtn.textContent = user ? (user.displayName || user.email || '?').slice(0, 1) : '로그인';
    accountBtn.className = user ? 'avatar' : 'btn';
    accountBtn.title = user ? user.email : 'Google 계정으로 로그인';
    $('accountInfo').textContent = user ? `${user.email} 으로 로그인됨 · 자동 동기화` : '로그인하면 PC와 폰에서 같은 옷장을 볼 수 있어요.';
    $('loginBtn').hidden = !!user;
    $('logoutBtn').hidden = !user;
  }

  // ---------- 올리기: 마지막으로 맞춘 뒤 바뀐 것만 ----------
  function push() {
    if (!uid || !ready) return;
    const writes = db.recs.filter(r => r.updatedAt > (synced[r.id] || 0));
    writes.forEach(r => { synced[r.id] = r.updatedAt; });
    for (let i = 0; i < writes.length; i += 400) { // 한 번에 최대 500개 제한
      const batch = F.writeBatch(fs);
      for (const r of writes.slice(i, i + 400)) batch.set(F.doc(fs, 'users', uid, COL, r.id), clean(r));
      batch.commit().catch(fail);
    }
  }
  window.onSave = push;
  // 사진: 넣으면 올리고 빼면 지움. 서버 목록을 받기 전(photosReady 전)에 넣은 것은 받은 뒤 한꺼번에 (pushPhotos)
  const putPhotoDoc = (id, d) => { onServer.add(id); F.setDoc(F.doc(fs, 'users', uid, PCOL, id), { d }).catch(fail); };
  window.onPhoto = (id, d) => {
    if (!uid || !photosReady) return;
    if (d) putPhotoDoc(id, d);
    else { onServer.delete(id); F.deleteDoc(F.doc(fs, 'users', uid, PCOL, id)).catch(fail); }
  };
  function pushPhotos() { // 로그인 전에 이 기기에서 넣은 사진 중 옷에 달린 것
    const used = new Set(db.recs.filter(r => r.type === 'item' && !r.deleted && r.photo).map(r => r.photo));
    for (const [id, d] of photos) if (used.has(id) && !onServer.has(id)) putPhotoDoc(id, d);
  }

  // ---------- 받기 ----------
  // 올리기는 서버 값을 한 번 받은 뒤부터 (기기 캐시 값만 보고 올리지 않게)
  function subscribe() {
    unsubs.push(F.onSnapshot(F.collection(fs, 'users', uid, COL), { includeMetadataChanges: true }, snap => {
      let changed = false;
      for (const ch of snap.docChanges()) {
        const r = ch.doc.data();
        synced[r.id] = Math.max(synced[r.id] || 0, r.updatedAt);
        const local = db.recs.find(x => x.id === r.id);
        if (!local) { db.recs.push(r); changed = true; }
        else if (r.updatedAt > local.updatedAt) {
          // 화면(편집 창 등)이 같은 객체를 잡고 있을 수 있어서 바꿔 끼우지 않고 내용만 교체
          for (const k of Object.keys(local)) if (!(k in r)) delete local[k];
          Object.assign(local, r);
          changed = true;
        }
      }
      if (changed) { persist(); render(); }
      if (!ready && !snap.metadata.fromCache) { ready = true; push(); }
    }, fail));
    unsubs.push(F.onSnapshot(F.collection(fs, 'users', uid, PCOL), { includeMetadataChanges: true }, snap => {
      let changed = false;
      for (const ch of snap.docChanges()) {
        const id = ch.doc.id;
        if (ch.type === 'removed') { onServer.delete(id); if (photos.has(id)) { storePhoto(id, null); changed = true; } }
        else { onServer.add(id); if (!photos.has(id)) { storePhoto(id, ch.doc.data().d); changed = true; } }
      }
      if (changed) render();
      if (!photosReady && !snap.metadata.fromCache) { photosReady = true; pushPhotos(); }
    }, fail));
  }

  // ---------- 로그인 / 로그아웃 ----------
  const wipe = () => { for (const id of [...photos.keys()]) storePhoto(id, null); db = { version: VERSION, recs: [] }; };
  A.onAuthStateChanged(auth, user => {
    unsubs.forEach(f => f());
    unsubs = []; synced = {}; onServer = new Set(); ready = false; photosReady = false;
    uid = user ? user.uid : null;
    showAccount(user);
    if (!user) {
      // 로그아웃: 이 기기에 남은 계정 데이터는 지움 (계정에는 그대로 있음)
      if (db.owner) { wipe(); persist(); render(); }
      return;
    }
    if (db.owner !== uid) {
      const n = db.recs.filter(r => !r.deleted).length;
      const merge = !db.owner && n > 0 &&
        confirm(`이 기기에 적어 둔 옷·코디 ${n}개를 ${user.email} 계정에 합칠까요?\n(취소하면 계정에 있는 것만 보여요)`);
      if (!merge) wipe();
      db.owner = uid;
      persist();
      render();
    }
    subscribe();
  });
}
