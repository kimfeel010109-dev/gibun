// 이 노트북 브라우저 안 저장소: sessions(얼굴 촬영 결과) · calib(얼굴 정답 자료: 숫자만) · body(체형 측정값) · glasses(모양별 실제 안경 사진)
const open = new Promise((ok, no) => {
  const q = indexedDB.open('face-studio', 4);
  q.onupgradeneeded = () => {
    const d = q.result;
    if (!d.objectStoreNames.contains('sessions')) d.createObjectStore('sessions', {keyPath: 'id', autoIncrement: true});
    if (!d.objectStoreNames.contains('calib')) d.createObjectStore('calib', {keyPath: 'id', autoIncrement: true});
    if (!d.objectStoreNames.contains('glasses')) d.createObjectStore('glasses', {keyPath: 'shape'});
    if (!d.objectStoreNames.contains('body')) d.createObjectStore('body', {keyPath: 'id', autoIncrement: true});
  };
  q.onsuccess = () => { q.result.onversionchange = () => q.result.close(); ok(q.result); }; q.onerror = () => no(q.error);
});
export async function tx(store, mode, fn) {
  const d = await open;
  return new Promise((ok, no) => { const t = d.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => ok(r?.result); t.onerror = () => no(t.error); });
}
// 측정값에서 저장할 것만 (프로필 포함)
export const slimM = m => ({lenDev: m.lenDev, cheekDev: m.cheekDev, upperDev: m.upperDev, jawDev: m.jawDev, jawShape: m.jawShape, asym: m.asym ?? 0, pdMm: m.pdMm ?? null, cheekMm: m.cheekMm ?? null, browMm: m.browMm ?? null, midRatio: m.midRatio ?? null,
  profile: (m.profile || []).map(r => r ? {t: r.t, L: r.L, R: r.R} : null)});
