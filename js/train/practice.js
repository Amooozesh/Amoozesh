'use strict';
/* تمرین فروش: صدا فقط در حافظه‌ی گوشی است و جایی ارسال یا ذخیره نمی‌شود */
window.Practice = (function () {
  let db, me, root, rec, stream, audioUrl;
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  const btn = (text, onclick, cls) => el('button', { type: 'button', textContent: text, onclick, className: cls || 'btn' });
  const box = (title, ...kids) => el('section', { className: 'box' }, el('h3', { textContent: title }), ...kids);
  const say = (t) => el('p', { textContent: t });

  function cleanup() {
    if (rec && rec.state !== 'inactive') { rec.onstop = null; rec.stop(); }
    if (stream) stream.getTracks().forEach((t) => t.stop());
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    rec = stream = audioUrl = null;
  }
  function page(title, back, ...kids) {
    cleanup();
    root.replaceChildren(el('header', {}, el('b', { textContent: title }), btn('بازگشت', back, 'ghost')), el('div', { className: 'pad' }, ...kids.filter(Boolean)));
    window.scrollTo(0, 0);
  }
  const close = () => { cleanup(); root.hidden = true; };

  async function open(database, member) {
    db = database; me = member; root = document.getElementById('screen');
    root.hidden = false;
    list();
  }

  async function list() {
    page('تمرین فروش', close, say('در حال بارگذاری…'));
    const r = await db.from('products').select('id,name,objections').neq('objections', '').order('name');
    if (r.error) return page('تمرین فروش', close, say('بارگذاری نشد.'));
    page('تمرین فروش', close,
      btn(me.role === 'manager' ? 'جواب‌های فروشنده‌ها' : 'جواب‌ها و نظر مدیر', answers, 'ghost dark'),
      ...(r.data.length ? r.data.map((p) => btn(p.name, () => step(p, 0), 'item')) : [say('هنوز تمرینی ثبت نشده است.')]));
  }

  function step(product, i) {
    const lines = product.objections.split('\n').filter((l) => l.trim());
    const [sentence, ...rest] = lines[i].split('|');
    const sample = rest.join('|').trim();
    const player = el('audio', { controls: true, hidden: true });
    const answer = el('div', {});
    const note = el('small', { textContent: '🔒 صدا فقط روی گوشی شما می‌ماند' });
    const reveal = () => answer.replaceChildren(box('جواب نمونه', say(sample || 'جواب نمونه ثبت نشده است.')));
    const record = btn('🎙️ ضبط جواب من', async () => {
      if (rec && rec.state === 'recording') return rec.stop();
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!record.isConnected) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        const chunks = [], r = new MediaRecorder(s);
        rec = r;
        r.ondataavailable = (e) => chunks.push(e.data);
        r.onstop = () => {
          s.getTracks().forEach((t) => t.stop());
          if (audioUrl) URL.revokeObjectURL(audioUrl);
          audioUrl = URL.createObjectURL(new Blob(chunks, { type: r.mimeType }));
          player.src = audioUrl; player.hidden = false;
          record.textContent = '🎙️ ضبط دوباره'; reveal();
        };
        r.start(); record.textContent = '⏹ پایان ضبط';
        setTimeout(() => { if (r.state === 'recording') r.stop(); }, 30000);
      } catch (e) { note.textContent = 'دسترسی به میکروفن داده نشد.'; }
    });
    const text = el('textarea', { rows: 3, maxLength: 1000, placeholder: 'جوابتان را بنویسید…' });
    const send = btn('ارسال متن برای مدیر', async () => {
      if (!text.value.trim()) return;
      send.disabled = true;
      const r = await db.from('practice_answers').insert({ company_id: me.company_id, user_id: me.user_id, product_name: product.name, sentence: sentence.trim(), answer: text.value.trim() });
      if (r.error) { send.disabled = false; return alert('ارسال نشد.'); }
      send.textContent = 'ارسال شد ✓';
    }, 'ghost dark');
    page('تمرین ' + (i + 1) + ' از ' + lines.length, list,
      box('مغازه‌دار می‌گوید', say('«' + sentence.trim() + '»')),
      box('۱. جواب خودتان را بگویید', record, player, note, btn('بدون ضبط، جواب نمونه را ببینم', reveal, 'ghost dark')),
      answer,
      box('۲. نظر مدیر (اختیاری)', text, send),
      i + 1 < lines.length ? btn('جمله بعدی', () => step(product, i + 1)) : btn('پایان', list));
  }

  async function answers() {
    page('جواب‌ها', list, say('در حال بارگذاری…'));
    const r = await db.from('practice_answers').select('*, members(full_name)').order('created_at', { ascending: false }).limit(50);
    if (r.error) return page('جواب‌ها', list, say('بارگذاری نشد.'));
    page('جواب‌ها', list, ...(r.data.length ? r.data.map((a) => {
      const reply = el('textarea', { rows: 2, value: a.feedback, placeholder: 'نظر شما' });
      const save = btn('ثبت نظر', async () => {
        const u = await db.from('practice_answers').update({ feedback: reply.value.trim() }).eq('id', a.id);
        save.textContent = u.error ? 'ثبت نشد، دوباره' : 'ثبت شد ✓';
      }, 'ghost dark');
      return box((a.members ? a.members.full_name : '') + ' · ' + a.product_name, say('«' + a.sentence + '»'), say(a.answer),
        ...(me.role === 'manager' ? [reply, save] : [say('نظر مدیر: ' + (a.feedback || 'هنوز ثبت نشده'))]));
    }) : [say('هنوز جوابی ثبت نشده است.')]));
  }
  function openAnswers(database, member) {
    db = database; me = member; root = document.getElementById('screen');
    root.hidden = false;
    answers();
  }
  return { open, openAnswers, cleanup };
})();
