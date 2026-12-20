// 상담 흐름 공통: 모든 화면 위에 같은 단계 바 + 지금 고객 이름 공유
// 쓰는 곳: studio.html(처음 화면) · face-capture · body · looks · pdf-sample
import {tx} from './face-store.js';

export const STEPS = [
  {k: 'face', n: '매장 촬영', s: '촬영', href: 'face-capture.html'},
  {k: 'test', n: '사진으로 측정', s: '사진', href: 'face-test.html'},
];
const NAME_KEY = 'flow.name';
export const getName = () => (localStorage.getItem(NAME_KEY) || '').trim();
export const setName = v => { localStorage.setItem(NAME_KEY, (v || '').trim()); window.dispatchEvent(new Event('flow-name')); };
const visitKey = (k, n) => `flow.visit.${k}.${n}`;
export const markVisit = (k, n = getName()) => { if (n) localStorage.setItem(visitKey(k, n), new Date().toISOString()); };

// 저장된 고객 모으기: 이름별로 얼굴·체형 최신 기록
export async function customers() {
  const [ss, bs] = await Promise.all([
    tx('sessions', 'readonly', s => s.getAll()).catch(() => []),
    tx('body', 'readonly', s => s.getAll()).catch(() => []),
  ]);
  const map = new Map();
  const at = n => { const k = n.trim(); if (!map.has(k)) map.set(k, {name: k, face: null, body: null, date: ''}); return map.get(k); };
  for (const r of ss || []) { const c = at(r.name); if (!c.face || r.date > c.face.date) c.face = r; }
  for (const r of bs || []) { const c = at(r.name); if (!c.body || r.date > c.body.date) c.body = r; }
  for (const c of map.values()) {
    c.date = [c.face?.date, c.body?.date].filter(Boolean).sort().pop() || '';
    c.done = {face: !!c.face, body: !!c.body, looks: !!localStorage.getItem(visitKey('looks', c.name)), report: !!localStorage.getItem(visitKey('report', c.name))};
  }
  return [...map.values()].sort((a, b) => b.date.localeCompare(a.date));
}
export async function customer(name = getName()) { return name ? (await customers()).find(c => c.name === name) || {name, face: null, body: null, done: {}} : null; }

// 단계로 가는 주소 (저장된 기록이 있으면 바로 열기)
export function stepHref(k, c) {
  const st = STEPS.find(s => s.k === k);
  if (k === 'face' && c?.face) return `${st.href}?open=${c.face.id}`;
  if (k === 'body' && c?.body) return `${st.href}?open=${c.body.id}`;
  return st.href;
}

const esc = s => String(s).replace(/[&<>"]/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch]));
const CSS = `
#flowbar{position:sticky;top:0;z-index:50;background:rgba(255,255,255,.94);-webkit-backdrop-filter:saturate(1.4) blur(10px);backdrop-filter:saturate(1.4) blur(10px);color:#262626;font:13px/1.4 "Pretendard Variable",Pretendard,-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;letter-spacing:-.006em;word-break:keep-all}
#flowbar .fb{max-width:1120px;margin:0 auto;padding:14px 28px 0;display:grid;grid-template-columns:auto 1fr auto;align-items:center;column-gap:28px}
#flowbar a{color:inherit;text-decoration:none}
#flowbar .home{font-weight:600;font-size:15px;letter-spacing:-.02em;color:#000;white-space:nowrap}
#flowbar .who{display:flex;align-items:baseline;gap:6px;white-space:nowrap;color:#6f6f6c;font-size:13px}
#flowbar .who input{width:120px;font:inherit;font-size:15px;font-weight:600;color:#000;background:transparent;border:0;border-bottom:1px solid #d4d4d0;border-radius:0;padding:2px 0;outline:none}
#flowbar .who input:focus{border-bottom-color:#000}
#flowbar .next{grid-row:1;grid-column:3;justify-self:end;padding:8px 18px;border-radius:999px;background:#000;color:#fff;font-weight:600;font-size:13px;white-space:nowrap}
#flowbar .next:hover{background:#333}
/* 줄자: 4칸 눈금 위에 단계 이름, 지금 단계는 굵은 선 */
#flowbar ol{grid-column:1/-1;display:grid;grid-template-columns:repeat(4,1fr);margin:14px 0 0;padding:0;list-style:none;position:relative;
  background:linear-gradient(#d4d4d0,#d4d4d0) bottom/100% 1px no-repeat,
    repeating-linear-gradient(90deg,#d4d4d0 0 1px,transparent 1px 10px) bottom left/100% 5px no-repeat,
    repeating-linear-gradient(90deg,#b5b5b0 0 1px,transparent 1px 50px) bottom left/100% 9px no-repeat}
#flowbar li a{display:flex;align-items:baseline;gap:8px;padding:0 0 14px;color:#8a8a86;white-space:nowrap;position:relative}
#flowbar li a:hover{color:#000}
#flowbar li i{font-style:normal;font-size:12px;font-variant-numeric:tabular-nums;color:inherit;min-width:12px}
#flowbar li.done a{color:#262626}
#flowbar li.done i{color:#2d6a48}
#flowbar li.on a{color:#000;font-weight:600}
#flowbar li.on a::after{content:"";position:absolute;left:0;right:12px;bottom:0;height:3px;background:#000}
#flowbar .long{display:inline} #flowbar .short{display:none}
@media (max-width:820px){#flowbar .fb{padding:12px 18px 0;column-gap:14px}#flowbar .long{display:none}#flowbar .short{display:inline}#flowbar .who input{width:84px}}
@media (max-width:480px){#flowbar .who small{display:none}}
@media print{#flowbar{display:none!important}}
`;

// 단계 바 붙이기. here: 지금 단계 키 (studio면 null)
export async function mountBar(here) {
  if (!document.getElementById('flowbar-css')) document.head.insertAdjacentHTML('beforeend', `<style id="flowbar-css">${CSS}</style>`);
  const bar = document.createElement('div'); bar.id = 'flowbar';
  document.body.prepend(bar);
  if (here) markVisit(here);
  const draw = async () => {
    const name = getName(), c = await customer(name);
    const i = STEPS.findIndex(s => s.k === here), nx = STEPS[i + 1];
    bar.innerHTML = `<div class="fb">
      <a class="home" href="../studio.html" title="처음 화면">스타일 상담</a>
      <label class="who"><small>고객</small><input id="fbName" value="${esc(name)}" placeholder="이름 입력" autocomplete="off"><small>님</small></label>
      <ol>${STEPS.map((s, j) => `<li class="${s.k === here ? 'on' : ''} ${c?.done?.[s.k] ? 'done' : ''}"><a href="${stepHref(s.k, c)}"><i>${c?.done?.[s.k] && s.k !== here ? '✓' : j + 1}</i><span class="long">${s.n}</span><span class="short">${s.s}</span></a></li>`).join('')}</ol>
      ${here ? (nx ? `<a class="next" href="${stepHref(nx.k, c)}">다음 단계: ${nx.s}</a>` : `<a class="next" href="../studio.html">상담 마치기</a>`) : ''}
    </div>`;
    const inp = bar.querySelector('#fbName');
    inp.addEventListener('change', () => { setName(inp.value); syncPage(true); });
  };
  await draw();
  window.addEventListener('flow-name', () => { if (document.activeElement?.id !== 'fbName') draw(); });
  window.addEventListener('flow-saved', draw);
  return {redraw: draw};
}

// 페이지 안 이름 칸(#cname, #name)과 공유 이름을 맞춤
function pageNameInput() { return document.getElementById('cname') || (document.querySelector('#name.flow-name, input#name')); }
function syncPage(force = false) {
  const el = pageNameInput(); if (!el) return;
  const n = getName();
  if (n && (force || !el.value.trim())) el.value = n;
}
export function bindPageName() {
  const el = pageNameInput(); if (!el) return;
  syncPage();
  el.addEventListener('input', () => { setName(el.value); const b = document.getElementById('fbName'); if (b && document.activeElement !== b) b.value = el.value.trim(); });
  // 저장 기록 열기로 이름이 바뀌면 따라감
  let last = el.value;
  setInterval(() => { if (el.value !== last) { last = el.value; if (el.value.trim()) setName(el.value); } }, 700);
}

// ?open=<id> 이면 저장 목록의 ‘보기/열기’ 버튼을 대신 눌러 바로 불러오기
export function autoOpen() {
  const id = new URLSearchParams(location.search).get('open'); if (!id) return;
  const t0 = Date.now();
  const tick = () => {
    const b = document.querySelector(`[data-open="${window.CSS.escape(id)}"]`);
    if (b) { b.click(); return; }
    if (Date.now() - t0 < 8000) setTimeout(tick, 150);
  };
  tick();
}

// 저장 버튼을 누르면 단계 바 ✓ 갱신
export function watchSave(ids = ['save']) {
  for (const id of ids) document.getElementById(id)?.addEventListener('click', () => setTimeout(() => window.dispatchEvent(new Event('flow-saved')), 800));
}

export async function initPage(here) {
  await mountBar(here);
  bindPageName(); autoOpen(); watchSave();
}
