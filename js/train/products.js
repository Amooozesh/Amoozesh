'use strict';
window.Products = (function () {
  const BOXES = [['why_diff', 'تفاوت'], ['why_choice', 'انتخاب'], ['offer', 'سود و آفر']];
  const FIELDS = [['name', 'اسم محصول *'], ['brand', 'برند'], ['category', 'دسته'], ['sizes', 'حجم‌ها'], ['suited', 'مناسب چه کسی'],
    ...BOXES, ['usage', 'روش مصرف'], ['qa', 'پرسش و پاسخ (هر خط: سؤال | جواب)'], ['objections', 'تمرین فروش (هر خط: حرف مغازه‌دار | جواب نمونه)']];
  const LONG = ['usage', 'qa', 'objections'];
  let db, me, root, list = [];

  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  const btn = (text, onclick, cls) => el('button', { type: 'button', textContent: text, onclick, className: cls || 'btn' });
  const box = (title, ...kids) => el('section', { className: 'box' }, el('h3', { textContent: title }), ...kids);
  const row = (k, v) => v ? el('p', {}, el('small', { textContent: k + ': ' }), v) : null;
  const manager = () => me.role === 'manager';

  function page(title, back, ...kids) {
    root.replaceChildren(el('header', {}, el('b', { textContent: title }), btn('بازگشت', back, 'ghost')), el('div', { className: 'pad' }, ...kids));
    window.scrollTo(0, 0);
  }
  const close = () => { root.hidden = true; };

  async function open(database, member) {
    db = database; me = member; root = document.getElementById('screen');
    root.hidden = false;
    page('محصولات', close, el('p', { textContent: 'در حال بارگذاری…' }));
    const r = await db.from('products').select('*').order('name');
    if (r.error) return page('محصولات', close, el('p', { textContent: 'بارگذاری نشد.' }));
    list = r.data; showList();
  }
  const reload = () => open(db, me);

  function showList() {
    const items = el('div', {});
    const draw = (q) => {
      const found = list.filter((p) => (p.name + ' ' + p.brand + ' ' + p.category).includes(q));
      items.replaceChildren(...(found.length ? found.map((p) => btn(p.name + (p.brand ? ' · ' + p.brand : ''), () => detail(p), 'item'))
        : [el('p', { textContent: 'محصولی پیدا نشد.' })]));
    };
    draw('');
    page('محصولات', close,
      el('input', { placeholder: 'جستجوی محصول', oninput: (e) => draw(e.target.value.trim()) }),
      manager() ? btn('+ افزودن محصول', () => form({})) : null,
      manager() ? btn('ورود از اکسل', () => window.ExcelImport.open(db, me, page, showList, reload), 'ghost dark') : null,
      items);
  }

  async function url(path) {
    if (!path) return null;
    const r = await db.storage.from('media').createSignedUrl(path, 3600);
    return r.error ? null : r.data.signedUrl;
  }
  const pairs = (text) => (text || '').split('\n').filter((l) => l.trim()).map((l) => { const [q, ...a] = l.split('|'); return [q.trim(), a.join('|').trim()]; });

  async function detail(p) {
    const [photo, voice] = await Promise.all([url(p.photo_path), url(p.voice_path)]);
    const why = BOXES.map(([k, t]) => row(t, p[k])).filter(Boolean);
    page('آموزش محصول', showList,
      box(p.name, photo ? el('img', { src: photo, alt: p.name }) : null, row('برند', p.brand), row('دسته', p.category), row('حجم', p.sizes), row('مناسب', p.suited)),
      voice ? box('توضیح شرکت را بشنوید', el('audio', { controls: true, preload: 'none', src: voice })) : null,
      why.length ? box('چرا مغازه‌دار بخرد؟', ...why) : null,
      p.usage ? box('روش مصرف', el('p', { textContent: p.usage })) : null,
      p.qa ? box('پرسش و پاسخ', ...pairs(p.qa).map(([q, a]) => el('details', {}, el('summary', { textContent: q }), el('p', { textContent: a })))) : null,
      manager() ? btn('ویرایش', () => form(p), 'ghost dark') : null,
      manager() ? btn('حذف محصول', () => remove(p), 'ghost danger') : null);
  }

  async function remove(p) {
    if (!confirm('«' + p.name + '» حذف شود؟')) return;
    const r = await db.from('products').delete().eq('id', p.id);
    if (r.error) return alert('حذف نشد.');
    const files = [p.photo_path, p.voice_path].filter(Boolean);
    if (files.length) await db.storage.from('media').remove(files);
    reload();
  }

  async function shrink(file) {
    const img = await createImageBitmap(file);
    const k = Math.min(1, 900 / Math.max(img.width, img.height));
    const c = el('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.75));
  }

  async function upload(blob, ext) {
    const path = me.company_id + '/' + crypto.randomUUID() + '.' + ext;
    const r = await db.storage.from('media').upload(path, blob, { contentType: blob.type });
    if (r.error) throw r.error;
    return path;
  }

  function form(p) {
    const inputs = FIELDS.map(([k, t]) => [k, el(LONG.includes(k) ? 'textarea' : 'input', { value: p[k] || '', rows: 3 }), t]);
    const photo = el('input', { type: 'file', accept: 'image/*' });
    const voice = el('input', { type: 'file', accept: 'audio/*' });
    const save = btn('ذخیره', async () => {
      const data = Object.fromEntries(inputs.map(([k, i]) => [k, i.value.trim()]));
      if (!data.name) return alert('اسم محصول را بنویسید.');
      const v = voice.files[0];
      if (v && v.size > 3 * 1024 * 1024) return alert('ویس باید کمتر از ۳ مگابایت باشد.');
      save.disabled = true;
      try {
        if (photo.files[0]) data.photo_path = await upload(await shrink(photo.files[0]), 'jpg');
        if (v) data.voice_path = await upload(v, (v.name.split('.').pop() || 'm4a').toLowerCase());
        const r = p.id ? await db.from('products').update(data).eq('id', p.id)
          : await db.from('products').insert({ ...data, company_id: me.company_id });
        if (r.error) throw r.error;
        const old = [data.photo_path && p.photo_path, data.voice_path && p.voice_path].filter(Boolean);
        if (old.length) await db.storage.from('media').remove(old);
        reload();
      } catch (e) { save.disabled = false; alert('ذخیره نشد. اتصال و نوع فایل را بررسی کنید.'); }
    });
    page(p.id ? 'ویرایش محصول' : 'افزودن محصول', showList,
      ...inputs.map(([, i, t]) => el('label', {}, t, i)),
      el('label', {}, 'عکس', photo), el('label', {}, 'ویس شرکت (تا ۳ مگابایت)', voice), save);
  }
  return { open };
})();
