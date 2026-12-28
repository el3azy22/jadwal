// إشعارات الأهداف لتطبيق جدول المباريات. المفتاح APIF_KEY سر في Supabase وما ينكتب هني (المستودع عام)
import postgres from 'npm:postgres@3.4.7';
import { make } from './app.ts';
const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 3 });
Deno.serve(make({ sql, fetch, key: Deno.env.get('APIF_KEY') ?? '', expo: Deno.env.get('EXPO_PUSH_KEY') }));
