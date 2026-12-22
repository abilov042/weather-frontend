import { setupServer } from 'msw/node'

export const ENDPOINT = '*/api/v1/weather/current'

export const server = setupServer()
