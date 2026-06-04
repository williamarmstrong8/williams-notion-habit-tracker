"use client"

import { useEffect, useState, useCallback } from "react"
import { supabase, type HabitRow, type CompletionRow } from "@/lib/supabase"

function localToday(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export default function HabitHub() {
  const [habits, setHabits] = useState<HabitRow[]>([])
  const [completions, setCompletions] = useState<CompletionRow[]>([])
  const [toggling, setToggling] = useState<Set<string>>(new Set())
  const today = localToday()

  const load = useCallback(async () => {
    const [{ data: h }, { data: c }] = await Promise.all([
      supabase.from("habits").select("id,name,color,icon,schedule,position,created_at").eq("archived", false).order("position").order("created_at"),
      supabase.from("habit_completions").select("id,habit_id,date").eq("date", today),
    ])
    if (h) setHabits(h)
    if (c) setCompletions(c)
  }, [today])

  useEffect(() => { load() }, [load])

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
      if (data) {
        setCompletions((prev) => prev.map((c) => (c.id === optimistic.id ? data : c)))
      }
    }

    setToggling((s) => { const n = new Set(s); n.delete(habitId); return n })
  }

  const completedIds = new Set(completions.filter((c) => c.date === today).map((c) => c.habit_id))

  return (
    <main className="min-h-screen bg-[#191919] flex flex-col items-center justify-center p-8">
      {habits.length === 0 ? (
        <p className="text-[rgba(255,255,255,0.35)] text-xl">No habits yet</p>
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
                  className="relative flex items-center justify-center rounded-full border-[5px] transition-all duration-200 hover:scale-[1.04] active:scale-[0.97] focus:outline-none disabled:opacity-70"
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
    </main>
  )
}
