import { useEffect, useState } from 'react'

/** "mm:ss", or "h:mm:ss" from an hour up. Rounds up so 0:00 means done. */
export function fmtClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const ss = String(s).padStart(2, '0')
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${ss}`
  return `${String(m).padStart(2, '0')}:${ss}`
}

/** Current time, refreshed every `interval` ms while `active`. */
export function useNow(active: boolean, interval = 250): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const t = window.setInterval(() => setNow(Date.now()), interval)
    return () => window.clearInterval(t)
  }, [active, interval])
  return now
}

let audio: AudioContext | null = null

/** A short three note sequence from an oscillator. No asset. Silent when audio is unavailable. */
export function chime(): void {
  try {
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    audio = audio ?? new Ctor()
    const ctx = audio
    if (ctx.state === 'suspended') void ctx.resume()
    const start = ctx.currentTime + 0.02
    const notes = [880, 1108.73, 1318.51, 880, 1108.73, 1318.51]
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const t = start + i * 0.22 + (i >= 3 ? 0.3 : 0)
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.22)
    })
  } catch {
    // Audio is a convenience; the toast still shows.
  }
}

/** Unlock audio from a user gesture so a later timer can sound on iOS. */
export function primeAudio(): void {
  try {
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    audio = audio ?? new Ctor()
    if (audio.state === 'suspended') void audio.resume()
  } catch {
    // ignore
  }
}

/** Hold a Screen Wake Lock while mounted; reacquire when the tab becomes visible again. */
export function useWakeLock(): void {
  useEffect(() => {
    let sentinel: WakeLockSentinel | null = null
    let cancelled = false
    const acquire = async () => {
      try {
        if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return
        // Let go of any lock we already hold, so a re-acquire never leaves one dangling.
        await sentinel?.release().catch(() => {})
        sentinel = null
        const s = await navigator.wakeLock.request('screen')
        if (cancelled) void s.release()
        else sentinel = s
      } catch {
        // Denied or unsupported; cooking still works.
      }
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') void acquire()
    }
    void acquire()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      void sentinel?.release().catch(() => {})
    }
  }, [])
}
