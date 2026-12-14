# Acompanhamento de Consumo (`acompanhamento-consumo`)

Módulo do portal GIA (SDK `@gia-cb` 0.1.0-alpha.77): leituras diárias de energia, água e gás
das lojas, consumo do dia e do mês, consumo para cada R$ 1.000 vendidos, metas, contas pagas
(com leitura de faturas por IA), análise de água entre lojas e auditoria. Lê e grava no DW
(schema `acompanhamento_consumos`).

- Conceito, regras e decisões: [`docs/conceito.md`](docs/conceito.md)
- Contrato das tabelas do DW: [`docs/contrato-dw.md`](docs/contrato-dw.md)
- Produto: [`PRD.md`](PRD.md) · Instalação: [`INTEGRATION.md`](INTEGRATION.md)

## Rodar localmente

```bash
npm install
cp .env.example .env   # aponte GIA_SERVER_DATABASE_URL para um banco de TESTE
npm run dev            # http://localhost:6010
```

Banco local (Postgres do Docker), com a mesma estrutura do DW:

```bash
docker exec -i postgres17 psql -U postgres -d postgres < dev/schema-local.sql
```

Gravação de teste **só** na `999.CB TECH HOMOLOG` (`999 cb`, `999 vst`) e com
`ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE` no `.env` com qualquer valor que não seja `producao` (ou sem
ela) sempre que o banco for de verdade: só a loja de teste grava.

## Validar e empacotar

```bash
npm run format
npm run validate
npm run pack
```
