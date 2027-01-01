# Batch Order Organizer

Full-stack web application for managing group-buy orders, batch shipments, cost calculations, invoices, and delivery tracking. Built with NestJS (MySQL + MongoDB) on the backend and React + Vite on the frontend.

## Project Structure

```text
purchase-shipping-platform/
├── backend/         NestJS API (TypeORM / MySQL, Mongoose / MongoDB, JWT, RBAC)
├── frontend/        React + Vite SPA (React Router, custom responsive CSS)
└── render.yaml      Render deployment configuration for the backend service
```

## Features

- **Authentication & Role-Based Access (`admin`, `agent`, `customer`):** JWT authentication with server-side `RolesGuard` authorization.
- **Dashboard (`/dashboard`):** Summary indicators, status distribution charts, active shipments, and recent orders scoped to the user role.
- **Shipments (`/shipments`):** Shipment CRUD, tracking updates, and bulk assignment of orders to batches.
- **Orders & Item Alternatives (`/orders`, `/orders/:id`):** Order creation, search/filtering/sorting/pagination, item management, agent assignment, and item alternatives stored in MongoDB.
- **Bulk Status Updates (`/status-update`):** Transactional batch status transitions with confirmation dialog and notifications.
- **Cost Calculator & Invoices (`/calculator/:orderId`, `/invoices`):** Automated commission, shipping, and fee calculation with persisted invoices.
- **Notifications & External Services (`/notifications`):** In-app notification center, outbound notifications via Telegram Bot API and Resend Email API, and live `USD` / `ILS` exchange rates via ExchangeRate API.
- **Profile & Preferences (`/preferences`):** Display currency (`USD` / `ILS`), interface language (`ar` / `en` with RTL/LTR), and compact mobile table mode.

## Local Development

### Prerequisites

- Node.js 20+
- MySQL 8+
- MongoDB 6+ (or MongoDB Atlas)

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
npm run migration:run
npm run seed
npm run start:dev
```

Update `backend/.env` with your database credentials, `JWT_SECRET`, and optional keys for `EXCHANGE_RATE_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `RESEND_API_KEY`, and `RESEND_FROM_EMAIL`.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

### Seeded Accounts (`npm run seed`)

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@batch.ps` | `Admin1234!` |
| Agent | `agent@batch.ps` | `Agent1234!` |
| Customer | `sara@batch.ps` | `Customer1234!` |

## Scripts & Testing

### Backend

```bash
cd backend
npm run build
npm run lint
npm test
npm run test:e2e
```

### Frontend

```bash
cd frontend
npm run build
npm run lint
```

## Deployment

- **Backend:** Deploy using `render.yaml` or `backend/Dockerfile`, set the environment variables listed in `backend/.env.example`, set `DB_SSL=true` for managed MySQL if required, and configure `FRONTEND_URL`. Health endpoint: `GET /health`.
- **Frontend:** Deploy `frontend/` on Vercel (`frontend/vercel.json` handles SPA rewrites) and set `VITE_API_URL` to the deployed backend URL.
