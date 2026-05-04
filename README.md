# TradeNova

![Node](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-c9973a)
![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen)

Real-time financial trading dashboard with live WebSocket price feeds, candlestick charts, portfolio tracking, price alerts, and PWA support.

<!-- Add dashboard screenshot here -->

## Features

- **Live price streaming** — Sub-second WebSocket ticks via Finnhub, broadcast with Socket.io
- **Candlestick chart** — OHLCV candles with volume bars; timeframes 1D / 1W / 1M / 3M
- **Global search** — Cmd+K modal to instantly jump to any stock
- **Price alerts** — Set above/below targets; browser push notifications on trigger
- **Portfolio tracker** — 30-day performance graph, unrealized P&L, allocation donut chart
- **Stock screener** — Filter by sector, price, change %
- **News feed** — Financial headlines with market movers sidebar
- **Keyboard shortcuts** — J/K navigation, 1-4 timeframes, A/P/N page jumps
- **Mobile responsive** — Full bottom-tab layout at 375px; hamburger drawer
- **PWA ready** — Installable, offline fallback via service worker
- **Demo mode** — Fully functional with simulated data when backend is offline

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, React Router DOM v7 |
| Charts | Recharts (ComposedChart candlestick + volume) |
| Animation | Framer Motion |
| Styling | CSS Variables (dark theme) |
| Real-time | Socket.io-client |
| Backend | Node.js 18+, Express |
| WebSocket | Socket.io + Finnhub WS API |
| Database | Supabase (PostgreSQL + RLS) |
| Auth | Supabase Auth |

## Quick Start

### Option A — Docker (recommended)

```bash
git clone <repo-url> tradenova
cd tradenova
cp backend/.env.example backend/.env
# Fill in .env values (see Environment Variables section)
docker-compose up
```

Open [http://localhost:3000](http://localhost:3000)

### Option B — Manual

**Backend:**
```bash
cd backend
cp .env.example .env
# Fill in .env values
npm install
npm run dev       # port 5001
```

**Frontend:**
```bash
cd frontend
cp .env.example .env
# Set VITE_BACKEND_URL=http://localhost:5001
npm install
npm run dev       # port 3000
```

## Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `PORT` | No | HTTP server port | `5001` |
| `SUPABASE_URL` | Yes | Supabase project URL | `https://xxx.supabase.co` |
| `SUPABASE_ANON_KEY` | Yes | Supabase anon key | `eyJ...` |
| `SUPABASE_SERVICE_KEY` | Yes | Supabase service role key | `eyJ...` |
| `FINNHUB_API_KEY` | Yes | Finnhub API key (free tier) | `abc123` |
| `CLIENT_URL` | Yes | Frontend origin for CORS | `http://localhost:3000` |
| `NODE_ENV` | No | `production` enables keep-alive | `production` |
| `RENDER_EXTERNAL_URL` | No | Auto-set by Render; used for keep-alive ping | — |

### Frontend (`frontend/.env`)

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `VITE_BACKEND_URL` | No | Backend URL; omit for demo mode | `http://localhost:5001` |
| `VITE_SUPABASE_URL` | Yes | Same as backend `SUPABASE_URL` | `https://xxx.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Yes | Supabase anon key | `eyJ...` |

## Database Setup

### Option A — Supabase CLI
```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase db push
```

### Option B — Manual (SQL Editor)
1. Open your Supabase project → **SQL Editor**
2. Copy `supabase/migrations/001_initial_schema.sql`
3. Paste and click **Run**

This creates all tables, indexes, RLS policies, triggers, views, and seeds 8 demo stocks.

## API Reference

All REST endpoints prefixed with `/api`. Responses: `{ success: bool, data: any }`.

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Server health: uptime, DB status, version |
| `GET` | `/api/stocks` | List all stocks |
| `GET` | `/api/stocks/:symbol` | Single stock + latest price |
| `GET` | `/api/stocks/:symbol/history` | Price history (`interval`, `from`, `to`) |
| `GET` | `/api/stocks/market-status` | Market open/close per exchange |
| `GET` | `/api/watchlist` | User's watchlist (auth required) |
| `POST` | `/api/watchlist` | Add stock to watchlist |
| `DELETE` | `/api/watchlist/:id` | Remove from watchlist |
| `GET` | `/api/alerts` | User's price alerts |
| `POST` | `/api/alerts` | Create price alert |
| `PATCH` | `/api/alerts/:id` | Update alert |
| `DELETE` | `/api/alerts/:id` | Delete alert |

### Socket.io Events

| Direction | Event | Payload |
|-----------|-------|---------|
| Client→Server | `subscribe` | `{ symbols: string[], userId?: string }` |
| Client→Server | `unsubscribe` | `{ symbols: string[] }` |
| Server→Client | `price:update` | `{ symbol, price, volume, tick_time }` |
| Server→Client | `alert:triggered` | `{ alertId, symbol, targetPrice }` |
| Server→Client | `market:status` | `{ market, is_open }` |

## Keyboard Shortcuts

| Action | Key |
|--------|-----|
| Open global search | `Cmd / Ctrl + K` |
| Next stock in watchlist | `J` |
| Previous stock | `K` |
| Timeframe 1D | `1` |
| Timeframe 1W | `2` |
| Timeframe 1M | `3` |
| Timeframe 3M | `4` |
| Go to Alerts | `A` |
| Go to Portfolio | `P` |
| Go to News | `N` |

Active on `/dashboard` when no input is focused.

## Deployment

### Vercel + Render (free tier)

**Backend → Render:**
1. Connect GitHub repo; create **Web Service** from `./backend`
2. Build: `npm install` · Start: `node server.js`
3. Add all backend env vars; copy the service URL

**Frontend → Vercel:**
1. Connect repo; set root to `./frontend`
2. Add `VITE_BACKEND_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
3. Deploy

### Docker (self-hosted)
```bash
cp backend/.env.example backend/.env   # fill in values
docker-compose up -d
# Backend: :5001   Frontend: :3000
```

## Roadmap

- [ ] Unit tests (Vitest + React Testing Library)
- [ ] WebSocket authentication (JWT on subscribe)
- [ ] Real order simulation with mock exchange
- [ ] Email notifications via Resend
- [ ] Mobile app (React Native)
- [ ] Multi-currency support

## Author

**Arya** — Full-Stack Development Course Project  
Built with React 18, Node.js, Supabase, and Finnhub API.

## License

MIT License
