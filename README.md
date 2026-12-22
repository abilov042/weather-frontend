# weather-frontend

React page that shows the current weather for a city, in Azerbaijani. Requirements and design live in the `weather-spec`
repository.

Requires Node.js 24.

```
npm install
npm run dev      # start on http://localhost:5173
npm run build    # type-check and build into dist/
npm run lint
npm test         # no backend needed
```

The dev server forwards `/api` to `weather-backend` on `http://localhost:8080`, so start that too. In production, both
must be served from the same origin.

All texts shown to the user are in `src/texts.ts`.

## API types

`src/api/schema.ts` is generated from `contracts/weather-api.yaml` in `weather-spec` and committed. Do not edit it. When
the contract changes, check out `weather-spec` next to this repository and run:

```
npm run generate:api
```
