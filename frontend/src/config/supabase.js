// src/config/supabase.js
// Supabase client — only created when env vars are present.
// When running in demo mode (no keys), supabase export is null.
// Hooks check for this before making any queries.

import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Guard: createClient throws if URL is empty string
export const supabase = (url && key) ? createClient(url, key) : null;
