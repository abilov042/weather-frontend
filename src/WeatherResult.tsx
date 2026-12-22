import type { CurrentWeather } from './api/currentWeather.ts'
import { conditionTexts } from './texts.ts'

export function WeatherResult({ weather }: { weather: CurrentWeather }) {
  return (
    <>
      <h2>{weather.city}</h2>
      {weather.country && <p>{weather.country}</p>}
      {/* Math.round(-0.4) is -0, which a template string prints as "0". */}
      <p className="temperature">{`${Math.round(weather.temperatureC)} °C`}</p>
      <p>{conditionTexts[weather.condition]}</p>
    </>
  )
}
