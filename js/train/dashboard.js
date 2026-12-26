'use strict';
/* داشبورد صفحه‌ی خانه برای مدیر و فروشنده */
window.Dashboard = (function () {
  let seq = 0;
  const box = () => document.getElementById('tr-dash');
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  const fa = (n) => Number(n).toLocaleString('fa-IR', { useGrouping: false });
  const pct = (v) => v === null ? '—' : fa(Math.round(v * 100)) + '٪';
  const avg = (list) => list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
  const ratio = (a) => a.total ? a.score / a.total : 0;
  const monthKey = () => {
    const p = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', { year: 'numeric', month: '2-digit' }).formatToParts(new Date());
    const v = (t) => p.find((x) => x.type === t).value;
    return v('year') + '-' + v('month');
  };
  const rows = (r) => { if (r.error) throw r.error; return r.data || []; };

  const card = (title, kids, link, run) => el('div', { className: 'h-card' },
    el('h3', {}, title, link ? el('button', { type: 'button', textContent: link, onclick: run }) : null), ...kids);
  const summary = (kpis) => card('خلاصه وضعیت', [el('div', { className: 'h-three' }, ...kpis.map(([v, t, none]) =>
    el('div', { className: 'h-kpi' }, v === null || v === '—' ? el('span', { textContent: none || '—' }) : el('b', { textContent: v }), el('small', { textContent: t }))))]);
  const nextCard = (label, title, sub, parts, button) => el('div', { className: 'h-next' },
    el('div', { className: 'h-row' }, el('div', {}, el('small', { textContent: label }), el('h2', { textContent: title })), button),
    el('span', { className: 'h-steps' }, ...parts.map((ok) => el('u', { className: ok ? 'ok' : '' }))), el('small', { textContent: sub }));
  const act = (textContent, onclick) => el('button', { type: 'button', textContent, onclick });
  const ICONS = { add: 'M12 5v14M5 12h14', quiz: 'M5 4h14v17H5zM8.5 12l2 2 4-4', user: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21c0-4 3.500-6 8-6s8 2 8 6' };
  const quick = (icon, title, run) => {
    const b = act('', run);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[icon] + '"/></svg>';
    b.append(el('span', { textContent: title }));
    return b;
  };
  const section = (title, items, link, run) => items.length ? card(title, items, link, run) : null;
  const text = (title, sub) => el('div', {}, el('b', { textContent: title }), el('small', { textContent: sub }));
  const task = (title, sub, action, run) => el('div', { className: 'h-line' }, text(title, sub), act(action, run));
  const rank = (title, sub, badge, warn) => el('div', { className: 'h-line' }, text(title, sub), el('em', { textContent: badge, className: warn ? 'warn' : '' }));

  const experience = () => {
    const b = task('تجربه ماه', 'ثبت تجربه و رأی‌دادن', 'ثبت تجربه', null);
    b.lastChild.dataset.tr = 'experience';
    return el('div', { className: 'h-card' }, b);
  };

  async function remind(db, me, button) {
    button.disabled = true;
    const r = await db.from('news').insert({ company_id: me.company_id, body: 'یادآوری: آزمون‌های خود را انجام دهید.' });
    if (r.error) { button.disabled = false; alert('ثبت نشد.'); } else button.textContent = 'ارسال شد';
  }

  let todo = [];
  const close = () => { document.getElementById('screen').hidden = true; };

  // نقطه‌ی زنگ برای فروشنده: آخرین خبرِ دیده‌شده روی همین گوشی نگه داشته می‌شود
  const seenKey = (me) => 'tr-news-seen-' + me.user_id;
  const readSeen = (me) => { try { return Number(localStorage.getItem(seenKey(me))) || 0; } catch (e) { return 0; } };
  const bell = () => document.getElementById('tr-bell');

  // زنگ: کارهای منتظر مدیر و خبرهای تازه
  async function news() {
    const db = window.AppDb;
    if (!db || !window.TrMember) return;
    const r = await db.from('news').select('id, body').order('created_at', { ascending: false }).limit(20);
    const root = document.getElementById('screen');
    const back = act('بازگشت', close);
    const items = r.error ? ['بارگذاری نشد.'] : r.data.length ? r.data.map((n) => n.body) : ['خبر تازه‌ای نیست.'];
    root.replaceChildren(el('header', {}, el('b', { textContent: 'خبرها' }), back),
      el('div', { className: 'pad' }, ...todo, ...items.map((t) => el('section', { className: 'box' }, el('p', { textContent: t })))));
    root.hidden = false;
    const me = window.TrMember;
    if (!r.error && me.role === 'seller') {
      try { localStorage.setItem(seenKey(me), String(Math.max(0, ...r.data.map((n) => n.id)))); } catch (e) { /* بی‌اثر */ }
      bell().classList.remove('dot');
    }
  }
  document.getElementById('tr-bell').addEventListener('click', news);

  async function manager(db, me) {
    const [members, products, quizzes, attempts, answers, pending] = await Promise.all([
      db.from('members').select('user_id, full_name, active, role'),
      db.from('products').select('id'),
      db.from('quizzes').select('id, published'),
      db.from('attempts').select('quiz_id, user_id, done, score, total'),
      db.from('practice_answers').select('id').eq('feedback', ''),
      db.from('experiences').select('id').eq('approved', false)]);
    const sellers = rows(members).filter((m) => m.role === 'seller' && m.active);
    const live = new Set(rows(quizzes).filter((q) => q.published).map((q) => q.id));
    const ids = new Set(sellers.map((s) => s.user_id));
    const all = rows(attempts).filter((a) => ids.has(a.user_id) && live.has(a.quiz_id));
    const done = all.filter((a) => a.done);
    const team = sellers.map((s) => {
      const mine = done.filter((a) => a.user_id === s.user_id);
      return { name: s.full_name, n: mine.length, score: avg(mine.map(ratio)) };
    }).sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    const waiting = rows(answers).length, exp = rows(pending).length;
    const total = sellers.length * live.size;
    const kpis = [[fa(sellers.length), 'فروشنده فعال'], [fa(rows(products).length), 'محصول'], [pct(avg(done.map(ratio))), 'میانگین نمره', 'هنوز آزمونی نیست']];
    todo = [
      waiting ? task(fa(waiting) + ' جواب تمرین بدون نظر', 'تمرین فروش', 'بررسی', () => { close(); window.Practice.openAnswers(db, me); }) : null,
      exp ? task(fa(exp) + ' تجربه منتظر تأیید', 'تجربه ماه', 'تأیید', () => { close(); window.Experience.open(db, me); }) : null].filter(Boolean);
    const steps = [
      ['محصولات را اضافه کنید', rows(products).length > 0, () => window.Products.open(db, me)],
      ['فروشنده‌ها را اضافه کنید', sellers.length > 0, () => window.Team.open(db, me)],
      ['یک آزمون منتشر کنید', live.size > 0, () => window.Quiz.open(db, me)],
      ['آزمون فروشنده‌ها', total > 0 && done.length >= total, null]];
    const next = steps.find(([, ok]) => !ok), count = steps.filter(([, ok]) => ok).length;
    let button = null;
    if (next && next[2]) button = act('انجام', next[2]);
    else if (next) { button = act('یادآوری', () => remind(db, me, button)); }
    return [
      nextCard(next ? 'قدم بعدی' : 'آفرین', next ? next[0] : 'همه‌ی آزمون‌ها انجام شد',
        fa(count) + ' از ' + fa(steps.length) + ' مرحله انجام شده', steps.map((_, i) => i < count), button),
      summary(kpis),
      card('کارهای سریع', [el('div', { className: 'h-three h-quick' },
        quick('add', 'محصول جدید', () => window.Products.open(db, me)),
        quick('quiz', 'ساخت آزمون', () => window.Quiz.open(db, me)),
        quick('user', 'فروشنده جدید', () => window.Team.open(db, me)))]),
      section('عملکرد تیم', team.slice(0, 2).map((s) => rank(s.name, fa(s.n) + ' از ' + fa(live.size) + ' آزمون',
        s.n ? pct(s.score) : 'آزمون نداده', !s.n)), 'مدیریت فروشنده‌ها', () => window.Team.open(db, me))];
  }

  async function seller(db, me) {
    const month = monthKey();
    const [products, quizzes, attempts, answers, experiences, votes, place] = await Promise.all([
      db.from('products').select('id'),
      db.from('quizzes').select('id, title, published, questions(count)').order('id', { ascending: false }),
      db.from('attempts').select('*').eq('user_id', me.user_id),
      db.from('practice_answers').select('id, feedback').eq('user_id', me.user_id).neq('feedback', ''),
      db.from('experiences').select('id, user_id, approved, month'),
      db.from('votes').select('month').eq('user_id', me.user_id).eq('month', month),
      db.rpc('my_rank')]);
    const live = rows(quizzes).filter((q) => q.published);
    const at = (q) => rows(attempts).find((a) => a.quiz_id === q.id);
    const done = live.filter((q) => at(q) && at(q).done);
    const open = live.filter((q) => !done.includes(q) && q.questions[0].count > 0);
    const next = open.find((q) => at(q) && Object.keys(at(q).answers).length) || open[0];
    const key = 'tr-seen-' + me.user_id;
    let seen = [];
    try { seen = JSON.parse(localStorage.getItem(key)) || []; } catch (e) { seen = []; }
    const stamps = rows(answers).map((a) => a.id + ':' + a.feedback);
    const fresh = stamps.filter((s) => !seen.includes(s)).length;
    const exps = rows(experiences);
    const canVote = !rows(votes).length && exps.some((x) => x.approved && x.month === month && x.user_id !== me.user_id);
    const n = next && at(next) ? Object.keys(at(next).answers).length : 0;
    const resume = next ? nextCard(n ? 'ادامه از همین‌جا' : 'آزمون بعدی', next.title,
      fa(n) + ' از ' + fa(next.questions[0].count) + ' سؤال',
      Array.from({ length: 4 }, (_, i) => i < Math.round(n / next.questions[0].count * 4)),
      act(n ? 'ادامه' : 'شروع', () => window.Quiz.resume(db, me, next, at(next)))) : null;
    return [
      resume,
      summary([[!place.error && place.data ? fa(place.data) : '—', 'رتبه در تیم'],
        [pct(avg(done.map((q) => ratio(at(q))))), 'میانگین نمره', 'هنوز آزمونی نیست'],
        [fa(exps.filter((x) => x.user_id === me.user_id).length), 'تجربه ثبت‌شده']]),
      section('کارهای شما', [
        fresh ? task('نظر تازه مدیر', fa(fresh) + ' مورد در تمرین فروش', 'دیدن', () => {
          try { localStorage.setItem(key, JSON.stringify(stamps)); } catch (e) { /* بی‌اثر */ }
          window.Practice.openAnswers(db, me);
        }) : null,
        canVote ? task('به بهترین تجربه رأی دهید', 'تجربه ماه', 'رأی', () => window.Experience.open(db, me)) : null].filter(Boolean)),
      section('نمره آزمون‌های شما', done.slice(0, 2).map((q) => rank(q.title, fa(at(q).score) + ' از ' + fa(at(q).total), pct(ratio(at(q))))),
        'همه', () => window.Quiz.open(db, me))];
  }

  async function refresh() {
    const me = window.TrMember, db = window.AppDb, run = ++seq;
    todo = [];
    document.getElementById('tr-bell').classList.remove('dot');
    if (!me) return box().replaceChildren();
    try {
      const parts = await (me.role === 'manager' ? manager : seller)(db, me);
      if (run === seq) {
        box().replaceChildren(...parts.filter(Boolean), experience());
        let unread = false;
        if (me.role === 'seller') {
          const last = await db.from('news').select('id').order('id', { ascending: false }).limit(1);
          unread = !!(last.data && last.data.length && last.data[0].id > readSeen(me));
        }
        const help = await db.rpc('support_unread_count');
        if (run === seq && help.data > 0) {
          todo.push(task(fa(help.data) + ' پیام پشتیبانی', 'پشتیبانی', 'دیدن', () => { close(); window.AppNav.show('support'); }));
        }
        if (run === seq) bell().classList.toggle('dot', todo.length > 0 || unread);
        // باز شدن اپ با لمسِ اعلان پشتیبانی
        if (run === seq && location.hash === '#support') { history.replaceState(null, '', location.pathname); window.AppNav.show('support'); }
      }
    } catch (e) {
      if (run === seq) box().replaceChildren(el('p', { textContent: 'آمار بارگذاری نشد. اتصال را بررسی کنید.' }));
    }
  }
  return { refresh };
})();
