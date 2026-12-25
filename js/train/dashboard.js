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

  // آمارها به‌صورت سه کارت، روی لبه‌ی سربرگ
  const stats = (kpis) => el('div', { className: 'dh-kpi' }, ...kpis.map(([v, t]) => el('div', {}, el('b', { textContent: v }), el('small', { textContent: t }))));
  const top = (head, kpis) => el('div', { className: 'dh-top' }, el('div', { className: 'dh-hero' }, head), stats(kpis));
  const hero = (value, title, sub, kpis) => {
    const ring = el('div', { className: 'ring' }, el('i', { textContent: pct(value) }));
    ring.style.setProperty('--p', Math.round((value || 0) * 100) + '%');
    return top(el('div', { className: 'dh-score' }, ring, el('div', {}, el('h2', { textContent: title }), el('small', { textContent: sub }))), kpis);
  };
  // تا وقتی هیچ آزمونی انجام نشده، فقط قدم بعدی نشان داده می‌شود
  const guide = (steps, kpis) => {
    const count = steps.filter(([, ok]) => ok).length, next = steps.find(([, ok]) => !ok);
    return top(el('div', { className: 'dh-todo' },
      el('small', { textContent: 'قدم بعدی · ' + fa(count) + ' از ' + fa(steps.length) + ' انجام شده' }),
      el('b', { textContent: next[0] }),
      el('span', {}, ...steps.map((_, i) => el('u', { className: i < count ? 'ok' : '' })))), kpis);
  };
  const section = (title, items, link, run) => items.length ? el('div', {},
    el('h3', {}, title, link ? el('button', { type: 'button', textContent: link, onclick: run }) : null),
    el('div', { className: 'dh-card' }, ...items)) : null;
  const text = (title, sub) => el('div', {}, el('b', { textContent: title }), el('small', { textContent: sub }));
  const task = (title, sub, action, run) => el('div', { className: 'dh-line' }, text(title, sub), el('button', { type: 'button', textContent: action, onclick: run }));
  const rank = (mark, title, sub, value, warn) => {
    const bar = el('u', {}); bar.style.width = Math.round((value || 0) * 100) + '%';
    const t = text(title, sub); t.append(el('span', { className: 'dh-track' }, bar));
    return el('div', { className: 'dh-line' + (warn ? ' warn' : '') }, el('i', { textContent: mark }), t, el('em', { textContent: pct(value) }));
  };

  const experience = () => {
    const b = task('تجربه ماه', 'ثبت تجربه و رأی‌دادن', 'ورود', null);
    b.lastChild.dataset.tr = 'experience';
    return el('div', { className: 'dh-card' }, b);
  };

  async function manager(db, me) {
    const [members, products, quizzes, attempts, questions, answers, pending] = await Promise.all([
      db.from('members').select('user_id, full_name, active, role'),
      db.from('products').select('id'),
      db.from('quizzes').select('id, published'),
      db.from('attempts').select('quiz_id, user_id, done, score, total, answers'),
      db.from('questions').select('id, quiz_id, body, correct'),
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
    const hard = rows(questions).filter((q) => live.has(q.quiz_id)).map((q) => {
      const got = all.filter((a) => a.answers && q.id in a.answers);
      return { body: q.body, wrong: got.length ? got.filter((a) => a.answers[q.id] !== q.correct).length / got.length : 0 };
    }).filter((q) => q.wrong > 0).sort((a, b) => b.wrong - a.wrong).slice(0, 3);
    const waiting = rows(answers).length, exp = rows(pending).length;
    const total = sellers.length * live.size;
    const kpis = [[fa(sellers.length), 'فروشنده فعال'], [fa(rows(products).length), 'محصول'], [pct(avg(done.map(ratio))), 'میانگین نمره']];
    return [
      done.length ? hero(done.length / total, 'آمادگی تیم فروش', 'آزمون‌های انجام‌شده توسط فروشنده‌ها', kpis)
        : guide([['محصولات را اضافه کنید', rows(products).length > 0], ['فروشنده‌ها را اضافه کنید', sellers.length > 0],
          ['یک آزمون منتشر کنید', live.size > 0], ['فروشنده‌ها آزمون بدهند', false]], kpis),
      section('منتظر اقدام شما', [
        sellers.length ? null : task('هنوز فروشنده‌ای ندارید', 'فروشنده و خبر تازه', 'افزودن', () => window.Team.open(db, me)),
        live.size ? null : task('آزمونی منتشر نشده', 'آمادگی تیم با آزمون سنجیده می‌شود', 'ساخت', () => window.Quiz.open(db, me)),
        waiting ? task(fa(waiting) + ' جواب تمرین بدون نظر', 'تمرین فروش', 'بررسی', () => window.Practice.openAnswers(db, me)) : null,
        exp ? task(fa(exp) + ' تجربه منتظر تأیید', 'تجربه ماه', 'تأیید', () => window.Experience.open(db, me)) : null].filter(Boolean)),
      section('عملکرد تیم', team.slice(0, 5).map((s, i) => {
        const low = live.size > 0 && s.n * 2 < live.size;
        return rank(low ? '!' : fa(i + 1), s.name, fa(s.n) + ' از ' + fa(live.size) + ' آزمون' + (low ? '؛ نیاز به پیگیری' : ''), s.score, low);
      }), 'فروشنده‌ها و خبرها', () => window.Team.open(db, me)),
      section('سخت‌ترین سؤال‌ها', hard.map((q, i) => rank(fa(i + 1), q.body, 'درصد جواب غلط', q.wrong, true)))];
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
    let resume = null;
    if (next) {
      const a = at(next), n = a ? Object.keys(a.answers).length : 0, count = next.questions[0].count;
      const bar = el('u', {}); bar.style.width = Math.round(n / count * 100) + '%';
      resume = el('div', { className: 'dh-next' }, el('small', { textContent: n ? 'ادامه از همین‌جا' : 'آزمون بعدی' }), el('h2', { textContent: next.title }),
        el('small', { textContent: fa(n) + ' از ' + fa(count) + ' سؤال' }), el('span', { className: 'dh-track' }, bar),
        el('button', { type: 'button', textContent: n ? 'ادامه آزمون' : 'شروع آزمون', onclick: () => window.Quiz.resume(db, me, next, a) }));
    }
    return [
      hero(live.length ? done.length / live.length : null, 'پیشرفت آموزشی شما', fa(done.length) + ' آزمون از ' + fa(live.length) + ' آزمون انجام شده',
        [[!place.error && place.data ? fa(place.data) : '—', 'رتبه در تیم'], [pct(avg(done.map((q) => ratio(at(q))))), 'میانگین نمره'],
          [fa(exps.filter((x) => x.user_id === me.user_id).length), 'تجربه ثبت‌شده']]),
      resume,
      section('کارهای شما', [
        fresh ? task('نظر تازه مدیر', fa(fresh) + ' مورد در تمرین فروش', 'دیدن', () => {
          try { localStorage.setItem(key, JSON.stringify(stamps)); } catch (e) { /* بی‌اثر */ }
          window.Practice.openAnswers(db, me);
        }) : null,
        canVote ? task('به بهترین تجربه رأی دهید', 'تجربه ماه', 'رأی', () => window.Experience.open(db, me)) : null].filter(Boolean)),
      section('نمره آزمون‌های شما', done.slice(0, 3).map((q, i) => rank(fa(i + 1), q.title, fa(at(q).score) + ' از ' + fa(at(q).total), ratio(at(q)))),
        'همه', () => window.Quiz.open(db, me))];
  }

  async function refresh() {
    const me = window.TrMember, db = window.AppDb, run = ++seq;
    if (!me) return box().replaceChildren();
    try {
      const parts = await (me.role === 'manager' ? manager : seller)(db, me);
      if (run === seq) box().replaceChildren(...parts.filter(Boolean), experience());
    } catch (e) {
      if (run === seq) box().replaceChildren(el('p', { textContent: 'آمار بارگذاری نشد. اتصال را بررسی کنید.' }));
    }
  }
  return { refresh };
})();
