// 프로그램 고르기, 문의 문구 복사 (visit.html)
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

// 프로그램: 고른 것에 맞춰 가격, 예약금, 버튼 글자를 바꿈. 주소는 #premium, ?p=premium 둘 다 됨
const PLANS = {
  signature: {name: '시그니처', won: '590,000원', dep: '100,000원', rest: '490,000원', clothes: '옷 1착장'},
  premium: {name: '프리미엄', won: '990,000원', dep: '200,000원', rest: '790,000원', clothes: '옷 2착장'},
};
const ok = k => Object.hasOwn(PLANS, k);
function set(k) {
  $(`input[name=plan][value=${k}]`).checked = true;
  $$('[data-show]').forEach(e => { e.textContent = PLANS[k][e.dataset.show]; });
  $$('[data-only]').forEach(e => { e.hidden = e.dataset.only !== k; });
}
const fromUrl = () => { const h = location.hash.slice(1), q = new URLSearchParams(location.search).get('p'); return ok(h) ? h : ok(q) ? q : 'signature'; };
$$('input[name=plan]').forEach(i => i.addEventListener('change', () => {
  set(i.value);
  const u = new URL(location); u.searchParams.set('p', i.value); if (ok(u.hash.slice(1))) u.hash = '';
  history.replaceState(null, '', u);
}));
set(fromUrl());
addEventListener('hashchange', () => { if (ok(location.hash.slice(1))) set(fromUrl()); });

// 가격은 "그래서 얼마예요?"에 닿은 뒤부터 아래 고정 버튼에 보임
const showPrice = () => {
  if ($('#pick').getBoundingClientRect().top > innerHeight * .6) return;
  $('.dock').classList.add('priced'); removeEventListener('scroll', showPrice);
};
addEventListener('scroll', showPrice, {passive: true}); showPrice();

// 문의 문구 복사
$('#copy').addEventListener('click', async () => {
  const ok = $('.msg .ok');
  try { await navigator.clipboard.writeText($('#msg').innerText); ok.textContent = '복사했어요. 카카오톡을 열어 붙여 넣으세요.'; }
  catch { getSelection().selectAllChildren($('#msg')); ok.textContent = '문구를 선택해 두었어요. 직접 복사해 주세요.'; }
});

// 댓글 벽: 끊김 없이 흐르도록 같은 줄을 두 번 더 붙임 (화면 읽기 프로그램에는 한 번만)
$$('.cmts .row').forEach(r => { const a = r.firstElementChild; for (let i = 0; i < 2; i++) { const c = a.cloneNode(true); c.setAttribute('aria-hidden', 'true'); r.append(c); } });

// 1,200만: 화면에 들어오면 한 번만 0부터 올라감. 움직임 줄이기 설정이면 처음부터 완성된 숫자
{
  const n = $('.proof .huge'), box = $('.proof .nums');
  if (n && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion:reduce)').matches && n.getBoundingClientRect().top > innerHeight * .8) {
    const END = 1200, MS = 1500, end = n.textContent;
    n.setAttribute('role', 'img'); n.setAttribute('aria-label', end);
    n.innerHTML = `<span class="cnt"><span class="full">${end}</span><span class="now">0만</span></span>`;
    const now = $('.now', n);
    box.classList.add('wait');
    const io = new IntersectionObserver(es => {
      if (!es.some(e => e.isIntersecting)) return;
      io.disconnect();
      let t0;
      const step = t => {
        t0 ??= t;
        const p = Math.min(1, (t - t0) / MS);
        now.textContent = Math.round(END * (1 - (1 - p) ** 4)).toLocaleString('ko-KR') + '만';
        if (p < 1) requestAnimationFrame(step); else { n.textContent = end; box.classList.remove('wait'); }
      };
      requestAnimationFrame(step);
    }, {threshold: .6});
    io.observe(n);
  }
}
