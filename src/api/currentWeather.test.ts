import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { ENDPOINT, server } from '../test/server.ts'
import { type CurrentWeather, fetchCurrentWeather } from './currentWeather.ts'

const ganja: CurrentWeather = {
  city: 'Gəncə',
  country: 'Azərbaycan',
  temperatureC: -0.4,
  condition: 'OVERCAST',
}

const lookUp = (city = 'Gəncə') => fetchCurrentWeather(city, new AbortController().signal)

const problem = (status: number, body: object) =>
  HttpResponse.json(body, { status, headers: { 'Content-Type': 'application/problem+json' } })

describe('fetchCurrentWeather', () => {
  it('returns the weather and sends the city name intact', async () => {
    let requestedCity: string | null = null
    server.use(
      http.get(ENDPOINT, ({ request }) => {
        requestedCity = new URL(request.url).searchParams.get('city')
        return HttpResponse.json(ganja)
      }),
    )

    expect(await lookUp('Gəncə & Bakı')).toEqual({ kind: 'found', weather: ganja })
    expect(requestedCity).toBe('Gəncə & Bakı')
  })

  it('reports a missing city only for CITY_NOT_FOUND', async () => {
    server.use(http.get(ENDPOINT, () => problem(404, { status: 404, code: 'CITY_NOT_FOUND' })))
    expect(await lookUp()).toEqual({ kind: 'notFound' })
  })

  it.each([
    ['a 404 without a code', () => problem(404, { status: 404, title: 'Not Found' })],
    ['a 503', () => problem(503, { status: 503, code: 'WEATHER_UNAVAILABLE' })],
    ['a non-JSON error', () => new HttpResponse('<h1>Bad Gateway</h1>', { status: 502 })],
    ['a non-JSON success', () => new HttpResponse('<!doctype html>')],
    ['a success with a missing field', () => HttpResponse.json({ ...ganja, temperatureC: undefined })],
    ['an unknown condition code', () => HttpResponse.json({ ...ganja, condition: 'METEORS' })],
    ['a network failure', () => HttpResponse.error()],
  ])('reports %s as unavailable', async (_name, respond) => {
    server.use(http.get(ENDPOINT, respond))
    expect(await lookUp()).toEqual({ kind: 'unavailable' })
  })

  it('gives up after 15 seconds', async () => {
    // Fake timers do not control AbortSignal.timeout, so record the limit and shorten it.
    const realTimeout = AbortSignal.timeout.bind(AbortSignal)
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => realTimeout(50))
    server.use(
      http.get(ENDPOINT, async () => {
        await delay('infinite')
      }),
    )

    expect(await lookUp()).toEqual({ kind: 'unavailable' })
    expect(timeout).toHaveBeenCalledWith(15_000)
  })
})
