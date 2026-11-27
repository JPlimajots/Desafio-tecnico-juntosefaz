# Acorde: loja de instrumentos musicais com PIX

Aplicação full stack de uma loja de instrumentos musicais com pagamento PIX integrado ao gateway **Juntos Se Faz** (sandbox).

> Em construção. A documentação completa (arquitetura, decisões, trade-offs e uso de IA) entra ao final da implementação.

## Stack

- **API:** Node.js 22, TypeScript, Fastify, Zod, Prisma e PostgreSQL
- **Web:** React, Vite, TanStack Query e Tailwind CSS
- **Infra:** Docker Compose (PostgreSQL, API e front servido por nginx)

## Como rodar

### Com Docker (recomendado)

```bash
cp .env.example .env   # preencha JUNTOSEFAZ_TOKEN e JWT_SECRET
docker compose up --build
```

- Front: http://localhost:8080
- API: http://localhost:3333/api/v1
- Documentação da API (Swagger): http://localhost:3333/docs

As migrations e o seed do catálogo rodam automaticamente quando a API sobe.

### Sem Docker

Pré-requisitos: Node.js 22+, pnpm 10+ e um PostgreSQL acessível (pode ser só o banco do Compose: `docker compose up -d db`).

```bash
cp .env.example .env
pnpm install
pnpm --filter @loja/api db:deploy
pnpm --filter @loja/api db:seed
pnpm dev
```

## Scripts úteis

| Comando          | O que faz                                   |
| ---------------- | ------------------------------------------- |
| `pnpm dev`       | Sobe API e front em modo de desenvolvimento |
| `pnpm test`      | Roda os testes automatizados                |
| `pnpm lint`      | Roda o ESLint                               |
| `pnpm typecheck` | Checa os tipos dos dois apps                |
