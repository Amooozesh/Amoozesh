'use strict';
window.Quiz = (function () {
  let db, me, root;
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  const btn = (text, onclick, cls) => el('button', { type: 'button', textContent: text, onclick, className: cls || 'btn' });
  const box = (title, ...kids) => el('section', { className: 'box' }, el('h3', { textContent: title }), ...kids);
  const say = (t) => el('p', { textContent: t });
  const manager = () => me.role === 'manager';
  function page(title, back, ...kids) {
    root.replaceChildren(el('header', {}, el('b', { textContent: title }), btn('بازگشت', back, 'ghost')), el('div', { className: 'pad' }, ...kids.filter(Boolean)));
    window.scrollTo(0, 0);
  }
  const close = () => { root.hidden = true; };
  const fail = () => alert('انجام نشد. اتصال را بررسی کنید.');

  function open(database, member) {
    db = database; me = member; root = document.getElementById('screen');
    root.hidden = false;
    list();
  }

  const fa = (n) => Number(n).toLocaleString('fa-IR', { useGrouping: false });
  async function list() {
    page('آزمون‌ها', close, say('در حال بارگذاری…'));
    const mine = db.from('attempts').select('*');
    const [q, a, m] = await Promise.all([
      db.from('quizzes').select('*, questions(count)').order('id', { ascending: false }),
      manager() ? mine : mine.eq('user_id', me.user_id),
      manager() ? db.from('members').select('user_id, active, role') : { data: [] }]);
    if (q.error || a.error || m.error) return page('آزمون‌ها', close, say('بارگذاری نشد.'));
    const sellers = new Set(m.data.filter((x) => x.role === 'seller' && x.active).map((x) => x.user_id));
    const counted = manager() ? a.data.filter((x) => sellers.has(x.user_id)) : a.data;
    const live = new Set(q.data.filter((x) => x.published).map((x) => x.id));
    const done = counted.filter((x) => x.done && live.has(x.quiz_id));
    const mean = done.length ? fa(Math.round(done.reduce((t, x) => t + (x.total ? x.score / x.total : 0), 0) / done.length * 100)) + '٪' : '—';
    const items = q.data.map((quiz, i) => {
      const at = a.data.find((x) => x.quiz_id === quiz.id), n = quiz.questions[0].count;
      const taken = done.filter((x) => x.quiz_id === quiz.id).length;
      const state = manager() ? (quiz.published ? fa(taken) + ' از ' + fa(sellers.size) + ' نفر' : 'پیش‌نویس')
        : !at ? 'شروع' : at.done ? 'انجام شد: ' + fa(at.score) + ' از ' + fa(at.total) : 'ادامه';
      const share = manager() ? (sellers.size ? taken / sellers.size : 0)
        : !at ? 0 : at.done ? 1 : n ? Object.keys(at.answers).length / n : 0;
      const bar = el('u', {}); bar.style.width = Math.round(share * 100) + '%';
      const card = btn('', () => (manager() ? edit(quiz) : start(quiz, at)), 'item qz');
      card.append(el('i', { textContent: fa(i + 1) }),
        el('div', {}, el('b', { textContent: quiz.title }), el('small', { textContent: fa(n) + ' سؤال · ' + state }), el('span', {}, bar)));
      return card;
    });
    const stats = [[fa(manager() ? q.data.length : live.size), 'آزمون'],
      [fa(manager() ? sellers.size : done.length), manager() ? 'فروشنده' : 'انجام‌شده'], [mean, 'میانگین']];
    page('آزمون‌ها', close,
      el('div', { className: 'qz-stats' }, ...stats.map(([v, t]) => el('div', {}, el('b', { textContent: v }), el('small', { textContent: t })))),
      ...(items.length ? items : [say('هنوز آزمونی نیست.')]),
      manager() ? btn('+ ساخت آزمون', create, 'btn qz-new') : null);
  }

  async function start(quiz, attempt) {
    const r = await db.from('questions').select('*').eq('quiz_id', quiz.id).order('id');
    if (r.error || !r.data.length) return fail();
    const answers = attempt ? { ...attempt.answers } : {};
    if (attempt && attempt.done) return result(quiz, r.data, answers);
    ask(quiz, r.data, answers);
  }

  const save = (quiz, answers, done, score, total) =>
    db.from('attempts').upsert({ quiz_id: quiz.id, user_id: me.user_id, company_id: me.company_id, answers, done, score, total });

  function ask(quiz, questions, answers) {
    const i = questions.findIndex((q) => !(q.id in answers));
    if (i < 0) return finish(quiz, questions, answers);
    const q = questions[i];
    let chosen = null;
    const next = btn(i + 1 < questions.length ? 'سؤال بعدی' : 'دیدن نتیجه', async () => {
      next.disabled = true;
      answers[q.id] = chosen;
      const r = await save(quiz, answers, false, 0, questions.length);
      if (r.error) { delete answers[q.id]; next.disabled = false; return fail(); }
      ask(quiz, questions, answers);
    });
    next.disabled = true;
    const options = q.options.map((text, n) => btn(text, (e) => {
      chosen = n; next.disabled = false;
      options.forEach((o) => o.classList.toggle('on', o === e.currentTarget));
    }, 'item'));
    page('سؤال ' + (i + 1) + ' از ' + questions.length, list,
      el('progress', { max: questions.length, value: i }), box(quiz.title, say(q.body)), ...options, next,
      say('می‌توانید خارج شوید و بعداً از همین‌جا ادامه دهید.'));
  }

  const scoreOf = (questions, answers) => questions.filter((q) => answers[q.id] === q.correct).length;
  async function finish(quiz, questions, answers) {
    const r = await save(quiz, answers, true, scoreOf(questions, answers), questions.length);
    if (r.error) return fail();
    result(quiz, questions, answers);
  }

  function result(quiz, questions, answers) {
    const wrong = questions.filter((q) => answers[q.id] !== q.correct);
    page('نتیجه', list, box(quiz.title, say(scoreOf(questions, answers) + ' درست از ' + questions.length)),
      ...wrong.map((q) => box(q.body, say('جواب درست: ' + q.options[q.correct]))),
      btn('آزمون دوباره', async () => {
        const r = await save(quiz, {}, false, 0, questions.length);
        if (r.error) return fail();
        ask(quiz, questions, {});
      }));
  }

  function create() {
    const title = el('input', { placeholder: 'نام آزمون', maxLength: 120 });
    page('ساخت آزمون', list, title, btn('ادامه و افزودن سؤال', async () => {
      if (!title.value.trim()) return;
      const r = await db.from('quizzes').insert({ company_id: me.company_id, title: title.value.trim() }).select().single();
      if (r.error) return fail();
      edit(r.data);
    }));
  }

  async function edit(quiz) {
    const [q, a] = await Promise.all([
      db.from('questions').select('*').eq('quiz_id', quiz.id).order('id'),
      db.from('attempts').select('*, members(full_name)').eq('quiz_id', quiz.id)]);
    if (q.error || a.error) return fail();
    const body = el('textarea', { rows: 2, placeholder: 'متن سؤال' });
    const opts = [0, 1, 2, 3].map((n) => el('input', { placeholder: 'گزینه ' + (n + 1) + (n > 1 ? ' (اختیاری)' : '') }));
    const correct = el('select', {}, ...opts.map((_, n) => el('option', { value: n, textContent: 'گزینه ' + (n + 1) })));
    const add = btn('+ افزودن سؤال', async () => {
      const filled = opts.map((o, n) => [n, o.value.trim()]).filter(([, v]) => v);
      const right = filled.findIndex(([n]) => n === Number(correct.value));
      if (!body.value.trim() || filled.length < 2 || right < 0) return alert('متن سؤال، حداقل دو گزینه و گزینه درست را وارد کنید.');
      add.disabled = true;
      const r = await db.from('questions').insert({ quiz_id: quiz.id, company_id: me.company_id, body: body.value.trim(), options: filled.map(([, v]) => v), correct: right });
      if (r.error) { add.disabled = false; return fail(); }
      edit(quiz);
    }, 'ghost dark');
    page(quiz.title, list,
      ...q.data.map((x, i) => box('سؤال ' + (i + 1), say(x.body), say('درست: ' + x.options[x.correct]), btn('حذف سؤال', async () => {
        if (!confirm('این سؤال حذف شود؟')) return;
        const r = await db.from('questions').delete().eq('id', x.id);
        if (r.error) fail(); else edit(quiz);
      }, 'ghost danger'))),
      box('سؤال تازه', body, ...opts, el('label', {}, 'گزینه درست', correct), add),
      btn(quiz.published ? 'برداشتن از انتشار' : 'انتشار آزمون', async () => {
        if (!quiz.published && !q.data.length) return alert('اول سؤال اضافه کنید.');
        const r = await db.from('quizzes').update({ published: !quiz.published }).eq('id', quiz.id);
        if (r.error) fail(); else list();
      }),
      a.data.length ? box('نمره فروشنده‌ها', ...a.data.map((x) => say((x.members ? x.members.full_name : '') + ': ' + (x.done ? x.score + ' از ' + x.total : 'نیمه‌تمام')))) : null,
      btn('حذف آزمون', async () => {
        if (!confirm('آزمون و نمره‌هایش حذف شود؟')) return;
        const r = await db.from('quizzes').delete().eq('id', quiz.id);
        if (r.error) fail(); else list();
      }, 'ghost danger'));
  }
  function resume(database, member, quiz, attempt) {
    db = database; me = member; root = document.getElementById('screen');
    root.hidden = false;
    start(quiz, attempt);
  }
  return { open, resume };
})();
