# آموزش فروش — راه‌اندازی (پروژه‌ی جدا از Moble'Ma)
1. مخزن GitHub و پروژه‌ی Supabase «جدید» بسازید.
2. SQL Editor: کل `supabase/standalone/training_all_in_one.sql` را یک بار اجرا کنید.
3. Authentication: ثبت‌نام عمومی را روشن بگذارید (برای ثبت‌نام مدیرها با کد شرکت).
4. کاربر `ali@sales-train.app` باید از قبل در Authentication ساخته شده باشد (SQL او را مالک و مدیر می‌کند).
6. Edge Functions > Deploy a new function (Via Editor): نام `team`، محتوای `supabase/functions/team/index.ts`.
7. `js/config.js`: آدرس و کلید publishable (هرگز service_role).
8. Cloudflare Pages: پروژه‌ی جدید، بدون build.
