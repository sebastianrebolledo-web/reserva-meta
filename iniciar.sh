#!/usr/bin/env bash
# ==============================================================================
# Script para iniciar el Backend y Frontend de Meta Quest simultáneamente
# Grupo Tecfluid
# ==============================================================================

set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "=========================================================="
echo "🚀 INICIANDO SISTEMA DE RESERVAS META QUEST (GRUPO TECFLUID)"
echo "=========================================================="

# 0. Detectar Node.js / npm en rutas habituales de macOS
if ! command -v npm >/dev/null 2>&1; then
  for node_dir in "$HOME/.local/node/bin" "/opt/homebrew/bin" "/usr/local/bin" "$HOME/.nvm/versions/node"/*/bin; do
    if [ -x "$node_dir/npm" ]; then
      export PATH="$node_dir:$PATH"
      break
    fi
  done
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "❌ ERROR: No se encontró 'npm' (Node.js) en el sistema."
  echo "   Instala Node.js 20+ o asegúrate de tenerlo en PATH."
  exit 1
fi

# Verificar puertos libres (8000 y 3000)
for port in 8000 3000; do
  if lsof -iTCP:"$port" -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "⚠️  El puerto $port ya está en uso. Detén el proceso previo o ejecuta:"
    echo "   kill \$(lsof -iTCP:$port -sTCP:LISTEN -t)"
    exit 1
  fi
done

# 1. Preparar e iniciar Backend (FastAPI) en puerto 8000
echo "▶ 1/2 Preparando Backend en http://localhost:8000 ..."
cd "$DIR/backend"

if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp .env.example .env
  echo "⚠️  Se creó backend/.env desde .env.example. Completa tus credenciales de Google si aún no están configuradas."
fi

if [ ! -d ".venv" ]; then
  echo "   Creando entorno virtual Python (.venv)..."
  python3 -m venv .venv
  "$DIR/backend/.venv/bin/pip" install --upgrade pip >/dev/null
  "$DIR/backend/.venv/bin/pip" install -r requirements.txt
fi

"$DIR/backend/.venv/bin/python" -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!

# 2. Preparar e iniciar Frontend (Next.js) en puerto 3000
echo "▶ 2/2 Preparando Frontend en http://localhost:3000 ..."
cd "$DIR/frontend"

if [ ! -f ".env.local" ] && [ -f ".env.example" ]; then
  cp .env.example .env.local
fi

if [ ! -d "node_modules" ]; then
  echo "   Instalando dependencias de Frontend (npm install)..."
  npm install
fi

export BACKEND_INTERNAL_URL="http://127.0.0.1:8000"
npm run dev &
FRONTEND_PID=$!

# Capturar señal de salida para apagar ambos procesos con Ctrl+C
cleanup() {
  echo ""
  echo "🛑 Deteniendo servidores..."
  kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
  exit 0
}
trap cleanup SIGINT SIGTERM EXIT

echo ""
echo "=========================================================="
echo "🎉 ¡SERVIDORES ACTIVOS!"
echo "=========================================================="
echo "🌐 Aplicativo Web (Portal):"
echo "👉 http://localhost:3000"
echo ""
echo "🛡️  Panel Administrador TI:"
echo "👉 http://localhost:3000/admin"
echo ""
echo "⚙️  Documentación API (Swagger):"
echo "👉 http://localhost:8000/docs"
echo "=========================================================="
echo "Presiona Ctrl + C en esta terminal para detener los servidores."
echo ""

wait
