# Development Workflow

## Baseline validation

### Dependencias: exclusivamente dentro de Docker

Toda instalación, actualización, eliminación, resolución y auditoría de dependencias
debe ejecutarse dentro de Docker. No ejecutar `npm install`, `npm ci`, `npm update`,
`npm uninstall`, `npm audit` ni `npx` en el host. Usar el servicio `frontend` de
`compose.dev.yaml`; `package.json` y `package-lock.json` se actualizan mediante el
bind mount y `node_modules` permanece en su volumen Docker.

```bash
docker compose -f compose.dev.yaml exec -T frontend npm ci
docker compose -f compose.dev.yaml exec -T frontend npm install <paquete>
docker compose -f compose.dev.yaml exec -T frontend npm audit --omit=dev
docker compose -f compose.dev.yaml exec -T frontend npm run lint
docker compose -f compose.dev.yaml exec -T frontend npm run test:ci
docker compose -f compose.dev.yaml exec -T frontend npm run build
```

Los comandos npm/npx del resto de la documentación se entienden ejecutados dentro
del contenedor, también para Angular y Capacitor. La construcción de las etapas
`dependencies` y `verification` del Dockerfile también cumple esta regla.

Before feature work begins:

```bash
npm run lint
npm run test:ci
npm run build
npm audit --omit=dev
```

Expected production audit result:

```text
found 0 vulnerabilities
```

## Docker development

Use `docker compose -f compose.dev.yaml up --build` from the Granja-Milpa root
to start the full system through Nginx. The commands below are for component
development with the sibling backend already configured.

The backend and frontend remain separate sibling repositories. Start the
backend first so its `gam-dev_gam-dev` network and `gateway` service exist:

```bash
cd ../GAM-Backend
docker compose -f compose.dev.yaml up -d --build

cd ../GAM-Frontend
docker compose -f compose.dev.yaml up --build
```

The Angular development server is available at:

```text
http://localhost:4200
```

The source tree is bind-mounted for live reload. Dependencies and the Angular
cache use named volumes. When `package-lock.json` changes, the container runs
`npm ci` before starting Angular.

The frontend Compose project does not start, stop or modify backend services.
`GAM_BACKEND_NETWORK` may override the external network name when the backend
Compose project uses a non-default project name.

## Production-like web image

Use the root `compose.prod.yaml` for the full production stack with Nginx and automatic TLS on a public hostname. The standalone preview below runs locally over HTTP.
To preview the standalone web image on port 8081 against a running local stack,
build and run it from `GAM-Frontend`:

```bash
docker build --target runtime -t gam-frontend:local .
docker run --rm --network gam-dev_gam-dev -p 127.0.0.1:8081:8080 gam-frontend:local
```

The preview is available at `http://localhost:8081`. Its Nginx routes `/api` and
`/sanctum` through `http://gateway:8080`. Pass `-e API_UPSTREAM=...` to `docker run`
if the development backend uses a different address. The production Angular
build loads its compiled styles from a stylesheet to support the public CSP.

The web image does not build Android or iOS applications.

## Before coding

1. Read `AGENTS.md`.
2. Read relevant architecture docs.
3. Read `docs/design-colors.md` before UI work and use the central light/dark tokens.
4. Inspect the existing feature.
5. Keep the change inside the owning feature when possible.
6. Reuse existing services/components/types before creating new abstractions.

## During coding

Default feature structure:

```text
pages/
components/
services/
interfaces/
types/
```

Do not introduce extra architectural layers unless the feature clearly needs them.

## HTTP work

Use:

```text
Feature Service -> ApiClient
```

Do not:

- inject HttpClient in feature UI
- import environment.apiUrl in features
- duplicate API base URL handling

## Before finishing

Los presupuestos de compilación y los entry points ESM de los mapas se explican en
[Advertencias de compilación y presupuestos](build-budgets.md). El límite por
componente permanece en 12 KB y el CSS global tiene presupuesto propio.

Run:

```bash
npm run lint
npm run test:ci
npm run build
```

If Capacitor/native code changed:

```bash
npx cap sync
```

If dependencies changed:

```bash
npm audit
npm audit --omit=dev
```

## Dependency upgrades

Prefer framework-supported upgrade tools.

Angular:

```bash
npx ng update
```

Do not run `npm audit fix --force` blindly.

## Commit scope

Examples:

```text
chore: bootstrap Angular Ionic Capacitor frontend
docs: define frontend architecture and agent rules
feat(auth): implement mobile login flow
feat(production): add production list
refactor(api): centralize request options
```

Avoid mixing unrelated concerns in one commit.

For multi-login changes, run npm run lint, npm run test:ci, npm run build, npm audit --omit=dev and npx cap sync. Start the backend from `../GAM-Backend` with docker compose -f compose.dev.yaml up -d --build and run API checks through docker compose exec so PostgreSQL/Redis behavior is exercised.

La imagen web de producción envía una política CSP que admite la API y Reverb del mismo origen, además de los recursos de Mapbox. Los estilos críticos de Angular se cargan desde el CSS compilado. HSTS se envía cuando la conexión usa HTTPS o el proxy de borde indica `X-Forwarded-Proto: https`.
