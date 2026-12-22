import type { components } from './api/schema.ts'

type WeatherCondition = components['schemas']['WeatherCondition']

/** Every text shown to the user. */
export const texts = {
  heading: 'Hazırkı hava',
  cityLabel: 'Şəhər adı',
  search: 'Axtar',
  emptyCity: 'Şəhər adını daxil edin',
  loading: 'Yüklənir…',
  notFound: 'Şəhər tapılmadı. Adı yoxlayıb yenidən axtarın.',
  unavailable: 'Hava məlumatı hazırda əlçatan deyil.',
  retry: 'Yenidən cəhd et',
  creditLabel: 'Hava məlumatı:',
  creditLink: 'Open-Meteo.com',
}

export const conditionTexts: Record<WeatherCondition, string> = {
  CLEAR: 'Aydın',
  MAINLY_CLEAR: 'Əsasən aydın',
  PARTLY_CLOUDY: 'Qismən buludlu',
  OVERCAST: 'Tutqun',
  FOG: 'Duman',
  DRIZZLE: 'Çiskin',
  FREEZING_DRIZZLE: 'Donan çiskin',
  RAIN: 'Yağış',
  FREEZING_RAIN: 'Donan yağış',
  SNOW: 'Qar',
  RAIN_SHOWERS: 'Leysan yağışı',
  SNOW_SHOWERS: 'Güclü qar',
  THUNDERSTORM: 'Tufan',
  THUNDERSTORM_HAIL: 'Dolu ilə tufan',
  UNKNOWN: 'Naməlum',
}
