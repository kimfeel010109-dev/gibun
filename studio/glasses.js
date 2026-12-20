import {tx} from './face-store.js';
import {loadTh} from './face-core.js';
// 안경 추천: 얼굴형 + 얼굴 실측(mm) + 이목구비 인상 → 테 모양 · 테 구조/소재 · 렌즈 높이 · 사이즈
// 근거: 조회수 높고 반응 좋은 유튜브 영상 (2026-12-04 확인) + 대표님이 정리한 얼굴형별 매트릭스 (영상과 다르면 영상 기준)
export const G_VIDEOS = {
  abang: {id: '2_BDZkjEBw4', ch: '안경요정 아방강', title: '안경실패 절대 없이 고르는 방법 3가지', views: '383만', likes: '2.4만'},
  mutlab: {id: 'ZJRX7GIfdqo', ch: '멋lab', title: '남자 안경 고르는 법', views: '186만', likes: '3.2만'},
  rare: {id: 'wnt7yXDfxas', ch: '레어리', title: '각진 테 안 어울리는 얼굴형 특징', views: '122만', likes: '8,679'},
  hsj: {id: '4gq8Tk1kjWQ', ch: '하석진', title: '여러분 제발 뿔테에서 벗어나세요. 안경 선택 방법', views: '31만', likes: '3,148'},
  kang: {id: 'psavPZ4CQKg', ch: '깡스타일리스트', title: '얼굴형별 안경테 추천', views: '22만', likes: '1,743'},
  sak: {id: 'ROgyz5AXbtw', ch: '패션튜브삭형', title: '이미지 변신 치트키! 얼굴형 별 안경테 고르는 법', views: '13만', likes: '821'},
  lsw2: {id: '-A_w0Rjq8ag', ch: '편한 안경이야기 · 안경사 이승원', title: '현직 안경사가 알려주는 안경고르는법 (사이즈 기준은 얼굴 크기가 아니라 PD)', views: '20만', likes: '3,744'},
  chui: {id: 'Pfgk_TDwq_8', ch: '취향언니의 안경가이드 (16년차 안경사)', title: '실패 없는 사이즈 선택 공식 (전면 길이 = 광대폭 + 5~10mm)', views: '1.2만', likes: '186'},
  lsw: {id: '7SNJqnZ2J5A', ch: '안경사 이승원', title: '안경사가 추천하는 하금테 안경 BEST 6', views: '6.5만', likes: '357'},
  matrix: {ch: '대표님 정리표', title: '얼굴형별 안경테 매트릭스 (◎ 적극 추천 · ○ 추천 · △ 주의)'},
  iris: {url: 'https://research.google/blog/mediapipe-iris-real-time-iris-tracking-depth-estimation/', ch: 'Google Research', title: 'MediaPipe Iris: 홍채 지름 11.7±0.5mm로 거리 추정'},
};
const vUrl = k => G_VIDEOS[k].url || (G_VIDEOS[k].id ? `https://www.youtube.com/watch?v=${G_VIDEOS[k].id}` : null);

// 테 모양 12가지 (키 panto = 보스턴: 국내에선 판토와 같은 계열로 부름)
export const SHAPES = {
  round: {name: '라운드', desc: '원형에 가까운 렌즈', mood: '부드러운 · 지적인 · 감성적인'},
  oval: {name: '오벌', desc: '가로로 긴 타원형', mood: '차분한 · 자연스러운 · 부드러운'},
  panto: {name: '보스턴', desc: '위가 넓고 아래가 둥근 모양 (판토)', mood: '세련된 · 감성적인 · 편안한'},
  crown: {name: '크라운 판토', desc: '보스턴 모양의 윗부분을 일자로 자른 모양', mood: '부드러우면서 포인트 있는'},
  arnel: {name: '아넬', desc: '모서리가 둥근 네모. 둥근 테와 각진 테의 중간', mood: '무난한 · 단정한'},
  wellington: {name: '웰링턴', desc: '위가 넓고 아래가 좁은 네모 (역사다리꼴), 모서리는 부드러움', mood: '깔끔한 · 클래식한 · 남성적인'},
  square: {name: '스퀘어', desc: '정사각형에 가까운 모양', mood: '남성적인 · 선명한 · 도시적인'},
  rect: {name: '렉탱글', desc: '가로로 긴 직사각형', mood: '이성적인 · 날렵한 · 전문적인'},
  hexagon: {name: '헥사곤', desc: '모서리가 6개인 육각형', mood: '트렌디한 · 개성 있는 · 세련된'},
  octagon: {name: '옥타곤', desc: '모서리가 8개인 팔각형', mood: '감각적인 · 독특한 · 지적인'},
  aviator: {name: '에비에이터', desc: '물방울 모양 (보잉)', mood: '빈티지한 · 남성적인 · 개성 있는'},
  cateye: {name: '캣아이', desc: '바깥 모서리가 위로 올라간 모양', mood: '날렵한 · 패셔너블한 · 강렬한'},
};
// 렌즈 한 개의 외곽선 (중심 x,y · 가로 w · 세로 h). nose: 코가 있는 쪽 (+1 오른쪽 = 왼쪽 렌즈, -1 왼쪽 = 오른쪽 렌즈)
export function lensD(k, x, y, w, h, nose = 1) {
  const a = w / 2, b = h / 2, f = n => n.toFixed(1), n = nose;
  const rr = (r) => `M${f(x - a + r)},${f(y - b)} L${f(x + a - r)},${f(y - b)} Q${f(x + a)},${f(y - b)} ${f(x + a)},${f(y - b + r)} L${f(x + a)},${f(y + b - r)} Q${f(x + a)},${f(y + b)} ${f(x + a - r)},${f(y + b)} L${f(x - a + r)},${f(y + b)} Q${f(x - a)},${f(y + b)} ${f(x - a)},${f(y + b - r)} L${f(x - a)},${f(y - b + r)} Q${f(x - a)},${f(y - b)} ${f(x - a + r)},${f(y - b)} Z`;
  const poly = pts => 'M' + pts.map(([px, py]) => `${f(x + px * a)},${f(y + py * b)}`).join(' L') + ' Z';
  const P = (px, py) => `${f(x + px * a)},${f(y + py * b)}`;
  const ell = (ra, rb) => `M${f(x - ra)},${f(y)} A${f(ra)},${f(rb)} 0 1 1 ${f(x + ra)},${f(y)} A${f(ra)},${f(rb)} 0 1 1 ${f(x - ra)},${f(y)} Z`;
  return {
    round: ell(a, b),
    oval: ell(a, b),
    panto: `M${P(-1, -.45)} Q${P(0, -1.5)} ${P(1, -.45)} Q${P(1.12, 1)} ${P(0, 1)} Q${P(-1.12, 1)} ${P(-1, -.45)} Z`,
    crown: `M${P(-1, -1)} L${P(1, -1)} Q${P(1.24, .9)} ${P(0, 1)} Q${P(-1.24, .9)} ${P(-1, -1)} Z`,
    arnel: rr(Math.min(a, b) * .62),
    wellington: `M${P(-1, -1)} L${P(1, -1)} Q${P(1, .85)} ${P(.58, 1)} L${P(-.58, 1)} Q${P(-1, .85)} ${P(-1, -1)} Z`,
    square: rr(Math.min(a, b) * .18),
    rect: rr(Math.min(a, b) * .22),
    hexagon: poly([[-.55, -1], [.55, -1], [1, -.05], [.55, 1], [-.55, 1], [-1, -.05]]),
    octagon: poly([[-.62, -1], [.62, -1], [1, -.55], [1, .55], [.62, 1], [-.62, 1], [-1, .55], [-1, -.55]]),
    aviator: `M${P(-n, -.95)} Q${P(0, -1.08)} ${P(n, -.95)} Q${P(n * 1.02, .45)} ${P(n * .25, 1)} Q${P(-n * .55, 1.1)} ${P(-n * .95, .15)} Q${P(-n * 1.1, -.6)} ${P(-n, -.95)} Z`,
    cateye: `M${P(n * .92, -.55)} Q${P(0, -.8)} ${P(-n * 1.14, -1.12)} L${P(-n * 1.0, -.7)} Q${P(-n * .95, .75)} ${P(-n * .05, 1)} Q${P(n * .85, .95)} ${P(n * .97, .1)} Q${P(n * 1.0, -.38)} ${P(n * .92, -.55)} Z`,
  }[k];
}
const ICON_WH = {round: [33, 33], oval: [38, 26], panto: [34, 31], crown: [34, 30], arnel: [36, 29], wellington: [38, 29], square: [36, 30], rect: [40, 22],
  hexagon: [37, 29], octagon: [36, 29], aviator: [37, 32], cateye: [38, 26]};
export function shapeSVG(k, {thick = 2.4} = {}) {
  const [w, h] = ICON_WH[k];
  return `<svg viewBox="0 0 120 50" class="gshape" role="img" aria-label="${SHAPES[k].name} 안경 모양"><g fill="none" stroke="currentColor" stroke-width="${thick}" stroke-linejoin="round"><path d="${lensD(k, 33, 26, w, h, 1)}"/><path d="${lensD(k, 87, 26, w, h, -1)}"/><path d="M51,20 Q60,15 69,20"/><path d="M14,18 L4,16 M106,18 L116,16"/></g></svg>`;
}

// 실제 안경 사진: ① 화면에서 넣은 사진(이 노트북 브라우저에 저장) ② img/glasses/<모양>.png. 없으면 그림으로 대신함
// 흰 배경 사진이면 배경·렌즈의 흰색을 투명하게 빼고, 테 부분만 남도록 자동으로 잘라냄
const GR = {}, GP = {};
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
function prepGlasses(img) {
  // 작은 사진은 먼저 1600px 이상으로 키워서 처리 (작은 원본이 얼굴 위에서 늘어나며 깨지는 것 방지)
  const up = Math.min(4, Math.max(1, 1600 / img.naturalWidth));
  const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * up); c.height = Math.round(img.naturalHeight * up);
  const g = c.getContext('2d', {willReadFrequently: true}); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
  const D = g.getImageData(0, 0, c.width, c.height), a = D.data, W = c.width, H = c.height;
  const opaque = [0, W - 1, (H - 1) * W, H * W - 1].every(i => a[i * 4 + 3] > 250);
  if (opaque) for (let i = 0; i < a.length; i += 4) { // 흰 배경 빼기 (밝고 무채색인 픽셀)
    const mx = Math.max(a[i], a[i + 1], a[i + 2]), mn = Math.min(a[i], a[i + 1], a[i + 2]);
    if (mx - mn < 24 && mn > 205) a[i + 3] = Math.round(255 * Math.max(0, Math.min(1, (245 - mn) / 40)));
  }
  // 렌즈 안쪽 비우기: 바깥 배경과 이어지지 않은 큰 빈 영역 = 렌즈 구멍. 그 안에 비치는 안경 다리·반사는 지움
  const N = W * H, empty = i => a[i * 4 + 3] < 128, lab = new Int32Array(N); // 0 미방문, -1 바깥, n 렌즈 구멍
  const flood = (start, id) => { const st = [start], px = []; lab[start] = id;
    while (st.length) { const i = st.pop(); px.push(i); const x = i % W, y = (i / W) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1])
        if (j >= 0 && !lab[j] && empty(j)) { lab[j] = id; st.push(j); } }
    return px; };
  for (let x = 0; x < W; x++) for (const i of [x, (H - 1) * W + x]) if (!lab[i] && empty(i)) flood(i, -1);
  for (let y = 0; y < H; y++) for (const i of [y * W, y * W + W - 1]) if (!lab[i] && empty(i)) flood(i, -1);
  let id = 0; const fill = new Uint8Array(N), holes = [];
  for (let i = 0; i < N; i++) if (!lab[i] && empty(i)) { const px = flood(i, ++id); if (px.length < N * 0.01) continue;
    let sx = 0, sy = 0; for (const j of px) { sx += j % W; sy += (j / W) | 0; } holes.push({n: px.length, x: sx / px.length, y: sy / px.length});
    const rx = {}, cy = {}; for (const j of px) { const x = j % W, y = (j / W) | 0;
      (rx[y] ||= [x, x]); rx[y][0] = Math.min(rx[y][0], x); rx[y][1] = Math.max(rx[y][1], x);
      (cy[x] ||= [y, y]); cy[x][0] = Math.min(cy[x][0], y); cy[x][1] = Math.max(cy[x][1], y); }
    for (const y in rx) for (let x = rx[y][0]; x <= rx[y][1]; x++) fill[y * W + x] = 1;
    for (const x in cy) for (let y = cy[x][0]; y <= cy[x][1]; y++) fill[y * W + +x] = 1; }
  // 바닥 반사 지우기: 렌즈 아래 테(림)가 끝난 지점부터 아래쪽의 밝은 무채색은 반사·그림자로 보고 지움
  const light = i => { const r = a[i * 4], gg = a[i * 4 + 1], bb = a[i * 4 + 2], mx = Math.max(r, gg, bb), mn = Math.min(r, gg, bb); return a[i * 4 + 3] < 30 || (mx - mn < 28 && mn >= 165); };
  const frameish = i => { const r = a[i * 4], gg = a[i * 4 + 1], bb = a[i * 4 + 2], mx = Math.max(r, gg, bb), mn = Math.min(r, gg, bb); return a[i * 4 + 3] >= 30 && (mn < 205 || mx - mn >= 28); };
  const rimEnd = new Int32Array(W).fill(-1);
  for (let x = 0; x < W; x++) { let yb = -1; for (let y = H - 1; y >= 0; y--) if (fill[y * W + x]) { yb = y; break; }
    if (yb < 0) continue; let y = yb + 1; while (y < H && !frameish(y * W + x)) y++; while (y < H && frameish(y * W + x)) y++; rimEnd[x] = y; }
  if (rimEnd.some(v => v >= 0)) {
    for (let x = 0; x < W; x++) if (rimEnd[x] < 0) { let d = 1; while (d < W) { const l = x - d >= 0 ? rimEnd[x - d] : -1, r = x + d < W ? rimEnd[x + d] : -1; if (l >= 0 || r >= 0) { rimEnd[x] = Math.max(l, r); break; } d++; } }
    for (let x = 0; x < W; x++) for (let y = rimEnd[x]; y < H; y++) { const i = y * W + x; if (light(i)) a[i * 4 + 3] = 0; }
  }
  for (let i = 0; i < N; i++) if (fill[i]) a[i * 4 + 3] = 0;
  // 테와 떨어진 조각(바닥 반사·그림자 등) 지우기: 가장 큰 덩어리의 8% 미만인 덩어리는 버림
  const own = new Int32Array(N), sizes = [0]; let cid = 0;
  for (let i = 0; i < N; i++) if (!own[i] && a[i * 4 + 3] >= 100) { const st = [i]; own[i] = ++cid; let n = 0;
    while (st.length) { const q = st.pop(); n++; const x = q % W, y = (q / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy, j = yy * W + xx;
        if (xx >= 0 && xx < W && yy >= 0 && yy < H && !own[j] && a[j * 4 + 3] >= 100) { own[j] = cid; st.push(j); } } }
    sizes.push(n); }
  const big = Math.max(...sizes);
  const near = new Uint8Array(N); // 남길 덩어리 주변 3px (부드러운 가장자리 보존)
  for (let i = 0; i < N; i++) if (own[i] && sizes[own[i]] >= big * 0.08) { const x = i % W, y = (i / W) | 0;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && xx < W && yy >= 0 && yy < H) near[yy * W + xx] = 1; } }
  for (let i = 0; i < N; i++) if (!near[i]) a[i * 4 + 3] = 0;
  // 모든 테를 검은색으로 통일 + 가장자리 매끄럽게 (흰 배경과 섞인 테두리 픽셀은 밝기만큼 투명하게 → 흰 테두리·계단 현상 없앰)
  const Lm = new Float32Array(N), al = new Uint8Array(N);
  for (let i = 0; i < N; i++) { Lm[i] = 0.299 * a[i * 4] + 0.587 * a[i * 4 + 1] + 0.114 * a[i * 4 + 2]; al[i] = a[i * 4 + 3]; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (al[i] < 8) { a[i * 4 + 3] = 0; continue; }
    let edge = false, mn = Lm[i];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) { edge = true; continue; } const j = yy * W + xx; if (al[j] < 8) edge = true; else if (Lm[j] < mn) mn = Lm[j]; }
    let A = al[i] / 255;
    if (opaque && edge) A *= Math.max(0, Math.min(1, 1.2 * (255 - Lm[i]) / Math.max(40, 255 - mn)));
    const v = Math.round(10 + (Lm[i] / 255) ** 3 * 55); // 검은 바탕 + 원래 광택만 살짝 남김
    a[i * 4] = v; a[i * 4 + 1] = v; a[i * 4 + 2] = v + 3; a[i * 4 + 3] = Math.round(A * 255); }
  // 지지직(잡티) 없애기: 테 모양(투명도)을 살짝 흐렸다가 다시 또렷하게 → 매끈한 윤곽. 색은 잡티 없는 검정 + 아주 부드러운 광택만
  const blur = (src, r) => { const t = new Float32Array(N), o = new Float32Array(N), k = 2 * r + 1;
    for (let y = 0; y < H; y++) { const row = y * W; let s = 0;
      for (let x = -r; x <= r; x++) s += src[row + Math.min(W - 1, Math.max(0, x))];
      for (let x = 0; x < W; x++) { t[row + x] = s / k; s += src[row + Math.min(W - 1, x + r + 1)] - src[row + Math.max(0, x - r)]; } }
    for (let x = 0; x < W; x++) { let s = 0;
      for (let y = -r; y <= r; y++) s += t[Math.min(H - 1, Math.max(0, y)) * W + x];
      for (let y = 0; y < H; y++) { o[y * W + x] = s / k; s += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x]; } }
    return o; };
  const A0 = new Float32Array(N), LA = new Float32Array(N);
  for (let i = 0; i < N; i++) { A0[i] = al[i] < 8 ? 0 : Math.min(1, al[i] / 200); LA[i] = A0[i] * Lm[i]; } // 윤곽은 '흰색이 아닌 곳' 기준 (얇은 금속테가 끊기지 않게)
  // 반짝이는 하이라이트가 배경으로 잘못 지워져 테 가장자리가 파인 곳 메우기 (닫힘 연산: 넓혔다가 다시 좁힘)
  const rc = Math.max(2, Math.round(W / 180)), Mk = new Float32Array(N);
  for (let i = 0; i < N; i++) Mk[i] = A0[i] > 0.5 ? 1 : 0;
  const Dl = blur(Mk, rc); for (let i = 0; i < N; i++) Dl[i] = Dl[i] > 0.01 ? 1 : 0;
  const Er = blur(Dl, rc); for (let i = 0; i < N; i++) if (Er[i] > 0.99) A0[i] = 1;
  const rb = Math.max(1, Math.round(W / 900)), As = blur(blur(A0, rb), rb);
  const rg = Math.max(3, Math.round(W / 200)), Ab = blur(A0, rg), Lb = blur(LA, rg);
  for (let i = 0; i < N; i++) { const t = Math.max(0, Math.min(1, (As[i] - 0.25) / 0.5)), A = t * t * (3 - 2 * t);
    const gl = Ab[i] > 0.05 ? Lb[i] / Ab[i] / 255 : 0, v = Math.round(12 + gl ** 3 * 38);
    a[i * 4] = v; a[i * 4 + 1] = v; a[i * 4 + 2] = v + 3; a[i * 4 + 3] = Math.round(A * 255); }
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a[(y * W + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0 || y1 <= y0) return null;
  g.putImageData(D, 0, 0);
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
  o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  // 렌즈 두 개의 중심 (가장 큰 구멍 2개, 왼쪽→오른쪽). 사진 맞출 때 렌즈 중심 간격 = FPD 로 씀
  const two = holes.sort((p, q) => q.n - p.n).slice(0, 2).sort((p, q) => p.x - q.x);
  if (two.length === 2 && two[1].n > two[0].n * 0.6) o.lens = two.map(h => ({x: h.x - x0, y: h.y - y0}));
  // 렌즈 안쪽 테(코 쪽)의 바깥 끝: 브릿지가 시작되는 곳. 사이즈 맞출 때 브릿지만 따로 늘리고 줄이는 데 씀
  if (o.lens) { const og = o.getContext('2d').getImageData(0, 0, o.width, o.height).data, ow = o.width;
    const edge = (c, dir) => { const y = Math.round(c.y); let x = Math.round(c.x), st = 0;
      while (x > 0 && x < ow - 1) { const on = og[(y * ow + x) * 4 + 3] > 100; if (st === 0 && on) st = 1; else if (st === 1 && !on) return x; x += dir; } return null; };
    const xl = edge(o.lens[0], 1), xr = edge(o.lens[1], -1);
    if (xl && xr && xr > xl) o.rim = [xl, xr]; }
  return o;
}

// 모양별 사진 여러 장: 기본 파일(img/glasses/<모양>.png) + 화면에서 넣은 사진들(키 '<모양>#<시각>')
export function glassesImage(key) {
  if (key in GR) return Promise.resolve(GR[key]);
  return GP[key] || (GP[key] = (async () => {
    let out = null;
    try {
      if (key.startsWith('file:')) out = {cv: prepGlasses(await loadImg(`img/glasses/${key.slice(5)}.png`)), src: 'file'};
      else { const rec = await tx('glasses', 'readonly', s => s.get(key)); if (rec?.blob) out = {cv: prepGlasses(await loadImg(URL.createObjectURL(rec.blob))), src: 'mine'}; }
    } catch { out = null; }
    if (!out?.cv) out = null;
    delete GP[key]; return GR[key] = out;
  })());
}
const LIST = {};
export async function listGlasses(k) {
  if (LIST[k]) return LIST[k];
  const items = [];
  if (await glassesImage('file:' + k)) items.push('file:' + k);
  try { const keys = await tx('glasses', 'readonly', s => s.getAllKeys()); for (const x of keys) if (x === k || String(x).startsWith(k + '#')) items.push(String(x)); } catch {}
  return LIST[k] = items;
}
export async function saveGlassesImage(k, blob) { const key = `${k}#${Date.now()}`; await tx('glasses', 'readwrite', s => s.put({shape: key, blob, at: Date.now()})); delete LIST[k]; return key; }
export async function removeGlassesImage(key) { await tx('glasses', 'readwrite', s => s.delete(key)); delete GR[key]; delete LIST[String(key).split('#')[0]]; }

// 고객 사진 위에 실제 크기(mm)로 테를 얹어 보여줌. ph: levelize() 결과 + img. photo: 실제 안경 사진(있으면)
const LENS_H = {tall: 41, normal: 38, low: 35};
const MAT_STYLE = {metal: {mm: 1.1, color: '#141416'}, mid: {mm: 2.4, color: '#141416'}, horn: {mm: 3.8, color: '#141416'}};
// 큰 안경 사진을 한 번에 확 줄이면 계단·깨짐이 생김 → 절반씩 여러 번 줄여서 부드럽게 (결과는 크기별로 저장해 둠)
function shrink(src, tw) {
  const key = Math.round(tw); src._sc ||= {}; if (src._sc[key]) return src._sc[key];
  let c = src, w = src.width, h = src.height;
  while (w / 2 >= tw) { const n = document.createElement('canvas'); n.width = w = Math.round(w / 2); n.height = h = Math.round(h / 2);
    const x = n.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h); c = n; }
  if (c !== src) c.lens = src.lens;
  return src._sc[key] = c;
}
export function drawTryOn(cv, ph, r, k, photo = null, opts = {}) {
  const P = ph.P, d = (a, b) => Math.hypot(P[a].x - P[b].x, P[a].y - P[b].y);
  const iris = (d(469, 471) + d(474, 476)) / 2;
  if (!(iris > 0) || !r.size) return false;
  const mm = iris / IRIS_MM_G; // px per mm
  const L = P[468], R = P[473], ex = (L.x + R.x) / 2, ey = (L.y + R.y) / 2;
  const fpd = (r.size.fpd[0] + r.size.fpd[1]) / 2, lw = fpd - r.size.bridge;
  const lh = LENS_H[r.lens?.key || 'normal'], w = lw * mm, h = (k === 'round' ? Math.min(lw, lh + 4) : k === 'oval' || k === 'rect' ? lh * .82 : lh) * mm;
  const cy = ey + h * 0.06; // 눈동자는 렌즈 중심보다 살짝 위
  // 잘라낼 영역: 얼굴 폭 기준 정사각형에 가까운 영역
  const fl = P[234].x, fr = P[454].x, fw = fr - fl, top = P[10].y - fw * .1, bot = P[152].y + fw * .08;
  const sx = fl - fw * .14, sw = fw * 1.28, sy = top, sh = bot - top;
  // 화면 크기 × 레티나 배율로 그려서 선명하게 (예전: 520px 고정 → 흐릿함)
  // 화면에 보이는 크기와 정확히 1:1 (브라우저가 다시 줄이면서 선이 깨지는 것 방지). 화면 크기가 바뀌면 다시 그림
  const dpr = window.devicePixelRatio || 1, cssW = cv.getBoundingClientRect().width || cv.parentElement?.getBoundingClientRect().width || 520;
  const W = Math.round(Math.min(2400, cssW * dpr)), K = W / sw;
  cv._try = [ph, r, k, photo, opts];
  if (!cv._ro && window.ResizeObserver) { cv._ro = new ResizeObserver(() => { const w = Math.round(cv.getBoundingClientRect().width * (window.devicePixelRatio || 1));
    if (cv.isConnected && w > 0 && Math.abs(w - cv.width) > 1) drawTryOn(cv, ...cv._try); }); cv._ro.observe(cv); }
  cv.width = W; cv.height = Math.round(sh * K);
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.save(); g.scale(K, K); g.translate(-sx, -sy);
  g.save(); g.translate(ph.cx, ph.cy); g.rotate(-ph.roll); g.translate(-ph.cx, -ph.cy);
  g.drawImage(ph.img, 0, 0, ph.w, ph.h); g.restore();
  // 광대 끝 안내선
  if (r.size.width) { const half = r.size.width * mm / 2; g.setLineDash([4 / K, 4 / K]); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.2 / K;
    for (const x of [ex - half, ex + half]) { g.beginPath(); g.moveTo(x, cy - h * 1.1); g.lineTo(x, cy + h * 1.1); g.stroke(); } g.setLineDash([]); }
  if (photo === 'off') { g.restore(); cv._fit = null; return true; } // 안경 벗은 모습
  if (photo) {
    // ① 렌즈 중심 간격 = FPD (PD + 4~6mm, 안경사 이승원 · 아방강) → 눈동자가 렌즈 중심보다 2~3mm 안쪽
    // ② 전면 길이 = 광대폭 + 5~10mm (취향언니) → 렌즈 중심은 그대로 두고 렌즈 크기를 키우거나 줄이고, 브릿지 폭으로 차이를 받음 (렌즈 큰 모델일수록 브릿지가 짧은 것과 같은 원리)
    const [A, B] = photo.lens || [{x: photo.width * 0.27, y: photo.height / 2}, {x: photo.width * 0.73, y: photo.height / 2}];
    const s = fpd * mm / (B.x - A.x), outer = A.x + photo.width - B.x;
    const tgt = r.size.front ? (r.size.front[0] + r.size.front[1]) / 2 : null;
    const rim = photo.rim || [(A.x + B.x) / 2 - 2, (A.x + B.x) / 2 + 2];
    // 렌즈를 키우면 브릿지가 줄어듦 → 브릿지가 원래의 55% 밑으로 줄지 않는 만큼만 키움 (줄일 때도 ±15% 안에서)
    const kMax = Math.min(1.15, 1 + 0.45 * (rim[1] - rim[0]) / ((rim[0] - A.x) + (B.x - rim[1])));
    const k2 = tgt && photo.lens ? Math.max(0.85, Math.min(kMax, (tgt - fpd) * mm / (outer * s))) : 1, S = s * k2;
    const lc = document.createElement('canvas'); lc.width = cv.width; lc.height = cv.height;
    const lg = lc.getContext('2d'); lg.imageSmoothingQuality = 'high'; lg.setTransform(g.getTransform());
    // 나쁜 예 보여주기: 전면 길이를 dFront(mm)만큼 키우거나 줄이고(u), 세로로 늘림(v). 실제 매장에서 흔히 고르는 정도로만
    const front0 = fpd + outer * S / mm, u = opts.dFront ? (front0 + opts.dFront) / front0 : (opts.u || 1), v = opts.v || 1;
    if (u !== 1 || v !== 1) { lg.translate(ex, cy); lg.scale(u, u * v); lg.translate(-ex, -cy); }
    const src = shrink(photo, photo.width * S * K), q = src.width / photo.width;
    const Lx = ex - fpd * mm / 2, Rx = ex + fpd * mm / 2, y0 = cy - (A.y + B.y) / 2 * S, hh = photo.height * S;
    const piece = (a, b, dx, dw) => lg.drawImage(src, a * q, 0, (b - a) * q, src.height, dx, y0, dw, hh);
    // 왼쪽 렌즈(브릿지 앞까지) · 브릿지(남은 폭에 맞춰 늘리거나 줄임) · 오른쪽 렌즈 — 렌즈 중심 간격은 항상 FPD 그대로
    const lEnd = Lx + (rim[0] - A.x) * S, rStart = Rx - (B.x - rim[1]) * S;
    piece(0, rim[0], Lx - A.x * S, rim[0] * S);
    piece(rim[0] - 0.5, rim[1] + 0.5, lEnd - 0.5 * S, rStart - lEnd + S);
    piece(rim[1], photo.width, rStart, (photo.width - rim[1]) * S);
    g.restore();
    // 그림자 값은 화면 픽셀 기준이라 확대 비율(K)을 곱해야 실제 mm 크기가 됨
    g.save(); g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 1.8 * mm * K; g.shadowOffsetY = 1.2 * mm * K; g.drawImage(lc, 0, 0); g.restore();
    cv._fit = {front: (fpd + outer * S / mm) * u, fpd: fpd * u, target: tgt};
    return true;
  }
  const st = MAT_STYLE[r.material.key] || MAT_STYLE.mid;
  g.strokeStyle = st.color; g.lineWidth = Math.max(st.mm * mm, 1.2 / K); g.lineJoin = 'round'; g.lineCap = 'round';
  g.fillStyle = 'rgba(200,225,255,.08)';
  const lx = ex - fpd * mm / 2, rx = ex + fpd * mm / 2;
  for (const [x, ns] of [[lx, 1], [rx, -1]]) { const p = new Path2D(lensD(k, x, cy, w, h, ns)); g.fill(p); g.stroke(p); }
  // 브릿지 · 다리
  g.beginPath(); g.moveTo(lx + w * .48, cy - h * .22); g.quadraticCurveTo(ex, cy - h * .42, rx - w * .48, cy - h * .22); g.stroke();
  g.beginPath(); g.moveTo(lx - w / 2, cy - h * .28); g.lineTo(lx - w / 2 - 5 * mm, cy - h * .32);
  g.moveTo(rx + w / 2, cy - h * .28); g.lineTo(rx + w / 2 + 5 * mm, cy - h * .32); g.stroke();
  g.restore();
  return true;
}
const IRIS_MM_G = 11.7;

// 얼굴형별 매트릭스 (대표님 정리표): 2 = ◎ 적극 추천, 1 = ○ 추천, 0 = △ 디자인에 따라 · 주의. 영상과 다른 곳은 영상 기준으로 고침
//                 egg round square long invtri
const GRADE = {
  round:      [2, 0, 2, 1, 2],
  oval:       [1, 0, 2, 0, 2],
  panto:      [2, 1, 2, 2, 2],
  crown:      [1, 1, 2, 1, 1],
  arnel:      [2, 1, 1, 1, 2],
  wellington: [2, 2, 1, 2, 1],
  square:     [2, 2, 0, 2, 0],
  rect:       [1, 2, 0, 0, 1],
  hexagon:    [2, 2, 1, 1, 1],
  octagon:    [2, 1, 1, 1, 1],
  aviator:    [1, 1, 1, 2, 1],
  cateye:     [1, 1, 0, 1, 0],
};
const FACE_IDX = {egg: 0, round: 1, square: 2, long: 3, invtri: 4};
// 얼굴형별 핵심 원칙: 안경 선은 얼굴 윤곽과 '반대 방향'으로 (같은 선을 겹치면 그 특징이 강조되고, 반대 선을 얹으면 중화됨)
export const PRINCIPLE = {
  egg: {title: '어떤 테 모양도 괜찮은 균형 잡힌 얼굴', rule: '얼굴 테두리(윤곽)에 가려 줄 곳이 없어요. 그래서 어떤 테 모양도 괜찮아요. 모양은 원하는 인상으로 고르세요. 잘 어울리는지는 안경 크기와 렌즈 세로 길이가 정해요.'},
  round: {title: '핵심은 곧은 선으로 각을 더하는 것', rule: '둥근 얼굴 테두리(윤곽) 위에 곧은 선의 테를 얹으면, 두 선이 서로 반대라서 얼굴이 갸름하고 또렷해 보여요. 둥근 테는 둥근 선이 겹쳐요. 그래서 둥근 인상이 두 배가 돼요.'},
  square: {title: '핵심은 둥근 선으로 각을 부드럽게 하는 것', rule: '각진 턱선 위에 둥근 선의 테를 얹으면 곧은 선이 흩어져 인상이 부드러워져요. 각진 테는 턱의 각을 한 번 더 보여 줘요. 그래서 인상이 더 강해져요.'},
  long: {title: '핵심은 세로로 빈 곳을 채워 길이를 끊는 것', rule: '세로로 넉넉한 렌즈가 눈과 코 사이의 빈 곳을 채워요. 그러면 얼굴이 위아래로 나뉘어 보여요. 가늘고 납작한 렌즈는 빈 곳을 드러내요. 그래서 얼굴이 더 길어 보여요.'},
  invtri: {title: '핵심은 아래쪽에 무게를 더해 균형을 맞추는 것', rule: '위는 가볍고 아래가 넉넉한 테는 눈길을 좁은 턱 쪽으로 내려 줘요. 그래서 위아래 균형이 맞아요. 윗테가 두껍거나 바깥으로 올라간 테는 넓은 이마·윗얼굴을 더 눈에 띄게 해요.'},
};
// 얼굴형별 이유: [원리(이 테가 얼굴에 하는 일), 효과(보이는 결과), 근거]. 영상 근거가 있는 것을 앞에 둠 (= 1순위 후보)
const WHY = {
  egg: {
    arnel: ['둥근 모양과 각진 모양의 중간이라, 균형 잡힌 얼굴 테두리를 그대로 따라가요', '어떤 옷, 어떤 자리에도 어색하지 않은 가장 안전한 선택이에요', 'mutlab'],
    wellington: ['위가 넓은 곧은 선이 눈매에 또렷한 선을 그어 줘요', '단정하고 또렷한 인상이 돼요', 'mutlab'],
    panto: ['아래쪽 둥근 선이 얼굴 테두리를 부드럽게 감싸요', '부드럽고 클래식한 인상이 돼요', 'mutlab'],
    round: ['균형 잡힌 얼굴은 둥근 선이 겹쳐도 한쪽으로 치우치지 않아요', '똑똑해 보이고 부드러운 인상이 돼요', 'matrix'],
    square: ['균형 잡힌 얼굴은 곧은 선을 얹어도 딱딱해 보이지 않아요', '또렷하고 남자다운 인상이 돼요', 'matrix'],
    hexagon: ['각과 둥근 선이 섞인 모양이 균형 잡힌 얼굴에 포인트를 줘요', '요즘 유행에 맞고 세련된 인상이 돼요', 'matrix'],
    octagon: ['각과 둥근 선이 섞인 모양이 균형 잡힌 얼굴에 포인트를 줘요', '감각 있고 똑똑해 보이는 인상이 돼요', 'matrix'],
  },
  round: {
    wellington: ['윗선과 옆선의 곧은 선이 둥근 얼굴에 각을 더해요', '얼굴이 갸름하고 또렷해 보여요', 'mutlab'],
    square: ['네 변의 곧은 선이 둥근 얼굴과 가장 뚜렷하게 반대돼요', '가장 날렵한 인상으로 바뀌어요', 'rare'],
    rect: ['가로로 긴 곧은 선이 얼굴 폭 안에 가로줄을 만들어요', '얼굴이 날렵하고 차분하게 보여요', 'matrix'],
    hexagon: ['각진 모서리가 둥근 얼굴에 꼭짓점을 만들어 줘요', '둥근 인상에 또렷함이 더해져요', 'matrix'],
    _avoid: {round: ['얼굴의 둥근 선과 안경의 둥근 선이 겹쳐요', '얼굴이 더 둥글고 넓어 보여요', 'rare'], oval: ['둥근 선이 둥근 얼굴 테두리를 그대로 따라가요', '얼굴이 더 둥글어 보여요', 'matrix']},
  },
  square: {
    panto: ['아래쪽 둥근 선이 각진 턱선과 반대 방향으로 흘러요', '턱의 각이 덜 보여서 인상이 순해져요', 'rare'],
    round: ['둥근 선이 얼굴의 곧은 선과 반대돼요', '각이 덜 보이고 부드러워 보여요', 'kang'],
    crown: ['윗선의 일자가 포인트를 주고, 아래쪽 둥근 선이 턱의 각을 받아 줘요', '부드러우면서도 밋밋하지 않아요', 'mutlab'],
    oval: ['가로로 긴 둥근 선이 각진 얼굴의 곧은 선을 풀어 줘요', '강한 인상이 부드럽게 정리돼요', 'matrix'],
    _avoid: {square: ['안경의 곧은 선이 턱의 각을 그대로 되풀이해요', '얼굴이 더 각지고 딱딱해 보여요', 'rare'], rect: ['가로로 곧은 선이 턱의 각을 더 눈에 띄게 해요', '렌즈 세로 길이가 짧으면 인상이 더 딱딱해져요', 'sak'], cateye: ['날카로운 모서리가 각진 얼굴에 각을 하나 더 얹어요', '인상이 너무 세져요', 'matrix']},
  },
  long: {
    wellington: ['세로 길이가 있는 렌즈가 비어 보이는 눈~코 사이를 채워요', '얼굴이 위아래로 나뉘어 짧아 보여요', 'kang'],
    panto: ['아래로 내려오는 둥근 렌즈가 눈~코 밑 사이 얼굴 가운데(중안부)를 자연스럽게 덮어요', '얼굴 길이가 덜 드러나요', 'mutlab'],
    square: ['가로는 짧고 세로가 넉넉한 렌즈가 얼굴을 위아래로 끊어 줘요', '긴 얼굴에 가장 효과가 큰 모양이에요', 'sak'],
    aviator: ['세로로 긴 물방울 렌즈가 얼굴 가운데(중안부)의 빈 곳을 채워요', '얼굴 길이가 짧아 보여요', 'matrix'],
    _avoid: {oval: ['세로 폭이 좁아 눈~코 사이 빈 곳이 그대로 드러나요', '얼굴이 더 길어 보여요', 'mutlab'], rect: ['가늘고 납작한 직사각형이 세로로 빈 곳을 더 크게 보이게 해요', '얼굴이 더 길어 보여요', 'matrix']},
  },
  invtri: {
    panto: ['아래가 넉넉한 모양이 좁은 턱 쪽에 무게를 더해요', '위아래 균형이 맞아 보여요', 'mutlab'],
    arnel: ['윗부분이 두껍지 않아 넓은 윗얼굴로 눈길이 몰리지 않아요', '이마·광대가 덜 눈에 띄어요', 'mutlab'],
    round: ['둥근 선이 좁은 턱의 날카로운 인상을 받아 줘요', '네모 테보다 훨씬 부드러워 보여요', 'sak'],
    oval: ['위쪽이 가벼운 둥근 선이라 윗얼굴에 무게를 싣지 않아요', '위아래 무게가 고르게 보여요', 'matrix'],
    _avoid: {square: ['위쪽 모서리의 각이 넓은 이마·광대 선을 되풀이해요', '윗얼굴이 더 넓어 보여요', 'sak'], cateye: ['바깥으로 올라간 모서리가 눈길을 위로 끌어올려요', '윗얼굴이 더 넓고 턱이 더 좁아 보여요', 'matrix']},
  },
};
// 모양이 아닌 주의 사항: [무엇, 원리, 효과, 근거]
const AVOID_EXTRA = {
  egg: [['얼굴보다 큰 테', '테가 얼굴 비율을 덮어서 균형이 깨져요', '클래식한 느낌이 사라지고 어벙해 보여요. 이 얼굴형은 모양보다 안경 크기가 더 중요해요', 'mutlab']],
  round: [['작고 완전히 동그란 테', '작은 원이 얼굴의 둥근 모양을 더 크게 보이게 해요', '얼굴이 더 크고 둥글어 보여요', 'matrix']],
  square: [['모서리가 날카롭고 두꺼운 네모 테', '테의 두께와 각이 턱선의 각과 겹쳐요', '인상이 강하고 딱딱해져요', 'rare']],
  long: [['세로가 너무 긴 렌즈', '렌즈 자체가 세로선을 만들어요', '오히려 눈~코 밑 사이(중안부) 길이가 더 눈에 띄어요', 'mutlab']],
  invtri: [['윗테가 두꺼운 테 · 바깥으로 크게 벌어진 테', '무게가 윗부분에 실려요', '눈길이 넓은 이마·윗얼굴로 몰려서 턱이 더 좁아 보여요', 'matrix']],
};
const NOTE = {
  egg: '테 모양을 거의 가리지 않는 얼굴이에요. 원하는 인상을 고르고, 아래 안경 크기만 맞추면 돼요.',
  round: '개성 있고 클래식한 분위기를 원하면 둥근 테를 일부러 고르기도 해요 (멋lab).',
  square: '가로 폭은 넉넉하고 모서리는 둥근 테를 고르세요. 새까만 검정보다 갈색이 인상을 더 부드럽게 해요 (패션튜브삭형). 강하고 거친 이미지를 원하면 각진 테를 일부러 고르기도 해요.',
  long: '가로는 짧고 세로가 넉넉한 테를 고르세요. 두께가 있는 테가 빈 곳을 채우기 좋아요 (패션튜브삭형 · 깡스타일리스트).',
  invtri: '얇은 테가 인상을 부드럽게 해요 (깡스타일리스트).',
};
// 쓰면 안 되는 안경 — 실제로 씌워 비교. 모양 아닌 주의 사항(AVOID_EXTRA)을 어떤 테로 재현할지. best = 1순위 모양
const AVOID_SIM = {egg: [null], round: [{shape: 'round', dFront: -8}], square: [null], long: [{shape: 'best', v: 1.12}], invtri: [null]}; // null = 같은 모양이 이미 목록에 있음
// 얼굴형과 상관없는 크기 실수 (안경사 이승원 · 취향언니)
const SIZE_BAD = [
  {id: 'big', name: '한 치수 큰 테', dFront: 10, rule: '안경 앞면 전체 가로 길이(전면 길이)가 알맞은 길이보다 약 1cm 길어요. 그래서 렌즈 가운데가 눈동자보다 바깥으로 나가요', eff: '눈 주변 빈 곳이 넓어져 살짝 어벙하고 안경이 떠 보여요. 얼굴이 작아 보이려고 크게 고르는, 가장 흔한 실수예요', src: 'lsw2'},
  {id: 'small', name: '한 치수 작은 테', dFront: -9, rule: '안경 앞면 전체 가로 길이(전면 길이)가 알맞은 길이보다 약 1cm 짧아요. 그래서 테 끝이 광대 안쪽으로 들어와요', eff: '얼굴이 상대적으로 커 보이고, 눈이 바깥으로 쏠려 보여요', src: 'chui'},
];
export function badList(r, type) {
  const top = r.best[0]?.[0] || 'arnel', out = [];
  for (const [k, rule, eff, src] of r.care) out.push({id: k, shape: k, name: SHAPES[k].name, rule, eff, src, opts: {}});
  (AVOID_SIM[type] || []).forEach((sim, i) => { const x = r.extra[i]; if (!sim || !x) return;
    out.push({id: 'x' + i, shape: sim.shape === 'best' ? top : sim.shape, name: x[0], rule: x[1], eff: x[2], src: x[3], opts: {dFront: sim.dFront, v: sim.v}}); });
  for (const b of SIZE_BAD) out.push({id: b.id, shape: top, name: b.name, rule: b.rule, eff: b.eff, src: b.src, opts: {dFront: b.dFront}});
  return out;
}
export function shapesFor(type) {
  const i = FACE_IDX[type] ?? 0, W = WHY[type] || WHY.egg, A = W._avoid || {};
  const best = [], ok = [], care = [];
  const order = [...Object.keys(W).filter(k => k !== '_avoid'), ...Object.keys(SHAPES)];
  for (const k of [...new Set(order)]) {
    const gde = GRADE[k][i];
    if (gde === 2) best.push([k, ...(W[k] || ['이 얼굴형의 얼굴 테두리와 선이 부딪치지 않는 모양이에요', `${SHAPES[k].mood.split(' · ')[0]} 인상이 돼요`, 'matrix'])]);
    else if (gde === 1) ok.push(k);
    else care.push([k, ...(A[k] || ['디자인에 따라 얼굴 테두리와 선이 겹칠 수 있어요', '꼭 직접 써 보고 정하세요', 'matrix'])]);
  }
  return {best, ok, care, extra: AVOID_EXTRA[type] || AVOID_EXTRA.egg, note: NOTE[type] || NOTE.egg, principle: PRINCIPLE[type] || PRINCIPLE.egg};
}
// 진단 요약: 고객 얼굴 실측값을 표준(달걀형 선)과 비교해 한 줄씩. [항목, 값, 판정, 강조 여부]
export function faceDiag(m) {
  // 판정 기준 = 얼굴형 판정과 같은 기준값 (진단 표와 얼굴형 결과가 서로 어긋나지 않게)
  const t = loadTh(), inv = t.inv ?? t.jaw, out = [], p = v => `${v >= 0 ? '+' : '−'}${Math.abs(v * 100).toFixed(1)}%`;
  const judge = (v, up, dn, th, thDn = th) => v >= th ? [up, true] : v <= -thDn ? [dn, true] : v >= th * 0.6 ? [`보통 범위 · 살짝 ${up.replace(' 편', '')} 쪽`, false] : v <= -thDn * 0.6 ? [`보통 범위 · 살짝 ${dn.replace(' 편', '')} 쪽`, false] : ['보통', false];
  if (m.lenDev != null) out.push(['세로 길이', p(m.lenDev), ...judge(m.lenDev, '긴 편', '짧은 편', t.len)]);
  if (m.cheekDev != null) out.push(['양쪽 광대뼈 끝 사이 너비 (광대 폭)', p(m.cheekDev), ...judge(m.cheekDev, '넓은 편', '좁은 편', t.cheek)]);
  if (m.jawShape != null) out.push(['턱선 (각진 정도)', `${p(m.jawShape)}p`, ...judge(m.jawShape, '각진 편', '갸름한 편', t.jaw, inv)]);
  if (m.midRatio != null) out.push(['눈~코 밑 길이가 코 밑~턱 길이의 몇 배인지 (중안부÷하안부, 렌즈 세로 길이 기준)', m.midRatio.toFixed(2), m.midRatio > G_TH.midLong ? '눈~코 밑(중안부)이 긴 편' : m.midRatio < G_TH.midShort ? '눈~코 밑(중안부)이 짧은 편' : '보통 (1:1)', m.midRatio > G_TH.midLong || m.midRatio < G_TH.midShort]);
  return out;
}
// 판단 근거 규모: 참고 영상 수 · 조회수 합계
const VIEWS_SUM = Object.values(G_VIDEOS).reduce((s, v) => s + (v.views ? parseFloat(v.views) : 0), 0);
const VIDEO_N = Object.values(G_VIDEOS).filter(v => v.id).length;

// 테 구조 · 소재 6가지
export const BUILDS = {
  horn: {name: '두꺼운 플라스틱 테(뿔테)', mood: '뚜렷한 인상 · 눈에 잘 띔'},
  metal: {name: '얇은 금속 테(메탈테)', mood: '깔끔함 · 똑똑해 보이는 인상 · 가벼움'},
  browline: {name: '윗테만 두꺼운 테(하금테)', mood: '클래식 · 믿음직함 · 전문가 느낌 (위는 플라스틱, 아래는 금속)'},
  clear: {name: '투명한 플라스틱 테(투명테)', mood: '자연스러움 · 부드러움 · 편안한 느낌'},
  semi: {name: '아래쪽 테두리가 없는 테(반무테)', mood: '단정함 · 전문가 느낌 · 차분함'},
  rimless: {name: '테두리가 없는 테(무테)', mood: '꾸밈없음 · 자연스러움 · 가벼운 인상'},
};

// 매장에 갖춰둘 테 12종 (대표님 정리표). 같은 모양도 두께·소재로 인상이 크게 달라져 직접 써보며 비교
export const STOCK = [
  ['round', '실버 금속테'], ['round', '블랙 뿔테'], ['oval', '실버 금속테'], ['panto', '블랙 뿔테'], ['panto', '브라운 뿔테'], ['panto', '투명테'],
  ['wellington', '얇은 블랙 뿔테'], ['wellington', '두꺼운 블랙 뿔테'], ['square', '블랙 뿔테'], ['rect', '블랙 뿔테'], ['hexagon', '실버 금속테'], ['wellington', '블랙 하금테'],
];

// 기준값 (mm · 비율). 눈썹 간격 기준은 자체 기준으로, 측정 자료가 쌓이면 보정
export const G_TH = {browNarrow: 15, browWide: 21, midLong: 1.08, midShort: 0.92, bridge: 20};

export function recommendGlasses(m, type, {impression = 'normal', pd = null} = {}) {
  const t = G_TH, S = shapesFor(type);
  const out = {type, best: S.best, ok: S.ok, care: S.care, extra: S.extra, note: S.note, principle: S.principle};
  // ② 두께 · 소재: 눈썹~눈 간격(아방강), 이목구비 인상(아방강 · 깡 · 멋lab), 중안부 여백(깡)
  let sc = 0; const why = [];
  if (m.browMm != null) {
    if (m.browMm < t.browNarrow) { sc -= 1; why.push(['눈과 눈썹 사이가 좁은 편', `${m.browMm.toFixed(0)}mm`, '두꺼운 테는 남은 빈 곳까지 덮어서 답답해 보여요', 'abang']); }
    else if (m.browMm > t.browWide) { sc += 1; why.push(['눈과 눈썹 사이가 넓은 편', `${m.browMm.toFixed(0)}mm`, '얇은 테는 허전해 보여요. 굵은 테가 빈 곳을 채워요', 'abang']); }
    else why.push(['눈과 눈썹 사이가 보통', `${m.browMm.toFixed(0)}mm`, '테 두께는 크게 가리지 않아도 돼요', 'abang']);
  }
  if (impression === 'strong') { sc -= 1; why.push(['눈·코·입(이목구비)이 진한 편', '', '두꺼운 플라스틱 테(뿔테)는 진한 눈·코·입과 겹쳐 인상이 너무 강해져요. 얇은 금속 테(메탈)가 눈·코·입을 살리면서 부드럽게 정리해요', 'kang']); }
  if (impression === 'soft') { sc += 1; why.push(['눈·코·입(이목구비)이 부드러운 편', '', '얇은 테는 눈에 잘 안 띄어요. 두꺼운 플라스틱 테(뿔테)가 눈매를 또렷하게 잡아 줘요', 'abang']); }
  if (m.midRatio != null && m.midRatio > t.midLong) { sc += 0.5; why.push(['눈~코 밑 사이 얼굴 가운데(중안부)가 긴 편', '', '두께 있는 테가 눈~코 사이 빈 곳을 채워요', 'kang']); }
  if (type === 'square') { sc -= 0.5; why.push(['각진 얼굴', '', '얇은 테가 각진 인상을 부드럽게 해요', 'kang']); }
  out.material = sc <= -1 ? {name: '얇은 금속 테(메탈) — 금테 · 실버테', key: 'metal'}
    : sc >= 1 ? {name: '두께 있는 플라스틱 테(뿔테)', key: 'horn'}
    : {name: '얇은 플라스틱 테(뿔테) 또는 콤비테 (위는 플라스틱, 아래는 금속)', key: 'mid'};
  if (out.material.key !== 'metal' && impression === 'strong') out.material.tip = '뿔테를 원하면 호박색·투명 같은 옅은 색을 고르세요. 그러면 인상이 강해지지 않아요 (멋lab · 아방강)';
  if (out.material.key === 'metal' && sc > -2 && impression !== 'strong') out.material.tip = '뿔테를 원하면 투명하거나 밝은 색을 고르세요. 답답해 보이지 않아요 (아방강)';
  out.materialWhy = why;
  // 테 구조 6가지 평가: 2 추천 · 1 가능 · 0 비추
  const wide = m.browMm != null && m.browMm > t.browWide - 2, narrow = m.browMm != null && m.browMm < t.browNarrow;
  const B = (k, gde, why, src) => ({k, ...BUILDS[k], gde, why, src});
  out.builds = [
    B('horn', sc >= 0.5 ? 2 : sc <= -1 ? 0 : 1, sc >= 0.5 ? '눈에 잘 띄는 뿔테가 눈매를 또렷하게 하고 빈 곳을 채워요' : sc <= -1 ? '두께 때문에 인상이 답답해 보여요' : '얇은 두께로 고르면 무난해요', sc >= 0.5 ? 'sak' : 'abang'),
    B('metal', sc <= -0.5 ? 2 : sc >= 1 ? 0 : 1, sc <= -0.5 ? '얇은 선이 진한 눈·코·입을 살리면서 부드럽게 정리해요' : sc >= 1 ? '눈에 잘 안 띄어서 허전해 보여요' : '깔끔하고 가벼운 인상을 원할 때 고르세요', sc <= -0.5 ? 'sak' : 'kang'),
    B('browline', type === 'invtri' ? 0 : (wide || impression === 'soft') ? 2 : narrow ? 0 : 1,
      type === 'invtri' ? '윗부분이 두꺼워서 넓은 윗얼굴이 더 눈에 띄어요' : (wide || impression === 'soft') ? '윗테가 눈썹 역할을 해서 눈~눈썹 사이 빈 곳을 채워요. 전문가처럼 믿음직한 인상이 돼요' : narrow ? '눈썹과 윗테가 붙어서 답답해 보여요' : '정장 같은 차려입은 옷과 함께 쓰면 똑똑하고 믿음직한 인상이 돼요', type === 'invtri' ? 'matrix' : 'lsw'),
    B('clear', impression === 'strong' ? 2 : 1, impression === 'strong' ? '뿔테를 원할 때 인상이 강해지지 않게 하는 방법이에요' : '부드럽고 편안한 인상을 원할 때 고르세요', impression === 'strong' ? 'mutlab' : 'matrix'),
    B('semi', impression === 'soft' ? 1 : 2, '아래가 비어서 가볍고, 위쪽 선이 단정해 보이게 해요. 정장 같은 차려입은 옷과 잘 맞아요', 'hsj'),
    B('rimless', impression === 'strong' ? 2 : impression === 'soft' ? 0 : 1, impression === 'strong' ? '테가 없어서 진한 눈·코·입을 그대로 살리고 인상이 가벼워져요' : impression === 'soft' ? '눈·코·입이 옅으면 얼굴이 더 밋밋해 보여요' : '꾸밈없고 자연스러운 인상을 원할 때 고르세요', 'matrix'),
  ].sort((p, q) => q.gde - p.gde);
  // ③ 렌즈 높이: 중안부 길이에 맞춤 (아방강 · 멋lab)
  const mr = m.midRatio;
  out.lens = mr == null ? null
    : mr > t.midLong ? {key: 'tall', name: '세로가 넉넉한 렌즈 (렌즈 세로 길이 약 40mm 이상)', why: '눈~코 밑 사이 얼굴 가운데(중안부)가 긴 편이에요. 세로 길이가 있는 렌즈가 비어 보이는 곳을 채워 균형을 맞춰요', v: mr}
    : mr < t.midShort && type === 'long' ? {key: 'normal', name: '세로 길이가 보통인 렌즈 (약 37~40mm)', why: '눈~코 밑 사이 얼굴 가운데(중안부)는 짧지만, 얼굴 전체는 긴 편이에요. 세로가 너무 짧은 렌즈는 얼굴 길이를 더 드러내요. 그래서 보통 세로 길이가 맞아요', v: mr}
    : mr < t.midShort ? {key: 'low', name: '세로가 짧은 렌즈 (렌즈 세로 길이 약 36mm 이하)', why: '눈~코 밑 사이 얼굴 가운데(중안부)가 짧은 편이에요. 세로가 긴 렌즈는 아래로 내려와서 얼굴이 눌려 보여요', v: mr}
    : {key: 'normal', name: '세로 길이가 보통인 렌즈 (약 37~40mm)', why: '눈~코 밑 길이(중안부)와 코 밑~턱 길이(하안부)가 거의 같아요 (보통 1:1). 그래서 보통 세로 길이가 가장 자연스러워요', v: mr};
  // ④ 사이즈: FPD = PD + 4~6mm (아방강), 테 바깥 폭 ≈ 광대 끝 (아방강)
  const pdUse = pd || m.pdMm;
  if (pdUse) {
    const err = pd ? 0 : pdUse * 0.5 / 11.7; // 홍채 지름 개인차(±0.5mm)만큼
    const f1 = Math.round(pdUse + 4), f2 = Math.round(pdUse + 6), b = t.bridge;
    out.size = {pd: pdUse, pdErr: err, measured: !!pd, fpd: [f1, f2], lens: [f1 - b, f2 - b], bridge: b,
      width: m.cheekMm ? Math.round(m.cheekMm) : null, widthErr: m.cheekMm ? m.cheekMm * 0.5 / 11.7 : null};
    // 전면 길이 = 광대폭 + 5~10mm (취향언니). 전면 길이 ≈ 렌즈×2 + 브릿지 + 엔드피스×2, FPD = 렌즈 + 브릿지
    if (m.cheekMm) {
      const c = Math.round(m.cheekMm), front = [c + 5, c + 10], fm = (f1 + f2) / 2, END = 11; // 엔드피스 한쪽 약 11mm (영상 예시 기준)
      let lens = Math.round((front[0] + front[1]) / 2 - fm - 2 * END), br = Math.round(fm - lens);
      if (br < 15) { br = 15; lens = Math.round(fm - br); } if (br > 22) { br = 22; lens = Math.round(fm - br); }
      out.size.front = front; out.size.spec = {lens, bridge: br, end: END};
    }
  }
  return out;
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

// 패널: 얼굴 결과 아래에 붙임. state = {impression, pd, shape, variant}
// photos: 얼굴형 측정에 쓴 사진들 (levelize 결과 + img). 가장 정면에 가까운 1장에 테를 얹어 보여줌
export function renderGlasses(el, m, type, typeName, photos = []) {
  if (!el) return;
  const st = el._st || (el._st = {impression: 'normal', pd: null, shape: null, variant: {}});
  const ph = photos.filter(p => p.img && p.P?.length > 477)
    .sort((a, b) => (a.warns?.length || 0) - (b.warns?.length || 0) || Math.abs(a.roll) - Math.abs(b.roll))[0];
  const r = recommendGlasses(m, type, st);
  const refs = [], ref = k => { if (!k || !G_VIDEOS[k]) return ''; let n = refs.indexOf(k); if (n < 0) { refs.push(k); n = refs.length - 1; } return `<sup class="ref">${n + 1}</sup>`; };
  const thick = r.material.key === 'horn' ? 4 : r.material.key === 'metal' ? 1.6 : 2.6;
  const card = ([k, rule, eff, src], i) => `<div class="gcard${i === 0 ? ' best' : ''}">${shapeSVG(k, {thick})}
    <b>${i === 0 ? '<i>1순위</i>' : ''}${SHAPES[k].name}${ref(src)}</b><small>${SHAPES[k].desc}</small><div class="ln"><i>이유</i>${esc(rule)}</div><div class="ln y"><i>효과</i>${esc(eff)}</div></div>`;
  const careRow = ([k, rule, eff, src]) => `<li><b>${SHAPES[k] ? SHAPES[k].name : esc(k)}${ref(src)}</b><div class="ln"><i>이유</i>${esc(rule)}</div><div class="ln y"><i>결과</i>${esc(eff)}</div></li>`;
  const diag = faceDiag(m), pr = r.principle;
  const diagBox = `<div class="gdiag"><div class="gdh"><span>얼굴 분석</span><b>${esc(typeName)} — ${esc(pr.title)}</b></div>
    ${diag.length ? `<table class="gdt"><tr><th>항목</th><th>고객님 <small>(보통 얼굴과 비교)</small></th><th>결과</th></tr>${diag.map(([a, v, j, hi]) => `<tr class="${hi ? 'hi' : ''}"><td>${a}</td><td>${v}</td><td><b>${j}</b></td></tr>`).join('')}</table>` : ''}
    <p class="gdr"><b>핵심 규칙</b>${esc(pr.rule)}</p>
    <p class="gdb">판단 근거 · 얼굴에서 직접 잰 값 ${diag.length}개 항목 · 안경 전문가 영상 ${VIDEO_N}편 (조회수 합계 약 ${Math.round(VIEWS_SUM)}만 회) · 매장 정리표로 한 번 더 확인${ref('abang')}${ref('mutlab')}</p></div>`;
  const sz = r.size;
  const bestKeys = r.best.map(x => x[0]), bads = badList(r, type);
  const tryKeys = [...bestKeys, ...r.ok, ...bads.map(b => 'bad:' + b.id)];
  if (!tryKeys.includes(st.shape)) st.shape = tryKeys[0];
  const bad = st.shape.startsWith('bad:') ? bads.find(b => 'bad:' + b.id === st.shape) : null;
  const shapeK = bad ? bad.shape : st.shape;
  const tab = (k, i) => `<button type="button" data-shape="${k}" class="${k === st.shape ? 'on' : ''}">${i === 0 ? '<i>1순위</i>' : ''}${SHAPES[k].name}</button>`;
  const badTab = b => `<button type="button" data-shape="bad:${b.id}" class="bad${'bad:' + b.id === st.shape ? ' on' : ''}">✕ ${esc(b.name)}</button>`;
  const tryOn = ph && sz ? `<div class="gsec gtry"><h4><span>00</span>내 얼굴에 써보기</h4>
    <div class="gtrybox">${bad ? `<div class="gcmpwrap"><div class="gcmp">
        <figure class="good"><figcaption>✓ 추천 · ${SHAPES[bestKeys[0]].name}</figcaption><canvas data-k="tryGood" role="img" aria-label="추천 안경을 쓴 모습"></canvas></figure>
        <figure class="ng"><figcaption>✕ ${esc(bad.name)}</figcaption><canvas data-k="try" role="img" aria-label="쓰면 안 되는 안경을 쓴 모습"></canvas></figure></div>
        <div class="gbadwhy"><b>왜 안 되나요${ref(bad.src)}</b><div class="ln"><i>이유</i>${esc(bad.rule)}</div><div class="ln y"><i>결과</i>${esc(bad.eff)}</div><p class="gbadq">차이가 작아 보여도 인상은 달라져요. “귀여운 인상과 어벙한 인상은 1~2mm 차이로 결정됩니다” — 16년차 안경사 취향언니${ref('chui')}</p></div></div>`
      : `<canvas data-k="try" role="img" aria-label="찍은 사진 위에 안경을 실제 크기로 얹은 모습"></canvas>`}
    <div class="gtryside">
      <button type="button" class="gtoggle${st.off ? ' on' : ''}" data-k="goff">${st.off ? '안경 다시 쓰기' : '안경 벗기'}</button>
      <h5>적극 추천</h5><div class="gtabs">${bestKeys.map(tab).join('')}</div>
      ${r.ok.length ? `<h5>추천</h5><div class="gtabs">${r.ok.map(k => tab(k, -1)).join('')}</div>` : ''}
      <h5 class="ngh">쓰면 안 되는 안경 <small>누르면 추천 안경과 나란히 비교해요</small></h5><div class="gtabs">${bads.map(badTab).join('')}</div>
      <div class="gvar" data-k="gvar"></div>
      <p class="gnote" data-k="gsrc"></p>
      <div class="gup"><label class="gupbtn">${esc(SHAPES[shapeK].name)} 사진 추가<input type="file" accept="image/*" multiple data-k="gfile" hidden></label><button type="button" data-k="gdel" hidden>이 사진 지우기</button></div>
      <p class="gnote gfit" data-k="gfit"></p>
      <p class="gnote">찍은 사진(${esc(ph.name || '사진')}) 위에, 고객님 얼굴에서 직접 잰 크기에 맞춰 안경을 얹었어요. 흰 점선은 광대 끝이에요. 테 바깥선이 점선보다 2~5mm 바깥에 있으면 맞는 크기예요.</p>
    </div></div></div>` : '';
  el.innerHTML = `
  <div class="ghead"><div><div class="tag">안경</div><h3>안경 추천</h3><p class="sum">${esc(typeName)} 얼굴에 맞춘 추천 · 얼굴에서 직접 잰 값으로 안경 크기까지</p></div>
    <div class="gctl">
      <label>눈·코·입 인상 (이목구비)
        <select data-k="impression"><option value="strong">진한 편</option><option value="normal">보통</option><option value="soft">부드러운 편</option></select></label>
      <label>두 눈동자 사이 거리(PD) · 직접 잰 값 (선택)<span class="unit"><input data-k="pd" type="number" step="0.5" placeholder="${m.pdMm ? m.pdMm.toFixed(1) : '예: 64'}"></span></label>
    </div></div>
  ${diagBox}
  ${tryOn}
  <div class="gsec"><h4><span>01</span>테 모양</h4>
    <h5>적극 추천</h5><div class="gcards">${r.best.map(card).join('')}</div>
    ${r.ok.length ? `<h5>추천 <small class="hint">디자인과 두께를 맞추면 잘 어울려요</small></h5><div class="gchips">${r.ok.map(k => `<span>${shapeSVG(k, {thick})}${SHAPES[k].name}</span>`).join('')}</div>` : ''}
    <div class="gavoid"><h5>주의</h5><ul>${r.care.map(careRow).join('')}${r.extra.map(careRow).join('')}</ul></div>
    <p class="gnote">${esc(r.note)}</p></div>
  <div class="gsec"><h4><span>02</span>테 두께 · 종류</h4>
    <p class="gpick">${esc(r.material.name)}</p>
    <ul class="gwhy">${r.materialWhy.map(([a, v, w, k]) => `<li><b>${esc(a)}${v ? ` <em>${v}</em>` : ''}${ref(k)}</b><div class="ln y"><i>이유</i>${esc(w)}</div></li>`).join('')}</ul>
    ${r.material.tip ? `<p class="gnote">${esc(r.material.tip)}</p>` : ''}
    <table class="gbuild"><tr><th>테 종류</th><th>인상</th><th>결과</th><th>이유</th></tr>
    ${r.builds.map(b => `<tr class="g${b.gde}"><td><b>${b.name}</b></td><td>${esc(b.mood)}</td><td><span class="gb">${['안 맞음', '괜찮음', '추천'][b.gde]}</span></td><td>${esc(b.why)}${ref(b.src)}</td></tr>`).join('')}</table></div>
  ${r.lens ? `<div class="gsec"><h4><span>03</span>렌즈 세로 길이</h4><p class="gpick">${esc(r.lens.name)}${ref('abang')}</p>
    <ul class="gwhy"><li><b>눈~코 밑 길이 ÷ 코 밑~턱 길이 (중안부÷하안부) <em>${r.lens.v.toFixed(2)}</em>${ref('mutlab')}</b><div class="ln y"><i>이유</i>${esc(r.lens.why)}</div></li></ul></div>` : ''}
  ${sz ? `<div class="gsec"><h4><span>04</span>안경 크기 (사이즈) <small class="hint">고객님 얼굴에서 직접 잰 값으로 계산</small></h4>
    <table class="gsize"><tr><th>두 눈동자 사이 거리(PD)</th><th>안경 렌즈 두 개의 가운데끼리 거리(FPD)</th><th>양쪽 광대뼈 끝 사이 너비(광대폭)</th><th>안경 앞면 전체 가로 길이(전면 길이) 목표</th><th>알맞은 안경다리 안쪽 숫자 (렌즈 가로□브릿지)</th></tr>
    <tr><td>${sz.pd.toFixed(1)}mm${sz.measured ? ' <small>직접 잰 값</small>' : ` <small>±${sz.pdErr.toFixed(1)}</small>`}</td><td><b>${sz.fpd[0]}~${sz.fpd[1]}mm</b></td><td>${sz.width ? `${sz.width}mm <small>±${sz.widthErr.toFixed(0)}</small>` : '—'}</td><td>${sz.front ? `<b>${sz.front[0]}~${sz.front[1]}mm</b>` : '—'}</td><td>${sz.spec ? `<b>${sz.spec.lens}□${sz.spec.bridge}</b> <small>안팎</small>` : `<b>${sz.lens[0]}~${sz.lens[1]}</b>□${sz.bridge}`}</td></tr></table>
    <ul class="gwhy">
      <li><b>1순위 · 렌즈 가운데끼리 거리 = 눈동자 사이 거리 + 4~6mm${ref('lsw2')}${ref('abang')}</b><div class="ln"><i>이유</i>안경 크기는 얼굴 크기가 아니라 두 눈동자 사이 거리로 정해요. 눈동자가 렌즈 가운데보다 2~3mm 코 쪽에 있을 때 가장 자연스러워요${ref('chui')}</div><div class="ln y"><i>효과</i>너무 큰 테는 눈 주변 빈 곳이 많아져 어벙해 보여요. 너무 작은 테는 눈이 바깥으로 쏠려 보여요</div></li>
      <li><b>2순위 · 안경 앞면 가로 길이 = 광대뼈 끝 사이 너비 + 5~10mm${ref('chui')}</b><div class="ln"><i>방법</i>안경다리 안쪽에 적힌 숫자(렌즈 가로□코 위에 걸치는 부분 길이)로 계산해요. 앞면 가로 길이 ≈ 렌즈×2 + 코 위에 걸치는 부분(브릿지) + 렌즈 바깥쪽 테 끝(엔드피스)×2 (예: 46□23, 엔드피스 11 → 137mm)${sz.spec ? `. 고객님은 <b>${sz.spec.lens}□${sz.spec.bridge}</b> 안팎이면 두 기준에 모두 맞아요` : ''}</div><div class="ln y"><i>효과</i>광대보다 살짝 커야 얼굴이 작아 보여요. 너무 크면 안경이 떠 보여요. 너무 작으면 얼굴이 커 보이고 볼살이 눌려요${ref('abang')}</div></li>
      <li><b>코 위에 걸치는 부분(브릿지)은 코에 맞춰요${ref('abang')}</b><div class="ln y"><i>이유</i>콧대가 낮은데 이 부분이 넓으면 안경이 뜨고 흘러내려요. 코가 크고 두 눈썹 사이(미간)가 좁은데 이 부분이 짧으면 코가 더 도드라져 보여요</div></li>
    </ul>
    <p class="gnote">${sz.measured ? '눈동자 사이 거리는 직접 잰 값을 썼어요.' : `눈동자 사이 거리와 얼굴 폭은 사진으로 잰 값이에요. 눈동자 둘레의 색깔 있는 부분(홍채)은 지름이 누구나 약 11.7mm라서, 이것을 자처럼 써서 쟀어요${ref('iris')}. 안경원에서 PD 자로 직접 잰 값을 위 칸에 넣으면 오차 없이 계산돼요.`}</p></div>` : ''}
  <details class="refs"><summary>매장에 갖춰둘 테 12종 (운영자용)</summary>
    <p class="gnote">같은 모양도 두께·소재에 따라 인상이 크게 달라져요. 고객에게 직접 씌워 비교하는 게 가장 효과적이에요${ref('matrix')}. 각 모양 버튼에서 ‘사진 추가’로 실제 테 사진을 넣어 두면 위 ‘내 얼굴에 써보기’에 그대로 나와요.</p>
    <ol class="gstock">${STOCK.map(([k, mat]) => `<li>${shapeSVG(k, {thick: /메탈|금속|하금/.test(mat) ? 1.6 : /두꺼운/.test(mat) ? 4 : 2.6})}<b>${SHAPES[k].name}</b> ${esc(mat)}</li>`).join('')}</ol></details>
  <details class="refs"><summary>참고 자료</summary><ol class="srcs">${refs.map(k => { const v = G_VIDEOS[k], u = vUrl(k);
    return `<li>${u ? `<a href="${u}" target="_blank" rel="noopener">${esc(v.ch + ' · ' + v.title)}</a>` : esc(v.ch + ' · ' + v.title)}${v.views ? ` <small class="hint">조회수 ${v.views} · 좋아요 ${v.likes}</small>` : ''}</li>`; }).join('')}</ol></details>`;
  el.querySelector('[data-k=impression]').value = st.impression;
  if (st.pd) el.querySelector('[data-k=pd]').value = st.pd;
  const again = () => renderGlasses(el, m, type, typeName, photos);
  el.querySelector('[data-k=impression]').onchange = e => { st.impression = e.target.value; again(); };
  el.querySelector('[data-k=pd]').onchange = e => { const v = +e.target.value; st.pd = v >= 45 && v <= 80 ? v : null; again(); };
  const cv = el.querySelector('[data-k=try]');
  if (cv) {
    const k = shapeK, sk = st.shape, bo = bad ? bad.opts : {}, src = el.querySelector('[data-k=gsrc]'), del = el.querySelector('[data-k=gdel]'), vb = el.querySelector('[data-k=gvar]');
    el.querySelectorAll('[data-shape]').forEach(b => b.onclick = () => { st.shape = b.dataset.shape; again(); });
    const fitEl = el.querySelector('[data-k=gfit]'), showFit = () => { const f = cv._fit;
      if (bad && f) { const d = f.target ? Math.round(f.front - (r.size.front[0] + r.size.front[1]) / 2) : 0; fitEl.innerHTML = `오른쪽 안경 · 렌즈 가운데끼리 거리 <b>${f.fpd.toFixed(0)}mm</b> (알맞은 값 ${r.size.fpd[0]}~${r.size.fpd[1]})${f.target ? ` · 앞면 가로 길이 <b>약 ${Math.round(f.front)}mm</b> (알맞은 값 ${r.size.front[0]}~${r.size.front[1]}${Math.abs(d) > 2 ? `, ${Math.abs(d)}mm ${d > 0 ? '큼' : '작음'}` : ''})` : ''}`; return; }
      fitEl.innerHTML = f ? `고객님에게 맞춤 · 렌즈 가운데끼리 거리 <b>${f.fpd.toFixed(0)}mm</b> (눈동자 사이 거리 + 5)${f.target ? ` · 앞면 가로 길이 <b>약 ${Math.round(f.front)}mm</b> (목표 ${r.size.front[0]}~${r.size.front[1]})${f.front < r.size.front[0] - 1 ? ' · 이 모양은 코 위에 걸치는 부분(브릿지) 길이를 지키느라 목표보다 살짝 작아요. 실제로 고를 때는 렌즈가 한 치수 큰 모델을 추천해요' : f.front > r.size.front[1] + 1 ? ' · 목표보다 살짝 커요. 렌즈가 한 치수 작은 모델을 추천해요' : ' ✓'}` : ''}` : ''; };
    el.querySelector('[data-k=goff]').onclick = () => { st.off = !st.off; again(); };
    el.querySelector('[data-k=gfile]').onchange = async e => { let last; for (const f of e.target.files) last = await saveGlassesImage(k, f); if (last) st.variant[k] = last; again(); };
    drawTryOn(cv, ph, r, k, st.off ? 'off' : null, bo);
    const cvG = el.querySelector('[data-k=tryGood]');
    if (cvG) { drawTryOn(cvG, ph, r, bestKeys[0], st.off ? 'off' : null); if (!st.off) listGlasses(bestKeys[0]).then(async it => { const im = it.length && await glassesImage(it.includes(st.variant[bestKeys[0]]) ? st.variant[bestKeys[0]] : it[0]); if (im && cvG.isConnected) drawTryOn(cvG, ph, r, bestKeys[0], im.cv); }); }
    if (st.off) { src.textContent = '안경을 벗은 모습이에요. 버튼을 다시 누르면 고른 안경을 씌워요.'; }
    else listGlasses(k).then(async items => {
      if (!cv.isConnected || st.shape !== sk) return;
      if (!items.length) { src.textContent = `아직 ${SHAPES[k].name} 사진이 없어 그림으로 보여줘요. ‘사진 추가’로 정면 제품 사진(배경 없는 PNG 또는 흰 배경)을 넣으면 실제 안경으로 바뀌어요.`; return; }
      const cur = items.includes(st.variant[k]) ? st.variant[k] : items[0];
      vb.innerHTML = items.length > 1 ? items.map((key, i) => `<button type="button" data-var="${esc(key)}" class="${key === cur ? 'on' : ''}">사진 ${i + 1}</button>`).join('') : '';
      vb.querySelectorAll('[data-var]').forEach(b => b.onclick = () => { st.variant[k] = b.dataset.var; again(); });
      const im = await glassesImage(cur);
      if (!cv.isConnected || st.shape !== sk) return;
      if (im) { drawTryOn(cv, ph, r, k, im.cv, bo); showFit(); }
      src.textContent = !im ? '이 사진에서 안경을 찾지 못했어요. 다른 사진을 넣어 주세요.' : im.src === 'mine' ? '넣어 둔 실제 안경 사진이에요.' : '기본 안경 사진이에요.';
      del.hidden = !String(cur).includes('#') && !(im?.src === 'mine');
      del.onclick = async () => { await removeGlassesImage(cur); delete st.variant[k]; again(); };
    });
  }
  el.hidden = false;
  return r;
}
