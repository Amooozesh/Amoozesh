'use strict';
/* کادرهای بخش آموزش: اینتر به کادر بعدی + دکمه‌ی گفتن متن (ویس به متن) */
(function () {
  const HINT = 'برای گفتن متن، از میکروفن کیبورد گوشی استفاده کنید.';
  const roots = ['screen', 'tr-extra'].map((id) => document.getElementById(id));
  let mics = [];

  const isSearch = (f) => /جستجو/.test(f.placeholder || '');
  // نام کاربری، رمز و کد (چپ‌به‌راست) دکمه‌ی ویس ندارند
  const wantsMic = (f) => (f.tagName === 'TEXTAREA' || f.type === 'text') && f.dir !== 'ltr' && !isSearch(f);

  function addMic(field) {
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'tr-mic', textContent: '🎙️' });
    button.setAttribute('aria-label', 'شروع گفتن');
    const status = Object.assign(document.createElement('span'), { className: 'mic-status' });
    const wrap = Object.assign(document.createElement('span'), { className: 'tr-field' });
    field.replaceWith(wrap);
    wrap.append(field, button, status);
    field.addEventListener('input', () => {
      if (field.maxLength > 0 && field.value.length > field.maxLength) field.value = field.value.slice(0, field.maxLength);
    });
    const voice = Voice.attach({ textarea: field, button, status });
    mics.push({ field, stop: voice.stop });
  }

  function enhance(root) {
    const voice = Voice.supported();
    let first = null;
    root.querySelectorAll('input, textarea').forEach((f) => {
      if (f.tagName === 'INPUT' && f.type !== 'file') f.enterKeyHint = 'next';
      if (f.dataset.ready || !wantsMic(f)) return;
      f.dataset.ready = '1';
      if (voice) addMic(f); else first = first || f;
    });
    if (first && !root.querySelector('.mic-hint')) first.before(Object.assign(document.createElement('span'), { className: 'mic-hint', textContent: HINT }));
  }

  for (const root of roots) {
    new MutationObserver(() => {
      mics = mics.filter((m) => { if (m.field.isConnected) return true; m.stop(); return false; });
      enhance(root);
    }).observe(root, { childList: true, subtree: true });

    root.addEventListener('keydown', (e) => {
      const f = e.target;
      if (e.key !== 'Enter' || e.isComposing || f.tagName !== 'INPUT' || f.type === 'file') return;
      e.preventDefault();
      const all = [...root.querySelectorAll('input:not([type=file]), textarea, select')];
      const next = isSearch(f) ? null : all[all.indexOf(f) + 1];
      if (next) next.focus(); else f.blur();
    });
  }
})();
