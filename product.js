// 상품 상세페이지: 프로그램 고르기, 탭 표시
const PLANS = {
  signature: {name: '시그니처', title: '시그니처 하루 스타일 컨설팅', badge: '추천', won: '490,000',
    pay: '예약금 100,000원, 나머지 390,000원은 방문한 날', clothes: '고른 옷 1착장 가져가기', clothes2: '시그니처 1착장 포함',
    clothes3: '1착장 가져가기', clothes4: '옷 1착장 포함', clothes4b: '옷 1착장', clothes5: '옷 1착장', dep: '100,000', after: '상담 뒤 3일 안에 카카오톡으로 전달'},
  premium: {name: '프리미엄', title: '프리미엄 하루 스타일 컨설팅', badge: '끝난 뒤 4주까지', won: '990,000',
    pay: '예약금 200,000원, 나머지 790,000원은 방문한 날', clothes: '고른 옷 2착장 가져가기', clothes2: '프리미엄 2착장 포함',
    clothes3: '2착장 가져가기', clothes4: '옷 2착장 포함', clothes4b: '옷 2착장', clothes5: '옷 2착장', dep: '200,000', after: '3일 안에 PDF 전달, 다음 날부터 4주간 주 2회 카카오톡 피드백'},
};
const ok = k => Object.hasOwn(PLANS, k);
const opts = document.querySelectorAll('.opt');

function set(key) {
  if (!ok(key)) return;
  const p = {...PLANS[key], won2: PLANS[key].won};
  opts.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.key === key)));
  document.querySelectorAll('[data-show]').forEach(e => { const v = p[e.dataset.show]; if (v != null) e.textContent = v; });
  document.querySelectorAll('[data-only]').forEach(e => { e.hidden = e.dataset.only !== key; });
  // 예약 버튼은 카카오톡 채팅으로 바로 가요 (문의 양식은 2026-12-16에 뺌)
  document.querySelectorAll('.vs [data-key]').forEach(d => d.classList.toggle('on', d.dataset.key === key));
  // 고른 상품은 ?p= 에 남김 (해시는 구역 이동용)
  const u = new URL(location);
  if (u.searchParams.get('p') !== key || ok(u.hash.slice(1))) {
    u.searchParams.set('p', key); if (ok(u.hash.slice(1))) u.hash = '';
    history.replaceState(null, '', u);
  }
}
if (opts.length) {
  const fromUrl = () => { const h = location.hash.slice(1), q = new URLSearchParams(location.search).get('p'); return ok(h) ? h : ok(q) ? q : 'signature'; };
  opts.forEach(b => b.addEventListener('click', () => set(b.dataset.key)));
  set(fromUrl());
  addEventListener('hashchange', () => set(fromUrl()));
  addEventListener('popstate', () => set(fromUrl()));
}

// 탭: 지금 보는 구역에 밑줄
const tabs = [...document.querySelectorAll('.ptabs a')];
const secs = tabs.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
if (secs.length && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => {
    es.forEach(e => { if (e.isIntersecting) tabs.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); });
  }, {rootMargin: '-140px 0px -60% 0px'});
  secs.forEach(s => io.observe(s));
}
