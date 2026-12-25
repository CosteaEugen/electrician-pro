const KEY = 'ep.goal'
/** Normal working hours per week; everything above is overtime. 0 = off. */
export const loadGoal = (): number => { try { const v = Number(JSON.parse(localStorage.getItem(KEY) || '40')); return Number.isFinite(v) && v >= 0 ? v : 40 } catch { return 40 } }
export const saveGoal = (h: number) => { try { localStorage.setItem(KEY, JSON.stringify(h)) } catch { /* ignore */ } window.dispatchEvent(new Event('ep-goal')) }
/** Minutes above the weekly target (0 when the target is off). */
export const overtimeMin = (weekMin: number, goalHours: number) => goalHours > 0 ? Math.max(0, weekMin - Math.round(goalHours * 60)) : 0
