-- SÓ PARA O BANCO LOCAL DO `gia dev` (Postgres do Docker). NÃO RODE NO DW.
--
-- No DW as tabelas de `acompanhamento_consumos` já existem e são usadas pelo GIA antigo.
-- Este arquivo recria a ESTRUTURA delas (sem dados) num Postgres local, para os handlers
-- rodarem no dev sem tocar no banco real. Tirado do dump do schema do DW de 08/12/2026
-- (`pg_dump --schema-only`, sem as tabelas `bkp_*`), resolve a P3.
--
-- Com dados reais: restaure o dump do DW (fica em `dev/dump/`, fora do git) e rode só o
-- bloco de permissões do fim.
--
-- Uso:
--   docker exec -i postgres17 psql -U postgres -d postgres < dev/schema-local.sql
-- PostgreSQL database dump

-- Name: acompanhamento_consumos; Type: SCHEMA; Schema: -; Owner: -

CREATE SCHEMA acompanhamento_consumos;

-- Name: consumo_auditoria_eventos; Type: TABLE; Schema: acompanhamento_consumos; Owner: -

CREATE TABLE acompanhamento_consumos.consumo_auditoria_eventos (
    id bigint NOT NULL,
    loc_ref character varying(20) NOT NULL,
    tela character varying(30) NOT NULL,
    acao character varying(30) NOT NULL,
    entidade character varying(60),
    entidade_id character varying(80),
    usuario character varying(120) NOT NULL,
    status character varying(30) DEFAULT 'sucesso'::character varying NOT NULL,
    resumo text,
    diff_json jsonb,
    criado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    detalhes jsonb
);

-- Name: TABLE consumo_auditoria_eventos; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON TABLE acompanhamento_consumos.consumo_auditoria_eventos IS 'Eventos de auditoria do acompanhamento de consumos: diário, faturas e importações.';

-- Name: COLUMN consumo_auditoria_eventos.detalhes; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_auditoria_eventos.detalhes IS 'Detalhes estruturados da auditoria, incluindo changes com campo, antes e depois.';

-- Name: consumo_auditoria_eventos_id_seq; Type: SEQUENCE; Schema: acompanhamento_consumos; Owner: -

CREATE SEQUENCE acompanhamento_consumos.consumo_auditoria_eventos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

-- Name: consumo_auditoria_eventos_id_seq; Type: SEQUENCE OWNED BY; Schema: acompanhamento_consumos; Owner: -

ALTER SEQUENCE acompanhamento_consumos.consumo_auditoria_eventos_id_seq OWNED BY acompanhamento_consumos.consumo_auditoria_eventos.id;

-- Name: consumo_configuracoes; Type: TABLE; Schema: acompanhamento_consumos; Owner: -

CREATE TABLE acompanhamento_consumos.consumo_configuracoes (
    id integer NOT NULL,
    loc_ref character varying(20) NOT NULL,
    agua_mensal numeric(10,2),
    agua_diario numeric(10,2),
    gas_cozinha_diario numeric(10,2),
    ref_energia numeric(10,2),
    ref_agua numeric(10,2),
    ref_gas_cozinha numeric(10,2),
    ref_gas_ar_cond numeric(10,2),
    heatmap_energia numeric(5,2),
    heatmap_agua numeric(5,2),
    heatmap_gas_cozinha numeric(5,2),
    heatmap_gas_ar_cond numeric(5,2),
    meta_energia numeric(5,2),
    meta_agua numeric(5,2),
    meta_gas_cozinha numeric(5,2),
    meta_gas_ar numeric(5,2),
    usuario character varying(60) NOT NULL,
    hora_alteracao timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    multi_agua_ativo boolean DEFAULT false NOT NULL,
    agua1_nome character varying(120) DEFAULT 'Água Bar'::character varying NOT NULL,
    agua2_nome character varying(120) DEFAULT 'Água Cozinha'::character varying NOT NULL,
    agua3_nome character varying(120) DEFAULT 'Água Banheiros'::character varying NOT NULL,
    agua4_nome character varying(120) DEFAULT 'Água Salão'::character varying NOT NULL,
    agua5_nome character varying(120) DEFAULT 'Água Salão 2'::character varying NOT NULL,
    relogios_ativos character varying(20),
    multi_gas_cozinha_ativo boolean DEFAULT false NOT NULL,
    gas_cozinha1_nome character varying(120) DEFAULT 'Gás Cozinha 1'::character varying NOT NULL,
    gas_cozinha2_nome character varying(120) DEFAULT 'Gás Cozinha 2'::character varying NOT NULL,
    multi_energia_ativo boolean DEFAULT false NOT NULL,
    lancar_consumo_energia boolean DEFAULT false NOT NULL,
    lancar_consumo_agua boolean DEFAULT false NOT NULL,
    lancar_consumo_gas_cozinha boolean DEFAULT false NOT NULL,
    lancar_consumo_gas_ar boolean DEFAULT false NOT NULL
);

-- Name: COLUMN consumo_configuracoes.agua1_nome; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_configuracoes.agua1_nome IS 'Rótulo do relógio 1 (água).';

-- Name: COLUMN consumo_configuracoes.agua2_nome; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_configuracoes.agua2_nome IS 'Rótulo do relógio 2 (água).';

-- Name: COLUMN consumo_configuracoes.agua3_nome; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_configuracoes.agua3_nome IS 'Rótulo do relógio 3 (água).';

-- Name: COLUMN consumo_configuracoes.agua4_nome; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_configuracoes.agua4_nome IS 'Rótulo do relógio 4 (água).';

-- Name: COLUMN consumo_configuracoes.multi_gas_cozinha_ativo; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_configuracoes.multi_gas_cozinha_ativo IS 'Ativa leitura de gás cozinha por até 2 relógios separados.';

-- Name: COLUMN consumo_configuracoes.gas_cozinha1_nome; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_configuracoes.gas_cozinha1_nome IS 'Rótulo do relógio 1 (gás cozinha).';

-- Name: COLUMN consumo_configuracoes.gas_cozinha2_nome; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_configuracoes.gas_cozinha2_nome IS 'Rótulo do relógio 2 (gás cozinha).';

-- Name: COLUMN consumo_configuracoes.multi_energia_ativo; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_configuracoes.multi_energia_ativo IS 'Ativa medidores extras de energia para controle interno.';

-- Name: COLUMN consumo_configuracoes.lancar_consumo_energia; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_configuracoes.lancar_consumo_energia IS 'TRUE: a loja informa o consumo do dia e a leitura e derivada por soma corrente. FALSE (padrao): informa a leitura acumulada e o consumo e derivado.';

-- Name: COLUMN consumo_configuracoes.lancar_consumo_agua; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_configuracoes.lancar_consumo_agua IS 'Idem lancar_consumo_energia, para agua (inclui os relogios 1..5 quando multi_agua_ativo).';

-- Name: COLUMN consumo_configuracoes.lancar_consumo_gas_cozinha; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_configuracoes.lancar_consumo_gas_cozinha IS 'Idem lancar_consumo_energia, para gas cozinha (inclui os relogios 1 e 2 quando multi_gas_cozinha_ativo).';

-- Name: COLUMN consumo_configuracoes.lancar_consumo_gas_ar; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_configuracoes.lancar_consumo_gas_ar IS 'Idem lancar_consumo_energia, para gas ar condicionado.';

-- Name: consumo_configuracoes_id_seq; Type: SEQUENCE; Schema: acompanhamento_consumos; Owner: -

CREATE SEQUENCE acompanhamento_consumos.consumo_configuracoes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

-- Name: consumo_configuracoes_id_seq; Type: SEQUENCE OWNED BY; Schema: acompanhamento_consumos; Owner: -

ALTER SEQUENCE acompanhamento_consumos.consumo_configuracoes_id_seq OWNED BY acompanhamento_consumos.consumo_configuracoes.id;

-- Name: consumo_diario; Type: TABLE; Schema: acompanhamento_consumos; Owner: -

CREATE TABLE acompanhamento_consumos.consumo_diario (
    id bigint NOT NULL,
    loc_ref character varying(20) NOT NULL,
    mes smallint NOT NULL,
    ano smallint NOT NULL,
    dia smallint NOT NULL,
    data_registro date NOT NULL,
    energia_leitura numeric(14,2) DEFAULT 0,
    agua_leitura numeric(14,2) DEFAULT 0,
    gas_cozinha_leitura numeric(14,2) DEFAULT 0,
    gas_ar_leitura numeric(14,2) DEFAULT 0,
    energia_consumo numeric(14,2),
    agua_consumo numeric(14,2),
    gas_cozinha_consumo numeric(14,2),
    gas_ar_consumo numeric(14,2),
    energia_evolucao numeric(8,2),
    agua_evolucao numeric(8,2),
    gas_cozinha_evolucao numeric(8,2),
    gas_ar_evolucao numeric(8,2),
    hora_registro time without time zone,
    responsavel character varying(120),
    usuario character varying(60) NOT NULL,
    hora_alteracao timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    agua1_leitura numeric(14,2),
    agua1_consumo numeric(14,2),
    agua1_evolucao numeric(8,2),
    agua2_leitura numeric(14,2),
    agua2_consumo numeric(14,2),
    agua2_evolucao numeric(8,2),
    agua3_leitura numeric(14,2),
    agua3_consumo numeric(14,2),
    agua3_evolucao numeric(8,2),
    agua4_leitura numeric(14,2),
    agua4_consumo numeric(14,2),
    agua4_evolucao numeric(8,2),
    agua5_leitura numeric(14,2),
    agua5_consumo numeric(14,2),
    agua5_evolucao numeric(8,2),
    gas_cozinha1_leitura numeric(10,2),
    gas_cozinha2_leitura numeric(10,2),
    gas_cozinha1_consumo numeric(10,2),
    gas_cozinha2_consumo numeric(10,2),
    gas_cozinha1_evolucao numeric(10,2),
    gas_cozinha2_evolucao numeric(10,2)
);

-- Name: COLUMN consumo_diario.gas_cozinha1_leitura; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_diario.gas_cozinha1_leitura IS 'Leitura do relógio 1 de gás cozinha.';

-- Name: COLUMN consumo_diario.gas_cozinha2_leitura; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_diario.gas_cozinha2_leitura IS 'Leitura do relógio 2 de gás cozinha.';

-- Name: consumo_diario_energia_medidores; Type: TABLE; Schema: acompanhamento_consumos; Owner: -

CREATE TABLE acompanhamento_consumos.consumo_diario_energia_medidores (
    id bigint NOT NULL,
    consumo_diario_id integer NOT NULL,
    medidor_id bigint NOT NULL,
    loc_ref character varying(20) NOT NULL,
    data_registro date NOT NULL,
    ano integer NOT NULL,
    mes integer NOT NULL,
    dia integer NOT NULL,
    leitura numeric(10,2) DEFAULT 0 NOT NULL,
    usuario character varying(60) NOT NULL,
    hora_alteracao timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    consumo numeric(14,2)
);

-- Name: TABLE consumo_diario_energia_medidores; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON TABLE acompanhamento_consumos.consumo_diario_energia_medidores IS 'Leituras dos medidores extras de energia no lançamento diário; não interferem no total oficial.';

-- Name: COLUMN consumo_diario_energia_medidores.consumo; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_diario_energia_medidores.consumo IS 'Consumo do dia do medidor interno. Informado pelo operador quando lancar_consumo = TRUE; derivado da leitura caso contrario.';

-- Name: consumo_diario_energia_medidores_id_seq; Type: SEQUENCE; Schema: acompanhamento_consumos; Owner: -

CREATE SEQUENCE acompanhamento_consumos.consumo_diario_energia_medidores_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

-- Name: consumo_diario_energia_medidores_id_seq; Type: SEQUENCE OWNED BY; Schema: acompanhamento_consumos; Owner: -

ALTER SEQUENCE acompanhamento_consumos.consumo_diario_energia_medidores_id_seq OWNED BY acompanhamento_consumos.consumo_diario_energia_medidores.id;

-- Name: consumo_diario_id_seq; Type: SEQUENCE; Schema: acompanhamento_consumos; Owner: -

CREATE SEQUENCE acompanhamento_consumos.consumo_diario_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

-- Name: consumo_diario_id_seq; Type: SEQUENCE OWNED BY; Schema: acompanhamento_consumos; Owner: -

ALTER SEQUENCE acompanhamento_consumos.consumo_diario_id_seq OWNED BY acompanhamento_consumos.consumo_diario.id;

-- Name: consumo_energia_medidores; Type: TABLE; Schema: acompanhamento_consumos; Owner: -

CREATE TABLE acompanhamento_consumos.consumo_energia_medidores (
    id bigint NOT NULL,
    loc_ref character varying(20) NOT NULL,
    nome character varying(120) NOT NULL,
    ordem integer DEFAULT 1 NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    usuario character varying(60) NOT NULL,
    hora_alteracao timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    desativado_em timestamp without time zone,
    desativado_por character varying(60),
    lancar_consumo boolean DEFAULT false NOT NULL
);

-- Name: TABLE consumo_energia_medidores; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON TABLE acompanhamento_consumos.consumo_energia_medidores IS 'Medidores extras de energia por loja, usados apenas para controle interno.';

-- Name: COLUMN consumo_energia_medidores.ativo; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_energia_medidores.ativo IS 'Indica se o medidor esta disponivel para novos lancamentos. Registros inativos preservam o historico.';

-- Name: COLUMN consumo_energia_medidores.desativado_em; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_energia_medidores.desativado_em IS 'Data e hora da desativacao logica do medidor.';

-- Name: COLUMN consumo_energia_medidores.desativado_por; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_energia_medidores.desativado_por IS 'Usuario responsavel pela desativacao logica do medidor.';

-- Name: COLUMN consumo_energia_medidores.lancar_consumo; Type: COMMENT; Schema: acompanhamento_consumos; Owner: -

COMMENT ON COLUMN acompanhamento_consumos.consumo_energia_medidores.lancar_consumo IS 'TRUE: este medidor interno recebe o consumo do dia e a leitura e derivada por soma corrente. FALSE (padrao): recebe a leitura acumulada.';

-- Name: consumo_energia_medidores_id_seq; Type: SEQUENCE; Schema: acompanhamento_consumos; Owner: -

CREATE SEQUENCE acompanhamento_consumos.consumo_energia_medidores_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

-- Name: consumo_energia_medidores_id_seq; Type: SEQUENCE OWNED BY; Schema: acompanhamento_consumos; Owner: -

ALTER SEQUENCE acompanhamento_consumos.consumo_energia_medidores_id_seq OWNED BY acompanhamento_consumos.consumo_energia_medidores.id;

-- Name: consumo_resumo_mensal; Type: TABLE; Schema: acompanhamento_consumos; Owner: -

CREATE TABLE acompanhamento_consumos.consumo_resumo_mensal (
    id integer NOT NULL,
    loc_ref character varying(20) NOT NULL,
    mes smallint NOT NULL,
    ano smallint NOT NULL,
    energia numeric(14,2) DEFAULT 0,
    agua numeric(14,2) DEFAULT 0,
    gas_cozinha numeric(14,2) DEFAULT 0,
    gas_ar_cond numeric(14,2) DEFAULT 0,
    faturamento numeric(16,2) DEFAULT 0,
    usuario character varying(60) NOT NULL,
    hora_alteracao timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Name: consumo_resumo_mensal_id_seq; Type: SEQUENCE; Schema: acompanhamento_consumos; Owner: -

CREATE SEQUENCE acompanhamento_consumos.consumo_resumo_mensal_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

-- Name: consumo_resumo_mensal_id_seq; Type: SEQUENCE OWNED BY; Schema: acompanhamento_consumos; Owner: -

ALTER SEQUENCE acompanhamento_consumos.consumo_resumo_mensal_id_seq OWNED BY acompanhamento_consumos.consumo_resumo_mensal.id;

-- Name: consumo_trocas_medidor; Type: TABLE; Schema: acompanhamento_consumos; Owner: -

CREATE TABLE acompanhamento_consumos.consumo_trocas_medidor (
    id bigint NOT NULL,
    loc_ref character varying(50) NOT NULL,
    utilidade character varying(20) NOT NULL,
    data_troca date NOT NULL,
    leitura_antiga_final numeric(18,3) NOT NULL,
    leitura_nova_inicial numeric(18,3) NOT NULL,
    valor_offset numeric(18,3) NOT NULL,
    observacao text,
    usuario character varying(100),
    ativo boolean DEFAULT true NOT NULL,
    hora_alteracao timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_consumo_trocas_leituras_nonneg CHECK (((leitura_antiga_final >= (0)::numeric) AND (leitura_nova_inicial >= (0)::numeric))),
    CONSTRAINT ck_consumo_trocas_utilidade CHECK (((utilidade)::text = ANY (ARRAY[('energia'::character varying)::text, ('agua'::character varying)::text, ('gas_cozinha'::character varying)::text, ('gas_ar'::character varying)::text])))
);

-- Name: consumo_trocas_medidor_id_seq; Type: SEQUENCE; Schema: acompanhamento_consumos; Owner: -

CREATE SEQUENCE acompanhamento_consumos.consumo_trocas_medidor_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

-- Name: consumo_trocas_medidor_id_seq; Type: SEQUENCE OWNED BY; Schema: acompanhamento_consumos; Owner: -

ALTER SEQUENCE acompanhamento_consumos.consumo_trocas_medidor_id_seq OWNED BY acompanhamento_consumos.consumo_trocas_medidor.id;

-- Name: consumo_valores_conta; Type: TABLE; Schema: acompanhamento_consumos; Owner: -

CREATE TABLE acompanhamento_consumos.consumo_valores_conta (
    id bigint NOT NULL,
    loc_ref character varying(64) NOT NULL,
    ano integer NOT NULL,
    mes integer NOT NULL,
    valor_energia numeric(14,2),
    valor_agua numeric(14,2),
    valor_gas_cozinha numeric(14,2),
    valor_gas_ar numeric(14,2),
    "valor_energia_ML" numeric(14,2),
    valor_tarifa_energia numeric(14,2),
    valor_tarifa_agua numeric(14,2),
    valor_tarifa_gas_cozinha numeric(14,2),
    valor_tarifa_gas_ar numeric(14,2),
    usuario character varying(128),
    hora_registro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    hora_alteracao timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    consumo_energia numeric(14,4),
    consumo_agua numeric(14,4),
    consumo_gas_cozinha numeric(14,4),
    consumo_gas_ar_cond numeric(14,4),
    consuo_energia_ml numeric(14,4),
    CONSTRAINT consumo_valores_conta_mes_check CHECK (((mes >= 1) AND (mes <= 12)))
);

-- Name: consumo_valores_conta_fatura; Type: TABLE; Schema: acompanhamento_consumos; Owner: -

CREATE TABLE acompanhamento_consumos.consumo_valores_conta_fatura (
    id bigint NOT NULL,
    valores_conta_id bigint NOT NULL,
    loc_ref character varying(20) NOT NULL,
    mes smallint NOT NULL,
    ano smallint NOT NULL,
    utilidade character varying(30) NOT NULL,
    data_inicio date NOT NULL,
    data_fim date NOT NULL,
    usuario character varying(60) NOT NULL,
    hora_alteracao timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    consumo numeric(14,4),
    valor numeric(14,2),
    mes_referencia smallint NOT NULL,
    ano_referencia smallint NOT NULL,
    CONSTRAINT ck_consumo_valores_conta_fatura_mes_ref CHECK (((mes_referencia >= 1) AND (mes_referencia <= 12))),
    CONSTRAINT ck_consumo_valores_conta_fatura_periodo CHECK ((data_fim >= data_inicio)),
    CONSTRAINT ck_consumo_valores_conta_fatura_utilidade CHECK (((utilidade)::text = ANY (ARRAY[('energia'::character varying)::text, ('agua'::character varying)::text, ('gas_cozinha'::character varying)::text, ('gas_ar'::character varying)::text])))
);

-- Name: consumo_valores_conta_fatura_id_seq; Type: SEQUENCE; Schema: acompanhamento_consumos; Owner: -

CREATE SEQUENCE acompanhamento_consumos.consumo_valores_conta_fatura_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

-- Name: consumo_valores_conta_fatura_id_seq; Type: SEQUENCE OWNED BY; Schema: acompanhamento_consumos; Owner: -

ALTER SEQUENCE acompanhamento_consumos.consumo_valores_conta_fatura_id_seq OWNED BY acompanhamento_consumos.consumo_valores_conta_fatura.id;

-- Name: consumo_valores_conta_id_seq; Type: SEQUENCE; Schema: acompanhamento_consumos; Owner: -

CREATE SEQUENCE acompanhamento_consumos.consumo_valores_conta_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

-- Name: consumo_valores_conta_id_seq; Type: SEQUENCE OWNED BY; Schema: acompanhamento_consumos; Owner: -

ALTER SEQUENCE acompanhamento_consumos.consumo_valores_conta_id_seq OWNED BY acompanhamento_consumos.consumo_valores_conta.id;

-- Name: consumo_auditoria_eventos id; Type: DEFAULT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_auditoria_eventos ALTER COLUMN id SET DEFAULT nextval('acompanhamento_consumos.consumo_auditoria_eventos_id_seq'::regclass);

-- Name: consumo_configuracoes id; Type: DEFAULT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_configuracoes ALTER COLUMN id SET DEFAULT nextval('acompanhamento_consumos.consumo_configuracoes_id_seq'::regclass);

-- Name: consumo_diario id; Type: DEFAULT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_diario ALTER COLUMN id SET DEFAULT nextval('acompanhamento_consumos.consumo_diario_id_seq'::regclass);

-- Name: consumo_diario_energia_medidores id; Type: DEFAULT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_diario_energia_medidores ALTER COLUMN id SET DEFAULT nextval('acompanhamento_consumos.consumo_diario_energia_medidores_id_seq'::regclass);

-- Name: consumo_energia_medidores id; Type: DEFAULT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_energia_medidores ALTER COLUMN id SET DEFAULT nextval('acompanhamento_consumos.consumo_energia_medidores_id_seq'::regclass);

-- Name: consumo_resumo_mensal id; Type: DEFAULT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_resumo_mensal ALTER COLUMN id SET DEFAULT nextval('acompanhamento_consumos.consumo_resumo_mensal_id_seq'::regclass);

-- Name: consumo_trocas_medidor id; Type: DEFAULT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_trocas_medidor ALTER COLUMN id SET DEFAULT nextval('acompanhamento_consumos.consumo_trocas_medidor_id_seq'::regclass);

-- Name: consumo_valores_conta id; Type: DEFAULT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_valores_conta ALTER COLUMN id SET DEFAULT nextval('acompanhamento_consumos.consumo_valores_conta_id_seq'::regclass);

-- Name: consumo_valores_conta_fatura id; Type: DEFAULT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_valores_conta_fatura ALTER COLUMN id SET DEFAULT nextval('acompanhamento_consumos.consumo_valores_conta_fatura_id_seq'::regclass);

-- Name: consumo_auditoria_eventos consumo_auditoria_eventos_pkey; Type: CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_auditoria_eventos
    ADD CONSTRAINT consumo_auditoria_eventos_pkey PRIMARY KEY (id);

-- Name: consumo_configuracoes consumo_configuracoes_pkey; Type: CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_configuracoes
    ADD CONSTRAINT consumo_configuracoes_pkey PRIMARY KEY (id);

-- Name: consumo_diario_energia_medidores consumo_diario_energia_medidores_pkey; Type: CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_diario_energia_medidores
    ADD CONSTRAINT consumo_diario_energia_medidores_pkey PRIMARY KEY (id);

-- Name: consumo_diario consumo_diario_pkey; Type: CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_diario
    ADD CONSTRAINT consumo_diario_pkey PRIMARY KEY (id);

-- Name: consumo_energia_medidores consumo_energia_medidores_pkey; Type: CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_energia_medidores
    ADD CONSTRAINT consumo_energia_medidores_pkey PRIMARY KEY (id);

-- Name: consumo_resumo_mensal consumo_resumo_mensal_pkey; Type: CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_resumo_mensal
    ADD CONSTRAINT consumo_resumo_mensal_pkey PRIMARY KEY (id);

-- Name: consumo_trocas_medidor consumo_trocas_medidor_pkey; Type: CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_trocas_medidor
    ADD CONSTRAINT consumo_trocas_medidor_pkey PRIMARY KEY (id);

-- Name: consumo_valores_conta_fatura consumo_valores_conta_fatura_pkey; Type: CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_valores_conta_fatura
    ADD CONSTRAINT consumo_valores_conta_fatura_pkey PRIMARY KEY (id);

-- Name: consumo_valores_conta consumo_valores_conta_loc_ano_mes_uk; Type: CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_valores_conta
    ADD CONSTRAINT consumo_valores_conta_loc_ano_mes_uk UNIQUE (loc_ref, ano, mes);

-- Name: consumo_valores_conta consumo_valores_conta_pkey; Type: CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_valores_conta
    ADD CONSTRAINT consumo_valores_conta_pkey PRIMARY KEY (id);

-- Name: consumo_configuracoes uq_consumo_config_loja; Type: CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_configuracoes
    ADD CONSTRAINT uq_consumo_config_loja UNIQUE (loc_ref);

-- Name: consumo_diario uq_consumo_diario_dia; Type: CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_diario
    ADD CONSTRAINT uq_consumo_diario_dia UNIQUE (loc_ref, ano, mes, dia);

-- Name: consumo_resumo_mensal uq_consumo_resumo_mes; Type: CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_resumo_mensal
    ADD CONSTRAINT uq_consumo_resumo_mes UNIQUE (loc_ref, ano, mes);

-- Name: consumo_valores_conta_fatura uq_consumo_valores_conta_fatura; Type: CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_valores_conta_fatura
    ADD CONSTRAINT uq_consumo_valores_conta_fatura UNIQUE (loc_ref, ano, mes, utilidade);

-- Name: idx_consumo_diario_loc_periodo; Type: INDEX; Schema: acompanhamento_consumos; Owner: -

CREATE INDEX idx_consumo_diario_loc_periodo ON acompanhamento_consumos.consumo_diario USING btree (loc_ref, ano, mes);

-- Name: idx_consumo_resumo_loc_ano; Type: INDEX; Schema: acompanhamento_consumos; Owner: -

CREATE INDEX idx_consumo_resumo_loc_ano ON acompanhamento_consumos.consumo_resumo_mensal USING btree (loc_ref, ano);

-- Name: idx_consumo_valores_conta_ano_mes; Type: INDEX; Schema: acompanhamento_consumos; Owner: -

CREATE INDEX idx_consumo_valores_conta_ano_mes ON acompanhamento_consumos.consumo_valores_conta USING btree (ano, mes);

-- Name: idx_consumo_valores_conta_loc_ref; Type: INDEX; Schema: acompanhamento_consumos; Owner: -

CREATE INDEX idx_consumo_valores_conta_loc_ref ON acompanhamento_consumos.consumo_valores_conta USING btree (loc_ref);

-- Name: ix_consumo_auditoria_loc_data; Type: INDEX; Schema: acompanhamento_consumos; Owner: -

CREATE INDEX ix_consumo_auditoria_loc_data ON acompanhamento_consumos.consumo_auditoria_eventos USING btree (loc_ref, criado_em DESC);

-- Name: ix_consumo_auditoria_tela_acao; Type: INDEX; Schema: acompanhamento_consumos; Owner: -

CREATE INDEX ix_consumo_auditoria_tela_acao ON acompanhamento_consumos.consumo_auditoria_eventos USING btree (tela, acao);

-- Name: ix_consumo_diario_energia_loc_periodo; Type: INDEX; Schema: acompanhamento_consumos; Owner: -

CREATE INDEX ix_consumo_diario_energia_loc_periodo ON acompanhamento_consumos.consumo_diario_energia_medidores USING btree (loc_ref, ano, mes, dia);

-- Name: ix_consumo_energia_medidores_loc_ref; Type: INDEX; Schema: acompanhamento_consumos; Owner: -

CREATE INDEX ix_consumo_energia_medidores_loc_ref ON acompanhamento_consumos.consumo_energia_medidores USING btree (loc_ref);

-- Name: ix_consumo_troca_loc_util_data; Type: INDEX; Schema: acompanhamento_consumos; Owner: -

CREATE INDEX ix_consumo_troca_loc_util_data ON acompanhamento_consumos.consumo_trocas_medidor USING btree (loc_ref, utilidade, data_troca);

-- Name: ix_consumo_valores_conta_fatura_periodo; Type: INDEX; Schema: acompanhamento_consumos; Owner: -

CREATE INDEX ix_consumo_valores_conta_fatura_periodo ON acompanhamento_consumos.consumo_valores_conta_fatura USING btree (loc_ref, utilidade, data_inicio, data_fim);

-- Name: ix_consumo_valores_conta_fatura_ref; Type: INDEX; Schema: acompanhamento_consumos; Owner: -

CREATE INDEX ix_consumo_valores_conta_fatura_ref ON acompanhamento_consumos.consumo_valores_conta_fatura USING btree (loc_ref, utilidade, ano_referencia, mes_referencia);

-- Name: ix_consumo_valores_conta_fatura_valores_conta_id; Type: INDEX; Schema: acompanhamento_consumos; Owner: -

CREATE INDEX ix_consumo_valores_conta_fatura_valores_conta_id ON acompanhamento_consumos.consumo_valores_conta_fatura USING btree (valores_conta_id);

-- Name: ux_consumo_diario_energia_medidor_dia; Type: INDEX; Schema: acompanhamento_consumos; Owner: -

CREATE UNIQUE INDEX ux_consumo_diario_energia_medidor_dia ON acompanhamento_consumos.consumo_diario_energia_medidores USING btree (consumo_diario_id, medidor_id);

-- Name: ux_consumo_energia_medidores_loc_ordem_ativo; Type: INDEX; Schema: acompanhamento_consumos; Owner: -

CREATE UNIQUE INDEX ux_consumo_energia_medidores_loc_ordem_ativo ON acompanhamento_consumos.consumo_energia_medidores USING btree (loc_ref, ordem) WHERE (ativo = true);

-- Name: ux_consumo_troca_loc_util_data_ativo; Type: INDEX; Schema: acompanhamento_consumos; Owner: -

CREATE UNIQUE INDEX ux_consumo_troca_loc_util_data_ativo ON acompanhamento_consumos.consumo_trocas_medidor USING btree (loc_ref, utilidade, data_troca) WHERE (ativo = true);

-- Name: consumo_diario_energia_medidores fk_consumo_diario_energia_diario; Type: FK CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_diario_energia_medidores
    ADD CONSTRAINT fk_consumo_diario_energia_diario FOREIGN KEY (consumo_diario_id) REFERENCES acompanhamento_consumos.consumo_diario(id) ON DELETE CASCADE;

-- Name: consumo_diario_energia_medidores fk_consumo_diario_energia_medidor; Type: FK CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_diario_energia_medidores
    ADD CONSTRAINT fk_consumo_diario_energia_medidor FOREIGN KEY (medidor_id) REFERENCES acompanhamento_consumos.consumo_energia_medidores(id);

-- Name: consumo_valores_conta_fatura fk_consumo_valores_conta_fatura; Type: FK CONSTRAINT; Schema: acompanhamento_consumos; Owner: -

ALTER TABLE ONLY acompanhamento_consumos.consumo_valores_conta_fatura
    ADD CONSTRAINT fk_consumo_valores_conta_fatura FOREIGN KEY (valores_conta_id) REFERENCES acompanhamento_consumos.consumo_valores_conta(id) ON DELETE CASCADE;

-- PostgreSQL database dump complete

-- Usuário do .env local (só no Docker).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'acompanhamento_dev') THEN
    CREATE ROLE acompanhamento_dev LOGIN PASSWORD 'acompanhamento_dev';
  END IF;
END $$;
GRANT USAGE ON SCHEMA acompanhamento_consumos TO acompanhamento_dev;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA acompanhamento_consumos TO acompanhamento_dev;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA acompanhamento_consumos TO acompanhamento_dev;
