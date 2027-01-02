// Films and images stay in this browser's own storage, so that they are there again after a reload. They leave the device only in a project file that somebody exports.
const KEEP = (() => {
  let db = null; const open = () => db = db || new Promise((ok, no) => { const r = indexedDB.open('chaos-camera', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const ask = async (mode, f) => { try { const d = await open(); return await new Promise(ok => { const t = d.transaction('files', mode), r = f(t.objectStore('files')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => ok(undefined); }); } catch (e) { return undefined; } };
  return { put: (id, f) => f.size < 8e8 ? ask('readwrite', s => s.put(f, id)) : undefined, get: id => ask('readonly', s => s.get(id)), guard: null, cut: id => ask('readwrite', s => s.delete(id)), drop(id) { return LIVE.wants().has(id) || this.guard?.has(id) ? undefined : this.cut(id); }, async tidy(ids) { for (const k of await ask('readonly', s => s.getAllKeys()) || []) if (!ids.has(k)) await ask('readwrite', s => s.delete(k)); } };
})();
