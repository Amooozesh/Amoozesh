'use strict';
/* لایه‌ی آموزش روی ساختار اصلی اپ: خانه و نوار پایین */
(function () {
  const $ = (id) => document.getElementById(id);
  const CARDS = [['products', '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h5M12 3v4M9 7h6v3c2 1 2 2 2 4v5a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-5c0-2 0-3 2-4z"/><path d="M7 15h10"/></svg>', 'محصولات'], ['practice', '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>', 'تمرین'], ['quiz', '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M8.5 12l2 2 4-4"/></svg>', 'آزمون'], ['experience', '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4 3 4M17 6h3c0 3-1 4-3 4M12 14v4M8 20h8"/></svg>', 'تجربه ماه']];
  const home = $('tr-home'), soon = $('tr-soon');
  document.body.classList.add('expo-only', 'training');   // پوسته‌ی ظاهری اپ اصلی
  for (const [key, icon, title] of CARDS) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tr-card'; b.dataset.tr = key;
    b.innerHTML = '<i>' + icon + '</i><span>' + title + '</span>';
    $('tr-grid').append(b);
  }
  function more() {
    const root = $('screen'), m = window.TrMember;
    const item = (text, run) => Object.assign(document.createElement('button'), { type: 'button', className: 'item', textContent: text, onclick: run });
    const go = (name) => () => { root.hidden = true; window.AppNav.show(name); };
    const head = document.createElement('header'), pad = document.createElement('div');
    head.append(Object.assign(document.createElement('b'), { textContent: 'بیشتر' }), item('بازگشت', () => { root.hidden = true; }));
    head.lastChild.className = '';
    pad.className = 'pad';
    if (m) pad.append(item('🏆 تجربه ماه', () => window.Experience.open(window.AppDb, m)));
    if (m && m.role === 'manager') pad.append(item('👥 خبرها و فروشنده‌ها', () => window.Team.open(window.AppDb, m)));
    pad.append(...(window.TrOwner ? [item('🏢 شرکت‌ها و اشتراک', () => window.Company.owner(window.AppDb))] : []),
      item('⚙️ تنظیمات', go('settings')), item('❓ راهنما', go('help')),
      item('🚪 خروج', async () => { await window.AppDb.auth.signOut(); location.reload(); }));
    root.replaceChildren(head, pad); root.hidden = false;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tr]');
    if (!b) return;
    const key = b.dataset.tr;
    if (key === 'home') { soon.textContent = ''; $('screen').hidden = true; window.AppNav.show('home'); return; }
    if (key === 'more') return more();
    window.AppNav.show('home');
    if (key === 'products' && window.TrMember) { soon.textContent = ''; window.Products.open(window.AppDb, window.TrMember); return; }
    const mod = { practice: window.Practice, quiz: window.Quiz, experience: window.Experience }[key];
    if (mod && window.TrMember) { soon.textContent = ''; mod.open(window.AppDb, window.TrMember); return; }
    soon.textContent = 'این بخش در مرحله‌ی بعد وصل می‌شود.';
    home.scrollIntoView();
  });
})();

/* عضویت و خبرها بعد از ورود */
(function () {
  const $ = (id) => document.getElementById(id);
  let member = null;
  async function refresh() {
    const db = window.AppDb;
    const { data } = await db.auth.getSession();
    if (!data.session) { member = window.TrMember = null; $('screen').hidden = true; $('tr-manage').hidden = true; window.Dashboard.refresh(); return; }
    const me = await db.from('members').select('user_id, full_name, active, role, company_id').eq('user_id', data.session.user.id).maybeSingle();
    member = me.data && me.data.active ? me.data : null;
    window.TrMember = member;
    const extra = $('tr-extra'); extra.replaceChildren();
    const owner = await db.rpc('is_owner');
    window.TrOwner = owner.data === true;
    if (!me.data) extra.append(window.Company.joinBox(db));
    else if (member) { const c = await db.from('companies').select('name').eq('id', member.company_id).maybeSingle(); if (!c.data) extra.append('اشتراک شرکت شما تمام شده است.'); }
    $('tr-manage').hidden = !member || member.role !== 'manager';
    const news = await db.from('news').select('body').order('created_at', { ascending: false }).limit(5);
    $('tr-news').hidden = !(news.data && news.data.length);
    window.Dashboard.refresh();
    if (news.data && news.data.length) $('tr-news').lastElementChild.replaceChildren(...news.data.map((n) => Object.assign(document.createElement('div'), { textContent: n.body })));
  }
  $('tr-manage').addEventListener('click', () => window.Team.open(window.AppDb, member));
  const wait = setInterval(() => {
    if (!window.AppDb) return;
    clearInterval(wait);
    window.AppDb.auth.onAuthStateChange(() => setTimeout(refresh, 0));
  }, 300);
})();
