#!/usr/bin/env bash
# Prepara o ambiente do Codespaces: .env, dependências, banco e dados de exemplo.
set -e

if [ ! -f .env ]; then
  cp .env.example .env
  sed -i 's#@localhost:5432#@db:5432#' .env
  sed -i "s#^SESSION_SECRET=.*#SESSION_SECRET=\"$(openssl rand -base64 32)\"#" .env
  # Chave da API guardada como segredo do Codespaces (opcional)
  if [ -n "$ANTHROPIC_API_KEY" ]; then
    sed -i "s#^ANTHROPIC_API_KEY=.*#ANTHROPIC_API_KEY=\"$ANTHROPIC_API_KEY\"#" .env
  fi
fi

npm install
npx prisma migrate deploy
npx prisma db seed
echo "Pronto. O sistema abre em http://localhost:3000 (login: secretaria@valeverde.mg.leg.br / camara123)"
