'use strict';
window.ExcelImport = (function () {
  const COLS = [['name', 'اسم محصول *'], ['brand', 'برند'], ['sizes', 'حجم'], ['category', 'دسته']];
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

  function open(db, me, page, back, done) {
    const area = el('div', {});
    const file = el('input', { type: 'file', accept: '.xlsx,.xls,.csv', onchange: async () => {
      try {
        const wb = XLSX.read(await file.files[0].arrayBuffer(), { type: 'array' });
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }).filter((r) => r.join('').trim());
        if (rows.length < 2) throw new Error();
        mapping(rows);
      } catch (e) { area.textContent = 'فایل خوانده نشد یا ردیفی ندارد.'; }
    } });

    function mapping([head, ...body]) {
      const saved = JSON.parse(localStorage.getItem('import-map') || '{}');
      const selects = COLS.map(([k]) => {
        const s = el('select', {}, el('option', { value: '', textContent: 'ندارم' }),
          ...head.map((h, i) => el('option', { value: i, textContent: String(h) || 'ستون ' + (i + 1) })));
        const i = head.indexOf(saved[k]); if (i >= 0) s.value = i;
        s.onchange = preview; return s;
      });
      const table = el('table', {}), go = el('button', { type: 'button', className: 'btn', onclick: save });
      const read = () => body.map((r) => Object.fromEntries(COLS.map(([k], n) => [k, selects[n].value === '' ? '' : String(r[selects[n].value]).trim()])))
        .filter((x) => x.name);
      function preview() {
        const data = read();
        table.replaceChildren(...[Object.fromEntries(COLS), ...data.slice(0, 3)].map((x) => el('tr', {}, ...COLS.map(([k]) => el('td', { textContent: x[k] })))));
        go.textContent = 'ثبت ' + data.length + ' محصول'; go.disabled = !data.length;
      }
      async function save() {
        go.disabled = true;
        const r = await db.from('products').insert(read().map((x) => ({ ...x, company_id: me.company_id })));
        if (r.error) { go.disabled = false; return alert('ثبت نشد.'); }
        localStorage.setItem('import-map', JSON.stringify(Object.fromEntries(COLS.map(([k], n) => [k, head[selects[n].value]]))));
        done();
      }
      area.replaceChildren(...COLS.map(([, t], n) => el('label', {}, t, selects[n])), table, go);
      preview();
    }
    const sample = () => {
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([COLS.map(([, t]) => t.replace(' *', '')), ['شامپو نمونه', 'برند', '۲۵۰', 'مو']]), 'محصولات');
      XLSX.writeFile(wb, 'sample.xlsx');
    };
    page('ورود از اکسل', back, el('button', { type: 'button', className: 'ghost dark', textContent: 'دانلود فایل نمونه', onclick: sample }), file, area);
  }
  return { open };
})();
