-- SÓ PARA O BANCO LOCAL DO `gia dev` (Postgres do Docker). NÃO RODE NO DW.
--
-- No DW as tabelas de `acompanhamento_consumos` já existem e são usadas pelo GIA antigo.
-- Este arquivo recria a estrutura delas num Postgres local, a partir de
-- docs/contrato-dw.md, para os handlers rodarem no dev sem tocar no banco real. Os tipos
-- das colunas que não têm DDL no repositório do legado são os prováveis (contrato §15.1).
--
-- Uso:
--   docker exec -i postgres17 psql -U postgres -d postgres < dev/schema-local.sql

CREATE SCHEMA IF NOT EXISTS acompanhamento_consumos;
SET search_path TO acompanhamento_consumos;

CREATE TABLE IF NOT EXISTS consumo_diario (
  id BIGSERIAL PRIMARY KEY,
  loc_ref VARCHAR(20) NOT NULL,
  mes SMALLINT NOT NULL,
  ano SMALLINT NOT NULL,
  dia SMALLINT NOT NULL,
  data_registro DATE NOT NULL,
  energia_leitura NUMERIC(14,2) DEFAULT 0,
  agua_leitura NUMERIC(14,2) DEFAULT 0,
  gas_cozinha_leitura NUMERIC(14,2) DEFAULT 0,
  gas_ar_leitura NUMERIC(14,2) DEFAULT 0,
  energia_consumo NUMERIC(14,2),
  agua_consumo NUMERIC(14,2),
  gas_cozinha_consumo NUMERIC(14,2),
  gas_ar_consumo NUMERIC(14,2),
  energia_evolucao NUMERIC(8,2),
  agua_evolucao NUMERIC(8,2),
  gas_cozinha_evolucao NUMERIC(8,2),
  gas_ar_evolucao NUMERIC(8,2),
  agua1_leitura NUMERIC(14,2), agua2_leitura NUMERIC(14,2), agua3_leitura NUMERIC(14,2),
  agua4_leitura NUMERIC(14,2), agua5_leitura NUMERIC(14,2),
  agua1_consumo NUMERIC(14,2), agua2_consumo NUMERIC(14,2), agua3_consumo NUMERIC(14,2),
  agua4_consumo NUMERIC(14,2), agua5_consumo NUMERIC(14,2),
  agua1_evolucao NUMERIC(8,2), agua2_evolucao NUMERIC(8,2), agua3_evolucao NUMERIC(8,2),
  agua4_evolucao NUMERIC(8,2), agua5_evolucao NUMERIC(8,2),
  gas_cozinha1_leitura NUMERIC(14,2), gas_cozinha2_leitura NUMERIC(14,2),
  gas_cozinha1_consumo NUMERIC(14,2), gas_cozinha2_consumo NUMERIC(14,2),
  gas_cozinha1_evolucao NUMERIC(8,2), gas_cozinha2_evolucao NUMERIC(8,2),
  hora_registro TIME,
  responsavel VARCHAR(120),
  usuario VARCHAR(60) NOT NULL,
  hora_alteracao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_consumo_diario_dia UNIQUE (loc_ref, ano, mes, dia)
);
CREATE INDEX IF NOT EXISTS idx_consumo_diario_loc_periodo ON consumo_diario (loc_ref, ano, mes);

CREATE TABLE IF NOT EXISTS consumo_resumo_mensal (
  id BIGSERIAL PRIMARY KEY,
  loc_ref VARCHAR(20) NOT NULL,
  mes SMALLINT NOT NULL,
  ano SMALLINT NOT NULL,
  energia NUMERIC(16,2) DEFAULT 0,
  agua NUMERIC(16,2) DEFAULT 0,
  gas_cozinha NUMERIC(16,2) DEFAULT 0,
  gas_ar_cond NUMERIC(16,2) DEFAULT 0,
  faturamento NUMERIC(16,2) DEFAULT 0,
  usuario VARCHAR(60),
  hora_alteracao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_consumo_resumo_mes UNIQUE (loc_ref, ano, mes)
);

CREATE TABLE IF NOT EXISTS consumo_configuracoes (
  id BIGSERIAL PRIMARY KEY,
  loc_ref VARCHAR(20) NOT NULL UNIQUE,
  agua_mensal NUMERIC(14,2), agua_diario NUMERIC(14,2), gas_cozinha_diario NUMERIC(14,2),
  ref_energia NUMERIC(14,2), ref_agua NUMERIC(14,2), ref_gas_cozinha NUMERIC(14,2),
  ref_gas_ar_cond NUMERIC(14,2),
  heatmap_energia NUMERIC(5,2), heatmap_agua NUMERIC(5,2), heatmap_gas_cozinha NUMERIC(5,2),
  heatmap_gas_ar_cond NUMERIC(5,2),
  meta_energia NUMERIC(5,2), meta_agua NUMERIC(5,2), meta_gas_cozinha NUMERIC(5,2),
  meta_gas_ar NUMERIC(5,2),
  multi_agua_ativo BOOLEAN DEFAULT FALSE,
  agua1_nome VARCHAR(60), agua2_nome VARCHAR(60), agua3_nome VARCHAR(60),
  agua4_nome VARCHAR(60), agua5_nome VARCHAR(60),
  multi_gas_cozinha_ativo BOOLEAN DEFAULT FALSE,
  gas_cozinha1_nome VARCHAR(60), gas_cozinha2_nome VARCHAR(60),
  multi_energia_ativo BOOLEAN DEFAULT FALSE,
  lancar_consumo_energia BOOLEAN DEFAULT FALSE,
  lancar_consumo_agua BOOLEAN DEFAULT FALSE,
  lancar_consumo_gas_cozinha BOOLEAN DEFAULT FALSE,
  lancar_consumo_gas_ar BOOLEAN DEFAULT FALSE,
  usuario VARCHAR(60),
  hora_alteracao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS consumo_energia_medidores (
  id BIGSERIAL PRIMARY KEY,
  loc_ref VARCHAR(20) NOT NULL,
  nome VARCHAR(80) NOT NULL,
  ordem INT NOT NULL DEFAULT 0,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  desativado_em TIMESTAMP,
  desativado_por VARCHAR(60),
  lancar_consumo BOOLEAN NOT NULL DEFAULT FALSE,
  usuario VARCHAR(60),
  hora_alteracao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS consumo_diario_energia_medidores (
  id BIGSERIAL PRIMARY KEY,
  loc_ref VARCHAR(20) NOT NULL,
  consumo_diario_id BIGINT NOT NULL REFERENCES consumo_diario (id) ON DELETE CASCADE,
  medidor_id BIGINT NOT NULL REFERENCES consumo_energia_medidores (id),
  data_registro DATE NOT NULL,
  ano SMALLINT NOT NULL,
  mes SMALLINT NOT NULL,
  dia SMALLINT NOT NULL,
  leitura NUMERIC(14,2),
  consumo NUMERIC(14,2),
  usuario VARCHAR(60),
  hora_alteracao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS consumo_valores_conta (
  id BIGSERIAL PRIMARY KEY,
  loc_ref VARCHAR(64) NOT NULL,
  ano INT NOT NULL,
  mes INT NOT NULL,
  valor_energia NUMERIC(14,2), valor_agua NUMERIC(14,2), valor_gas_cozinha NUMERIC(14,2),
  valor_gas_ar NUMERIC(14,2), "valor_energia_ML" NUMERIC(14,2),
  valor_tarifa_energia NUMERIC(14,2), valor_tarifa_agua NUMERIC(14,2),
  valor_tarifa_gas_cozinha NUMERIC(14,2), valor_tarifa_gas_ar NUMERIC(14,2),
  consumo_energia NUMERIC(14,2), consumo_agua NUMERIC(14,2), consumo_gas_cozinha NUMERIC(14,2),
  consumo_gas_ar_cond NUMERIC(14,2), consuo_energia_ml NUMERIC(14,2),
  usuario VARCHAR(128),
  hora_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  hora_alteracao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_consumo_valores_conta UNIQUE (loc_ref, ano, mes)
);

CREATE TABLE IF NOT EXISTS consumo_valores_conta_fatura (
  id BIGSERIAL PRIMARY KEY,
  valores_conta_id BIGINT NOT NULL REFERENCES consumo_valores_conta (id) ON DELETE CASCADE,
  loc_ref VARCHAR(20) NOT NULL,
  mes INT NOT NULL,
  ano INT NOT NULL,
  utilidade VARCHAR(20) NOT NULL CHECK (utilidade IN ('energia', 'agua', 'gas_cozinha', 'gas_ar')),
  mes_referencia INT,
  ano_referencia INT,
  data_inicio DATE NOT NULL,
  data_fim DATE NOT NULL CHECK (data_fim >= data_inicio),
  consumo NUMERIC(14,4),
  valor NUMERIC(14,2),
  usuario VARCHAR(128),
  hora_alteracao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_consumo_fatura UNIQUE (loc_ref, ano, mes, utilidade)
);

CREATE TABLE IF NOT EXISTS consumo_trocas_medidor (
  id BIGSERIAL PRIMARY KEY,
  loc_ref VARCHAR(20) NOT NULL,
  utilidade VARCHAR(20) NOT NULL,
  data_troca DATE NOT NULL,
  leitura_antiga_final NUMERIC(14,2),
  leitura_nova_inicial NUMERIC(14,2),
  valor_offset NUMERIC(14,2),
  observacao TEXT,
  usuario VARCHAR(60),
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  hora_alteracao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_consumo_troca_loc_util_data_ativo
  ON consumo_trocas_medidor (loc_ref, utilidade, data_troca) WHERE ativo;

CREATE TABLE IF NOT EXISTS consumo_auditoria_eventos (
  id BIGSERIAL PRIMARY KEY,
  loc_ref VARCHAR(20) NOT NULL,
  usuario VARCHAR(128),
  tela VARCHAR(40) NOT NULL,
  acao VARCHAR(40) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'sucesso',
  resumo TEXT,
  detalhes JSONB,
  criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Usuário do dev (só no Docker local), com os mesmos direitos que o módulo precisa no DW.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'acompanhamento_dev') THEN
    CREATE ROLE acompanhamento_dev LOGIN PASSWORD 'acompanhamento_dev';
  END IF;
END $$;
GRANT USAGE ON SCHEMA acompanhamento_consumos TO acompanhamento_dev;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA acompanhamento_consumos TO acompanhamento_dev;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA acompanhamento_consumos TO acompanhamento_dev;
