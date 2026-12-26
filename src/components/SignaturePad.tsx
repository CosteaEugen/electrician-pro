import { useRef } from 'react'

/** Finger-drawn signature. Reports a PNG data URL, or undefined after clearing. */
export default function SignaturePad({ label, clear, onChange }: { label: string; clear: string; onChange: (png?: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const down = useRef(false)
  const at = (e: React.PointerEvent) => { const c = ref.current!, r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height] as const }
  return (
    <div>
      <div className="h-sec">{label}</div>
      <canvas ref={ref} width={600} height={220} aria-label={label} className="w-full touch-none rounded-lg border border-slate-300 bg-white"
        onPointerDown={e => { down.current = true; e.currentTarget.setPointerCapture(e.pointerId); const g = ref.current!.getContext('2d')!; g.lineWidth = 4; g.lineCap = 'round'; g.strokeStyle = '#0f172a'; g.beginPath(); g.moveTo(...at(e)) }}
        onPointerMove={e => { if (!down.current) return; const g = ref.current!.getContext('2d')!; g.lineTo(...at(e)); g.stroke() }}
        onPointerUp={() => { down.current = false; onChange(ref.current!.toDataURL('image/png')) }} />
      <button type="button" className="btn-ghost mt-2" onClick={() => { ref.current!.getContext('2d')!.clearRect(0, 0, 600, 220); onChange(undefined) }}>{clear}</button>
    </div>
  )
}
