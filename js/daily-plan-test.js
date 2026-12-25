'use strict';
// تست «برنامه‌ی روزانه» + دیکته‌ی صوتی + جداسازی ماژول‌ها — اجرا: node tests/daily-plan-test.js
const fs = require('fs');
const path = require('path');
globalThis.Utils = require('../js/utils.js');
const D = require('../js/daily-plan-core.js');
const V = require('../js/voice.js');
const rd = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let pass = 0, fail = 0;
const ok = (c, n, d) => { if (c) { pass++; console.log('  ✓', n); } else { fail++; console.log('  ✗ FAIL:', n, d === undefined ? '' : JSON.stringify(d)); } };
const T = '2026-11-16';   // دوشنبه
const clients = [{ id: 1, name: 'علی احمدی' }, { id: 2, name: 'مریم رضایی' }, { id: 3, name: 'رضا کریمی' }, { id: 4, name: 'محمد احمدی' }, { id: 5, name: 'سارا موسوی', stage: 'lost' }];
const P = (t) => D.parse(t, { today: T, clients });

console.log('\n[1] تحلیل متن: تاریخ و ساعت');
let r = P('فردا ساعت ده بازدید پونک با آقای علی احمدی، ظهر زنگ بزن به خانم رضایی');
ok(r.length === 2 && r[0].date === '2026-11-17' && r[0].time === '10:00' && r[0].title === 'بازدید پونک با آقای علی احمدی', 'دو کار از یک جمله', r);
ok(r[1].date === '2026-11-17' && r[1].time === '12:00' && r[1].dateInherited === true, 'تاریخِ گفته‌شده برای کار بعدی می‌ماند + «ظهر» = ۱۲:۰۰', r[1]);
r = P('امروز ساعت ۴ و نیم جلسه با مالک. ساعت ۵ عصر پیگیری قرارداد');
ok(r[0].time === '16:30' && r[1].time === '17:00', 'ساعت ۴ و نیم = ۱۶:۳۰ ؛ ۵ عصر = ۱۷:۰۰', r);
ok(P('ساعت ۹ صبح بازدید')[0].time === '09:00' && P('ساعت ۹ شب شام')[0].time === '21:00' && P('ساعت ۲ ظهر ناهار')[0].time === '14:00', 'صبح/شب/ظهر');
ok(P('ساعت ۸ و ربع صبح جلسه')[0].time === '08:15' && P('ساعت نه و ربع جلسه')[0].time === '09:15' && P('ساعت ۵ و ده دقیقه جلسه')[0].time === '17:10', 'ربع، نیم و دقیقه');
ok(P('ساعت ۱۰:۳۰ امضا')[0].time === '10:30' && P('ساعت بیست و دو تماس')[0].time === '22:00', 'ساعت ۱۰:۳۰ و عدد به حروف مرکب');
ok(P('ساعت ۱۲ شب ارسال فایل')[0].time === '00:00', '۱۲ شب = ۰۰:۰۰');
ok(P('ساعت ۳ بازدید')[0].time === '15:00' && P('ساعت ۱۰ بازدید')[0].time === '10:00', 'بدون کلمه‌ی زمان: ۳ = بعدازظهر، ۱۰ = صبح');
ok(P('عصر تماس')[0].time === '17:00' && P('صبح تماس')[0].time === '09:00', 'فقط «عصر/صبح» = ساعت پیش‌فرض');
ok(P('تماس با مالک')[0].time === null && P('تماس با مالک')[0].date === T, 'بدون تاریخ و ساعت: امروز، بدون ساعت');
ok(P('پس‌فردا تماس')[0].date === '2026-11-18' && P('پس فردا تماس')[0].date === '2026-11-18', 'پس‌فردا');
ok(P('۳ روز دیگر تمدید آگهی')[0].date === '2026-11-19' && P('سه روز دیگه تمدید')[0].date === '2026-11-19', 'N روز دیگر');
ok(P('شنبه بازدید')[0].date === '2026-11-21' && P('جمعه بازدید')[0].date === '2026-11-20' && P('دوشنبه بازدید')[0].date === '2026-11-23', 'روز هفته: نزدیک‌ترین بعدی (هم‌روز = هفته‌ی بعد)');
ok(P('این دوشنبه بازدید')[0].date === T, '«این دوشنبه» اگر همان روز باشد = امروز');
ok(P('هفته‌ی بعد چهارشنبه ساعت ۸ شب شام')[0].date === '2026-11-25', 'چهارشنبه‌ی هفته‌ی بعد (هفته از شنبه شروع می‌شود)');
ok(P('هفته بعد بازدید')[0].date === '2026-11-23', 'هفته بعد = ۷ روز بعد');
ok(P('۲۶ آبان ساعت ۱۰ امضا')[0].date === '2026-11-17' && P('۲۵ آبان امضا')[0].date === T, 'تاریخ شمسی بدون سال');
ok(P('۱۰ آبان امضا')[0].date === '2027-11-01', 'تاریخ شمسیِ گذشته = سال بعد', P('۱۰ آبان امضا')[0]);
ok(P('۱۴۰۵/۰۹/۰۱ جلسه')[0].date === '2026-11-22', 'تاریخ کامل عددی شمسی', P('۱۴۰۵/۰۹/۰۱ جلسه')[0]);

console.log('\n[2] تکه‌تکه کردن');
r = P('شنبه ساعت ۹ صبح بازدید شهرک غرب و بعد ساعت ۱۱ زنگ به محمد احمدی');
ok(r.length === 2 && r[1].date === '2026-11-21' && r[1].time === '11:00', '«و بعد ساعت …» کار تازه است', r);
r = P('فردا\nزنگ به مریم\nبازدید ملک ۱۲۰ متری');
ok(r.length === 2 && r[0].date === '2026-11-17' && r[1].date === '2026-11-17', 'هر خط یک کار؛ «فردا»ی تنها به کارِ بعد می‌چسبد', r);
r = P('فردا ساعت ۲');
ok(r.length === 1 && r[0].date === '2026-11-17' && r[0].time === '14:00' && r[0].title === 'کار ساعت ۱۴:۰۰', 'فقط «فردا ساعت ۲» (بدون عنوان): کار با عنوان پیش‌فرض ساخته می‌شود', r);
ok(P('فردا').length === 1 && P('فردا')[0].title === 'بدون عنوان' && P('   ').length === 0 && P('').length === 0, 'فقط تاریخ: «بدون عنوان»؛ متن خالی: هیچ');
ok(P('و').length === 1 && P('؟؟')[0].title === '؟؟', 'هر متنی کار می‌شود (محدودیتی روی نوشته نیست)');
ok(P('بازدید ملک ۱۲۰ متری')[0].title === 'بازدید ملک ۱۲۰ متری', 'عدد داخل عنوان خراب نمی‌شود');
ok(P('ساعت دو و ده دقیقه بازدید ساعت ده و نیم تماس').length >= 1, 'جمله‌ی درهم کرش نمی‌کند');
ok(P(Array.from({ length: 50 }, (_, i) => 'کار ' + (i + 1)).join('\n')).length === D.MAX_TASKS, 'سقف تعداد کار');

r = D.parse('بازدید پونک', { today: T, defaultDate: '2026-11-20', clients });
ok(r.length === 1 && r[0].date === '2026-11-20', 'کارِ بدون تاریخ → روزی که کاربر روی آن است (defaultDate)', r);
r = D.parse('فردا بازدید و ساعت ۵ زنگ', { today: T, defaultDate: '2026-11-20', clients });
ok(r[0].date === '2026-11-17' && r[1].date === '2026-11-17', '«فردا» همیشه نسبت به امروزِ واقعی و برای کارهای بعدیِ همان جمله هم می‌ماند', r);
ok(D.parse('زنگ به مالک', { today: T, defaultDate: 'خراب' })[0].date === T, 'defaultDate نامعتبر: امروز');

console.log('\n[3] پیدا کردن مشتری');
r = P('زنگ به علی احمدی');
ok(r[0].clientId === 1 && r[0].clientName === 'علی احمدی', 'نام کامل');
ok(P('زنگ به آقای کریمی')[0].clientId === 3 && P('تماس با خانم رضایی')[0].clientId === 2, 'فقط فامیل (با آقای/خانم)');
ok(P('زنگ به احمدی')[0].clientId === null, 'فامیل مشترک بین دو مشتری: حدس نمی‌زند');
ok(P('زنگ به محمد')[0].clientId === 4 && P('زنگ به علی')[0].clientId === 1, 'نام کوچک یکتا');
ok(P('زنگ به سارا موسوی')[0].clientId === null, 'مشتری بسته‌شده (از دست رفته) انتخاب نمی‌شود');
ok(P('جلسه با مالک')[0].clientId === null, 'بدون نام: بدون مشتری');

console.log('\n[4] نمای روز و شمارنده');
const tasks = [
  { id: 1, date: T, time: '10:00', done: false, title: 'a' }, { id: 2, date: T, time: null, done: true, title: 'b' }, { id: 3, date: T, time: '09:00', done: false, title: 'c' },
  { id: 4, date: '2026-11-14', time: null, done: false, title: 'old' }, { id: 5, date: '2026-11-14', time: null, done: true, title: 'oldDone' }, { id: 6, date: '2026-11-17', time: null, done: false, title: 'tomorrow' }
];
const v = D.dayView(tasks, T, T);
ok(v.items.map((x) => x.id).join() === '3,1,2', 'امروز: انجام‌نشده‌ها با ترتیب ساعت، انجام‌شده آخر', v.items.map((x) => x.id));
ok(v.overdue.length === 1 && v.overdue[0].id === 4, 'عقب‌افتاده: فقط انجام‌نشده‌ی روزهای قبل');
ok(v.total === 3 && v.done === 1 && v.pct === 33, 'پیشرفت');
ok(D.dayView(tasks, '2026-11-17', T).overdue.length === 0, 'عقب‌افتاده فقط در نمای «امروز»');
const dc = D.dueCount(tasks, T);
ok(dc.open === 2 && dc.overdue === 1 && dc.total === 3, 'شمارنده‌ی صفحه‌ی امروز', dc);
ok(D.dayLabel(T, T) === 'امروز' && D.dayLabel('2026-11-17', T) === 'فردا' && D.dayLabel('2026-11-15', T) === 'دیروز', 'برچسب روز');

ok(D.timeText('14:00') === '۱۴:۰۰' && D.timeText('09:05') === '۰۹:۰۵' && D.timeText('') === '', 'نمایش ساعت با رقم فارسی (نه «—»)');
ok(Utils.faText('09123334455') === '۰۹۱۲۳۳۳۴۴۵۵', 'شماره‌ی تماس با صفرِ اول و رقم فارسی');
const cardSrc = rd('js/cards.js') + rd('js/card-alert.js');
ok(!/faDigits\((a|w)\.phone\)/.test(cardSrc) && !/faDigits\(Utils\.faDateShort/.test(cardSrc), 'شماره و تاریخ در هشدار و ردیف کارت با faText/مستقیم نمایش داده می‌شوند');

console.log('\n[5] اعتبارسنجی');
const thr = (f) => { try { D.validateTask(f); return null; } catch (e) { return e; } };
ok(thr({ title: 'x', date: '2026-02-31' }) && thr({ title: 'x', date: T, time: '25:00' }), 'تاریخ یا ساعت نامعتبر رد می‌شود');
ok(D.validateTask({ title: '', date: T }).title === 'بدون عنوان' && D.validateTask({ title: 'x'.repeat(300), date: T }).title.length === D.MAX_TITLE, 'عنوان خالی «بدون عنوان» و عنوان بلند کوتاه می‌شود؛ خطا نمی‌دهد');
const vt = D.validateTask({ title: '  بازدید   پونک ', date: T, time: '09:30', clientId: '7', source: 'voice' });
ok(vt.title === 'بازدید پونک' && vt.time === '09:30' && vt.clientId === '7' && vt.source === 'voice', 'نرمال‌سازی');
ok(D.validateTask({ title: 'x', date: T, source: 'hack' }).source === 'text', 'منبع نامعتبر → text');
ok(thr(null) && (() => { try { D.validateTasks([]); } catch (e) { return true; } })(), 'لیست خالی رد می‌شود');

console.log('\n[6] دیکته‌ی صوتی (Voice)');
class Fake {
  constructor() { Fake.last = this; this.started = 0; this.stopped = 0; }
  start() { this.started++; } stop() { this.stopped++; if (this.onend) this.onend(); }
}
const env = { SpeechRecognition: Fake };
ok(V.supported(env) === true && V.supported({}) === false, 'تشخیص پشتیبانی');
const log = { final: [], interim: [], state: [], err: [] };
const ctl = V.create({ env, onFinal: (t) => log.final.push(t), onInterim: (t) => log.interim.push(t), onState: (s) => log.state.push(s), onError: (c, m) => log.err.push([c, m]), setTimeout: () => 1, clearTimeout() {} });
ctl.start();
const rec = Fake.last;
ok(rec.lang === 'fa-IR' && rec.continuous === true && rec.interimResults === true && log.state[0] === 'listening', 'تنظیمات: فارسی، پیوسته، نتیجه‌ی موقت');
const res = (items, idx) => ({ resultIndex: idx || 0, results: items.map(([t, f]) => Object.assign([{ transcript: t }], { isFinal: f })) });
rec.onresult(res([['فردا ساعت ده', false]]));
ok(log.interim[log.interim.length - 1] === 'فردا ساعت ده', 'نتیجه‌ی موقت');
rec.onresult(res([['فردا ساعت ده بازدید', true]]));
rec.onresult(res([['فردا ساعت ده بازدید', true]]));
ok(log.final.length === 1 && log.final[0] === 'فردا ساعت ده بازدید', 'نتیجه‌ی نهایی تکراری دوباره اعلام نمی‌شود');
rec.onend();
ok(rec.started === 2 && ctl.active() === true, 'قطع خودکار مرورگر → ادامه‌ی ضبط');
rec.onerror({ error: 'no-speech' }); rec.onend();
ok(ctl.active() === true && log.err.length === 0, 'سکوت خطا نیست');
rec.onerror({ error: 'not-allowed' });
ok(log.err.length === 1 && /مجاز نیست/.test(log.err[0][1]) && ctl.active() === false, 'دسترسی میکروفون ردشده: پیام فارسی');
rec.onend();
ok(log.state[log.state.length - 1] === 'idle', 'پایان: حالت idle');
const c2 = V.create({ env, setTimeout: () => 1, clearTimeout() {} }); c2.start(); const r2 = Fake.last; c2.stop();
ok(r2.stopped === 1 && c2.active() === false, 'توقف دستی');
V.stopAll();
ok(V.create({ env: {} }) === null, 'بدون پشتیبانی: null');

// attach: متن قبلی حفظ می‌شود و جمله‌ها پشت‌سرهم اضافه می‌شوند
const mkEl = () => { const l = {}; return { value: '', hidden: true, listeners: l, classList: { s: new Set(), toggle(c, on) { on ? this.s.add(c) : this.s.delete(c); }, contains(c) { return this.s.has(c); } }, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(t, f) { l[t] = f; }, dispatchEvent() { return true; }, textContent: '' }; };
const ta = mkEl(), btn = mkEl(), status = mkEl(); ta.value = 'قبلی';
const at = V.attach({ textarea: ta, button: btn, status, env: Object.assign({ Event: function () {} }, env) });
ok(at.supported === true && btn.hidden === false, 'attach: دکمه نمایان می‌شود');
btn.listeners.click(); const rr = Fake.last;
ok(btn.classList.contains('is-listening') && /گوش/.test(status.textContent), 'حالت گوش‌دادن در دکمه و وضعیت');
rr.onresult(res([['جمله اول', true]]));
rr.onresult(res([['جمله اول', true], ['جمله دوم', false]], 0));
ok(ta.value === 'قبلی جمله اول جمله دوم', 'متن قبلی + نهایی + موقت', ta.value);
btn.listeners.click();
ok(!btn.classList.contains('is-listening'), 'توقف با دکمه');
const ta2 = mkEl(), b2 = mkEl(); b2.hidden = false;
const a2 = V.attach({ textarea: ta2, button: b2, status: mkEl(), env: {} });
ok(a2.supported === false && b2.hidden === true, 'مرورگر بدون پشتیبانی: دکمه مخفی');

console.log('\n[7] جداسازی و اتصال');
const dp = rd('js/daily-plan.js'), qn = rd('js/quicknote.js'), dpc = rd('js/daily-plan-core.js'), vo = rd('js/voice.js');
const dpCode = dp.replace(/\/\*[\s\S]*?\*\//g, '');
ok(!/\$\('qn-(?!tabs)/.test(dpCode) && !/QuickNote/.test(dpCode), 'daily-plan.js به شناسه‌ها و ماژول یادداشت سریع دست نمی‌زند (جز تب‌ها)');
ok(!/dp-|DailyPlan/.test(qn), 'quicknote.js از برنامه‌ی روزانه خبر ندارد');
ok(!/document|window\.|Backend|localStorage|indexedDB/.test(dpc.replace(/\/\*[\s\S]*?\*\//g, '')), 'هسته‌ی برنامه خالص است (بدون DOM/دیتابیس/ذخیره‌ی محلی)');
ok(!/localStorage|indexedDB|MediaRecorder|getUserMedia|fetch\(/.test(vo) && !/localStorage|indexedDB/.test(dp), 'هیچ صدا یا داده‌ای در گوشی ذخیره یا ارسال نمی‌شود');
const dpSrc = rd('js/daily-plan.js');
ok(/defaultDate: st\.day/.test(dpSrc) && !/st\.day = P\.sortTasks\(saved\)/.test(dpSrc), 'روزِ انتخاب‌شده پیش‌فرض می‌ماند و بعد از ثبت عوض نمی‌شود');
ok(/t\.done \? `<button type="button" class="dp-del" data-dp-del=/.test(dpSrc) && /data-dp-del\]'\)/.test(dpSrc) && /async function removeTask/.test(dpSrc), 'بعد از تیک، دکمه‌ی × برای حذف می‌آید');
ok(!/هر کار را با عنوان بنویس/.test(dpSrc), 'پیام محدودکننده‌ی «با عنوان بنویس» حذف شده');
const html = rd('index.html'), sw = rd('sw.js'), app = rd('js/app.js'), be = rd('js/backend.js');
ok(/id="screen-quick-note" class="screen" data-tab="plan"/.test(html) && /id="dp-body"/.test(html) && /id="dp-mic"/.test(html), 'HTML: صفحه روی برنامه‌ی روزانه باز می‌شود و میکروفون دارد');
['voice.js', 'daily-plan-core.js', 'daily-plan.js'].forEach((f) => ok(html.includes('js/' + f) && sw.includes('./js/' + f), f + ' در index.html و کش سرویس‌ورکر'));
ok(/DailyPlan\.init\(/.test(app) && /DailyPlan\.render\(\)/.test(app) && /planDue/.test(app), 'app.js: راه‌اندازی و نمایش');
ok(/getDailyTasks, addDailyTasks, updateDailyTask, deleteDailyTask/.test(be), 'backend: توابع برنامه‌ی روزانه');
const css = rd('css/style.css');
ok(/\[data-tab="plan"\] #qn-body/.test(css) && /\[data-tab="note"\] #dp-body/.test(css), 'CSS: جداسازی تب‌ها');

console.log('\n[8] SQL');
const sql = rd('supabase/migrations/20261118_daily_tasks.sql');
ok(/create table if not exists public\.daily_tasks/.test(sql) && /enable row level security/.test(sql), 'جدول + RLS');
ok((sql.match(/create policy daily_tasks_(select|insert|update|delete)/g) || []).length === 4 && /user_id = auth\.uid\(\)/.test(sql), 'چهار سیاست؛ فقط ردیف‌های خودِ کاربر');
ok(/revoke all on table public\.daily_tasks from anon/.test(sql) && /on delete set null/.test(sql), 'بدون دسترسی anon؛ حذف مشتری کار را نگه می‌دارد');
ok(/exists \(select 1 from public\.clients c where c\.id = client_id and c\.user_id = auth\.uid\(\)\)/.test(sql), 'مشتری انتخابی باید مال خودِ کاربر باشد');


(async () => {
  console.log('\n[9] APK اندروید (افزونه‌ی بومی)');
  const tick = () => new Promise((r) => setImmediate(r));
  const mkPlug = (over) => {
    const p = { calls: [], listeners: {}, removed: 0 };
    p.requestPermissions = async () => ({ speechRecognition: 'granted' });
    p.available = async () => ({ available: true });
    p.start = async (o) => { p.calls.push(['start', o]); };
    p.stop = async () => { p.calls.push(['stop']); };
    p.addListener = async (n, cb) => { p.listeners[n] = cb; return { remove() { p.removed++; } }; };
    return Object.assign(p, over || {});
  };
  const nenv = (plug) => ({ SpeechRecognition: Fake, Capacitor: { isNativePlatform: () => true, Plugins: plug ? { SpeechRecognition: plug } : {} } });
  ok(V.supported(nenv(mkPlug())) === true, 'APK با افزونه: پشتیبانی می‌شود');
  ok(V.supported(nenv(null)) === false && V.create({ env: nenv(null) }) === null, 'APK بدون افزونه: دکمه مخفی (نه استفاده از Web Speech و خطای «مجاز نیست»)');
  ok(V.supported({ SpeechRecognition: Fake, Capacitor: { isNativePlatform: () => false, Plugins: {} } }) === true, 'مرورگر معمولی با Capacitor غیربومی: همان Web Speech');

  const plug = mkPlug();
  const nlog = { final: [], interim: [], state: [], err: [] };
  const nc = V.create({ env: nenv(plug), onFinal: (t) => nlog.final.push(t), onInterim: (t) => nlog.interim.push(t), onState: (x) => nlog.state.push(x), onError: (c, m) => nlog.err.push([c, m]), setTimeout: () => 1, clearTimeout() {} });
  nc.start(); await tick(); await tick();
  const st0 = plug.calls.find((c) => c[0] === 'start');
  ok(st0 && st0[1].language === 'fa-IR' && st0[1].partialResults === true && st0[1].popup === false && nlog.state[0] === 'listening', 'شروع بومی: فارسی، نتیجه‌ی موقت، بدون پنجره‌ی گوگل');
  plug.listeners.partialResults({ matches: ['فردا ساعت ده'] });
  plug.listeners.partialResults({ matches: ['فردا ساعت ده بازدید'] });
  ok(nlog.interim[nlog.interim.length - 1] === 'فردا ساعت ده بازدید', 'نتیجه‌ی موقت');
  await plug.listeners.listeningState({ status: 'stopped' }); await tick();
  ok(nlog.final.length === 1 && nlog.final[0] === 'فردا ساعت ده بازدید', 'پایان نوبت (سکوت): آخرین نتیجه ثبت می‌شود');
  ok(plug.calls.filter((c) => c[0] === 'start').length === 2 && nc.active() === true, 'ضبط خودکار ادامه پیدا می‌کند');
  plug.listeners.partialResults({ matches: ['زنگ به مریم'] });
  await nc.toggle(); await tick();
  ok(nlog.final.length === 2 && nlog.final[1] === 'زنگ به مریم' && plug.calls.some((c) => c[0] === 'stop') && nc.active() === false, 'توقف دستی: متنِ نیمه‌کاره هم ثبت می‌شود');
  ok(plug.removed === 2 && nlog.state[nlog.state.length - 1] === 'idle', 'شنونده‌ها پاک می‌شوند؛ حالت idle');
  await plug.listeners.listeningState({ status: 'stopped' }); await tick();
  ok(nlog.final.length === 2, 'بعد از توقف رویداد دیرهنگام چیزی اضافه نمی‌کند');

  const denied = []; const nd = V.create({ env: nenv(mkPlug({ requestPermissions: async () => ({ speechRecognition: 'denied' }) })), onError: (c, m) => denied.push([c, m]), setTimeout: () => 1, clearTimeout() {} });
  nd.start(); await tick(); await tick();
  ok(denied.length === 1 && denied[0][0] === 'native-denied' && /تنظیمات گوشی/.test(denied[0][1]) && nd.active() === false, 'مجوز ردشده: راهنمای تنظیمات گوشی');
  const una = []; const nu = V.create({ env: nenv(mkPlug({ available: async () => ({ available: false }) })), onError: (c, m) => una.push([c, m]), setTimeout: () => 1, clearTimeout() {} });
  nu.start(); await tick(); await tick();
  ok(una.length === 1 && una[0][0] === 'native-unavailable' && /Google/.test(una[0][1]), 'سرویس گفتار گوگل نیست: پیام فارسی');
  const crash = []; const nx = V.create({ env: nenv(mkPlug({ start: async () => { throw new Error('boom'); } })), onError: (c) => crash.push(c), setTimeout: () => 1, clearTimeout() {} });
  nx.start(); await tick(); await tick();
  ok(crash.length === 1 && nx.active() === false, 'خطای ناگهانی افزونه: کرش نمی‌کند');

  const wf = rd('.github/workflows/android.yml');
  ok(/@capgo\/capacitor-speech-recognition@\^8/.test(wf), 'ساخت APK: افزونه‌ی تشخیص گفتار نصب می‌شود');
  ok(/android\.permission\.RECORD_AUDIO/.test(wf) && /android\.speech\.RecognitionService/.test(wf), 'ساخت APK: مجوز میکروفون و دسترسی به سرویس گفتار');
  ok(wf.indexOf('Microphone permission') < wf.indexOf('Sync Android') && wf.indexOf('Create Android project') < wf.indexOf('Microphone permission'), 'ترتیب: ساخت پروژه ← مجوز ← sync');

  // ---- ثبت مستقیم (بدون پنل «این N کار را ثبت کنم؟») و حذف همه
{
  const dp = fs.readFileSync(path.join(__dirname, '..', 'js/daily-plan.js'), 'utf8');
  const html2 = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const be = fs.readFileSync(path.join(__dirname, '..', 'js/backend.js'), 'utf8');
  ok(!/dp-review|paintReview|saveReview|st\.review|ثبت کنم/.test(dp) && !/dp-review/.test(html2), 'پنل تأیید بعد از ثبت حذف شده');
  ok(/async function analyze\(\)[\s\S]*?Backend\.addDailyTasks\(rows\)/.test(dp), 'تحلیل، کارها را مستقیم ذخیره می‌کند (صوتی و متنی)');
  ok(/source = st\.usedVoice \? 'voice' : 'text'/.test(dp), 'منبع ثبت (صوتی/متنی) حفظ می‌شود');
  ok(/data-dp-delall="day"/.test(dp) && /data-dp-delall="over"/.test(dp) && /async function deleteAll\(/.test(dp) && /Backend\.deleteDailyTasks\(ids\)/.test(dp), 'دکمه‌ی «حذف همه» برای روز و عقب‌افتاده‌ها');
  ok(/title: 'حذف همه'/.test(dp) && /برگشت ندارد/.test(dp), 'حذف همه تأیید می‌گیرد');
  ok(/async function deleteDailyTasks\(ids\)[\s\S]*?\.in\('id'/.test(be) && /\.eq\('user_id', uid\(\)\)/.test(be.slice(be.indexOf('async function deleteDailyTasks'))), 'حذف گروهی فقط کارهای خودِ کاربر');
}
console.log('\n[هشدار] هشدار کارهای ساعت‌دار');
{
  const dpS = rd('js/daily-plan.js'), beS = rd('js/backend.js'), sqlS = rd('supabase/migrations/20261123_daily_reminders.sql'), cssS = rd('css/style.css'), fnS = rd('supabase/functions/send-push/index.ts');
  const n0 = D.normalizeReminders(null);
  ok(n0.on === true && n0.offsets.length === 1 && n0.offsets[0] === 15, 'پیش‌فرض: هشدار روشن و ۱۵ دقیقه قبل', n0);
  const n1 = D.normalizeReminders({ on: false, offsets: [60, 5, 5, 15, 30, 0, 999] });
  ok(n1.on === false && n1.offsets.length === 3 && new Set(n1.offsets).size === 3 && n1.offsets.every((x) => Number.isInteger(x) && x >= 0 && x <= D.MAX_OFFSET_MIN), 'حداکثر ۳ زمان، بدون تکرار و عدد درست', n1);
  ok(JSON.stringify(D.normalizeReminders({ offsets: [90, 45] }).offsets) === '[90,45]', 'زمان دلخواه (ساعت و دقیقه) پذیرفته می‌شود');
  ok(D.normalizeReminders({ offsets: [-5, 20000, 1.5, 'x'] }).offsets[0] === 15, 'زمان‌های نامعتبر حذف می‌شوند');
  ok(D.offsetLabel(90) === '۱ ساعت و ۳۰ دقیقه قبل' && D.offsetLabel(150) === '۲ ساعت و ۳۰ دقیقه قبل' && D.offsetLabel(2880) === '۲ روز قبل' && D.offsetLabel(1500) === '۲۵ ساعت قبل', 'برچسب زمان دلخواه');
  ok(D.offsetFromParts(1, 30) === 90 && D.offsetFromParts(0, 45) === 45 && D.offsetFromParts('', '') === 0 && D.offsetFromParts(200, 0) === null && D.offsetFromParts(-1, 0) === null && D.offsetFromParts(1.5, 0) === null, 'تبدیل ساعت و دقیقه به دقیقه'); 
  ok(D.normalizeReminders({ offsets: [] }).offsets[0] === 15 && D.normalizeReminders({ offsets: 'x' }).offsets[0] === 15, 'زمان خالی یا خراب → ۱۵ دقیقه');
  ok(D.offsetLabel(0) === 'سر ساعت' && D.offsetLabel(15) === '۱۵ دقیقه قبل' && D.offsetLabel(60) === '۱ ساعت قبل' && D.offsetLabel(1440) === '۱ روز قبل', 'برچسب زمان‌ها');
  ok(D.remindSummary({ on: false }) === 'خاموش' && D.remindSummary({ offsets: [15, 60] }) === '۱ ساعت قبل، ۱۵ دقیقه قبل', 'خلاصه‌ی نوار هشدار');
  ok(D.taskReminds({ time: '10:00', done: false }, null) === true, 'کار ساعت‌دار هشدار می‌گیرد');
  ok(D.taskReminds({ time: null, done: false }, null) === false && D.taskReminds({ time: '10:00', done: true }, null) === false, 'بدون ساعت یا انجام‌شده هشدار نمی‌گیرد');
  ok(D.taskReminds({ time: '10:00', remind: false }, null) === false && D.taskReminds({ time: '10:00' }, { on: false }) === false, 'هشدار تکی یا کلیِ خاموش');
  ok(/remind: 'remind'/.test(beS) && /o\.remind = o\.remind !== false/.test(beS) && /patch\.remind !== undefined/.test(beS), 'بک‌اند: فیلد remind خوانده و ذخیره می‌شود');
  ok(/data-dp-bell=/.test(dpS) && /async function toggleBell\(/.test(dpS) && /data-dp-remtoggle/.test(dpS) && /async function toggleGlobal\(/.test(dpS) && /function openRemSheet\(/.test(dpS), 'رابط: زنگوله‌ی هر کار، کلید کلی و برگه‌ی تنظیم');
  ok(/getSetting\('daily_reminders'/.test(dpS) && /setSetting\('daily_reminders'/.test(dpS), 'تنظیم کلی در settings ذخیره می‌شود');
  ok(/async function ensurePush\(/.test(dpS) && /Push\.enable\(\)/.test(dpS) && /if \(saved\.some\(\(x\) => x\.time\)\) ensurePush\(\)/.test(dpS), 'اجازه‌ی اعلان هنگام ثبت اولین کار ساعت‌دار پرسیده می‌شود');
  ok(/t\.time && !t\.done \?/.test(dpS), 'زنگوله فقط برای کار ساعت‌دارِ انجام‌نشده');
  ok(/\.dp-bell/.test(cssS) && /\.dp-sw\.on/.test(cssS) && /\.dp-chip\.on/.test(cssS), 'استایل زنگوله، کلید و گزینه‌ها');
  ok(/add column if not exists remind boolean not null default true/.test(sqlS) && /remind_sent integer\[\]/.test(sqlS), 'دیتابیس: ستون‌های remind و remind_sent');
  ok(/Asia\/Tehran/.test(sqlS) && /cron\.schedule\('yane-daily-reminders', '\* \* \* \* \*'/.test(sqlS) && /net\.http_post/.test(sqlS), 'دیتابیس: زمان‌بند هر دقیقه، وقت ایران، ارسال با push');
  ok(/revoke all on function public\.daily_reminders_run\(\) from public, anon, authenticated/.test(sqlS), 'تابع هشدار از بیرون قابل صدا زدن نیست');
  ok(/interval '10 minutes'/.test(sqlS) && /v_off = any\(v_sent\)/.test(sqlS), 'هشدار کهنه و تکراری فرستاده نمی‌شود');
  ok(/'url', '#quick-note'/.test(sqlS) && /body\.tag/.test(fnS), 'اعلان صفحه‌ی برنامه را باز می‌کند و برچسب جدا برای هر کار');
}

console.log('\n[ظاهر] متن‌ها، هشدار، روزهای هفته و رنگ دکمه‌ها');
{
  const idx = rd('index.html'), dpS2 = rd('js/daily-plan.js'), th = rd('css/moblema-theme.css'), mu = rd('js/moblema-ui.js');
  ok(!/تحلیل و افزودن/.test(idx) && /id="dp-analyze">افزودن<\/button>/.test(idx), 'دکمه‌ی برنامه فقط «افزودن»');
  const ph = /id="dp-text"[^>]*placeholder="([^"]*)"/.exec(idx);
  ok(ph && !/پونک|مالک|بازدید/.test(ph[1]) && /مبل/.test(ph[1]), 'مثال کادر برنامه مربوط به مبل است', ph && ph[1]);
  ok(!/بازدید پونک/.test(dpS2), 'مثال‌های املاک از رابط برنامه‌ی روزانه حذف شد');
  ok(/dprs-add/.test(dpS2) && /dprs-h/.test(dpS2) && /dprs-m/.test(dpS2) && /offsetFromParts/.test(dpS2), 'برگه‌ی هشدار: زمان دلخواه با ساعت و دقیقه');
  ok(/P\.daysAround\(d, 10, 10\)/.test(dpS2) && /dp-rem-chev/.test(dpS2) && /scrollLeft \+=/.test(dpS2), 'تقویم هفته: کارت‌های قابل کشیدن، روز انتخاب‌شده وسط؛ نوار هشدار با فلش');
  const dc = D.dayCard('2026-12-18'), da = D.daysAround('2026-12-18', 2, 2);
  ok(dc.name === 'جمعه' && dc.jd === 27 && dc.month === 'آذر', 'کارت روز: نام روز، عدد و ماه شمسی', dc);
  ok(da.length === 5 && da[0].iso === '2026-12-16' && da[2].iso === '2026-12-18' && da[4].iso === '2026-12-20' && da[4].name === 'یکشنبه', 'روزهای دور و بر روز انتخاب‌شده', da.map((x) => x.iso)); 
  ok(/body\.expo-only \.dp-chip\.on \{[^}]*background: var\(--mb-teal\)/.test(th) && /\.dp-week \{ display: flex;[^}]*overflow-x: auto/.test(th) && /\.dp-wd \{ flex: none; width: 78px/.test(th) && /\.dp-wd em/.test(th), 'استایل: کارت‌های هم‌اندازه و قابل کشیدن، برچسب امروز، انتخاب‌شده هایلایت');
  const m = /\/\* BTN-KIND-START \*\/([\s\S]*?)\/\* BTN-KIND-END \*\//.exec(mu);
  const kind = new Function(m[1] + '; return btnKind;')();
  ok(kind('حذف') === 'danger' && kind('🗑 حذف مشتری') === 'danger' && kind('پاک کردن') === 'danger' && kind('خروج از حساب') === 'danger', 'حذف = قرمز');
  ok(kind('انصراف') === 'cancel' && kind('بعداً') === 'cancel' && kind('نه، حذف نکن') === 'cancel', 'انصراف = قرمز (کادردار)');
  ok(kind('تأیید') === 'ok' && kind('تایید') === 'ok' && kind('ذخیره') === 'ok' && kind('افزودن') === 'ok' && kind('بله، ادامه بده') === 'ok', 'تأیید = سبز');
  ok(kind('بستن') === '' && kind('') === '', 'دکمه‌های دیگر دست‌نخورده');
  ok(/\.btn\.btn\.mb-danger/.test(th) && /\.btn\.btn\.mb-cancel/.test(th) && /\.btn\.btn\.mb-ok/.test(th) && /var\(--mb-green\)/.test(th), 'استایل دکمه‌های قرمز و سبز');
}

console.log('\n[هشدار محلی] اعلان روی خودِ گوشی (APK)');
{
  const LR = require('../js/local-reminders.js');
  const base = new Date(2026, 10, 24, 12, 0, 0).getTime();   // ۲۴ نوامبر ۲۰۲۶، ۱۲:۰۰ (ساعت محلی)
  const tk = (id, time, extra) => Object.assign({ id, title: 'بازدید پونک', date: '2026-11-24', time, done: false }, extra || {});
  let pl = LR.plan(D, [tk(1, '15:00')], null, base);
  ok(pl.length === 1 && pl[0].at === new Date(2026, 10, 24, 14, 45).getTime(), 'پیش‌فرض: ۱۵ دقیقه قبل از ساعت کار', pl);
  ok(/بازدید پونک — ۱۵ دقیقه دیگر \(/.test(pl[0].body) && pl[0].title === "Moble'Ma · یادآوری", 'متن اعلان: عنوان، فاصله تا کار و ساعت', pl[0]);
  pl = LR.plan(D, [tk(1, '15:00')], { on: true, offsets: [0, 15, 60] }, base);
  ok(pl.length === 3 && pl[0].off === 60 && pl[1].off === 15 && pl[2].off === 0 && new Set(pl.map((x) => x.id)).size === 3, 'چند زمان هم‌زمان: ترتیب زمانی و شناسه‌ی یکتا', pl.map((x) => x.id));
  pl = LR.plan(D, [tk(1, '15:00')], { on: true, offsets: [90, 45, 15] }, base);
  ok(pl.length === 3 && new Set(pl.map((x) => x.id)).size === 3 && /۱ ساعت و ۳۰ دقیقه دیگر/.test(pl[0].body), 'زمان دلخواه: شناسه‌ی یکتا و متن اعلان با ساعت و دقیقه', pl.map((x) => x.id + ':' + x.off));
  ok(LR.plan(D, [tk(1, '15:00')], { on: false }, base).length === 0, 'هشدار کلی خاموش → هیچ اعلانی');
  ok(LR.plan(D, [tk(1, '15:00', { remind: false })], null, base).length === 0, 'هشدار تکیِ خاموش → هیچ اعلانی');
  ok(LR.plan(D, [tk(1, null), tk(2, '15:00', { done: true })], null, base).length === 0, 'بدون ساعت یا انجام‌شده → هیچ اعلانی');
  ok(LR.plan(D, [tk(1, '12:10')], null, base).length === 0, 'زمانِ هشدار گذشته → اعلان زمان‌بندی نمی‌شود');
  ok(LR.plan(D, [tk(1, '12:00', { date: '2026-12-20' })], null, base).length === 0, 'خارج از ۱۴ روز آینده زمان‌بندی نمی‌شود');
  pl = LR.plan(D, [tk(5, '15:00', { date: '2026-11-25' })], { offsets: [1440] }, base);
  ok(pl.length === 1 && /فردا/.test(pl[0].body), 'هشدار «۱ روز قبل»: متن «فردا»', pl);
  const many = Array.from({ length: 100 }, (_, i) => tk(i + 1, '23:00'));
  ok(LR.plan(D, many, null, base).length === 60 && LR.plan(D, many, null, base, 5).length === 5, 'سقف تعداد اعلان‌ها');
  ok(LR.available() === false && LR.sync(D, [], null) instanceof Promise, 'بیرون از APK: بی‌اثر و بدون خطا');
  const dpS = rd('js/daily-plan.js'), appS = rd('js/app.js'), idxS = rd('index.html'), swS = rd('sw.js'), ym = rd('.github/workflows/android.yml');
  ok(/LocalReminders\.sync\(P, st\.tasks, st\.rem\)/.test(dpS) && /async function syncReminders\(/.test(dpS) && /LocalReminders\.ensurePermission\(\)/.test(dpS), 'برنامه‌ی روزانه: هر تغییر، اعلان محلی را به‌روز می‌کند و اجازه می‌گیرد');
  ok(/LocalReminders\.init\(\{ showScreen \}\)/.test(appS) && /DailyPlan\.syncReminders\(\)/.test(appS), 'اپ: شروع و بازگشت به اپ، هشدارها را همگام می‌کند');
  ok(idxS.indexOf('js/local-reminders.js') > 0 && idxS.indexOf('js/local-reminders.js') < idxS.indexOf('js/app.js') && /\.\/js\/local-reminders\.js/.test(swS), 'فایل در index.html و کش آفلاین');
  ok(/@capacitor\/local-notifications@\^8/.test(ym) && /POST_NOTIFICATIONS/.test(ym) && /SCHEDULE_EXACT_ALARM/.test(ym), 'ساخت APK: افزونه و مجوزهای اعلان');
}

console.log('\n[هشدار] جلوگیری از اعلان دوتایی (APK + مرورگر)');
{
  const dpS = rd('js/daily-plan.js'), sqlS = rd('supabase/migrations/20261123_daily_reminders.sql');
  const iso = '2026-11-25T08:00:00.000Z';
  ok(D.normalizeReminders({ native_at: iso }).nativeAt === iso && D.normalizeReminders({ native_at: 'x' }).nativeAt === null && D.normalizeReminders(null).nativeAt === null, 'تنظیم هشدار، زمان همگام‌سازی APK را نگه می‌دارد (و مقدار خراب را نه)');
  ok(/native_at: st\.rem\.nativeAt/.test(dpS) && /async function markNative\(/.test(dpS) && /markNative\(\);/.test(dpS), 'APK: «هشدار محلی فعال است» در تنظیم کاربر ثبت می‌شود');
  ok(!/P\.normalizeReminders\(\{ on: !?prev|P\.normalizeReminders\(\{ on, offsets: sel/.test(dpS), 'هیچ تغییری زمان همگام‌سازی را پاک نمی‌کند');
  ok(/native_at/.test(sqlS) && /interval '3 days'/.test(sqlS), 'سرور: با هشدار محلیِ تازه، Push نمی‌فرستد');
}

console.log('\nنتیجه: ' + pass + ' موفق / ' + fail + ' ناموفق');
  process.exit(fail ? 1 : 0);
})();
