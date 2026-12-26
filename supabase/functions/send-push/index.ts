// اعلان گوشی. در تنظیمات تابع «Verify JWT» خاموش باشد؛ دسترسی همین‌جا بررسی می‌شود.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const auth = req.headers.get('Authorization') || '';
    const supabase = createClient(url, anon, { global: { headers: { Authorization: auth } } });
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return reply({ error: 'Unauthorized' }, 401);
    const admin = createClient(url, service);
    const { data: profile } = await admin.from('profiles').select('role').eq('id', user.id).single();
    if (profile?.role !== 'admin') return reply({ error: 'Forbidden' }, 403);
    const body = await req.json();
    const { title, message, url: targetUrl = '/' } = body;
    if (!title || !message) return reply({ error: 'title and message required' }, 400);
    const pub = Deno.env.get('VAPID_PUBLIC_KEY')!;
    const priv = Deno.env.get('VAPID_PRIVATE_KEY')!;
    const subject = Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@example.com';
    webpush.setVapidDetails(subject, pub, priv);
    const { data: subs } = await admin.from('push_subscriptions').select('subscription');
    let sent = 0;
    for (const row of subs || []) {
      try {
        await webpush.sendNotification(row.subscription, JSON.stringify({ title, body: message, url: targetUrl }));
        sent++;
      } catch (e) {
        console.error('Push failed', e);
      }
    }
    return reply({ success: true, sent });
  } catch (e) {
    return reply({ error: String(e) }, 500);
  }
});
