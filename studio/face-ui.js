// 얼굴형 결과 화면 공통 UI: 사진 카드(헤어라인 끌기) + 종합 결과
import {measure, classify, average, drawAnalysis, TYPES, eggHalfW, EGG} from './face-core.js';
import {renderGlasses, recommendGlasses, SHAPES} from './glasses.js';
import {getName} from './flow.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const pct = v => `${v > 0 ? '+' : ''}${(v * 100).toFixed(1)}%`;
const cls = v => v > 0.005 ? 'pos' : v < -0.005 ? 'neg' : '';

// ph: levelize() 결과 + {img, name}. onChange: 헤어라인을 옮겼을 때
export function photoCard(container, ph, getTh, onChange) {
  const card = document.createElement('article'); card.className = 'pcard';
  const cv = document.createElement('canvas');
  const k = Math.min(1, 900 / ph.img.naturalWidth);
  cv.width = Math.round(ph.img.naturalWidth * k); cv.height = Math.round(ph.img.naturalHeight * k);
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `${ph.name} 위에 달걀형 안내 선과 잰 선`);
  const body = document.createElement('div'); body.className = 'pbody';
  card.append(cv, body); container.append(card);

  const render = () => {
    ph.m = drawAnalysis(cv.getContext('2d'), ph, k);
    ph.c = classify(ph.m, getTh());
    const m = ph.m;
    body.innerHTML = `
      <div class="ptitle"><b>${ph.c.label}${ph.c.second ? ` · <span class="sec">${ph.c.second}</span>` : ''}</b><span>${esc(ph.name)}</span></div>
      <table>
        <tr><td>길이 (턱 끝 위치)</td><td class="${cls(m.lenDev)}">${pct(m.lenDev)}</td></tr>
        <tr><td>이마 쪽 폭</td><td class="${cls(m.upperDev)}">${pct(m.upperDev)}</td></tr>
        <tr><td>양쪽 광대뼈 끝 사이 너비 (가로선 위치)</td><td class="${cls(m.cheekDev)}">${pct(m.cheekDev)}</td></tr>
        <tr><td>턱 쪽 폭</td><td class="${cls(m.jawDev)}">${pct(m.jawDev)}</td></tr>
        <tr><td>턱이 각진 정도 (턱 쪽 6줄의 평균)</td><td class="${cls(m.jawShape)}">${pct(m.jawShape)}p</td></tr>
        <tr><td>좌우 차이 (턱 쪽)</td><td>${Math.abs(m.asym) < .005 ? '거의 같음' : `${m.asym > 0 ? '사진 오른쪽' : '사진 왼쪽'} ${(Math.abs(m.asym) * 200).toFixed(1)}% 넓음`}</td></tr>
      </table>
      <ul class="warns">${ph.warns.map(w => `<li>${w}</li>`).join('')}</ul>
      <div class="legend"><span><i style="background:#ff8a5c"></i>달걀 선보다 나옴</span><span><i style="background:#6fb0ff"></i>들어감</span><span><i style="background:#9be3a8"></i>거의 같음</span><span><i style="background:#ffd27a"></i>머리카락이 시작되는 선(헤어라인, 끌어서 옮길 수 있어요) · 실제 얼굴 테두리</span></div>
      ${ph.H !== ph.autoH ? `<div class="hint">헤어라인을 직접 옮겼어요. <a href="#" data-reset>처음 자동 위치로 되돌리기</a></div>` : ''}`;
    const r = body.querySelector('[data-reset]');
    if (r) r.onclick = e => { e.preventDefault(); ph.H = ph.autoH; render(); onChange(); };
  };

  // 헤어라인 끌기 (사진 좌표 → 수평 좌표)
  let drag = false;
  const toLevelY = e => {
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) * cv.width / r.width / k, y = (e.clientY - r.top) * cv.height / r.height / k;
    const dx = x - ph.cx, dy = y - ph.cy, c = Math.cos(-ph.roll), s = Math.sin(-ph.roll);
    return ph.cy + dx * s + dy * c;
  };
  const setH = e => { const m = measure(ph); ph.H = Math.min(toLevelY(e), m.eye - 10); render(); onChange(); };
  cv.addEventListener('pointerdown', e => { const y = toLevelY(e); if (y < measure(ph).eye) { drag = true; cv.setPointerCapture(e.pointerId); setH(e); } });
  cv.addEventListener('pointermove', e => { if (drag) setH(e); });
  cv.addEventListener('pointerup', () => drag = false);

  render();
  return {render, card};
}

// 종합 결과: els = {box, tag, type, second, hair, agree, bars}
// extra(선택): {m, spread, n} — 실시간 여러 프레임의 중간값. 있으면 사진 평균 대신 이걸로 판정
export function renderSummary(els, photos, t, extra = null) {
  if (!photos.length && !extra) { els.box.classList.remove('show'); if (els.glasses) els.glasses.hidden = true; return null; }
  const m = extra ? extra.m : average(photos.map(p => p.m)), c = classify(m, t);
  els.box.classList.add('show');
  els.tag.textContent = extra ? `화면 ${extra.n}장의 가운데 값(중간값) 결과` : photos.length > 1 ? `사진 ${photos.length}장 평균 결과` : '결과';
  els.type.textContent = c.label;
  els.second.textContent = c.second;
  els.hair.textContent = ' ' + hairText(c);
  const msgs = [];
  let ok = true;
  if (extra) {
    const s = Math.max(extra.spread.jawShape, extra.spread.lenDev);
    ok = s <= 0.015;
    msgs.push(`잴 때마다 달라진 정도 ±${(s * 100).toFixed(1)}%p ${ok ? '(고르게 나왔어요)' : '(큰 편이에요 — 다시 찍는 걸 추천해요)'}`);
  }
  if (photos.length > 1) {
    const kinds = [...new Set(photos.map(p => p.c.label))];
    if (kinds.length > 1) { ok = ok && !!extra; msgs.push(`사진별로는 ${photos.map(p => p.c.label).join(' / ')}${extra ? ' — 최종 결과는 여러 화면의 가운데 값(중간값)으로 정했어요.' : ' — 두 얼굴형 사이에 걸친 얼굴이에요. 운영자가 확인해 주세요.'}`); }
    else msgs.push(`사진 ${photos.length}장 모두 같은 결과예요.`);
  }
  els.agree.hidden = !msgs.length;
  els.agree.className = 'agree ' + (ok ? 'ok' : 'warn');
  els.agree.textContent = msgs.join(' · ');
  const rows = [
    ['긴형', 'long', `길이 ${pct(m.lenDev)} · 나누는 기준 +${(t.len * 100).toFixed(1)}%`],
    ['사각형', 'square', `각진 정도 ${pct(m.jawShape)}p · 나누는 기준 +${(t.jaw * 100).toFixed(1)}%p`],
    ['역삼각형', 'invtri', `각진 정도 ${pct(m.jawShape)}p · 나누는 기준 −${((t.inv ?? t.jaw) * 100).toFixed(1)}%p`],
    ['둥근형', 'round', `길이 ${pct(m.lenDev)} · 광대 ${pct(m.cheekDev)}`],
  ];
  els.bars.innerHTML = `<small>막대가 세로선을 넘으면 그 특징이 있다고 봐요.</small>` + rows.map(([n, k, d]) => {
    const v = c.scores[k], w = Math.min(100, v / 2 * 100);
    return `<div class="bar"><div class="top"><b>${n}</b><span>${d}</span></div><div class="track"><i class="${v >= 1 ? 'hit' : ''}" style="width:${w}%"></i><span class="th" style="left:50%"></span></div></div>`;
  }).join('');
  if (els.chart) els.chart.innerHTML = outlineSVG(m);
  if (extra || photos.length) { const a = m.asym ?? 0; if (Math.abs(a) > .04) { els.agree.hidden = false; els.agree.className = 'agree warn'; els.agree.textContent += (els.agree.textContent ? ' · ' : '') + `턱 쪽 왼쪽과 오른쪽 폭이 ${(Math.abs(a) * 200).toFixed(0)}% 달라요. 고개가 살짝 돌아갔는지 확인해 주세요.`; } }
  if (els.glasses) renderGlasses(els.glasses, m, c.primary, TYPES[c.primary].name, photos);
  els.box._last = {m, c, photos};
  if (els.exp && !els.exp._bound) { els.exp._bound = true; els.exp.onclick = () => downloadResult(els); }
  if (els.mk && !els.mk._bound) { els.mk._bound = true; els.mk.onclick = () => makeReport(els); hasServer().then(ok => {
    els.mk.hidden = !ok;
    if (!ok && API && els.expMsg) els.expMsg.textContent = "PDF·PPT를 바로 만들려면 매장 노트북에서 '상담 시작'을 켜고, 크롬이 '로컬 네트워크 접근'을 물으면 허용해 주세요 (주소창 왼쪽 아이콘에서도 바꿀 수 있어요). 다른 기기에서는 결과 파일만 내려받아 노트북 고객 폴더에 넣으면 돼요.";
  }); }
  return {m, c, spread: extra?.spread ?? null};
}

const hairText = c => c.border
  ? (c.primary === 'egg' ? `달걀형이라 대부분 잘 어울려요. 그래도 ${TYPES[c.border].name} 쪽 팁을 같이 쓰면 더 안전해요. ${TYPES[c.border].hair}` : `${TYPES[c.border].hair} 다만 달걀형에 가까워서 크게 신경 쓰지 않아도 돼요.`)
  : TYPES[c.primary].hair;

// GIBUN 리포트(PDF)용 결과 파일. 고객 폴더에 넣으면 build.py 가 읽어서 얼굴형·안경 칸을 채워요
export function resultData(m, c, gState = {}) {
  const r = recommendGlasses(m, c.primary, gState), nm = k => SHAPES[k]?.name || k;
  const r3 = v => v == null ? null : Math.round(v * 1000) / 1000, mm = v => v == null ? null : Math.round(v * 10) / 10;
  return {
    format: 'gibun-face', version: 1, date: new Date().toISOString().slice(0, 10), name: getName() || (document.getElementById('cname')?.value || '').trim(),
    face: {type: TYPES[c.primary].name, label: c.label, note: c.second || '', border: c.border ? TYPES[c.border].name : null, hair: hairText(c)},
    measures: {length: r3(m.lenDev), cheek: r3(m.cheekDev), forehead: r3(m.upperDev), jaw: r3(m.jawShape), asym: r3(m.asym),
      midRatio: r3(m.midRatio), pdMm: mm(m.pdMm), cheekMm: mm(m.cheekMm), browMm: mm(m.browMm)},
    glasses: {best: r.best.map(x => nm(x[0])), ok: r.ok.map(nm), avoid: r.care.map(x => nm(x[0])),
      reason: r.best[0]?.[1] || '', rule: r.principle?.rule || '', material: r.material?.name || '', lens: r.lens?.name || '',
      size: r.size ? {pd: mm(r.size.pd), fpd: r.size.fpd, lens: r.size.lens, front: r.size.front || null} : null},
  };
}

// 이 컴퓨터에서 '상담 시작'으로 띄웠을 때만: 결과와 정면 사진을 고객 폴더에 저장하고 PDF까지 만들어요
let serverOk = null;
// gibun 사이트(인터넷)에서 열면 매장 노트북의 '상담 시작' 서버로 보내요
const API = ['localhost', '127.0.0.1'].includes(location.hostname) ? '' : 'http://localhost:8770';
const hasServer = async () => {
  if (serverOk != null) return serverOk;
  try { const r = await fetch(API + '/api/ping', {cache: 'no-store', signal: AbortSignal.timeout(2500)}); serverOk = r.ok && (await r.json()).gibun === true; } catch { serverOk = false; }
  return serverOk;
};
function bestPhoto(photos = []) {
  const ph = photos.filter(p => p.img).sort((a, b) => (a.warns?.length || 0) - (b.warns?.length || 0) || Math.abs(a.roll || 0) - Math.abs(b.roll || 0))[0];
  if (!ph) return null;
  const img = ph.img, cv = document.createElement('canvas');
  cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  cv.getContext('2d').drawImage(img, 0, 0);
  return cv.toDataURL('image/jpeg', 0.92);
}
async function makeReport(els) {
  const last = els.box._last, msg = els.expMsg;
  if (!last) return;
  const data = resultData(last.m, last.c, els.glasses?._st || {});
  if (!data.name) { msg.textContent = '맨 위에 고객 이름을 먼저 적어 주세요.'; return; }
  els.mk.disabled = true; msg.textContent = `${data.name} 님 PDF와 발표 PPT를 만드는 중이에요… (1분쯤 걸려요)`;
  try {
    const r = await fetch(API + '/api/report', {method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({result: data, photo: bestPhoto(last.photos)})});
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || '실패');
    msg.innerHTML = `완료. 고객/${esc(data.name)} 폴더에 저장했어요. 빈 칸 ${j.missing}개 · <a href="${esc(API + j.pdf)}" target="_blank">PDF 열기</a>`
      + (j.ppt ? ` · <a href="${esc(API + j.ppt)}">발표 PPT 받기</a>` : ` · 발표 PPT는 만들지 못했어요 (${esc(j.ppt_error || '이유 모름')})`);
  } catch (e) {
    msg.textContent = `만들지 못했어요: ${e.message}`;
  } finally { els.mk.disabled = false; }
}

function downloadResult(els) {
  const last = els.box._last;
  if (!last) return;
  const data = resultData(last.m, last.c, els.glasses?._st || {});
  const who = data.name || '고객';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'}));
  a.download = `얼굴분석_${who}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  if (els.expMsg) els.expMsg.textContent = `‘${a.download}’를 내려받았어요. 고객 폴더(고객/${who})에 넣고 PDF를 만들면 얼굴형과 안경 칸이 채워져요.`;
}

export function summaryHTML() {
  return `<section class="summary" id="summary" aria-live="polite">
    <div class="verdict">
      <div class="tag" id="vTag">결과</div>
      <h2 id="vType">—</h2>
      <div class="second" id="vSecond"></div>
      <div class="hair"><b>어울리는 헤어 방향</b><span id="vHair"></span></div>
      <div class="agree" id="vAgree" hidden></div>
      <div class="export"><button type="button" id="vMake" hidden>리포트 만들기 (PDF · PPT)</button><button type="button" id="vExport" class="sub">결과 파일만 내려받기</button><small id="vExpMsg">고객 이름을 적은 뒤 누르세요. 리포트의 얼굴형·안경 칸에 들어가요.</small></div>
      <figure class="outline"><div id="vChart"></div><figcaption><i class="me"></i>실제 얼굴 테두리 (16줄) <i class="egg"></i>영상의 달걀 선</figcaption></figure>
    </div>
    <div class="bars" id="bars"></div>
  </section>
  <section class="glasses" id="glassesBox" hidden aria-live="polite"></section>`;
}
export const summaryEls = () => ({box: document.getElementById('summary'), tag: document.getElementById('vTag'), type: document.getElementById('vType'),
  second: document.getElementById('vSecond'), hair: document.getElementById('vHair'), agree: document.getElementById('vAgree'), bars: document.getElementById('bars'), chart: document.getElementById('vChart'), glasses: document.getElementById('glassesBox'),
  exp: document.getElementById('vExport'), mk: document.getElementById('vMake'), expMsg: document.getElementById('vExpMsg')});

// 얼굴 윤곽 vs 달걀 선 (달걀 선 크기에 맞춘 그림)
export function outlineSVG(m) {
  const egg = [];
  for (let t = 0; t <= EGG.H; t += 5) egg.push([eggHalfW(t), t]);
  const eggPath = 'M' + [...egg.map(([x, y]) => `${(-x).toFixed(1)},${y}`), ...egg.reverse().map(([x, y]) => `${x.toFixed(1)},${y}`)].join(' L') + 'Z';
  const pr = (m.profile || []).filter(Boolean);
  const side = sgn => pr.map(r => `${(sgn * eggHalfW(r.t) * (1 + (sgn < 0 ? r.L : r.R))).toFixed(1)},${r.t}`).join(' ');
  const chinY = (EGG.H * (1 + m.lenDev)).toFixed(1);
  const rows = pr.map(r => `<line x1="-78" x2="78" y1="${r.t}" y2="${r.t}" class="g"/>`).join('');
  return `<svg viewBox="-84 -8 168 ${EGG.H + 24}" role="img" aria-label="실제 얼굴 테두리와 달걀 선 비교">
    ${rows}<line x1="0" x2="0" y1="-4" y2="${EGG.H + 10}" class="g"/><line x1="-78" x2="78" y1="${EGG.LINE}" y2="${EGG.LINE}" class="g2"/>
    <path d="${eggPath}" class="egg"/>
    <polyline points="${side(-1)}" class="me"/><polyline points="${side(1)}" class="me"/>
    <line x1="-14" x2="14" y1="${chinY}" y2="${chinY}" class="me"/>
  </svg>`;
}
