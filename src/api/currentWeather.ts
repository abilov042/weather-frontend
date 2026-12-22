import { conditionTexts } from '../texts.ts'
import type { components, paths } from './schema.ts'

export type CurrentWeather = components['schemas']['CurrentWeather']

export type LookupOutcome =
  | { kind: 'found'; weather: CurrentWeather }
  | { kind: 'notFound' }
  | { kind: 'unavailable' }

const ENDPOINT: keyof paths = '/api/v1/weather/current'
const CITY_NOT_FOUND: components['schemas']['CityNotFoundProblem']['code'] = 'CITY_NOT_FOUND'

/** The backend answers within about 12 seconds, so this only ends lookups that are stuck. */
export const TIMEOUT_MS = 15_000

/**
 * Looks up the current weather. Never rejects: everything except a valid result or a
 * `CITY_NOT_FOUND` problem is `unavailable`, so a wrong URL never looks like a missing city.
 */
export async function fetchCurrentWeather(city: string, signal: AbortSignal): Promise<LookupOutcome> {
  try {
    const response = await fetch(`${ENDPOINT}?${new URLSearchParams({ city })}`, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
    })
    const body: unknown = await response.json()

    if (response.status === 200 && isCurrentWeather(body)) {
      return { kind: 'found', weather: body }
    }
    if (response.status === 404 && isObject(body) && body.code === CITY_NOT_FOUND) {
      return { kind: 'notFound' }
    }
  } catch {
    // Network failure, timeout, cancellation or a body that is not JSON.
  }
  return { kind: 'unavailable' }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isCurrentWeather(value: unknown): value is CurrentWeather {
  return (
    isObject(value) &&
    typeof value.city === 'string' &&
    (value.country === null || typeof value.country === 'string') &&
    typeof value.temperatureC === 'number' &&
    typeof value.condition === 'string' &&
    Object.hasOwn(conditionTexts, value.condition)
  )
}
