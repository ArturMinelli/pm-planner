import { useCallback, useRef, useState } from 'react'
import type { ClockInResult } from '../types'
import * as backend from '../services/backend'
import {
  detectLocation,
  LocationError,
  OFFICE_LOCATION,
  rememberChoice,
  type ClockInLocation,
  type LocationChoice,
  type LocationFailure,
} from '../util/location'

export type ClockInPhase =
  | 'idle'
  | 'locating'
  | 'needs_location'
  | 'sending'
  | 'registered'
  | 'failed'
  | 'uncertain'

async function resolveLocation(chosen?: ClockInLocation | LocationChoice): Promise<ClockInLocation> {
  if (!chosen) return detectLocation()
  if (typeof chosen === 'object') return chosen
  rememberChoice(chosen)
  if (chosen === 'office') return OFFICE_LOCATION
  try {
    return { ...(await backend.ipLocate()), source: 'ip' }
  } catch {
    throw new LocationError('ip_failed')
  }
}

export function useClockIn() {
  const [phase, setPhase] = useState<ClockInPhase>('idle')
  const [result, setResult] = useState<ClockInResult | null>(null)
  const [location, setLocation] = useState<ClockInLocation | null>(null)
  const [problem, setProblem] = useState<LocationFailure | null>(null)
  // A ref, not state: a second click in the same tick must see the first one.
  const busyRef = useRef(false)

  /** `chosen` skips detection: a place the user picked, or 'ip' to estimate from the connection. */
  const run = useCallback(
    async (confirmNear = false, chosen?: ClockInLocation | LocationChoice): Promise<ClockInResult | undefined> => {
      if (busyRef.current) return undefined
      busyRef.current = true
      setResult(null)
      setProblem(null)
      setPhase('locating')

      let outcome: ClockInResult
      try {
        const loc = await resolveLocation(chosen)
        setLocation(loc)
        setPhase('sending')
        outcome = await backend.clockIn({ location: loc, confirmNear })
      } catch (err) {
        busyRef.current = false
        if (err instanceof LocationError) {
          // Never punch from a guessed place: hand the decision to the user.
          setProblem(err.reason)
          setPhase('needs_location')
          return undefined
        }
        outcome = { status: 'failed', registered: false, code: 'offline' }
      }
      busyRef.current = false

      setResult(outcome)
      setPhase(
        outcome.status === 'registered'
          ? 'registered'
          : outcome.status === 'uncertain'
            ? 'uncertain'
            : 'failed',
      )
      return outcome
    },
    [],
  )

  const retry = useCallback(() => run(false), [run])

  const reset = useCallback(() => {
    setPhase('idle')
    setResult(null)
    setProblem(null)
  }, [])

  return { phase, result, location, problem, run, retry, reset }
}
