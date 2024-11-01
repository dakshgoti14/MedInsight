#!/usr/bin/env bash
# MedInsight — quick local start script (no Docker required)
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"
BACKEND_PORT="${MEDINSIGHT_PORT:-8003}"

echo "──────────────────────────────────────"
echo "  MedInsight v2.0 — Local Startup"
echo "──────────────────────────────────────"

# Backend
echo "[1/2] Starting backend API on :$BACKEND_PORT …"
cd "$BACKEND"
if [ ! -d "venv" ]; then
  echo "  Creating Python venv…"
  python3 -m venv venv
  ./venv/bin/pip install -q -r requirements.txt
fi

# Seed sample data if DB is empty
./venv/bin/python seed.py 2>/dev/null || true

./venv/bin/uvicorn main:app --host 0.0.0.0 --port "$BACKEND_PORT" --reload &
BACKEND_PID=$!
echo "  Backend PID: $BACKEND_PID"

# Wait for backend to be ready
sleep 3

# Frontend — update env if port changed
echo "NEXT_PUBLIC_API_URL=http://localhost:${BACKEND_PORT}/api/v1" > "$FRONTEND/.env.local"

# Frontend
echo "[2/2] Starting frontend on :3000 …"
cd "$FRONTEND"
if [ ! -d "node_modules" ]; then
  echo "  Installing npm packages…"
  npm install -q
fi
npm run dev &
FRONTEND_PID=$!
echo "  Frontend PID: $FRONTEND_PID"

echo ""
echo "  ✓ Backend:  http://localhost:${BACKEND_PORT}"
echo "  ✓ API Docs: http://localhost:${BACKEND_PORT}/api/docs"
echo "  ✓ Frontend: http://localhost:3000"
echo ""
echo "  Default login: admin@medinsight.ai / Admin@123"
echo "  (Override backend port: MEDINSIGHT_PORT=8003 ./start.sh)"
echo ""
echo "  Press Ctrl+C to stop all services."

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM
wait
