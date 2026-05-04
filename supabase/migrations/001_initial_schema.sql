-- ============================================================
-- TradeNova — Complete Initial Schema
-- Run this in Supabase SQL editor or via: supabase db push
-- ============================================================

-- ── Extensions ───────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Tables ───────────────────────────────────────────────────────────────────

-- 1. stocks
CREATE TABLE IF NOT EXISTS stocks (
  id          SERIAL PRIMARY KEY,
  symbol      VARCHAR(10)  NOT NULL UNIQUE,
  name        TEXT         NOT NULL,
  sector      TEXT,
  exchange    VARCHAR(10),
  base_price  NUMERIC(12,4) DEFAULT 100.00,
  created_at  TIMESTAMPTZ  DEFAULT NOW()
);

-- 2. price_history (OHLCV candles)
CREATE TABLE IF NOT EXISTS price_history (
  id          BIGSERIAL PRIMARY KEY,
  stock_id    INT          NOT NULL REFERENCES stocks(id) ON DELETE CASCADE,
  open        NUMERIC(12,4),
  high        NUMERIC(12,4),
  low         NUMERIC(12,4),
  close       NUMERIC(12,4) NOT NULL,
  volume      BIGINT,
  timestamp   TIMESTAMPTZ   NOT NULL,
  interval    VARCHAR(10)   NOT NULL DEFAULT '1day',
  UNIQUE(stock_id, timestamp, interval)
);
CREATE INDEX IF NOT EXISTS idx_price_history_stock_ts ON price_history(stock_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_price_history_interval ON price_history(interval);

-- 3. live_ticks (real-time Finnhub ticks)
CREATE TABLE IF NOT EXISTS live_ticks (
  id          BIGSERIAL PRIMARY KEY,
  stock_id    INT          NOT NULL REFERENCES stocks(id) ON DELETE CASCADE,
  price       NUMERIC(12,4) NOT NULL,
  volume      NUMERIC(18,4),
  tick_time   TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_live_ticks_stock_time ON live_ticks(stock_id, tick_time DESC);

-- 4. profiles (extends auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username    TEXT,
  full_name   TEXT,
  avatar_url  TEXT,
  preferences JSONB DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- 5. watchlist
CREATE TABLE IF NOT EXISTS watchlist (
  id          SERIAL PRIMARY KEY,
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stock_id    INT  NOT NULL REFERENCES stocks(id) ON DELETE CASCADE,
  added_at    TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, stock_id)
);
CREATE INDEX IF NOT EXISTS idx_watchlist_user ON watchlist(user_id);

-- 6. price_alerts
CREATE TABLE IF NOT EXISTS price_alerts (
  id              SERIAL PRIMARY KEY,
  user_id         UUID         NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stock_id        INT          NOT NULL REFERENCES stocks(id) ON DELETE CASCADE,
  target_price    NUMERIC(12,4) NOT NULL,
  condition       VARCHAR(10)  NOT NULL DEFAULT 'above', -- 'above' | 'below'
  is_active       BOOLEAN      DEFAULT TRUE,
  triggered_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ  DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_alerts_user_active ON price_alerts(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_alerts_stock_active ON price_alerts(stock_id, is_active);

-- 7. market_sessions
CREATE TABLE IF NOT EXISTS market_sessions (
  id          SERIAL PRIMARY KEY,
  market      VARCHAR(20) NOT NULL,
  timezone    TEXT        NOT NULL,
  open_time   TIME        NOT NULL,
  close_time  TIME        NOT NULL,
  is_open     BOOLEAN     DEFAULT FALSE,
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- 8. holdings (portfolio)
CREATE TABLE IF NOT EXISTS holdings (
  id            SERIAL PRIMARY KEY,
  user_id       UUID         NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stock_id      INT          NOT NULL REFERENCES stocks(id) ON DELETE CASCADE,
  quantity      NUMERIC(12,4) NOT NULL,
  avg_buy_price NUMERIC(12,4) NOT NULL,
  bought_at     TIMESTAMPTZ  DEFAULT NOW(),
  UNIQUE(user_id, stock_id)
);
CREATE INDEX IF NOT EXISTS idx_holdings_user ON holdings(user_id);

-- ── Row Level Security ────────────────────────────────────────────────────────

ALTER TABLE profiles      ENABLE ROW LEVEL SECURITY;
ALTER TABLE watchlist     ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_alerts  ENABLE ROW LEVEL SECURITY;
ALTER TABLE holdings      ENABLE ROW LEVEL SECURITY;

-- profiles
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE USING (auth.uid() = id);

-- watchlist
CREATE POLICY "Users manage own watchlist"
  ON watchlist FOR ALL USING (auth.uid() = user_id);

-- price_alerts
CREATE POLICY "Users manage own alerts"
  ON price_alerts FOR ALL USING (auth.uid() = user_id);

-- holdings
CREATE POLICY "Users manage own holdings"
  ON holdings FOR ALL USING (auth.uid() = user_id);

-- stocks and price_history are public read
ALTER TABLE stocks        ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE live_ticks    ENABLE ROW LEVEL SECURITY;
ALTER TABLE market_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read stocks"         ON stocks         FOR SELECT USING (TRUE);
CREATE POLICY "Public read price_history"  ON price_history  FOR SELECT USING (TRUE);
CREATE POLICY "Public read live_ticks"     ON live_ticks     FOR SELECT USING (TRUE);
CREATE POLICY "Public read market_sessions" ON market_sessions FOR SELECT USING (TRUE);

-- ── Functions & Triggers ─────────────────────────────────────────────────────

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Keep live_ticks table lean: delete rows older than 24 hours
CREATE OR REPLACE FUNCTION delete_old_ticks()
RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM live_ticks WHERE tick_time < NOW() - INTERVAL '24 hours';
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS cleanup_old_ticks ON live_ticks;
CREATE TRIGGER cleanup_old_ticks
  AFTER INSERT ON live_ticks
  FOR EACH STATEMENT EXECUTE FUNCTION delete_old_ticks();

-- ── Views ─────────────────────────────────────────────────────────────────────

-- Latest price per stock (from live_ticks)
CREATE OR REPLACE VIEW latest_prices AS
SELECT DISTINCT ON (stock_id)
  lt.stock_id,
  s.symbol,
  s.name,
  lt.price,
  lt.volume,
  lt.tick_time
FROM live_ticks lt
JOIN stocks s ON s.id = lt.stock_id
ORDER BY stock_id, tick_time DESC;

-- Watchlist with stock details
CREATE OR REPLACE VIEW watchlist_details AS
SELECT
  w.id,
  w.user_id,
  w.added_at,
  s.symbol,
  s.name,
  s.sector,
  lp.price AS current_price
FROM watchlist w
JOIN stocks s  ON s.id  = w.stock_id
LEFT JOIN latest_prices lp ON lp.stock_id = w.stock_id;

-- ── Seed data ─────────────────────────────────────────────────────────────────

INSERT INTO stocks (symbol, name, sector, exchange, base_price) VALUES
  ('AAPL',  'Apple Inc.',        'Technology',    'NASDAQ', 189.45),
  ('NVDA',  'NVIDIA Corp.',      'Technology',    'NASDAQ', 875.20),
  ('TSLA',  'Tesla Inc.',        'Automotive',    'NASDAQ', 245.80),
  ('MSFT',  'Microsoft Corp.',   'Technology',    'NASDAQ', 415.30),
  ('AMZN',  'Amazon.com Inc.',   'Consumer Disc.','NASDAQ', 185.60),
  ('META',  'Meta Platforms',    'Technology',    'NASDAQ', 520.15),
  ('GOOGL', 'Alphabet Inc.',     'Technology',    'NASDAQ', 168.90),
  ('JPM',   'JPMorgan Chase',    'Finance',       'NYSE',   198.75)
ON CONFLICT (symbol) DO UPDATE SET
  name       = EXCLUDED.name,
  sector     = EXCLUDED.sector,
  exchange   = EXCLUDED.exchange,
  base_price = EXCLUDED.base_price;

INSERT INTO market_sessions (market, timezone, open_time, close_time, is_open) VALUES
  ('NYSE',   'America/New_York', '09:30', '16:00', FALSE),
  ('NASDAQ', 'America/New_York', '09:30', '16:00', FALSE),
  ('LSE',    'Europe/London',    '08:00', '16:30', FALSE),
  ('TSE',    'Asia/Tokyo',       '09:00', '15:30', FALSE)
ON CONFLICT DO NOTHING;
