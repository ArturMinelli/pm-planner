import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { detectLocation, LocationError } from './location'

type Geo = Pick<Geolocation, 'getCurrentPosition'>

function stubGeolocation(geolocation: Geo | undefined) {
  vi.stubGlobal('navigator', { geolocation })
}

describe('detectLocation', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('returns the detected position when granted', async () => {
    stubGeolocation({
      getCurrentPosition: (success) =>
        success({
          coords: { latitude: -27.1, longitude: -48.2, accuracy: 1100 },
        } as GeolocationPosition),
    })

    await expect(detectLocation()).resolves.toEqual({
      latitude: -27.1,
      longitude: -48.2,
      accuracy: 1100,
      source: 'detected',
    })
  })

  it('rejects with denied when permission is refused', async () => {
    stubGeolocation({
      getCurrentPosition: (_success, error) =>
        error?.({ code: 1, message: 'denied' } as GeolocationPositionError),
    })

    await expect(detectLocation()).rejects.toEqual(new LocationError('denied'))
  })

  it('rejects with unavailable on a position error', async () => {
    stubGeolocation({
      getCurrentPosition: (_success, error) =>
        error?.({ code: 2, message: 'unavailable' } as GeolocationPositionError),
    })

    await expect(detectLocation()).rejects.toEqual(new LocationError('unavailable'))
  })

  it('rejects with timeout when the webview never answers', async () => {
    stubGeolocation({ getCurrentPosition: () => {} })

    const promise = detectLocation(3000)
    const assertion = expect(promise).rejects.toEqual(new LocationError('timeout'))
    await vi.advanceTimersByTimeAsync(3000)

    await assertion
  })

  it('rejects with unavailable when geolocation is unsupported', async () => {
    stubGeolocation(undefined)

    await expect(detectLocation()).rejects.toEqual(new LocationError('unavailable'))
  })
})
