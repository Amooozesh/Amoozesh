'use strict';
/* کد شرکت (مدیر تازه) و پنل مالک برای اشتراک شرکت‌ها */
window.Company = (function () {
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  const btn = (text, onclick) => el('button', { type: 'button', textContent: text, onclick });
  async function run(db, name, args) {
    const r = await db.rpc(name, args);
    if (r.error) { alert(r.error.message); return null; }
    return r.data === null ? true : r.data;
  }
  function joinBox(db) {
    const code = el('input', { placeholder: 'کد شرکت' }), name = el('input', { placeholder: 'نام شما' });
    return el('div', {}, el('b', { textContent: 'مدیر شرکت هستید؟ کد شرکت را وارد کنید' }), name, code, btn('ثبت', async () => {
      if (await run(db, 'claim_company', { p_code: code.value.trim(), p_name: name.value.trim() })) location.reload();
    }));
  }
  async function owner(db) {
    const root = document.getElementById('screen');
    const rows = await run(db, 'owner_companies');
    if (!rows) return;
    const name = el('input', { placeholder: 'نام شرکت' }), code = el('input', { placeholder: 'کد شرکت (حداقل ۶ حرف)', dir: 'ltr' });
    root.hidden = false;
    root.replaceChildren(el('header', {}, el('b', { textContent: 'شرکت‌ها و اشتراک' }), btn('بازگشت', () => { root.hidden = true; })),
      el('div', { className: 'pad' },
        el('section', { className: 'box' }, el('h3', { textContent: 'شرکت تازه (۱۴ روز آزمایشی)' }), name, code, btn('ساخت', async () => {
          if (await run(db, 'owner_add_company', { p_name: name.value.trim(), p_code: code.value.trim() })) owner(db);
        })),
        ...(Array.isArray(rows) ? rows : []).map((c) => el('section', { className: 'box' }, el('h3', { textContent: c.name }),
          el('p', { textContent: 'کد: ' + (c.code || '—') + ' · پایان: ' + (c.expires_at ? new Date(c.expires_at).toLocaleDateString('fa-IR') : 'نامحدود') }),
          btn('+۳۰ روز', async () => { if (await run(db, 'owner_extend', { p_id: c.id, p_days: 30 })) owner(db); }),
          btn('قطع اشتراک', async () => { if (confirm('قطع شود؟') && await run(db, 'owner_extend', { p_id: c.id, p_days: 0 })) owner(db); })))));
  }
  return { joinBox, owner };
})();
