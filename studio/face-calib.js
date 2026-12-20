// 정답 자료(대표님 판단)로 판정 기준 맞추기. 사진은 저장하지 않고 숫자만 저장
import {classify, fitThresholds, loadTh, saveTh, DEFAULT_TH, TYPES} from './face-core.js';
import {tx, slimM} from './face-store.js';

export const TRUTH_OPTIONS = `<option value="">대표님이 직접 정한 답 고르기</option>` +
  Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('');

export async function addCalib({name, truth, m, source}) {
  return tx('calib', 'readwrite', s => s.add({name, truth, m: slimM(m), source, date: new Date().toISOString()}));
}
export const listCalib = () => tx('calib', 'readonly', s => s.getAll()).then(r => r || []);

const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const pct = v => `${v > 0 ? '+' : ''}${(v * 100).toFixed(1)}`;

// container 안에 정답 자료 표 + 기준 맞추기 버튼. onApply(th): 기준을 바꿨을 때
export function mountCalib(container, onApply) {
  container.classList.add('calib');
  const render = async () => {
    const rows = (await listCalib()).sort((a, b) => b.date.localeCompare(a.date)), th = loadTh();
    if (!rows.length) {
      container.innerHTML = `<p class="hint">아직 대표님이 직접 정한 답(정답 자료)이 없어요. 결과 화면에서 ‘대표님이 직접 정한 답’을 고르고 <b>정답 자료에 추가</b>를 누르면 여기에 쌓여요. 얼굴형마다 3명 이상, 모두 10~20명이면 나누는 기준을 꽤 믿을 수 있어요.</p>`;
      return;
    }
    const fit = fitThresholds(rows, th), hit = r => classify(r.m, th).primary === r.truth;
    const count = Object.keys(TYPES).map(k => `${TYPES[k].name} ${rows.filter(r => r.truth === k).length}`).join(' · ');
    const diff = (k, label, sign = '+') => th[k] === fit.th[k] ? '' : `<li>${label}: ${sign}${(th[k] * 100).toFixed(1)} → <b>${sign}${(fit.th[k] * 100).toFixed(1)}</b> <span class="hint">(${fit.notes[k]})</span></li>`;
    const changes = [diff('jaw', '사각형 나누는 기준 (각진 정도 %p)'), diff('inv', '역삼각형 나누는 기준 (각진 정도 %p)', '−'), diff('len', '긴형 나누는 기준 (길이 %)'), diff('cheek', '둥근형 나누는 기준 (광대 %)')].join('');
    container.innerHTML = `
      <p class="hint">대표님 답 ${rows.length}명 (${count}) · 지금 기준으로 <b>${rows.filter(hit).length}/${rows.length}</b>명이 대표님 답과 같아요.</p>
      <table><tr><th>이름</th><th>대표님 답</th><th>지금 결과</th><th class="num">길이</th><th class="num">광대</th><th class="num">각진 정도</th><th></th></tr>
      ${rows.map(r => { const c = classify(r.m, th); return `<tr><td>${esc(r.name || '이름 없음')}</td><td>${TYPES[r.truth].name}</td>
        <td class="${c.primary === r.truth ? 'okc' : 'noc'}">${c.label}</td><td class="num">${pct(r.m.lenDev)}</td><td class="num">${pct(r.m.cheekDev)}</td><td class="num">${pct(r.m.jawShape)}</td>
        <td><button class="btn ghost" data-cdel="${r.id}" style="padding:3px 10px;font-size:var(--t-cap)">삭제</button></td></tr>`; }).join('')}</table>
      <div class="fit">${changes
        ? `<b>대표님 답에 맞춘 추천 기준</b><ul>${changes}</ul>이 기준을 쓰면 ${fit.before}/${fit.n} → <b>${fit.after}/${fit.n}</b>명이 맞아요. <button class="btn" data-apply>이 기준 쓰기</button>`
        : `지금 기준이 대표님 답에 가장 잘 맞아요.`}
        <button class="btn ghost" data-reset style="margin-left:6px">처음 기준으로</button></div>`;
    container.querySelector('[data-apply]')?.addEventListener('click', () => { saveTh(fit.th); onApply(fit.th); render(); });
    container.querySelector('[data-reset]').onclick = () => { saveTh(DEFAULT_TH); onApply({...DEFAULT_TH}); render(); };
  };
  container.addEventListener('click', async e => {
    const d = e.target.closest('[data-cdel]'); if (!d) return;
    if (!d.dataset.sure) { d.dataset.sure = '1'; d.textContent = '정말 삭제'; return; }
    await tx('calib', 'readwrite', s => s.delete(+d.dataset.cdel)); render();
  });
  render();
  return {render};
}
