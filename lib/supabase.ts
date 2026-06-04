import { createClient } from "@supabase/supabase-js"

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
)

export type HabitRow = {
  id: string
  name: string
  color: string
  icon: string | null
  schedule: unknown
  position: number
  created_at: string
}

export type CompletionRow = {
  id: string
  habit_id: string
  date: string
}
