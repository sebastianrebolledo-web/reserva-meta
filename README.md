# Sistema de Reservas Meta Quest — Grupo Tecfluid

Portal corporativo para la gestión y reserva de visores Meta Quest con integración real a **Google Workspace**:
- Envío de código de verificación OTP (6 dígitos) vía **Gmail API**
- Creación de eventos en **Google Calendar**
- Generación y envío de **Acta de Préstamo en PDF** (ReportLab + Gmail API)
- Panel de Administración TI (`/admin`)

---

## Arquitectura

- **Frontend (`/frontend`)**: Next.js (App Router, TypeScript, CSS Modules). Todas las peticiones a `/api/v1/*` pasan por el proxy en tiempo de ejecución (`src/app/api/v1/[...path]/route.ts`) usando `BACKEND_INTERNAL_URL`.
- **Backend (`/backend`)**: Python + FastAPI + Pydantic + SQLite + Google APIs (`google-api-python-client`, `google-auth`).

---

## Ejecución en Local

1. Configura `backend/.env` a partir de `backend/.env.example` con las credenciales OAuth 2.0 de Google (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`).
2. Ejecuta desde la raíz del proyecto:

```bash
./iniciar.sh
```

El script detecta Node.js, crea `.venv` e instala dependencias automáticamente si faltan, y levanta:
- **Portal Web:** `http://localhost:3000`
- **Panel Admin TI:** `http://localhost:3000/admin`
- **API Docs (Swagger):** `http://localhost:8000/docs`

---

## Despliegue en Google Cloud Run

```bash
./deploy_cloud_run.sh
```

URLs de producción activas:
- **Portal Web:** `https://tecfluid-vr-frontend-xbddgeyl3q-uc.a.run.app`
- **Backend API:** `https://tecfluid-vr-backend-xbddgeyl3q-uc.a.run.app/docs`
