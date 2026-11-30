# Acorde: loja de instrumentos musicais com PIX

Loja virtual de instrumentos musicais com pagamento via **PIX** integrado ao gateway **Juntos Se Faz**, em ambiente sandbox (sem dinheiro real).

O cliente navega pelo catálogo, monta o carrinho, cria uma conta, informa os dados de entrega e paga com um QR code PIX. A tela do pedido acompanha o status do pagamento ao vivo: aguardando, pago, recusado, expirado ou cancelado.

![Vitrine](docs/screenshots/vitrine.png)

## Sumário

- [Objetivo](#objetivo)
- [Funcionalidades](#funcionalidades)
- [Tecnologias](#tecnologias)
- [Como rodar](#como-rodar)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Gateway de pagamento: Juntos Se Faz](#gateway-de-pagamento-juntos-se-faz)
- [Regras de negócio](#regras-de-negócio)
- [Arquitetura](#arquitetura)
- [Segurança](#segurança)
- [Testes](#testes)
- [Documentação da API](#documentação-da-api)
- [Uso de inteligência artificial](#uso-de-inteligência-artificial)
- [Limitações e próximos passos](#limitações-e-próximos-passos)

## Objetivo

Mostrar um fluxo de compra completo e confiável, do catálogo à confirmação do pagamento, com atenção aos pontos em que pagamentos costumam dar errado: preço manipulado pelo cliente, estoque vendido duas vezes, pedido duplicado por duplo clique e PIX que expira sem ninguém perceber.

## Funcionalidades

- **Catálogo** com filtro por categoria, busca por nome ou marca e paginação. Os filtros ficam na URL, então o link pode ser compartilhado.
- **Carrinho** salvo no navegador (sobrevive ao F5), com limite por produto e aviso de quanto falta para o frete grátis.
- **Cadastro e login** com sessão em cookie httpOnly.
- **Checkout** com validação de CPF, CEP, telefone e UF. Os erros aparecem embaixo de cada campo.
- **Pagamento PIX:** QR code, código "copia e cola" com botão de copiar e contagem regressiva até o vencimento.
- **Status ao vivo:** a tela consulta o pedido a cada 3 segundos enquanto o PIX está pendente e para sozinha quando o status muda.
- **Simulação de pagamento** (só em sandbox): botões para aprovar, recusar, expirar ou cancelar, que chamam o próprio gateway.
- **Histórico de pedidos** do usuário logado.
- **Expiração automática:** PIX vencido vira "expirado" e devolve os itens ao estoque.
- **Documentação da API** em Swagger (OpenAPI).

| Carrinho                                   | Erros no checkout                                          |
| ------------------------------------------ | ---------------------------------------------------------- |
| ![Carrinho](docs/screenshots/carrinho.png) | ![Checkout com erros](docs/screenshots/checkout-erros.png) |

| Pagamento PIX                    | Pagamento confirmado               |
| -------------------------------- | ---------------------------------- |
| ![PIX](docs/screenshots/pix.png) | ![Pago](docs/screenshots/pago.png) |

## Tecnologias

| Camada    | Tecnologias                                                                     |
| --------- | ------------------------------------------------------------------------------- |
| API       | Node.js 22, TypeScript, Fastify 5, Zod, Prisma 6, PostgreSQL 16                 |
| Front     | React 19, Vite, TanStack Query, React Router 7, Tailwind CSS 4, qrcode.react    |
| Segurança | argon2id (senhas), JWT em cookie httpOnly, @fastify/helmet, @fastify/rate-limit |
| Testes    | Vitest (unitários e de integração com banco real)                               |
| Infra     | Docker, Docker Compose, nginx, monorepo com pnpm workspaces                     |
| Qualidade | ESLint, Prettier, TypeScript em modo estrito                                    |

## Como rodar

### Com Docker (recomendado)

Pré-requisito: Docker com Docker Compose.

```bash
cp .env.example .env
# edite o .env: preencha JWT_SECRET e JUNTOSEFAZ_TOKEN
docker compose up --build
```

- Loja: http://localhost:8080
- Documentação da API: http://localhost:8080/docs

As migrations e o catálogo de exemplo são aplicados automaticamente quando a API sobe.

> Sem token da Juntos Se Faz? Use `PAYMENT_GATEWAY=fake` no `.env`. A loja funciona igual, com um gateway em memória, sem acessar a internet.

### Sem Docker (modo desenvolvimento)

Pré-requisitos: Node.js 22+, pnpm 10+ e um PostgreSQL. O banco pode vir do próprio Compose.

```bash
cp .env.example .env
pnpm install
docker compose up -d db
pnpm --filter @loja/api db:deploy
pnpm --filter @loja/api db:seed
pnpm dev
```

- Loja: http://localhost:5173
- API: http://localhost:3333/api/v1
- Documentação da API: http://localhost:3333/docs

### Scripts úteis

| Comando                                 | O que faz                                                                          |
| --------------------------------------- | ---------------------------------------------------------------------------------- |
| `pnpm dev`                              | Sobe API e front em modo de desenvolvimento                                        |
| `pnpm test`                             | Roda todos os testes                                                               |
| `pnpm lint`                             | Roda o ESLint                                                                      |
| `pnpm typecheck`                        | Checa os tipos dos dois apps                                                       |
| `pnpm format`                           | Formata o código com o Prettier                                                    |
| `pnpm --filter @loja/api gateway:check` | Cria um PIX de R$ 1,00 no sandbox real e simula a aprovação, para conferir o token |

## Variáveis de ambiente

Todas ficam no `.env` na raiz (modelo em [`.env.example`](.env.example)). O `.env` está no `.gitignore` e nunca vai para o repositório. A API valida as variáveis ao iniciar e, se faltar alguma, não sobe e diz qual é.

| Variável                     | Padrão                  | Descrição                                                                                        |
| ---------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------ |
| `NODE_ENV`                   | `development`           | `development`, `test` ou `production`                                                            |
| `PORT`                       | `3333`                  | Porta da API                                                                                     |
| `LOG_LEVEL`                  | `info`                  | Nível de log                                                                                     |
| `DATABASE_URL`               |                         | URL do PostgreSQL. No Compose é sobrescrita para o serviço `db`                                  |
| `JWT_SECRET`                 |                         | Segredo da sessão, com pelo menos 32 caracteres                                                  |
| `JWT_EXPIRES_IN`             | `1d`                    | Duração da sessão                                                                                |
| `COOKIE_SECURE`              | `false`                 | `true` em produção com HTTPS                                                                     |
| `CORS_ORIGIN`                | `http://localhost:5173` | Origem permitida para o front                                                                    |
| `TRUST_PROXY`                | `false`                 | `true` quando a API roda atrás de um proxy (o Compose já liga), para o rate limit usar o IP real |
| `PAYMENT_GATEWAY`            | `juntosefaz`            | `juntosefaz` (sandbox real) ou `fake` (em memória)                                               |
| `PAYMENT_SIMULATION_ENABLED` | `false`                 | Libera os botões de simulação de pagamento                                                       |
| `PIX_EXPIRATION_MINUTES`     | `30`                    | Validade do PIX                                                                                  |
| `JUNTOSEFAZ_BASE_URL`        | URL do sandbox          | Endereço da API da Juntos Se Faz                                                                 |
| `JUNTOSEFAZ_TOKEN`           |                         | Token Bearer do painel da Juntos Se Faz. Obrigatório com `PAYMENT_GATEWAY=juntosefaz`            |
| `JUNTOSEFAZ_TIMEOUT_MS`      | `10000`                 | Tempo máximo de espera por resposta do gateway                                                   |

Para gerar um `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Gateway de pagamento: Juntos Se Faz

O gateway escolhido foi a **Juntos Se Faz**, em modo sandbox ([documentação](https://www.juntosefaz.com.br/gateway/docs)).

### Como a integração funciona

```
Navegador ──> API da loja ──> Juntos Se Faz (sandbox)
                  │
                  └──> PostgreSQL (pedido, pagamento, histórico de status)
```

1. **Criação do pedido** (`POST /api/v1/orders`): a API busca os preços no banco, calcula frete e total, reserva o estoque e grava o pedido com o pagamento `PENDING`, tudo numa transação.
2. **Criação do PIX:** a API chama `POST /payments` da Juntos Se Faz com valor, moeda `BRL`, método `pix` e o id do pedido como referência. A resposta traz o id do pagamento no gateway e o `pix_code`, que é salvo no banco. O front gera o QR code a partir desse código.
3. **Acompanhamento:** o front consulta `GET /api/v1/orders/:id` a cada 3 segundos enquanto o pagamento está pendente.
4. **Simulação (sandbox):** os botões chamam `POST /api/v1/orders/:id/payment/simulate`, e a API repassa para `POST /payments/:id/approve`, `decline`, `expire` ou `cancel` do gateway. O status devolvido é traduzido para o nosso e aplicado ao pedido.

### Decisões da integração

- **O banco da loja é a fonte da verdade.** No sandbox, a Juntos Se Faz não guarda o estado entre chamadas (consultar um pagamento sempre devolve "pendente"). Por isso a loja registra cada mudança no próprio banco, a partir da resposta das ações.
- **Porta e adaptadores.** O código da aplicação só conhece a interface `PaymentGateway`. Existem dois adaptadores: `JuntosSeFazGateway` (HTTP real) e `FakeGateway` (em memória, para testes e demonstração offline). Trocar ou somar um gateway, como a Pagsmile, é escrever outro adaptador.
- **Respostas validadas.** Toda resposta do gateway passa por um schema Zod. Se o formato mudar, a API falha com um erro claro em vez de gravar dados quebrados.
- **Falhas tratadas.** Timeout, erro de rede e respostas 4xx/5xx viram um `PaymentGatewayError` com mensagem amigável. Se o PIX não puder ser gerado, o pagamento fica `FAILED` e o estoque reservado volta para a prateleira.
- **Status traduzido.** Os status do gateway (`pending`, `approved`, `declined`, `expired`, `cancelled`...) são mapeados para os da loja (`PENDING`, `PAID`, `FAILED`, `EXPIRED`, `CANCELED`). Um status desconhecido é rejeitado, nunca interpretado.
- **Webhook.** A documentação do sandbox não descreve webhooks, então a confirmação vem da resposta das ações de simulação. A regra de mudança de status já é idempotente e aceita eventos repetidos ou fora de ordem, pronta para receber um webhook.
- **Token só no `.env`.** O token é lido da variável `JUNTOSEFAZ_TOKEN`, nunca aparece no código nem nos logs.

## Regras de negócio

- Frete de **R$ 49,90**, grátis para pedidos a partir de **R$ 1.500,00**.
- Máximo de **5 unidades** por produto em cada pedido.
- O PIX vence em **30 minutos**. Depois disso o pedido expira e os itens voltam ao estoque.
- O preço cobrado é sempre o do banco. O front envia só `productId` e `quantity`.
- Pedido recusado, cancelado ou expirado devolve o estoque, uma única vez.
- O CPF é validado pelos dígitos verificadores e só os 4 últimos dígitos são guardados.

## Arquitetura

Monorepo com dois apps:

```
apps/
├── api/                      # Fastify + Prisma
│   ├── prisma/               # schema, migrations
│   ├── src/
│   │   ├── domain/           # regras puras: dinheiro, frete, CPF, máquina de status
│   │   ├── application/      # casos de uso e portas (interfaces)
│   │   ├── infra/            # Prisma, gateways, config, jobs, hash de senha
│   │   ├── http/             # rotas, validação (Zod), autenticação, erros
│   │   └── container.ts      # liga tudo (injeção de dependência manual)
│   └── test/                 # unitários e integração
└── web/                      # React + Vite
    └── src/
        ├── lib/              # cliente da API, tipos, formatação
        ├── features/         # carrinho e sessão
        ├── components/       # layout e componentes visuais
        └── pages/            # uma página por rota
```

A API segue uma arquitetura em camadas (hexagonal): o domínio e os casos de uso não dependem de Fastify, Prisma nem do gateway. Isso deixa as regras fáceis de testar e o gateway fácil de trocar.

### Pontos de atenção resolvidos

- **Dinheiro em centavos (inteiros)** em toda a aplicação, para evitar erros de arredondamento. Só vira reais na hora de mostrar ou de enviar ao gateway.
- **Estoque sem venda dupla:** a reserva é um `UPDATE ... WHERE stock >= quantidade` dentro de uma transação. Se dois clientes comprarem a última unidade ao mesmo tempo, só um consegue (há um teste para isso).
- **Pedido sem duplicar:** o checkout envia um header `Idempotency-Key`. Repetir a requisição com a mesma chave devolve o mesmo pedido em vez de criar outro.
- **Mudanças de status seguras:** uma máquina de estados decide quais transições valem (`PENDING` vira `PAID`, mas `PAID` nunca volta para `PENDING`). A linha do pagamento é travada (`SELECT ... FOR UPDATE`) durante a mudança, e cada tentativa fica registrada numa tabela de eventos para auditoria.
- **Expiração em duas frentes:** um job verifica a cada minuto os PIX vencidos, e toda leitura de pedido também confere o vencimento. O cliente nunca vê "pendente" num PIX que já venceu.

## Segurança

- Senhas com **argon2id**.
- Sessão em **cookie httpOnly** com `SameSite=Lax` (`Secure` em produção): o JavaScript da página não acessa o token.
- **Rate limit** geral e mais restrito no login e no cadastro.
- **Headers de segurança** com Helmet e CORS limitado à origem do front.
- **Validação com Zod** em todas as entradas. Erros voltam num formato padrão, sem detalhes internos.
- Cada usuário só acessa os próprios pedidos. Um pedido de outra pessoa responde 404, sem revelar que existe.
- Logs ocultam cookies, senhas e CPF.
- Segredos só em variáveis de ambiente, com `.env.example` no repositório.

## Testes

```bash
pnpm test
```

São **96 testes** (89 na API e 7 no front):

- **Unitários:** frete e total, dinheiro, CPF, máquina de status, tradução de status do gateway, adaptador da Juntos Se Faz com `fetch` simulado, gateway falso, validação de ambiente e regras do carrinho.
- **Integração:** sobem a API de verdade contra um PostgreSQL de teste e cobrem cadastro, login, catálogo, criação de pedido, idempotência, compra simultânea da última unidade, validações, simulação de pagamento, expiração e acesso a pedido de outro usuário.

Os testes de integração usam o banco `loja_test`, criado automaticamente na primeira execução.

## Documentação da API

O Swagger fica em `/docs` (http://localhost:8080/docs no Docker ou http://localhost:3333/docs em desenvolvimento).

| Método | Rota                                  | Descrição                                                     |
| ------ | ------------------------------------- | ------------------------------------------------------------- |
| GET    | `/api/v1/health`                      | Saúde da API e do banco                                       |
| GET    | `/api/v1/categories`                  | Lista as categorias                                           |
| GET    | `/api/v1/products`                    | Lista produtos (`category`, `search`, `page`, `pageSize`)     |
| GET    | `/api/v1/products/:slug`              | Detalhe de um produto                                         |
| POST   | `/api/v1/auth/register`               | Cria a conta e inicia a sessão                                |
| POST   | `/api/v1/auth/login`                  | Inicia a sessão                                               |
| POST   | `/api/v1/auth/logout`                 | Encerra a sessão                                              |
| GET    | `/api/v1/auth/me`                     | Usuário logado                                                |
| POST   | `/api/v1/orders`                      | Cria o pedido e o PIX (header `Idempotency-Key`)              |
| GET    | `/api/v1/orders`                      | Pedidos do usuário                                            |
| GET    | `/api/v1/orders/:id`                  | Detalhe e status do pedido                                    |
| POST   | `/api/v1/orders/:id/payment/simulate` | Simula aprovação, recusa, expiração ou cancelamento (sandbox) |

## Uso de inteligência artificial

**Ferramenta:** Claude (Anthropic), usado pelo Claude Code como par de programação.

**Em quais etapas:**

- **Planejamento:** discutir a escolha do gateway, a stack, a arquitetura e as regras de negócio da loja.
- **Leitura da documentação do gateway:** resumir os endpoints, o formato das respostas e as limitações do sandbox da Juntos Se Faz.
- **Implementação:** a IA gerou o código de referência de cada módulo (configuração do projeto, banco, autenticação, catálogo, pedidos e pagamento, front-end) com explicações de cada decisão. Eu digitei o código arquivo por arquivo no meu ambiente, módulo a módulo, com um commit por etapa.
- **Testes:** a IA sugeriu os casos de teste, incluindo os de concorrência no estoque e de idempotência.
- **Depuração:** quando apareciam erros no meu ambiente (tipos, caminhos de arquivo, configuração no Windows), eu enviava a mensagem de erro e discutíamos a causa antes de corrigir.
- **Documentação:** rascunho deste README.

**Finalidade:** acelerar o desenvolvimento e aprender boas práticas (arquitetura em camadas, idempotência, controle de concorrência, tratamento de falhas do gateway), mantendo o entendimento de cada parte.

**Como validei:**

- Digitei todo o código e li cada arquivo antes do commit, junto com a explicação das decisões.
- A cada módulo rodei `pnpm lint`, `pnpm typecheck` e `pnpm test`. No fim são 96 testes passando.
- Testei a integração real com o sandbox usando o script `gateway:check` (criação do PIX e aprovação).
- Testei o fluxo completo no navegador: catálogo, carrinho, login, erros de validação, geração do PIX, aprovação e recusa simuladas, e histórico.
- Subi a aplicação com `docker compose up --build` para conferir o ambiente completo.

Consigo explicar as decisões técnicas, a arquitetura e as regras de negócio do projeto.

## Limitações e próximos passos

- **Webhook:** não está documentado no sandbox. Com a documentação, entraria uma rota que valida a assinatura e reaproveita a mesma lógica de mudança de status.
- **Consulta ao gateway:** no sandbox o `GET` do pagamento sempre responde "pendente", por isso a loja não sincroniza o status consultando o gateway.
- **Deploy:** a aplicação roda localmente com Docker Compose. Não há versão hospedada.
- **Atualização em tempo real:** o polling de 3 segundos atende bem neste cenário. Com muito volume, Server-Sent Events seriam o próximo passo.
- **Painel administrativo** para cadastrar produtos e acompanhar pedidos.
