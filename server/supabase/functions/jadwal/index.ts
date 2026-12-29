// إشعارات الأهداف لتطبيق جدول المباريات. المفتاح سر في Supabase وما ينكتب هني (المستودع عام): HIGHLIGHTLY_KEY أو APIF_KEY، والموجود يحدد المصدر
import postgres from 'npm:postgres@3.4.7';
import { make } from './app.ts';
import { apiFootball, highlightly } from './source.ts';
const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 3 });
const hl = (Deno.env.get('HIGHLIGHTLY_KEY') ?? '').trim();
Deno.serve(make({ sql, fetch, key: hl || (Deno.env.get('APIF_KEY') ?? '').trim(), source: hl ? highlightly : apiFootball, expo: Deno.env.get('EXPO_PUSH_KEY') }));
