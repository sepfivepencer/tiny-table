/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from './config'

// The interactive demo never contacts this fallback project. Keeping a valid URL
// here lets a fresh clone render the demo instead of failing during module import.
export const supabase = createClient(
  supabaseUrl || 'https://together-demo.invalid',
  supabaseAnonKey || 'demo-anon-key',
  { auth: { persistSession: isSupabaseConfigured } },
)
