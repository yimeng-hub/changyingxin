'use strict';

/* ---------------- 轮播图 ---------------- */
(function () {
  const track = document.getElementById('carouselTrack');
  const dotsWrap = document.getElementById('carouselDots');
  if (!track) return;
  const total = track.children.length;
  let idx = 0;
  let timer = null;

  function render() {
    track.style.transform = `translateX(-${idx * 100}%)`;
    if (dotsWrap) {
      [...dotsWrap.children].forEach((d, i) => d.classList.toggle('active', i === idx));
    }
    const slide = track.children[idx];
    if (slide) {
      const en = window.__lang === 'en';
      const t = document.getElementById('heroTitle');
      const s = document.getElementById('heroSub');
      if (t) t.textContent = en ? (slide.dataset.titleEn || slide.dataset.title) : (slide.dataset.title || '');
      if (s) s.textContent = en ? (slide.dataset.subEn || slide.dataset.sub) : (slide.dataset.sub || '');
    }
  }
  window.goSlide = function (i) { idx = i; render(); reset(); };
  window.moveSlide = function (step) { idx = (idx + step + total) % total; render(); reset(); };
  function reset() { clearInterval(timer); if (total > 1) timer = setInterval(() => window.moveSlide(1), 5000); }
  if (total > 1) reset();
})();

/* ---------------- 商品筛选 + 分页 ---------------- */
let currentCat = null;
let currentBrand = null;
let currentQuery = '';
let currentPage = 1;
let ALL = null; // 静态模式下从 /data/products.json 载入的全部商品

const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC_MAP[c]);

async function ensureAll() {
  if (ALL) return ALL;
  const res = await fetch(window.__PRODUCTS_URL);
  ALL = await res.json();
  return ALL;
}

function cardHtml(p) {
  const en = window.__lang === 'en';
  const name = en ? p.e : p.n;
  const href = (window.__LANG_PREFIX || '') + '/product/' + p.i + '.html';
  const price = p.p > 0
    ? `<span class="price"><span class="cur">${esc(p.y)}</span>${p.p}</span>`
    : `<span class="price">${en ? 'Inquire' : '询价'}</span>`;
  const meta = p.k ? `<span>${Number(p.k).toLocaleString('en-US')} ${en ? 'views' : '次点击'}</span>` : '';
  const subject = encodeURIComponent((p.s || name) + ' - ' + (en ? 'Inquiry' : '询价'));
  return `<div class="product-card" data-cat="${esc(p.c)}" data-brand="${esc(p.b)}" data-search="${esc((p.n + ' ' + p.e + ' ' + p.s).toLowerCase())}">
<div class="thumb"><a href="${href}"><img src="${esc(p.m)}" alt="${esc(name)}" loading="lazy" /></a></div>
<div class="body">
<div class="pname"><a href="${href}" style="color:inherit;text-decoration:none;">${esc(name)}</a></div>
<div class="meta">${meta}</div>
<div class="price-row">${price}</div>
<button class="inquire-btn" onclick="openQuote()">${en ? 'Inquire' : '立即询价'}</button>
</div>
</div>`;
}

function renderPager(totalPages, count) {
  const el = document.getElementById('pager');
  if (!el) return;
  if (totalPages <= 1) { el.innerHTML = ''; return; }
  const en = window.__lang === 'en';
  const btn = (label, page, opt = {}) =>
    `<button class="pg${opt.active ? ' active' : ''}"${opt.disabled ? ' disabled' : ''} onclick="goPage(${page})">${label}</button>`;
  let html = btn(en ? 'Prev' : '上一页', currentPage - 1, { disabled: currentPage === 1 });
  const pages = [];
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - currentPage) <= 2) pages.push(i);
    else if (pages[pages.length - 1] !== '…') pages.push('…');
  }
  pages.forEach((p) => {
    html += p === '…' ? '<span class="pg-dots">…</span>' : btn(p, p, { active: p === currentPage });
  });
  html += btn(en ? 'Next' : '下一页', currentPage + 1, { disabled: currentPage === totalPages });
  html += `<span class="pg-info">${count} ${en ? 'items' : '个商品'} · ${currentPage}/${totalPages}</span>`;
  el.innerHTML = html;
}

function renderFromData() {
  const grid = document.getElementById('productGrid');
  if (!grid) return;
  // 数据尚未加载完（用户点得快）时先拉取再渲染
  if (!ALL) {
    ensureAll().then(renderFromData);
    return;
  }
  const size = window.__PAGE_SIZE || 48;
  const list = ALL.filter((p) => {
    const okBrand = !currentBrand || p.b === currentBrand;
    const okCat = !currentCat || p.c === currentCat;
    const okQ = !currentQuery || (p.n + ' ' + p.e + ' ' + p.s).toLowerCase().includes(currentQuery);
    return okBrand && okCat && okQ;
  });
  const totalPages = Math.max(1, Math.ceil(list.length / size));
  if (currentPage > totalPages) currentPage = totalPages;
  const slice = list.slice((currentPage - 1) * size, currentPage * size);
  grid.innerHTML = slice.map(cardHtml).join('');
  const nr = document.getElementById('noResult');
  if (nr) nr.style.display = list.length === 0 ? 'block' : 'none';
  renderPager(totalPages, list.length);
}

function applyFilter() {
  // 静态站：数据来自 JSON，支持分页与跨全量筛选
  if (window.__PRODUCTS_URL) {
    ensureAll().then(renderFromData);
    return;
  }
  // 动态站：直接在已渲染的 DOM 上筛选
  const cards = document.querySelectorAll('#productGrid .product-card');
  let shown = 0;
  cards.forEach((c) => {
    const ok = (!currentBrand || c.dataset.brand === currentBrand)
      && (!currentCat || c.dataset.cat === currentCat)
      && (!currentQuery || c.dataset.search.includes(currentQuery));
    c.style.display = ok ? '' : 'none';
    if (ok) shown++;
  });
  const nr = document.getElementById('noResult');
  if (nr) nr.style.display = shown === 0 ? 'block' : 'none';
}

window.goPage = function (n) {
  currentPage = n;
  renderFromData();
  const hot = document.getElementById('hot');
  if (hot) hot.scrollIntoView({ behavior: 'smooth' });
};

window.doSearch = function (e) {
  e.preventDefault();
  currentQuery = (document.getElementById('searchInput').value || '').trim().toLowerCase();
  currentCat = null;
  currentBrand = null;
  document.querySelectorAll('#typeChips .chip').forEach((a) => a.classList.remove('active'));
  document.querySelectorAll('#brandTabs .brand-tab').forEach((a) => a.classList.remove('active'));
  document.querySelectorAll('.brand-card').forEach((c) => c.classList.remove('active'));
  currentPage = 1;
  applyFilter();
  const hot = document.getElementById('hot');
  if (hot) hot.scrollIntoView({ behavior: 'smooth' });
  return false;
};

window.filterByBrand = function (brandId, el) {
  if (currentBrand === brandId) { currentBrand = null; el && el.classList.remove('active'); }
  else {
    currentBrand = brandId;
    document.querySelectorAll('#brandTabs .brand-tab').forEach((a) => a.classList.remove('active'));
    document.querySelectorAll('.brand-card').forEach((c) => c.classList.remove('active'));
    el && el.classList.add('active');
  }
  currentQuery = '';
  const si = document.getElementById('searchInput'); if (si) si.value = '';
  currentPage = 1;
  applyFilter();
};

window.filterByCategory = function (catId, el) {
  if (currentCat === catId) { currentCat = null; el && el.classList.remove('active'); }
  else {
    currentCat = catId;
    document.querySelectorAll('#typeChips .chip').forEach((a) => a.classList.remove('active'));
    document.querySelectorAll('.cat-card').forEach((c) => c.classList.remove('active'));
    const chip = document.querySelector('#typeChips .chip[data-cat="' + catId + '"]');
    if (chip) chip.classList.add('active');
    el && el.classList.add('active');
  }
  currentQuery = '';
  const si = document.getElementById('searchInput'); if (si) si.value = '';
  currentPage = 1;
  applyFilter();
  // 从底部「产品分类」点击时，回滚到热卖商品区看结果
  if (el && el.classList && el.classList.contains('cat-card')) {
    const hot = document.getElementById('hot');
    if (hot) hot.scrollIntoView({ behavior: 'smooth' });
  }
};

/* 品牌条横向滚动 */
window.scrollBrands = function (dir) {
  const wrap = document.getElementById('brandTabs');
  if (wrap) wrap.scrollBy({ left: dir * 240, behavior: 'smooth' });
};

/* ---------------- 询盘（预填留言主题） ---------------- */
window.openInquiry = function (name) {
  const subj = document.getElementById('m_subject');
  if (subj) subj.value = (window.__lang === 'en' ? 'Inquiry: ' : '询盘：') + name;
  const contact = document.getElementById('contact');
  if (contact) contact.scrollIntoView({ behavior: 'smooth' });
};

/* ---------------- 留言提交 ---------------- */
window.submitMessage = function (e) {
  e.preventDefault();
  const msg = document.getElementById('formMsg');
  const btn = document.getElementById('m_submit');
  const payload = {
    name: document.getElementById('m_name').value,
    email: document.getElementById('m_email').value,
    phone: document.getElementById('m_phone').value,
    subject: document.getElementById('m_subject').value,
    content: document.getElementById('m_content').value,
  };
  if (!payload.name || !payload.email || !payload.content) {
    msg.className = 'form-msg err'; msg.textContent = (window.__lang === 'en' ? 'Please fill required fields' : '请填写必填项'); return false;
  }
  btn.disabled = true; btn.textContent = (window.__lang === 'en' ? 'Sending…' : '提交中…');
  fetch('/api/messages', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  })
    .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
    .then(({ ok, d }) => {
      if (ok) {
        msg.className = 'form-msg ok'; msg.textContent = (window.__lang === 'en' ? 'Message sent. Thank you!' : '留言已提交，感谢您的咨询！');
        document.getElementById('contactForm').reset();
      } else {
        msg.className = 'form-msg err'; msg.textContent = (window.__lang === 'en' ? 'Failed to send.' : '提交失败，请稍后重试');
      }
    })
    .catch(() => { msg.className = 'form-msg err'; msg.textContent = (window.__lang === 'en' ? 'Network error.' : '网络错误，请重试'); })
    .finally(() => { btn.disabled = false; btn.textContent = (window.__lang === 'en' ? 'Send Message' : '提交留言'); });
  return false;
};

/* ---------------- 登录弹窗 ---------------- */
window.openLogin = function () { document.getElementById('loginMask').classList.add('show'); };
window.closeLogin = function () { document.getElementById('loginMask').classList.remove('show'); };
window.doLogin = function (e) {
  e.preventDefault();
  const err = document.getElementById('loginErr');
  err.style.display = 'none';
  fetch('/admin/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: document.getElementById('l_user').value, password: document.getElementById('l_pass').value }),
  })
    .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
    .then(({ ok, d }) => {
      if (ok) window.location.href = d.redirect || '/admin';
      else { err.style.display = 'block'; err.textContent = d.error || '登录失败'; }
    });
  return false;
};

/* 当前语言（供脚本内文案判断） */
window.__lang = document.documentElement.lang || 'zh';

/* 首屏「立即询价」：滚动到留言表单 */
window.gotoContact = function () {
  const contact = document.getElementById('contact');
  if (contact) contact.scrollIntoView({ behavior: 'smooth' });
};

/* 首屏商品分批展示（商品量大时避免一次渲染全部） */
if (document.getElementById('productGrid')) applyFilter();

/* ---------------- 询价二维码弹窗 ---------------- */
window.openQuote = function () {
  const m = document.getElementById('quoteMask');
  if (m) m.classList.add('show');
};
window.closeQuote = function () {
  const m = document.getElementById('quoteMask');
  if (m) m.classList.remove('show');
};
// 静态版：所有「立即询价」统一弹出二维码（覆盖原有的滚动到表单行为）
if (window.__QUOTE_QR) {
  window.openInquiry = function () { window.openQuote(); };
}
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') window.closeQuote();
});
