'use strict';
window.Experience = (function () {
  let db, me, root;
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  const btn = (text, onclick, cls) => el('button', { type: 'button', textContent: text, onclick, className: cls || 'btn' });
  const box = (title, ...kids) => el('section', { className: 'box' }, el('h3', { textContent: title }), ...kids);
  const say = (t) => el('p', { textContent: t });
  const manager = () => me.role === 'manager';
  const fail = () => alert('انجام نشد. اتصال را بررسی کنید.');
  // کلید ماه شمسی مثل 1405-10
  const monthKey = () => {
    const p = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', { year: 'numeric', month: '2-digit' }).formatToParts(new Date());
    const v = (t) => p.find((x) => x.type === t).value;
    return v('year') + '-' + v('month');
  };
  const NAMES = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
  const label = (k) => NAMES[Number(k.slice(5)) - 1] + ' ' + k.slice(0, 4);

  function page(title, back, ...kids) {
    root.replaceChildren(el('header', {}, el('b', { textContent: title }), btn('بازگشت', back, 'ghost')), el('div', { className: 'pad' }, ...kids.filter(Boolean)));
    window.scrollTo(0, 0);
  }
  const close = () => { root.hidden = true; };
  function open(database, member) {
    db = database; me = member; root = document.getElementById('screen');
    root.hidden = false;
    list();
  }

  const card = (x, ...extra) => box((x.members ? x.members.full_name : '') + ' · ' + x.product_name,
    say('«' + x.sentence + '»'), say(x.action), ...extra);

  async function list() {
    page('تجربه ماه', close, say('در حال بارگذاری…'));
    const r = await db.from('experiences').select('*, members!experiences_user_id_fkey(full_name), votes(user_id)').order('id', { ascending: false }).limit(500);
    if (r.error) return page('تجربه ماه', close, say('بارگذاری نشد.'));
    const now = monthKey();
    const approved = r.data.filter((x) => x.approved);
    const current = approved.filter((x) => x.month === now).sort((a, b) => b.votes.length - a.votes.length);
    const winners = [...new Set(approved.filter((x) => x.month < now).map((x) => x.month))].sort().reverse().map((m) => {
      const inMonth = approved.filter((x) => x.month === m);
      const top = Math.max(...inMonth.map((x) => x.votes.length));
      return top ? inMonth.filter((x) => x.votes.length === top).map((x) => card(x, say('🏆 برنده ' + label(m) + ' · ' + top + ' رأی'))) : [];
    }).flat();
    const pending = r.data.filter((x) => !x.approved);
    const voteCard = (x) => {
      const mine = x.votes.some((v) => v.user_id === me.user_id);
      const vote = x.user_id === me.user_id ? say('تجربه شما') : btn(mine ? '✓ رأی من' : '👍 رأی می‌دهم', async () => {
        vote.disabled = true;
        const u = await db.from('votes').upsert({ user_id: me.user_id, experience_id: x.id, company_id: me.company_id, month: x.month }, { onConflict: 'user_id,month' });
        if (u.error) fail(); else list();
      }, 'ghost dark');
      return card(x, say(x.votes.length + ' رأی'), vote,
        manager() ? btn('حذف', () => remove(x), 'ghost danger') : null);
    };
    page('بهترین تجربه ' + label(now), close,
      btn('+ ثبت تجربه من', form),
      manager() && pending.length ? el('h3', { textContent: 'منتظر تأیید (' + pending.length + ')' }) : null,
      ...(manager() ? pending.map((x) => card(x, btn('تأیید و انتشار', async () => {
        const u = await db.from('experiences').update({ approved: true }).eq('id', x.id);
        if (u.error) fail(); else list();
      }), btn('رد', () => remove(x), 'ghost danger'))) : []),
      el('p', { textContent: 'هر نفر در ماه یک رأی دارد و می‌تواند آن را عوض کند.' }),
      ...(current.length ? current.map(voteCard) : [say('هنوز تجربه‌ای منتشر نشده است.')]),
      winners.length ? el('h3', { textContent: 'برنده‌های قبلی' }) : null, ...winners);
  }

  async function remove(x) {
    if (!confirm('این تجربه حذف شود؟')) return;
    const r = await db.from('experiences').delete().eq('id', x.id);
    if (r.error) fail(); else list();
  }

  function form() {
    const product = el('input', { maxLength: 120 }), sentence = el('input', { maxLength: 200 }), action = el('textarea', { rows: 4, maxLength: 1000 });
    const send = btn('ثبت', async () => {
      const data = { product_name: product.value.trim(), sentence: sentence.value.trim(), action: action.value.trim() };
      if (Object.values(data).some((v) => !v)) return alert('هر سه قسمت را پر کنید.');
      send.disabled = true;
      const r = await db.from('experiences').insert({ ...data, company_id: me.company_id, user_id: me.user_id, month: monthKey() });
      if (r.error) { send.disabled = false; return fail(); }
      alert('ثبت شد و بعد از تأیید مدیر منتشر می‌شود.');
      list();
    });
    page('ثبت تجربه من', list, el('label', {}, '۱. کدام محصول؟', product), el('label', {}, '۲. مغازه‌دار چه گفت؟', sentence),
      el('label', {}, '۳. چه کردید که خرید؟', action), say('اسم مغازه یا مشتری را ننویسید.'), send);
  }
  return { open };
})();
