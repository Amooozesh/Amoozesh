'use strict';
/* دکمه‌ی برگشت گوشی: هر صفحه‌ی باز آموزش را می‌بندد و به خانه برمی‌گرداند */
(function () {
  const root = document.getElementById('screen');
  let skip = false;
  if (/Android/i.test(navigator.userAgent)) document.body.classList.add('phone-back');
  const mine = () => !!(history.state && history.state.tr);
  function leave() {
    if (window.Practice) window.Practice.cleanup();
    root.replaceChildren();
    if (window.Dashboard) window.Dashboard.refresh();
  }
  new MutationObserver(() => {
    if (!root.hidden) { if (!mine()) history.pushState({ tr: true }, ''); return; }
    leave();
    if (mine()) { skip = true; history.back(); }
  }).observe(root, { attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('popstate', (e) => {
    if (skip) { skip = false; e.stopImmediatePropagation(); return; }
    if (root.hidden) return;
    e.stopImmediatePropagation();
    root.hidden = true;
    if (window.AppNav) window.AppNav.show('home');
  }, true);
})();
