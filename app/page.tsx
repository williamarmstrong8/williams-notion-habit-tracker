"use client"

import { useEffect, useState, useCallback } from "react"
import { supabase, type HabitRow, type CompletionRow } from "@/lib/supabase"
import type { Session } from "@supabase/supabase-js"

function localToday(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export default function HabitHub() {
  const [session, setSession] = useState<Session | null | "loading">("loading")
  const [habits, setHabits] = useState<HabitRow[]>([])
  const [completions, setCompletions] = useState<CompletionRow[]>([])
  const [toggling, setToggling] = useState<Set<string>>(new Set())
  const today = localToday()

  // Auth
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => subscription.unsubscribe()
  }, [])

  const load = useCallback(async () => {
    const [{ data: h }, { data: c }] = await Promise.all([
      supabase.from("habits").select("id,name,color,icon,schedule,position,created_at").eq("archived", false).order("position").order("created_at"),
      supabase.from("habit_completions").select("id,habit_id,date").eq("date", today),
    ])
    if (h) setHabits(h)
    if (c) setCompletions(c)
  }, [today])

  useEffect(() => {
    if (session && session !== "loading") load()
  }, [session, load])

  async function toggle(habitId: string) {
    if (toggling.has(habitId)) return
    setToggling((s) => new Set(s).add(habitId))
    const existing = completions.find((c) => c.habit_id === habitId && c.date === today)
    if (existing) {
      setCompletions((prev) => prev.filter((c) => c.id !== existing.id))
      await supabase.from("habit_completions").delete().eq("id", existing.id)
    } else {
      const optimistic: CompletionRow = { id: crypto.randomUUID(), habit_id: habitId, date: today }
      setCompletions((prev) => [...prev, optimistic])
      const { data } = await supabase
        .from("habit_completions")
        .upsert({ habit_id: habitId, date: today }, { onConflict: "habit_id,date" })
        .select("id,habit_id,date")
        .single()
      if (data) setCompletions((prev) => prev.map((c) => (c.id === optimistic.id ? data : c)))
    }
    setToggling((s) => { const n = new Set(s); n.delete(habitId); return n })
  }

  // Loading
  if (session === "loading") {
    return <Screen><p className="text-[rgba(255,255,255,0.35)] text-lg">Loading…</p></Screen>
  }

  // Sign-in screen
  if (!session) {
    return (
      <Screen>
        <div className="flex flex-col items-center gap-6">
          <div className="text-[rgba(255,255,255,0.55)] text-sm tracking-widest uppercase">Habit Hub</div>
          <button
            type="button"
            onClick={() =>
              supabase.auth.signInWithOAuth({
                provider: "google",
                options: { redirectTo: typeof window !== "undefined" ? window.location.href : undefined },
              })
            }
            className="flex items-center gap-3 rounded-lg bg-white px-6 py-3 text-[15px] font-medium text-[#191919] transition-opacity hover:opacity-90"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z"/>
              <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z"/>
              <path fill="#FBBC05" d="M3.964 10.706A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.706V4.962H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.038l3.007-2.332Z"/>
              <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.962L3.964 7.294C4.672 5.163 6.656 3.58 9 3.58Z"/>
            </svg>
            Sign in with Google
          </button>
        </div>
      </Screen>
    )
  }

  const completedIds = new Set(completions.filter((c) => c.date === today).map((c) => c.habit_id))

  return (
    <Screen>
      {habits.length === 0 ? (
        <p className="text-[rgba(255,255,255,0.35)] text-xl">No habits yet — add some in your Notion app.</p>
      ) : (
        <div className="flex flex-wrap gap-10 justify-center items-center max-w-[1400px]">
          {habits.map((habit) => {
            const done = completedIds.has(habit.id)
            const isToggling = toggling.has(habit.id)
            return (
              <div key={habit.id} className="flex flex-col items-center gap-4">
                <button
                  type="button"
                  aria-label={`${done ? "Unmark" : "Mark"} ${habit.name} as done`}
                  aria-pressed={done}
                  onClick={() => toggle(habit.id)}
                  disabled={isToggling}
                  className="flex items-center justify-center rounded-full border-[5px] transition-all duration-200 hover:scale-[1.04] active:scale-[0.97] focus:outline-none disabled:opacity-70"
                  style={{
                    width: 180,
                    height: 180,
                    borderColor: habit.color,
                    backgroundColor: done ? habit.color : "transparent",
                  }}
                >
                  {done ? (
                    <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#191919" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  ) : habit.icon ? (
                    <span className="text-[56px] leading-none">{habit.icon}</span>
                  ) : null}
                </button>
                <span
                  className="text-[18px] font-semibold tracking-tight text-center max-w-[180px] truncate"
                  style={{ color: done ? habit.color : "rgba(255,255,255,0.88)" }}
                >
                  {habit.name}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </Screen>
  )
}

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#191919] flex flex-col items-center justify-center p-8">
      {children}
    </main>
  )
}
