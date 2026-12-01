export interface ClockInLocation {
  latitude: number
  longitude: number
  accuracy: number
  address?: string
  source: 'detected' | 'default' | 'ip'
}

export const OFFICE_LOCATION: ClockInLocation = {
  latitude: -27.6017026,
  longitude: -48.6144075,
  accuracy: 50,
  address: 'Av. Presidente Kennedy, 861 - 1º Andar - Campinas, São José - SC, 88102-401',
  source: 'default',
}

export type LocationFailure = 'denied' | 'unavailable' | 'timeout' | 'ip_failed'
export type LocationChoice = 'office' | 'ip'

export class LocationError extends Error {
  readonly reason: LocationFailure

  constructor(reason: LocationFailure) {
    super(reason)
    this.reason = reason
  }
}

const CHOICE_KEY = 'pm.clockin.choice'

// Storage can throw (private mode, blocked site data); a missing memory only loses the hint.
export function lastChoice(): LocationChoice | null {
  try {
    const value = localStorage.getItem(CHOICE_KEY)
    return value === 'office' || value === 'ip' ? value : null
  } catch {
    return null
  }
}

export function rememberChoice(choice: LocationChoice) {
  try {
    localStorage.setItem(CHOICE_KEY, choice)
  } catch {
    /* hint only */
  }
}

// Rejects with LocationError so the caller can ask the user instead of guessing a place.
export function detectLocation(timeoutMs = 3000): Promise<ClockInLocation> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.reject(new LocationError('unavailable'))
  }

  const locate = new Promise<ClockInLocation>((resolve, reject) => {
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) =>
          resolve({
            latitude: coords.latitude,
            longitude: coords.longitude,
            accuracy: coords.accuracy,
            source: 'detected',
          }),
        (err) => reject(new LocationError(err.code === 1 ? 'denied' : err.code === 3 ? 'timeout' : 'unavailable')),
        { timeout: timeoutMs },
      )
    } catch {
      reject(new LocationError('unavailable'))
    }
  })

  // Own timer: some webviews ignore the geolocation timeout option.
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<ClockInLocation>((_, reject) => {
    timer = setTimeout(() => reject(new LocationError('timeout')), timeoutMs)
  })

  return Promise.race([locate, timeout]).finally(() => clearTimeout(timer))
}
