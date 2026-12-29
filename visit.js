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

// 1,200만: 화면에 들어올 때마다 0부터 올라감. 화면 밖으로 나가면 0으로 되돌려 둠 (#signature로 열면 빠르게 지나치므로 한 번만 돌리면 안 보임)
// 움직임 줄이기 설정이면 처음부터 완성된 숫자
{
  const n = $('.proof .huge'), box = $('.proof .nums');
  if (n && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const END = 1200, MS = 1100, end = n.textContent;
    n.setAttribute('role', 'img'); n.setAttribute('aria-label', end);
    n.innerHTML = `<span class="cnt"><span class="full">${end}</span><span class="now"></span></span>`;
    const now = $('.now', n);
    let raf = 0, started = false;
    const reset = () => { cancelAnimationFrame(raf); started = false; now.textContent = '0만'; box.classList.add('wait'); };
    const run = () => {
      if (started) return;
      started = true;
      let t0;
      const step = t => {
        t0 ??= t;
        const p = Math.min(1, (t - t0) / MS);
        now.textContent = Math.round(END * (1 - (1 - p) ** 4)).toLocaleString('ko-KR') + '만';
        if (p < 1) raf = requestAnimationFrame(step); else box.classList.remove('wait');
      };
      raf = requestAnimationFrame(step);
    };
    reset();
    // 시작: 아래 고정 버튼에 가리지 않게 화면 아래 20%를 지나 올라온 뒤. 되돌리기: 화면에서 완전히 나갔을 때
    new IntersectionObserver(es => { if (es.at(-1).isIntersecting) run(); }, {threshold: .6, rootMargin: '0px 0px -20% 0px'}).observe(n);
    new IntersectionObserver(es => { if (!es.at(-1).isIntersecting) reset(); }).observe(n);
  }
}

// PDF 카드: 좌우 버튼 (폰은 손가락으로 넘김)
{
  const box = $('.cards'), bs = $$('.arrows button');
  const sync = () => { bs[0].disabled = box.scrollLeft < 8; bs[1].disabled = box.scrollLeft > box.scrollWidth - box.clientWidth - 8; };
  bs.forEach(b => b.addEventListener('click', () => box.scrollBy({left: b.dataset.dir * (box.children[1].offsetLeft - box.children[0].offsetLeft), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'})));
  box.addEventListener('scroll', sync, {passive: true}); addEventListener('resize', sync); sync();
}
