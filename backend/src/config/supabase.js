/**
 * src/config/supabase.js — Supabase Client Setup
 *
 * Responsibility:
 *   - Exports TWO Supabase clients:
 *       • `supabase`        — anon key client (used for user-context queries)
 *       • `supabaseAdmin`   — service-role key client (bypasses RLS; used in
 *                             server-side services like alertService and
 *                             priceService where no user JWT is available)
 *
 * Both clients target the same Supabase project defined by SUPABASE_URL.
 */

const path = require('path');
const { createClient } = require('@supabase/supabase-js');

require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const SUPABASE_URL         = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY    = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_KEY) {
  throw new Error('Missing Supabase environment variables. Check your .env file.');
}

// ── Anon client — respects Row Level Security ────────────────────────────────
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: false },
});

// ── Admin / service-role client — bypasses RLS ──────────────────────────────
const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

module.exports = { supabase, supabaseAdmin };
