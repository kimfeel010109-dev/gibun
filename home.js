// 홈페이지 스크립트: 전후 사진 나란히 보기
// (문의 양식은 2026-12-16에 뺌. 모든 문의 버튼은 카카오톡 채팅으로 바로 가요. 이전 코드는 old/before-nocontact/home.js)

document.querySelectorAll('.ba').forEach(el => {
  const alt = el.dataset.alt ? `, ${el.dataset.alt}` : '';
  const lz = el.dataset.eager ? 'eager' : 'lazy';
  const img = (src, t) => src ? `<img src="${src}" alt="상담 ${t} 사진${alt}" loading="${lz}">` : `<span class="ph">${t}</span>`;
  el.classList.add('pair');
  el.innerHTML = `<div class="bimg before">${img(el.dataset.before, '전')}<b class="tag">전</b></div>
    <div class="bimg after">${img(el.dataset.after, '후')}<b class="tag">후</b></div>`;
});
