'use strict';
window.Team = (function () {
  let db, me, root;
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  const btn = (text, onclick, cls) => el('button', { type: 'button', textContent: text, onclick, className: cls || 'btn' });
  const box = (title, ...kids) => el('section', { className: 'box' }, el('h3', { textContent: title }), ...kids);
  const close = () => location.reload();

  async function call(body) {
    const r = await db.functions.invoke('team', { body });
    const error = r.error ? 'تابع سرور در دسترس نیست.' : r.data.error;
    if (error) alert(error);
    return !error;
  }
  async function open(database, member) {
    db = database; me = member; root = document.getElementById('screen');
    root.hidden = false;
    const [m, n] = await Promise.all([
      db.from('members').select('user_id, full_name, active, role').order('full_name'),
      db.from('news').select('*').order('created_at', { ascending: false })]);
    if (m.error || n.error) { alert('بارگذاری نشد.'); return close(); }
    const name = el('input', {}), user = el('input', { dir: 'ltr', autocapitalize: 'none' }), pass = el('input', { dir: 'ltr' });
    const add = btn('ساخت حساب', async () => {
      add.disabled = true;
      if (await call({ action: 'add', name: name.value, username: user.value, password: pass.value })) { alert('حساب ساخته شد.'); open(db, me); }
      else add.disabled = false;
    });
    const news = el('textarea', { rows: 2, maxLength: 300, placeholder: 'متن خبر' });
    const post = btn('انتشار خبر', async () => {
      if (!news.value.trim()) return;
      const r = await db.from('news').insert({ company_id: me.company_id, body: news.value.trim() });
      if (r.error) alert('ثبت نشد.'); else open(db, me);
    });
    root.replaceChildren(el('header', {}, el('b', { textContent: 'مدیریت' }), btn('بازگشت', close, 'ghost')), el('div', { className: 'pad' },
      box('خبر تازه', news, post, ...n.data.map((x) => btn('حذف: ' + x.body, async () => {
        if (!confirm('خبر حذف شود؟')) return;
        const r = await db.from('news').delete().eq('id', x.id);
        if (r.error) alert('حذف نشد.'); else open(db, me);
      }, 'item'))),
      box('افزودن فروشنده', el('label', {}, 'نام و نام خانوادگی', name), el('label', {}, 'نام کاربری (انگلیسی)', user), el('label', {}, 'رمز (حداقل ۸ حرف)', pass), add),
      ...m.data.filter((x) => x.role === 'seller').map((x) => box(x.full_name + (x.active ? '' : ' (غیرفعال)'),
        btn(x.active ? 'غیرفعال کردن' : 'فعال کردن', async () => {
          if (await call({ action: 'active', user_id: x.user_id, active: !x.active })) open(db, me);
        }, 'ghost dark'),
        btn('تغییر رمز', async () => {
          const p = prompt('رمز تازه (حداقل ۸ حرف)');
          if (p && await call({ action: 'password', user_id: x.user_id, password: p })) alert('رمز عوض شد.');
        }, 'ghost dark')))));
  }
  return { open };
})();
