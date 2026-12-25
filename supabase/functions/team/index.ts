// مدیریت فروشنده‌ها: فقط مدیر فعال؛ کلید service_role فقط روی سرور است
import { createClient } from 'npm:@supabase/supabase-js@2';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const reply = (body: unknown) => new Response(JSON.stringify(body), { headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: auth } = await admin.auth.getUser((req.headers.get('Authorization') ?? '').replace('Bearer ', ''));
  if (!auth.user) return reply({ error: 'ورود لازم است' });
  const { data: me } = await admin.from('members').select('company_id, role, active').eq('user_id', auth.user.id).maybeSingle();
  if (!me?.active || me.role !== 'manager') return reply({ error: 'فقط مدیر' });
  const body = await req.json().catch(() => ({}));
  const password = String(body.password ?? '');

  if (body.action === 'add') {
    const username = String(body.username ?? '').trim().toLowerCase();
    const name = String(body.name ?? '').trim();
    if (!/^[a-z0-9._-]{3,30}$/.test(username) || !name || password.length < 8) return reply({ error: 'نام کاربری انگلیسی (۳ حرف به بالا)، نام و رمز ۸ حرفی لازم است' });
    const made = await admin.auth.admin.createUser({ email: username + '@sales-train.app', password, email_confirm: true });
    if (made.error) return reply({ error: 'این نام کاربری ساخته نشد؛ شاید تکراری است' });
    const ins = await admin.from('members').insert({ user_id: made.data.user.id, company_id: me.company_id, full_name: name });
    if (ins.error) { await admin.auth.admin.deleteUser(made.data.user.id); return reply({ error: 'ثبت نشد' }); }
    return reply({ ok: true });
  }

  // فقط فروشنده‌های همین شرکت
  const { data: target } = await admin.from('members').select('user_id').eq('user_id', body.user_id ?? '')
    .eq('company_id', me.company_id).eq('role', 'seller').maybeSingle();
  if (!target) return reply({ error: 'فروشنده پیدا نشد' });
  if (body.action === 'active') {
    const r = await admin.from('members').update({ active: !!body.active }).eq('user_id', target.user_id);
    return reply(r.error ? { error: 'انجام نشد' } : { ok: true });
  }
  if (body.action === 'password' && password.length >= 8) {
    const r = await admin.auth.admin.updateUserById(target.user_id, { password });
    return reply(r.error ? { error: 'انجام نشد' } : { ok: true });
  }
  return reply({ error: 'درخواست نادرست (رمز حداقل ۸ حرف)' });
});
