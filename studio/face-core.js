// 얼굴형 분석 공통 로직: 얼굴 점 → 수평 정렬 → 달걀형 선 대조 → 숫자 판정 → 그리기
import {FaceLandmarker, FilesetResolver} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";

const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
let fileset = null;
export async function createLandmarker(mode = "IMAGE") {
  fileset ??= await FilesetResolver.forVisionTasks(WASM);
  return FaceLandmarker.createFromOptions(fileset, {
    baseOptions: {modelAssetPath: MODEL},
    runningMode: mode, numFaces: 1,
    outputFacialTransformationMatrixes: mode === "VIDEO",
    outputFaceBlendshapes: mode === "VIDEO",
  });
}

// 달걀형 가이드(영상 기준): 가로 120 · 세로 175, 가로선은 위에서 80 지점
export const EGG = {W: 120, H: 175, LINE: 80, UP: 80, DOWN: 95};
export const eggHalfW = t => {
  if (t < 0 || t > EGG.H) return 0;
  const b = t < EGG.LINE ? EGG.UP : EGG.DOWN, d = (t - EGG.LINE) / b;
  return (EGG.W / 2) * Math.sqrt(Math.max(0, 1 - d * d));
};
// 얼굴 윤곽선(위→턱 끝) 왼쪽·오른쪽
export const OVAL_L = [10,109,67,103,54,21,162,127,234,93,132,58,172,136,150,149,176,148,152];
export const OVAL_R = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152];
// 비교하는 높이(달걀 선 기준, 위 끝=0 · 가로선=80 · 턱 끝=175)
const AT = {upper: 50, cheek: 80};
export const IRIS_MM = 11.7;
// band: 기준선에서 이만큼 안쪽이면 ‘경계’로 표시
// 임시 기준(2026-12-03): 각진 정도는 대표님 얼굴(달걀형 판단, 약 +6.9%p)과 영상 속 인물로만 맞춘 값 → 정답 자료로 다시 맞출 것
export const DEFAULT_TH = {len: 0.07, cheek: 0.08, jaw: 0.10, inv: 0.05, band: 0.02};
// 저장된 기준(정답 자료로 맞춘 값)이 있으면 그걸 씀. 두 페이지가 같은 값을 공유
const TH_KEY = 'faceTH';
export function loadTh() { try { const v = JSON.parse(localStorage.getItem(TH_KEY)); if (v) return {...DEFAULT_TH, ...v}; } catch {} return {...DEFAULT_TH}; }
export function saveTh(t) { try { localStorage.setItem(TH_KEY, JSON.stringify(t)); } catch {} }

export const TYPES = {
  egg: {name: '달걀형', hair: '대부분의 스타일이 잘 어울려요. 원하는 스타일을 우선으로 고르면 돼요.'},
  long: {name: '긴형', hair: '앞머리를 내려 이마를 덮어요. 윗머리는 부풀리지 말고 낮게 해요. 옆머리는 살짝 부풀려 폭을 더해요.'},
  square: {name: '사각형', hair: '턱선은 그대로 두고, 옆머리와 앞머리를 부드럽게 이어 윗부분의 각을 숨겨요.'},
  invtri: {name: '역삼각형', hair: '머리 길이를 조금 길게 해요. 뒷머리와 옆머리를 길러서 비어 보이는 턱 옆을 채워요.'},
  round: {name: '둥근형', hair: '윗머리를 부풀려 세로 길이를 더해요. 옆머리는 짧게 붙여 폭을 줄여요.'},
};
const SOFT = {long: '얼굴이 살짝 긴 편', square: '턱이 살짝 각진 편', invtri: '턱이 살짝 갸름한 편', round: '살짝 둥근 편'};

const xAt = (P, idx, y) => {
  for (let i = 0; i < idx.length - 1; i++) {
    const a = P[idx[i]], b = P[idx[i + 1]];
    if ((a.y - y) * (b.y - y) <= 0 && a.y !== b.y) return a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y);
  }
  return null;
};

// 정규화 좌표(0~1) → 수평 정렬한 픽셀 좌표 + 헤어라인 추정 + 사진 경고
export function levelize(lm, w, h) {
  const raw = lm.map(p => ({x: p.x * w, y: p.y * h}));
  const roll = Math.atan2(raw[263].y - raw[33].y, raw[263].x - raw[33].x); // 두 눈꼬리 기울기
  const cx = raw[168].x, cy = raw[168].y, c = Math.cos(-roll), s = Math.sin(-roll);
  const P = raw.map(p => { const dx = p.x - cx, dy = p.y - cy; return {x: cx + dx * c - dy * s, y: cy + dx * s + dy * c}; });
  // 헤어라인 자동 추정: 눈썹 사이~코 밑 거리만큼 눈썹 사이 위 (얼굴 3등분 비율)
  let H = P[9].y - (P[2].y - P[9].y);
  H = Math.min(H, P[10].y - (P[2].y - P[9].y) * 0.15);
  const warns = [];
  const deg = Math.abs(roll * 180 / Math.PI);
  if (deg > 8) warns.push(`고개가 ${deg.toFixed(0)}° 기울어져 있어요. 자동으로 반듯하게 맞췄지만, 고개를 똑바로 세운 사진이 더 정확해요.`);
  const dl = P[168].x - P[234].x, dr = P[454].x - P[168].x, yaw = (dl - dr) / (dl + dr);
  if (Math.abs(yaw) > 0.12) warns.push('얼굴이 옆으로 돌아가 있어요. 정면을 보고 다시 찍으면 폭이 정확해져요.');
  if ((P[454].x - P[234].x) < Math.min(w, h) * 0.08) warns.push('얼굴이 너무 작게 찍혔어요. 조금 더 가까이에서 찍어 주세요.');
  return {P, roll, cx, cy, H, autoH: H, warns, w, h};
}

// 촘촘한 가로선: 달걀 선 높이 20~170 (위 끝=0 · 가로선=80 · 턱 끝=175)
export const ROWS = Array.from({length: 16}, (_, i) => 20 + i * 10);
// 아래 얼굴 곡선을 재는 위치: 눈~턱 끝 거리의 35%~85% (6줄)
const TAPER = [0.35, 0.45, 0.55, 0.65, 0.75, 0.85];
const eggTaper = f => 2 * eggHalfW(EGG.LINE + f * (EGG.H - EGG.LINE)) / EGG.W; // 달걀 선의 ‘광대 대비 폭’

export function measure(ph) {
  const P = ph.P, H = ph.H;
  // 가로선: 눈동자 중심 높이 (영상의 가이드 위치와 대조해 맞춤)
  const eye = P.length > 473 ? (P[468].y + P[473].y) / 2 : (P[159].y + P[386].y + P[145].y + P[374].y) / 4;
  const sc = (eye - H) / EGG.LINE;
  const chin = P[152].y, mid = P[168].x;
  // 세로 중심선: 미간(168) → 턱 끝(152)을 잇는 선 (좌우 폭을 따로 재는 기준)
  const midAt = y => P[168].x + (P[152].x - P[168].x) * (y - P[168].y) / ((P[152].y - P[168].y) || 1);
  const at = y => { const l = xAt(P, OVAL_L, y), r = xAt(P, OVAL_R, y); return (l == null || r == null) ? null : {l, r, c: midAt(y)}; };
  const dev = t => {
    const y = H + t * sc, w = at(y), e = eggHalfW(t) * sc;
    if (!w || e <= 0) return null;
    return {t, y, l: w.l, r: w.r, c: w.c, d: (w.r - w.l) / (2 * e) - 1, L: (w.c - w.l) / e - 1, R: (w.r - w.c) / e - 1};
  };
  const profile = ROWS.map(dev);
  const up = dev(AT.upper), ck = dev(AT.cheek);
  const lenDev = (chin - H) / (EGG.H * sc) - 1;
  const cheekDev = ck ? ck.d : 0;
  const upperDev = up ? up.d : cheekDev;
  // 각진 정도: 광대 폭을 1로 놓고, 눈~턱 끝 6줄의 폭이 달걀 선보다 평균 얼마나 넓은가 (헤어라인과 무관)
  const c0 = at(eye), cw = c0 ? c0.r - c0.l : 1;
  const jw = TAPER.map(f => {
    const y = eye + f * (chin - eye), w = at(y);
    return w ? {f, y, l: w.l, r: w.r, c: w.c, s: (w.r - w.l) / cw - eggTaper(f)} : null;
  }).filter(Boolean);
  const jawShape = jw.length ? jw.reduce((a, b) => a + b.s, 0) / jw.length : 0; // +각짐, −갸름
  const jawDev = cheekDev + jawShape; // 표에 보여줄 턱 폭(광대 폭 기준으로 환산)
  // 좌우 차이: 아래 얼굴에서 오른쪽 반폭 − 왼쪽 반폭 (사진 기준)
  const lows = jw.map(j => (j.r - j.c - (j.c - j.l)) / (j.r - j.l));
  const asym = lows.length ? lows.reduce((a, b) => a + b, 0) / lows.length : 0;
  // 안경용 실측(mm): 홍채 가로 지름은 사람마다 거의 같아(약 11.7mm, MediaPipe Iris 연구) 이걸 자로 씀
  let pdMm = null, cheekMm = null, browMm = null, midRatio = null;
  if (P.length > 477) {
    const d = (a, b) => Math.hypot(P[a].x - P[b].x, P[a].y - P[b].y);
    const iris = (d(469, 471) + d(474, 476)) / 2;
    if (iris > 0) {
      const mm = IRIS_MM / iris;
      pdMm = d(468, 473) * mm;                                     // 두 눈동자 사이 거리
      cheekMm = ck ? (ck.r - ck.l) * mm : null;                     // 광대 높이의 얼굴 폭 (테 바깥 폭 기준)
      browMm = ((P[159].y - P[52].y) + (P[386].y - P[282].y)) / 2 * mm; // 윗눈꺼풀 ~ 눈썹 아랫선
    }
    midRatio = (P[2].y - P[9].y) / ((chin - P[2].y) || 1);          // 중안부(미간~코 밑) ÷ 하안부(코 밑~턱), 1이 표준
  }
  return {eye, sc, mid, chin, up, ck, jw, profile, lenDev, cheekDev, upperDev, jawDev, jawShape, asym, pdMm, cheekMm, browMm, midRatio};
}

export function classify(m, t = DEFAULT_TH) {
  const clamp = v => Math.max(0, v);
  const sc = {
    long: clamp(m.lenDev / t.len),
    square: clamp(m.jawShape / t.jaw),
    invtri: clamp(-m.jawShape / (t.inv ?? t.jaw)),
    round: (m.jawShape < t.jaw && -m.jawShape < (t.inv ?? t.jaw)) ? clamp(Math.min(-m.lenDev / t.len, m.cheekDev / t.cheek)) : 0,
  };
  const order = Object.entries(sc).sort((a, b) => b[1] - a[1]);
  const hits = order.filter(([, v]) => v >= 1);
  const primary = hits[0]?.[0] || 'egg';
  let second = '';
  if (hits[1]) second = `${TYPES[hits[1][0]].name} 특징도 있어요`;
  else if (primary === 'egg' && order[0][1] >= 0.6) second = SOFT[order[0][0]];
  // 경계: 기준선 ±band 안이면 어느 쪽으로도 볼 수 있음 → 억지로 정하지 않고 그대로 알려줌
  const band = t.band ?? DEFAULT_TH.band, unit = {long: t.len, square: t.jaw, invtri: t.inv ?? t.jaw, round: t.cheek};
  const near = order.find(([k, v]) => v > 0 && Math.abs(v - 1) < band / unit[k])?.[0] || null;
  let border = null, label = TYPES[primary].name;
  if (near && (primary === 'egg' || primary === near)) {
    border = near; label = `달걀형 ↔ ${TYPES[near].name} 경계`;
    second = primary === 'egg' ? `나누는 기준 바로 아래예요 (${SOFT[near]})` : `나누는 기준 바로 위예요 (${SOFT[near]})`;
  }
  return {scores: sc, primary, second, border, label};
}

const profileOf = (ms, agg) => ROWS.map((t, i) => {
  const L = ms.map(x => x.profile?.[i]?.L).filter(v => v != null), R = ms.map(x => x.profile?.[i]?.R).filter(v => v != null);
  return L.length && R.length ? {t, L: agg(L), R: agg(R)} : null;
});
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
export function average(ms) {
  const avg = k => mean(ms.map(m => m[k] ?? 0));
  const avgG = k => { const v = ms.map(m => m[k]).filter(Number.isFinite); return v.length ? mean(v) : null; };
  return {lenDev: avg('lenDev'), cheekDev: avg('cheekDev'), upperDev: avg('upperDev'), jawDev: avg('jawDev'), jawShape: avg('jawShape'), asym: avg('asym'), profile: profileOf(ms, mean),
    pdMm: avgG('pdMm'), cheekMm: avgG('cheekMm'), browMm: avgG('browMm'), midRatio: avgG('midRatio')};
}

// 여러 프레임 측정값 → 항목별 중간값 + 흔들림(사분위 범위의 절반)
const KEYS = ['lenDev', 'cheekDev', 'upperDev', 'jawDev', 'jawShape', 'asym'];
const G_KEYS = ['pdMm', 'cheekMm', 'browMm', 'midRatio'];
const q = (a, p) => { const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * p, lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
export function medianOf(ms) {
  const m = {}, spread = {};
  KEYS.forEach(k => { const v = ms.map(x => x[k]); m[k] = q(v, .5); spread[k] = (q(v, .75) - q(v, .25)) / 2; });
  G_KEYS.forEach(k => { const v = ms.map(x => x[k]).filter(Number.isFinite); m[k] = v.length ? q(v, .5) : null; spread[k] = v.length ? (q(v, .75) - q(v, .25)) / 2 : null; });
  m.profile = profileOf(ms, a => q(a, .5));
  return {m, spread};
}
// 실시간 프레임 측정. k: 헤어라인 보정 비율 (사진에서 손으로 옮긴 만큼, 1이면 자동 위치 그대로)
export function measureFrames(frames, k = 1) {
  return frames.map(f => {
    const eye = (f.P[468].y + f.P[473].y) / 2;
    return measure({P: f.P, H: eye - k * (eye - f.autoH)});
  });
}

// 사진 + 달걀형 선 + 측정선 그리기 (k: 원본→캔버스 배율)
export function drawAnalysis(ctx, ph, k) {
  const cv = ctx.canvas, m = measure(ph);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.drawImage(ph.img, 0, 0, cv.width, cv.height);
  ctx.setTransform(k, 0, 0, k, 0, 0); ctx.translate(ph.cx, ph.cy); ctx.rotate(ph.roll); ctx.translate(-ph.cx, -ph.cy);
  const lw = Math.max(1.5, cv.width / 360) / k;
  const sc = m.sc, top = ph.H, lineY = top + EGG.LINE * sc, mid = m.mid;
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(mid - EGG.W * sc, top - 40 * sc, EGG.W * 2 * sc, EGG.H * sc + 80 * sc);
  ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = lw * 1.3;
  ctx.beginPath(); ctx.ellipse(mid, lineY, EGG.W / 2 * sc, EGG.UP * sc, 0, Math.PI, 2 * Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(mid, lineY, EGG.W / 2 * sc, EGG.DOWN * sc, 0, 0, Math.PI); ctx.stroke();
  ctx.lineWidth = lw * .8; ctx.strokeStyle = 'rgba(255,255,255,.7)';
  ctx.beginPath(); ctx.moveTo(mid, top - 12 * sc); ctx.lineTo(mid, top + (EGG.H + 12) * sc);
  ctx.moveTo(mid - (EGG.W / 2 + 14) * sc, lineY); ctx.lineTo(mid + (EGG.W / 2 + 14) * sc, lineY); ctx.stroke();
  // 헤어라인 손잡이
  ctx.setLineDash([6 * lw, 5 * lw]); ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = lw * 1.4;
  ctx.beginPath(); ctx.moveTo(mid - (EGG.W / 2 + 22) * sc, top); ctx.lineTo(mid + (EGG.W / 2 + 22) * sc, top); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.arc(mid + (EGG.W / 2 + 22) * sc, top, 5 * lw, 0, 7); ctx.fill();
  // 실제 얼굴 윤곽
  ctx.strokeStyle = 'rgba(255,210,122,.75)'; ctx.lineWidth = lw; ctx.beginPath();
  [...OVAL_L.slice(4), ...OVAL_R.slice(4).reverse()].forEach((i, n) => { const p = ph.P[i]; n ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
  ctx.stroke();
  // 측정선: 넘치면 주황, 모자라면 파랑
  const col = v => v > 0.02 ? '#ff8a5c' : v < -0.02 ? '#6fb0ff' : '#9be3a8';
  const seg = (x1, x2, y, v) => {
    ctx.strokeStyle = col(v); ctx.lineWidth = lw * 1.6; ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
    ctx.fillStyle = col(v); [x1, x2].forEach(x => { ctx.beginPath(); ctx.arc(x, y, 3.2 * lw, 0, 7); ctx.fill(); });
  };
  // 촘촘한 격자: 세로선(가운데 ± 1/4 폭) + 가로선 16줄, 얼굴 끝 점은 왼쪽·오른쪽 따로 색칠
  ctx.lineWidth = lw * .5; ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.beginPath();
  [-1, 1].forEach(sgn => { const x = mid + sgn * EGG.W / 4 * sc; ctx.moveTo(x, top); ctx.lineTo(x, top + EGG.H * sc); });
  m.profile.forEach(r => { if (!r) return; const e = eggHalfW(r.t) * sc; ctx.moveTo(r.c - e - 6 * sc, r.y); ctx.lineTo(r.c + e + 6 * sc, r.y); });
  ctx.stroke();
  m.profile.forEach(r => {
    if (!r) return;
    [[r.l, r.L], [r.r, r.R]].forEach(([x, v]) => { ctx.fillStyle = col(v); ctx.beginPath(); ctx.arc(x, r.y, 2.6 * lw, 0, 7); ctx.fill(); });
  });
  if (m.ck) seg(m.ck.l, m.ck.r, m.ck.y, m.cheekDev);
  const tChin = top + EGG.H * sc;
  ctx.strokeStyle = col(m.lenDev); ctx.lineWidth = lw * 1.6;
  ctx.beginPath(); ctx.moveTo(mid - 16 * sc, m.chin); ctx.lineTo(mid + 16 * sc, m.chin); ctx.stroke();
  if (Math.abs(m.chin - tChin) > 2) { ctx.setLineDash([3 * lw, 3 * lw]); ctx.beginPath(); ctx.moveTo(mid + 20 * sc, tChin); ctx.lineTo(mid + 20 * sc, m.chin); ctx.stroke(); ctx.setLineDash([]); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return m;
}

// 3D 머리 방향(도): 정면이면 모두 0 근처
export function headPose(mat) {
  const d = mat?.data; if (!d) return null;
  const deg = r => r * 180 / Math.PI;
  return {pitch: deg(Math.atan2(d[6], d[10])), yaw: deg(Math.asin(Math.max(-1, Math.min(1, -d[2])))), roll: deg(Math.atan2(d[1], d[0]))};
}

// ---------- 정답 자료로 기준 맞추기 ----------
// samples: [{truth, m}] — truth: egg/long/square/invtri/round (대표님 판단)
const r05 = v => Math.round(v * 200) / 200; // 0.5% 단위
function fit1(neg, pos, cur) {
  if (!pos.length && !neg.length) return {v: cur, note: '아직 자료가 없어요'};
  if (!pos.length) { const mx = Math.max(...neg); return mx + .015 > cur ? {v: r05(mx + .015), note: '이 얼굴형의 대표님 답이 아직 없어요. 그래서 다른 얼굴형이 넘지 않게만 올렸어요'} : {v: cur, note: '이 얼굴형의 대표님 답이 아직 없어요'}; }
  if (!neg.length) { const mn = Math.min(...pos); return mn - .005 < cur ? {v: r05(mn - .005), note: '다른 얼굴형의 대표님 답이 아직 없어요. 그래서 이 얼굴형이 걸리게만 내렸어요'} : {v: cur, note: '다른 얼굴형의 대표님 답이 아직 없어요'}; }
  const all = [...neg, ...pos].sort((a, b) => a - b);
  let best = null;
  for (let i = 0; i <= all.length; i++) {
    const lo = i ? all[i - 1] : all[0] - .04, hi = i < all.length ? all[i] : all[all.length - 1] + .04, v = (lo + hi) / 2;
    const err = neg.filter(x => x >= v).length + pos.filter(x => x < v).length;
    if (!best || err < best.err || (err === best.err && hi - lo > best.gap)) best = {v, err, gap: hi - lo};
  }
  return {v: r05(best.v), note: best.err ? `${best.err}개는 이 숫자 하나로 나눌 수 없어요 (두 얼굴형 사이에 걸친 얼굴)` : '대표님 답을 모두 맞게 나눌 수 있어요'};
}
export function fitThresholds(samples, cur = loadTh()) {
  const by = k => samples.filter(s => s.truth === k).map(s => s.m), not = k => samples.filter(s => s.truth !== k).map(s => s.m);
  const len = fit1(not('long').map(m => m.lenDev), by('long').map(m => m.lenDev), cur.len);
  const jaw = fit1(samples.filter(s => s.truth !== 'square' && s.truth !== 'invtri').map(s => s.m.jawShape), by('square').map(m => m.jawShape), cur.jaw);
  const inv = fit1(samples.filter(s => s.truth !== 'square' && s.truth !== 'invtri').map(s => -s.m.jawShape), by('invtri').map(m => -m.jawShape), cur.inv ?? cur.jaw);
  const cheek = fit1(by('egg').map(m => m.cheekDev), by('round').map(m => m.cheekDev), cur.cheek);
  const th = {...cur, len: len.v, jaw: jaw.v, inv: inv.v, cheek: cheek.v};
  const acc = t => samples.filter(s => classify(s.m, t).primary === s.truth).length;
  return {th, notes: {len: len.note, jaw: jaw.note, inv: inv.note, cheek: cheek.note}, before: acc(cur), after: acc(th), n: samples.length};
}
