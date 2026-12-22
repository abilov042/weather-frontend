import { type FormEvent, useEffect, useRef, useState } from 'react'
import { fetchCurrentWeather, type LookupOutcome } from './api/currentWeather.ts'
import { texts } from './texts.ts'
import { WeatherResult } from './WeatherResult.tsx'

const MAX_CITY_LENGTH = 100

type View = { kind: 'idle' } | { kind: 'emptyCity' } | { kind: 'loading' } | LookupOutcome

export default function App() {
  const [input, setInput] = useState('')
  const [submittedCity, setSubmittedCity] = useState('')
  const [view, setView] = useState<View>({ kind: 'idle' })
  const currentLookup = useRef<AbortController>(null)
  const statusRef = useRef<HTMLDivElement>(null)

  useEffect(() => () => currentLookup.current?.abort(), [])

  async function lookUp(city: string) {
    currentLookup.current?.abort()
    const controller = new AbortController()
    currentLookup.current = controller

    setView({ kind: 'loading' })
    const outcome = await fetchCurrentWeather(city, controller.signal)
    if (!controller.signal.aborted) {
      setView(outcome)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const city = input.trim()
    if (city === '') {
      currentLookup.current?.abort()
      setView({ kind: 'emptyCity' })
      return
    }
    setSubmittedCity(city)
    void lookUp(city)
  }

  function handleRetry() {
    // The retry button disappears while loading, so keep keyboard focus on the page's status.
    statusRef.current?.focus()
    void lookUp(submittedCity)
  }

  const isEmptyCity = view.kind === 'emptyCity'

  return (
    <>
      <main>
        <h1>{texts.heading}</h1>

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="city">{texts.cityLabel}</label>
          <div className="search">
            <input
              id="city"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              maxLength={MAX_CITY_LENGTH}
              autoComplete="off"
              aria-invalid={isEmptyCity}
              aria-describedby={isEmptyCity ? 'status' : undefined}
            />
            <button type="submit">{texts.search}</button>
          </div>
        </form>

        {/* Always rendered: screen readers only announce changes inside an existing live region. */}
        <div id="status" role="status" ref={statusRef} tabIndex={-1}>
          {isEmptyCity && <p>{texts.emptyCity}</p>}
          {view.kind === 'loading' && <p>{texts.loading}</p>}
          {view.kind === 'found' && <WeatherResult weather={view.weather} />}
          {view.kind === 'notFound' && <p>{texts.notFound}</p>}
          {view.kind === 'unavailable' && <p>{texts.unavailable}</p>}
        </div>
        {view.kind === 'unavailable' && (
          <button type="button" onClick={handleRetry}>
            {texts.retry}
          </button>
        )}
      </main>

      <footer>
        {texts.creditLabel} <a href="https://open-meteo.com/">{texts.creditLink}</a>
      </footer>
    </>
  )
}
