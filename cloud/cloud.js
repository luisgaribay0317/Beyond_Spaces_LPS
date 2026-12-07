/* Capa de nube de Last Planner: inicio de sesión y sincronización con Firebase.
   Se empaqueta con esbuild en www/cloud.bundle.js durante la compilación (ver .github/workflows/build-apk.yml). */
import { initializeApp } from 'firebase/app';
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence,
  onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail
} from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentSingleTabManager,
  doc, collection, setDoc, deleteDoc, onSnapshot, getDocFromServer, writeBatch,
  waitForPendingWrites, terminate, clearIndexedDbPersistence
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyBWPzW_ji2Tl0rE6Hp--qJpPuyKckzfgpM',
  authDomain: 'last-planner-bs.firebaseapp.com',
  projectId: 'last-planner-bs',
  storageBucket: 'last-planner-bs.firebasestorage.app',
  messagingSenderId: '751101041692',
  appId: '1:751101041692:web:fdbe8064d685cd94c753d9'
};

const app = initializeApp(firebaseConfig);
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
let fs;
try {
  /* Copia local persistente: la app sigue funcionando sin internet y sincroniza al reconectar. */
  fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentSingleTabManager({}) }), ignoreUndefinedProperties: true });
} catch (e) {
  console.error('Sin copia local persistente', e);
  fs = initializeFirestore(app, { ignoreUndefinedProperties: true });
}

/* ---------- estado de sincronización ---------- */
let inflight = 0, failed = false;
const notify = () => { try { window.dispatchEvent(new Event('lpsync')); } catch (e) {} };
window.addEventListener('online', notify);
window.addEventListener('offline', notify);
function status() {
  if (failed) return 'err';
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline';
  return inflight > 0 ? 'syncing' : 'ok';
}
function track() {
  inflight++; notify();
  waitForPendingWrites(fs).then(() => { failed = false; }, e => { console.error(e); }).finally(() => { inflight = Math.max(0, inflight - 1); notify(); });
}
function fail(e) { console.error(e); failed = true; notify(); }

/* ---------- sesión ---------- */
const authReady = new Promise(res => {
  let first = true;
  onAuthStateChanged(auth, u => { if (first) { first = false; res(u); } notify(); });
});
const signIn = (email, pw) => signInWithEmailAndPassword(auth, String(email).trim(), pw);
const resetPassword = email => sendPasswordResetEmail(auth, String(email).trim());
async function doSignOut() {
  try { await signOut(auth); } catch (e) { console.error(e); }
  try { await terminate(fs); await clearIndexedDbPersistence(fs); } catch (e) { console.error(e); }
}

/* ---------- datos: users/{uid}/{coleccion}/{id} ---------- */
function db() {
  const uid = auth.currentUser && auth.currentUser.uid;
  if (!uid) throw new Error('Sin sesión');
  const dref = p => { const [c, id] = p.split('/'); return doc(fs, 'users', uid, c, id); };
  const snapDoc = (id, d, md) => ({ id, exists: d !== undefined, data: () => d, metadata: md });
  /* Escucha con compuerta: ignora la primera lectura vacía que viene de una copia local aún sin datos,
     para no tomar por vacía una nube que todavía no ha respondido. */
  function listen(ref, mapper, next, error) {
    let open = false, last = null;
    const emit = s => { try { next(mapper(s)); } catch (e) { console.error(e); } };
    const timer = setTimeout(() => { if (!open) { open = true; if (last) emit(last); } }, 6000);
    const un = onSnapshot(ref, { includeMetadataChanges: true }, snap => {
      last = snap;
      const empty = typeof snap.empty === 'boolean' ? snap.empty : !snap.exists();
      if (!open) {
        if (snap.metadata.fromCache && empty) return;
        open = true; clearTimeout(timer); emit(snap); return;
      }
      if (typeof snap.docChanges === 'function' && snap.docChanges().length === 0) return;
      emit(snap);
    }, e => { clearTimeout(timer); if (error) error(e); else console.error(e); });
    return () => { clearTimeout(timer); un(); };
  }
  return {
    doc(path) {
      const ref = dref(path), id = path.split('/').pop();
      return {
        id, path,
        async get() { const s = await getDocFromServer(ref); return snapDoc(id, s.exists() ? s.data() : undefined, s.metadata); },
        set(d) { setDoc(ref, d).catch(fail); track(); return Promise.resolve(); },
        delete() { deleteDoc(ref).catch(fail); track(); return Promise.resolve(); },
        onSnapshot(next, error) {
          return listen(ref, s => snapDoc(id, s.exists() ? s.data() : undefined, s.metadata), next, error);
        }
      };
    },
    collection(c) {
      const ref = collection(fs, 'users', uid, c);
      return {
        onSnapshot(next, error) {
          return listen(ref, s => {
            const docs = s.docs.map(x => snapDoc(x.id, x.data(), x.metadata));
            return { docs, size: docs.length, empty: !docs.length, metadata: s.metadata, forEach: f => docs.forEach(f) };
          }, next, error);
        }
      };
    }
  };
}

/* La nube está vacía si no existe el documento de configuración. Lanza error si no hay conexión o faltan permisos. */
async function cloudEmpty() {
  const uid = auth.currentUser.uid;
  const s = await getDocFromServer(doc(fs, 'users', uid, 'cfg', 'main'));
  return !s.exists();
}

/* Sube de golpe un objeto { 'cs/CS-0001': {...}, ... } (primera carga de datos). */
async function bulkSet(entries, onProgress) {
  const uid = auth.currentUser.uid;
  const keys = Object.keys(entries);
  for (let i = 0; i < keys.length; i += 400) {
    const batch = writeBatch(fs);
    keys.slice(i, i + 400).forEach(k => { const [c, id] = k.split('/'); batch.set(doc(fs, 'users', uid, c, id), entries[k]); });
    await batch.commit();
    if (onProgress) onProgress(Math.min(keys.length, i + 400), keys.length);
  }
}

window.LPCloud = { authReady: () => authReady, user: () => auth.currentUser, signIn, signOut: doSignOut, resetPassword, db, cloudEmpty, bulkSet, status };
