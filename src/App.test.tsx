import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App.tsx'
import type { CurrentWeather } from './api/currentWeather.ts'
import { ENDPOINT, server } from './test/server.ts'

const baku: CurrentWeather = {
  city: 'Bakı',
  country: 'Azərbaycan',
  temperatureC: 12.6,
  condition: 'OVERCAST',
}

const unavailable = () =>
  HttpResponse.json({ status: 503, code: 'WEATHER_UNAVAILABLE', detail: 'Upstream failed' }, { status: 503 })

let requestedCities: string[]

/** Answers every lookup with `respond` and records the requested city. */
function respondWith(respond: (city: string) => Response | Promise<Response>) {
  server.use(
    http.get(ENDPOINT, ({ request }) => {
      const city = new URL(request.url).searchParams.get('city') ?? ''
      requestedCities.push(city)
      return respond(city) as Promise<HttpResponse<string>>
    }),
  )
}

const input = () => screen.getByRole('textbox', { name: 'Şəhər adı' })
const status = () => screen.getByRole('status')
const retryButton = () => screen.queryByRole('button', { name: 'Yenidən cəhd et' })

async function search(city: string) {
  await userEvent.clear(input())
  await userEvent.type(input(), `${city}{Enter}`)
}

beforeEach(() => {
  requestedCities = []
  render(<App />)
})

describe('search', () => {
  it('shows the city, country, rounded temperature and condition', async () => {
    respondWith(() => HttpResponse.json(baku))
    await search('Bakı')

    expect(await screen.findByRole('heading', { name: 'Bakı' })).toBeVisible()
    expect(screen.getByText('Azərbaycan')).toBeVisible()
    expect(screen.getByText('13 °C')).toBeVisible()
    expect(screen.getByText('Tutqun')).toBeVisible()
  })

  it.each(['', '   '])('asks for a name and makes no lookup for "%s"', async (blank) => {
    respondWith(() => HttpResponse.json(baku))
    await userEvent.type(input(), `${blank}{Enter}`)

    expect(status()).toHaveTextContent('Şəhər adını daxil edin')
    expect(input()).toHaveAccessibleDescription('Şəhər adını daxil edin')
    expect(requestedCities).toEqual([])
  })

  it('trims surrounding whitespace', async () => {
    respondWith(() => HttpResponse.json(baku))
    await search('  Bakı  ')

    await screen.findByRole('heading', { name: 'Bakı' })
    expect(requestedCities).toEqual(['Bakı'])
  })

  it('accepts at most 100 characters', async () => {
    respondWith(() => HttpResponse.json(baku))
    await userEvent.click(input())
    await userEvent.paste('a'.repeat(101))
    await userEvent.keyboard('{Enter}')

    await screen.findByRole('heading', { name: 'Bakı' })
    expect(requestedCities).toEqual(['a'.repeat(100)])
  })
})

describe('result', () => {
  it('shows -0.4 °C as 0 °C', async () => {
    respondWith(() => HttpResponse.json({ ...baku, temperatureC: -0.4 }))
    await search('Bakı')

    expect(await screen.findByText(/°C/)).toHaveTextContent(/^0 °C$/)
  })

  it('leaves out a missing country', async () => {
    respondWith(() => HttpResponse.json({ ...baku, country: null }))
    await search('Bakı')

    await screen.findByRole('heading', { name: 'Bakı' })
    expect(status().children).toHaveLength(3)
    expect(status()).toHaveTextContent(/^Bakı13 °CTutqun$/)
  })
})

it('credits Open-Meteo before any search', () => {
  expect(screen.getByRole('contentinfo')).toHaveTextContent('Hava məlumatı: Open-Meteo.com')
  expect(screen.getByRole('link', { name: 'Open-Meteo.com' })).toHaveAttribute('href', 'https://open-meteo.com/')
})

describe('states', () => {
  it('announces loading, without the earlier result, and then the outcome', async () => {
    const region = status() // Must stay the same element for screen readers to announce changes.
    respondWith(() => HttpResponse.json(baku))
    await search('Bakı')
    await screen.findByRole('heading', { name: 'Bakı' })

    const answer = Promise.withResolvers<Response>()
    respondWith(() => answer.promise)
    await search('Xyzqq')
    expect(region).toHaveTextContent(/^Yüklənir…$/)

    answer.resolve(HttpResponse.json({ status: 404, code: 'CITY_NOT_FOUND' }, { status: 404 }))
    await waitFor(() => expect(region).toHaveTextContent(/^Şəhər tapılmadı. Adı yoxlayıb yenidən axtarın.$/))
    expect(status()).toBe(region)
    expect(retryButton()).not.toBeInTheDocument()
  })

  it('announces an unavailable service without backend text', async () => {
    respondWith(unavailable)
    await search('Bakı')

    await waitFor(() => expect(status()).toHaveTextContent(/^Hava məlumatı hazırda əlçatan deyil.$/))
    expect(retryButton()).toBeVisible()
    expect(screen.queryByText(/Upstream failed/)).not.toBeInTheDocument()
  })

  it('retries the last submitted city after the input changed', async () => {
    respondWith(unavailable)
    await search('Bakı')
    await waitFor(() => expect(retryButton()).toBeVisible())

    respondWith(() => HttpResponse.json(baku))
    await userEvent.type(input(), 'xyz')
    await userEvent.click(retryButton()!)

    await screen.findByRole('heading', { name: 'Bakı' })
    expect(requestedCities).toEqual(['Bakı', 'Bakı'])
    expect(retryButton()).not.toBeInTheDocument()
    expect(status()).toHaveFocus()
  })

  it('ignores a late response from an earlier search', async () => {
    const lateAnswer = Promise.withResolvers<Response>()
    respondWith((city) =>
      city === 'Bakı' ? lateAnswer.promise : HttpResponse.json({ ...baku, city: 'Paris', country: 'Fransa' }),
    )
    await search('Bakı')
    await waitFor(() => expect(requestedCities).toEqual(['Bakı']))
    await search('Paris')
    await screen.findByRole('heading', { name: 'Paris' })

    lateAnswer.resolve(HttpResponse.json(baku))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Paris')
  })

  it('keeps the latest outcome when an aborted lookup ends', async () => {
    const lateAnswer = Promise.withResolvers<Response>()
    respondWith(() => lateAnswer.promise)
    await search('Bakı')
    await waitFor(() => expect(requestedCities).toEqual(['Bakı']))
    await search('')

    lateAnswer.resolve(HttpResponse.json(baku))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(status()).toHaveTextContent(/^Şəhər adını daxil edin$/)
  })
})
