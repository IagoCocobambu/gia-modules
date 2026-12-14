# Acompanhamento de Consumo — conceito

> Módulo `acompanhamento-consumo` · SDK `0.1.0-alpha.74` (fixada; o inventário abaixo foi feito na alpha.72) · template `rich-api`
> Situação: **rascunho** (atualizado em 08/12/2026 com as respostas do registro de decisões)
> Marque com **(suposição)** tudo que não veio do usuário.

Fontes deste documento:

- **Guia do legado** — “Acompanhamento de Consumos: guia do módulo na GIA antiga”
  (artefato `CgwJgCYWrDV6H35NJhXwgn`, escrito em 04/12/2026 a partir do código). Os
  códigos **S1–S24** são os pontos de atenção dele.
- **Registro de decisões** — “Registro de decisões do Acompanhamento de Consumos”
  (artefato `1LboH7pGdDWwpMVN3MVVHM`), itens **D01–D36** e **P1–P7**. **Respondidos pelo
  usuário** (04, 07 e 08/12/2026): D01, D03–D23 e D25 (D02 respondido, mas trocado aqui pelo
  singular). **Em aberto**: D24, D26–D36 e P1–P7 — a recomendada do registro entra como
  **(suposição)**. Onde o registro e o guia discordam, **vale o guia** (dito pelo próprio guia).
- **Código do legado** — `/home/cb_tech/legacy-gia/acompanhamento-consumos-legado` (fora do
  repositório): React em `01-react-fonte/src`, Model Delphi em
  `04-delphi-model/model.acompanhamentos.consumo.pas`, DDL em `06-banco-sql/`, capturas em
  `00-guia/img/`. Conferido nele em 07/12/2026: lista de lojas por `empresas_integracoes`
  tipo **TS2** no escopo da pessoa (`GetStoresArray`, linhas 203–261); a API de faturamento
  recebe esse mesmo `loc_ref` (linha 742); a Análise de Água só oferece as lojas da pessoa
  (`AguaAnalysisSection.tsx:426` e `648`).
- **Respostas do usuário** nesta conversa (07/12/2026): id `acompanhamento-consumo`, menu
  **Acompanhamento de Consumo** (singular); dados no **mesmo schema do DW**, por handler, com
  trava de teste; decisões sem resposta entram com a recomendada como base.

## 1. Para que serve

Cada loja anota todo dia a leitura dos medidores de **energia, água, gás de cozinha e gás
do ar-condicionado**. O módulo transforma as leituras em consumo, compara o consumo com o
faturamento (unidade para cada R$ 1.000 vendidos) e mostra se a loja bateu a meta. Também
guarda as contas pagas (faturas) — lidas por IA a partir do arquivo da fatura e aprovadas
pela pessoa — para comparar com o ano anterior.

É a migração do “Acompanhamento Consumo” do GIA antigo para o portal novo: **mesmas visões e
fluxos**, refeitos com o SDK (D29, **suposição**), sobre **as mesmas tabelas** do DW (D04). O
histórico já está lá, sem carga (D24, **suposição**).

## 2. Quem usa

| Perfil                                         | Para quê                                                                                           | Onde                                                            |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Gerente / equipe da loja **(suposição)**       | lançar a leitura do dia, importar planilha, registrar troca de medidor, corrigir ou excluir um dia | computador e **celular** (a leitura é feita ao lado do relógio) |
| Time central (Controle de Qualidade) — **D07** | configurar a loja (metas, modo de lançamento, relógios), acompanhar metas, comparar lojas          | computador                                                      |
| Quem cadastra as contas **(suposição)**        | enviar as faturas pagas, revisar o que a IA leu, aprovar; ver os desvios contra o ano anterior     | computador                                                      |
| Diretoria / quem vê a rede **(suposição)**     | Análise de Água com todas as lojas da rede (`.ler-rede`)                                           | computador                                                      |

Quem pediu o port e quem valida as regras: **P1, em aberto**.

## 3. Fluxo de uso

1. Abre o módulo em **Controle de Qualidade › Acompanhamento de Consumo** (D03; grupo novo
   `controle-de-qualidade`, mesmo lugar do legado).
2. Escolhe a **loja** (Empresa do seu escopo com o código TS2 — D05, revista em 08/12/2026) e o **período** (mês inicial e final, até
   12 meses, sem passar do mês atual) e clica em **Pesquisar**.
3. A tela é **uma só** (D01), com cinco **abas** e a barra de abas embaixo (padrão 7). A loja
   e o período valem para todas (D30, **suposição**):
   - **Painel** — um cartão por utilidade (razão do mês, média, último trimestre, evolução,
     meta e selo de meta), o gráfico do período contra o mesmo período do ano anterior e a
     grade de resumo mês a mês com mapa de calor.
   - **Diário** — uma linha por dia do mês escolhido: leitura, consumo em 24 h e evolução de
     cada utilidade. Dali saem **Novo lançamento**, **editar** e **excluir** um dia (D18),
     **Importar planilha**, **Trocas de medidor**, **Exportar** (planilha) e **PDF**.
   - **Valores de conta** — as faturas por mês de pagamento e os **Desvios** (cada mês de
     referência contra o mesmo mês do ano anterior). Para cadastrar: **Enviar faturas** (uma
     ou mais, PDF ou foto). Abre o **assistente de faturas**:
     - a IA lê as faturas, três ao mesmo tempo, e **preenche** os campos;
     - a pessoa **confere uma fatura por passo**, com a fatura ao lado, e vai para a próxima
       pela seta. Bolinhas no rodapé mostram os passos e quais já foram conferidos;
     - no último passo, **Revisar e enviar**, as faturas aparecem por mês de pagamento, e
       **Enviar** grava todas de uma vez (D11).

     Nada é gravado antes do envio. Também dá para preencher à mão (**Nova conta**, **Editar**).

   - **Análise de Água** (**desativada por enquanto**, 10/12/2026: o módulo começa pelas contas
     de gás, a pedido da diretoria; a aba fica apagada na barra) — as lojas lado a lado, em quatro séries (consumo do diário, consumo
     da conta, valor da conta e faturamento), no modo Variação ou Redução, com filtro próprio
     de lojas: as do escopo da pessoa; com `.ler-rede`, todas as lojas da rede (D06).
   - **Auditoria** — quem mudou o quê no diário, nas faturas, nas configurações e nas trocas
     de medidor, com o antes e o depois, filtros e exportação (D08).
4. **Configurações da loja** abrem numa janela, por um botão na barra (engrenagem), só para
   quem tem `.configurar` (D07).

No celular **(suposição)**: a barra de filtros recolhe ao pesquisar (padrão 1); o Diário e o
Novo lançamento são o uso principal; os cartões do Painel começam fechados (padrão 3); a
grade de resumo e a Análise de Água viram cartões por linha.

## 4. Dados

| Dado                                            | Fonte                                                                                                                                                                                                                                                                | Chave e período                                                                         | Lê ou grava                    |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------ |
| Lançamento do dia (leituras e consumos)         | DW `acompanhamento_consumos.consumo_diario`                                                                                                                                                                                                                          | loja, ano, mês, dia                                                                     | lê e grava                     |
| Leitura dos medidores internos de energia       | DW `consumo_diario_energia_medidores` (cadastro em `consumo_energia_medidores`)                                                                                                                                                                                      | dia e medidor                                                                           | lê e grava                     |
| Resumo do mês (soma dos consumos e faturamento) | DW `consumo_resumo_mensal`                                                                                                                                                                                                                                           | loja, ano, mês                                                                          | lê e grava (recalculado — D17) |
| Configurações da loja                           | DW `consumo_configuracoes`                                                                                                                                                                                                                                           | loja                                                                                    | lê e grava                     |
| Trocas de medidor                               | DW `consumo_trocas_medidor`                                                                                                                                                                                                                                          | loja, utilidade, data                                                                   | lê e grava                     |
| Contas pagas (faturas)                          | DW `consumo_valores_conta` + `consumo_valores_conta_fatura`                                                                                                                                                                                                          | loja, ano e mês **de pagamento**; uma fatura por utilidade, com o mês de **referência** | lê e grava                     |
| Auditoria                                       | DW `consumo_auditoria_eventos` (`detalhes` em jsonb, antes e depois) — **a mesma trilha, completa** (D08)                                                                                                                                                            | id                                                                                      | lê e grava                     |
| Faturamento por mês e por dia                   | **direto no DW**, na mesma tabela/visão de onde a API `total-monthly`/`total-daily` tira o `Total_Pagamento` (D09) — **qual tabela: P5, em aberto**                                                                                                                  | `loc_ref`, datas                                                                        | lê                             |
| Arquivo da fatura (PDF/foto)                    | enviado pela tela ao handler, que o manda a um **modelo Gemini do Google AI Studio** (decisão do usuário, 08/12/2026) e devolve os campos lidos — **limite de tamanho e se o arquivo é guardado: Q-02 e §10**                                                        | —                                                                                       | lê (não grava)                 |
| Chave da API do Gemini                          | **hub de Credenciais** do portal, integração por chave de API (como a do Odoo): `ctx.credencial('<id da integração>')`, cadastrada pelo time do Portal GIA; no dev, `GIA_DEV_CRED_<ID>_TOKEN` **(suposição — id a combinar)**                                        | —                                                                                       | lê                             |
| Lojas da pessoa                                 | Empresas do escopo com o vínculo **TS2** no cadastro (`ctx.empresas()` → `locRefs.TS2`); o servidor confere com `ctx.requireEmpresa(id)` e usa o **TS2** como `loc_ref` (D05, revista em 08/12/2026). Rede da Análise de Água: códigos do DW, com `.ler-rede` (Q-03) | Empresa                                                                                 | lê                             |

- Todo acesso ao DW é por handler em `src/server/`, com `GIA_SERVER_DATABASE_URL`.
- **Grava**: sim. Homologação e produção usam **o mesmo DW** → **trava de teste**
  `ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE` (padrão 12), com a Empresa **999.CB TECH HOMOLOG
  (id 93)**; **fechada por padrão** desde a 0.2.1 (só `producao` libera todas as lojas; qualquer
  outro valor, ou ausente, deixa só a loja `lab cb` gravar); a Empresa é a escolhida na tela (`empresaId`, conferida com `requireEmpresa`). Testes de gravação só na 999
  (padrão 5).
- O schema já existe e é usado pelo GIA antigo. Mudança de estrutura só **aditiva** enquanto o
  legado existir, em `sql-dw/` (padrão 13), rodada pelo time do DW **(suposição — D26)**.
  Quatro tabelas e várias colunas não têm script no repositório do legado: a estrutura real
  precisa sair do banco (**P3**).
- **D05 revista (08/12/2026)** — o dump do schema do DW confirmou: os 85 `loc_ref` são o
  código **TS2** da Empresa (`01 cb go`, `35 cb pa`, `lab cb`), e nenhum é ref de operação
  (`01 cb`, `35 cb`, `999 cb`). O módulo passou a escolher a **Empresa** e a buscar o TS2 no
  cadastro (`GiaEmpresa.locRefs.TS2`), a mesma chave que o legado grava — decisão do usuário.
  Empresa sem TS2 cadastrado não aparece no seletor. Na Análise de Água, a rede fora do
  escopo vem dos códigos do DW e aparece pelo código (Q-03).

## 5. Regras de negócio

Regras que o legado aplica e o módulo mantém (o guia, “As contas, uma a uma”), com as
decisões do registro.

| #   | Regra                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Exemplo                                                                    | Origem                     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | -------------------------- |
| R1  | **Consumo em 24 h**, modo leitura (padrão): leitura do dia − leitura do dia anterior, só entre dias seguidos. O dia 1 usa o último dia do mês anterior. Sem o dia anterior, fica vazio.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | 7.844,90 − 7.819,60 = **25,30 m³**                                         | guia                       |
| R2  | **Modo consumo** (por utilidade, nas configurações): a loja digita o consumo, e a leitura é montada somando à anterior. Mudar o modo não reescreve o que já foi gravado.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | —                                                                          | guia                       |
| R3  | **Evolução do dia** = (consumo − consumo anterior) ÷ consumo anterior; anterior 0 → 0.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | (25,30 − 22,54) ÷ 22,54 = **12,2%**                                        | guia                       |
| R4  | **Vários relógios**: com relógios extras ligados, o total é a soma deles (até 5 de água e 2 de gás de cozinha). **Mudança de 09/12/2026 (pedido do usuário):** com os medidores internos de energia ligados e ao menos um ativo, o total de energia é a **soma dos medidores** (calculada no servidor; o campo do total na tela só mostra a soma) e os medidores seguem o modo da energia. No modo leitura, a tela pede todos os relógios/medidores do dia ou nenhum.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | água = bar + cozinha + banheiros + salão + externa                         | guia                       |
| R5  | **Resumo do mês** = soma dos consumos do mês, por utilidade. **Guardado** em `consumo_resumo_mensal` e recalculado na mesma transação de cada gravação — **o mês tocado e o seguinte** (corrige S19).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | água em novembro = **669,99 m³**                                           | guia + **D17**             |
| R6  | **Razão do mês** = consumo ÷ faturamento × 1.000 (unidade para cada R$ 1.000).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 669,99 ÷ 612.000 × 1.000 = **1,0948**                                      | guia                       |
| R7  | **Média** = média simples das razões dos meses do período, **igual ao legado**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | média 1,2307                                                               | **D12**                    |
| R8  | **Último trimestre** = média das três razões até o fim do período. **Evolução** = (trimestre − média) ÷ média.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | (1,1258 − 1,2307) ÷ 1,2307 = **−8,5%**                                     | guia + D12                 |
| R9  | **Meta por dia** = número fixo por utilidade (aba Metas; coluna da antiga referência diária). **Meta batida** quando a média por dia do último mês (consumo ÷ dias lançados) ≤ meta. Até 10/12/2026 era trimestre × % (padrão 95%).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| R10 | **Mapa de calor**: diferença = (média por dia − meta por dia) ÷ meta; no Diário, também o consumo de cada dia. Dentro da tolerância (padrão 5%), sem cor; acima da meta, vermelho; abaixo, verde. A cor fica mais forte até 20 pontos além da tolerância. Sem meta (0), sem cor.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| R11 | **Aviso de leitura atípica** antes de salvar, **só na tela**: consumo negativo ou acima de 5 × a mediana dos últimos 15 consumos positivos (mínimo 3). A pessoa pode confirmar e salvar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | mediana 24 m³ → avisa acima de **120 m³**                                  | guia + **D20**             |
| R12 | **Um registro por loja e dia**. Lançar de novo o mesmo dia substitui. **Sem trava de mês**: qualquer dia pode ser corrigido, e tudo vai para a auditoria.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | —                                                                          | guia + **D19**             |
| R13 | **Datas conferidas no servidor**: recusa data futura (fuso de Brasília), monta a data a partir de dia, mês e ano e responde com mensagem clara quando o dia já existe.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | —                                                                          | **D21**                    |
| R14 | **Dia anterior faltando**: aviso, sem bloquear — “falta o dia anterior; o consumo deste dia ficará vazio”, e grava se a pessoa confirmar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | —                                                                          | **D16**                    |
| R15 | **Troca de medidor só registra**, como hoje: grava a leitura final do antigo, a inicial do novo e a diferença, **sem** entrar no cálculo — o consumo do dia da troca continua como sai da conta (pode ficar negativo). A gravação passa a ter transação e auditoria (T6).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | —                                                                          | **D15**                    |
| R16 | **Negativos e leitura menor** que a anterior: o servidor **aceita**, como hoje; fica só o aviso da R11 na tela.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | —                                                                          | **D20**                    |
| R17 | **Faixas conferidas no servidor**: metas (%) e tolerância de cor de 0 a 100%, meta por dia ≥ 0, fatura com início ≤ fim da leitura e mês 1–12.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | —                                                                          | **D22**                    |
| R18 | **Excluir um lançamento**: lixeira na linha, com `.lancar` e confirmação; recalcula o mês (e o seguinte) e grava o evento na auditoria com o que foi apagado.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | —                                                                          | **D18**                    |
| R19 | **Contas**: cadastro por **mês de pagamento**, uma fatura por utilidade, cada uma com mês de referência, início e fim da leitura, consumo e valor. **Tarifa** = valor ÷ consumo, cada parcela de energia (concessionária e mercado livre) dividida pelo **próprio** consumo (corrige S12).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | —                                                                          | guia + **D14**             |
| R20 | **Faturas por modelo e por IA**: a pessoa envia uma ou mais faturas pagas; o **PDF com texto** é lido antes, no navegador, pelo **modelo da concessionária** (`src/leitura-pdf/`, com conferências da própria fatura — pedido do usuário em 09/12/2026, ver `docs/leitura-de-faturas.md`); foto, PDF escaneado, concessionária sem modelo ou conta que não bate vão para o handler, que manda o arquivo a um modelo **Gemini** (Google AI Studio), com o esquema dos campos da R19 e saída em JSON; o **assistente de faturas** mostra uma fatura por passo, com os campos preenchidos e o que a IA não leu em branco e destacado; a pessoa corrige o que precisar e **confirma** cada uma; no último passo, **Enviar** grava todas numa transação, e cada fatura troca só a sua utilidade no mês. Nada é gravado antes do envio; o evento na auditoria diz que os dados vieram da leitura por IA e quem conferiu. Falha da IA: o passo fica para preencher à mão, com **Ler de novo** e o motivo na `MensagemErro`. | —                                                                          | **D11** + usuário (08/12)  |
| R21 | **Desvios**: diferença = ano anterior − atual, no mesmo mês de referência (positiva = redução). **Variação** = soma das diferenças ÷ soma do período **anterior**. **Tarifa média** = valor total ÷ consumo total.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 44.700 ÷ 733.920 = **6,09%** (o legado mostra 6,49%, dividindo pelo atual) | **D13**, **D14**           |
| R22 | **Análise de Água**, por loja, o período contra o mesmo período do ano anterior: **Variação** = (atual − anterior) ÷ anterior; **Redução** = (anterior − atual) ÷ atual (no faturamento, (atual − anterior) ÷ atual).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | 1.420 → 1.265 m³: Variação **−10,92%**, Redução **+12,25%**                | guia                       |
| R23 | **Importação de planilha**: o mesmo arquivo do legado (.xlsx, .xls, .csv; 1ª aba; ano na célula A3; três colunas por utilidade; “n/a” = vazio; hora padrão 09:00; data repetida: vale a última), com prévia antes de gravar e **tudo ou nada**. Pede confirmação do ano (S24).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | —                                                                          | guia + D32 **(suposição)** |
| R24 | **Faturamento que não veio**: a tela avisa que faltou o faturamento (`MensagemErro`); nunca mostra zero como se a loja não tivesse vendido. Usa o faturamento guardado no resumo quando houver (T12/S20).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | —                                                                          | D34 **(suposição)**        |
| R25 | **Responsável** do lançamento continua em texto livre (quem leu o relógio); o **usuário** gravado é sempre o login do portal; quem tem `.ler` vê os dois.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | —                                                                          | **D23**                    |

Valores padrão de uma loja sem configuração (guia): água 25 m³/dia, gás de cozinha 115 m³/dia,
energia 1.500 kWh/dia, gás do ar 50 m³/dia; limite de cor 5%; meta 95%; modo leitura nas
quatro; relógios extras desligados.

Correções técnicas do legado que entram (D34, **suposição**: aprovar a lista): permissão e loja
conferidas em todo handler; editar e excluir só dentro da loja; usuário sempre o da sessão;
nenhuma chamada externa dentro da transação; trocas com transação e auditoria; data montada e
conferida no servidor; fuso de Brasília; configurações gravadas na loja **consultada**, não na
do filtro (S23).

## 6. Permissões (D06 — cinco chaves)

| Chave                               | O que libera                                                                                                                                              |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `acompanhamento-consumo.ler`        | abrir a tela: Painel, Diário, Valores de conta, Análise de Água (lojas do escopo) e Auditoria; **Exportar** e **PDF** (padrão 20)                         |
| `acompanhamento-consumo.lancar`     | novo lançamento, editar e excluir um dia, importar planilha, trocas de medidor                                                                            |
| `acompanhamento-consumo.aprovar`    | enviar faturas para a leitura por IA, revisar, aprovar e editar as faturas                                                                                |
| `acompanhamento-consumo.configurar` | configurações da loja: modo leitura × consumo, relógios, medidores internos, referências, limites de cor e metas — time central (D07); entra na auditoria |
| `acompanhamento-consumo.ler-rede`   | Análise de Água com **todas as lojas da rede**, além das do escopo (como a `.ler-rede` do `dashboard-preco`)                                              |

Quem recebe cada chave vai para o aviso de entrega (P6 ajuda a sugerir).

## 7. Fora do escopo (0.1.0)

- Fechamento de mês / trava de edição de meses antigos (D19).
- Troca de medidor entrando no cálculo do consumo (D15).
- Validação de faixa de leitura e consumo no servidor (D20) — fica o aviso da tela.
- Renomear ou reestruturar tabelas do DW enquanto o legado existir (D26, **suposição**).
- Job em segundo plano (D11 respondida com a leitura por IA; nada mais foi pedido em job).
- O que a 0.1.0 entrega: **paridade completa** com o legado (D36, **suposição**), para o
  legado sair do menu no dia da liberação (**D25**), mais a leitura de faturas por IA (D11),
  se a chave do Gemini estiver no hub a tempo; sem ela, o cadastro manual continua.

## 8. Componentes

Inventário feito em 07/12/2026 contra `@gia-cb/ui` e `@gia-cb/sdk` `0.1.0-alpha.72`
(`dist/index.d.ts`, `dist/*/index.d.ts`) e `dev-shell/docs/*.md`; completado em 08/12/2026
com a leitura de faturas por IA.

| Peça                                                                             | Onde existe                                                                                                                | Decisão                                                                                                                                                                                                                                                                                                        | Artefato                                  |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Barra de filtros (loja, período, Pesquisar)                                      | SDK — `ListHeader`; workspace — padrões 1, 8 e 19                                                                          | usar do SDK, como entregue                                                                                                                                                                                                                                                                                     | —                                         |
| Seletor de loja (Empresa)                                                        | SDK — `SearchableSelect` + handler `lojas` (`ctx.empresas()`, Empresas com TS2)                                            | usar do SDK                                                                                                                                                                                                                                                                                                    |
| Período (mês inicial e final)                                                    | SDK — `SeletorDeCompetencia` (`PeriodoDeMeses`)                                                                            | usar do SDK; o limite de 12 meses é conferido na tela e no handler                                                                                                                                                                                                                                             | —                                         |
| Abas Painel · Diário · Valores · Análise de Água · Auditoria                     | SDK — `GridTabsBar`; workspace — padrão 7                                                                                  | usar do SDK, embaixo da tabela                                                                                                                                                                                                                                                                                 | —                                         |
| Cartões do Painel (4 utilidades × razão, média, trimestre, evolução, meta, selo) | SDK — `StatCard` (só valor + rótulo), `Badge`; workspace — `BarraIndicadores` (padrão 3), `CartaoKpi` (`dashboard-contas`) | **a decidir** (recomendada B)                                                                                                                                                                                                                                                                                  | `cartoes-painel-propostas.html`           |
| Gráfico do Painel (período × ano anterior — D31)                                 | não existe no SDK; workspace — `LinhasNoTempo`, `ColunasAgrupadas` (`dashboard-contas`, SVG) — **D10: SVG do portfólio**   | **a decidir** (recomendada C)                                                                                                                                                                                                                                                                                  | `grafico-painel-propostas.html`           |
| Grade de resumo mês a mês com mapa de calor                                      | SDK — `DataReport` (sem tom por célula); workspace — `MapaDeCalor` (`reports-maestro`)                                     | **a decidir** (recomendada A)                                                                                                                                                                                                                                                                                  | `grade-resumo-propostas.html`             |
| Tabela do Diário                                                                 | SDK — `DataReport`                                                                                                         | usar do SDK; padrões 6 e 21                                                                                                                                                                                                                                                                                    | —                                         |
| Novo lançamento / editar dia                                                     | SDK — `FormModal` + `FormSection`; `ConfirmDialog` para os avisos (R11, R14)                                               | usar do SDK                                                                                                                                                                                                                                                                                                    | —                                         |
| Excluir dia (lixeira na linha)                                                   | SDK — `ConfirmDialog`                                                                                                      | usar do SDK                                                                                                                                                                                                                                                                                                    | —                                         |
| Configurações da loja (em abas)                                                  | SDK — `FormModal` + `Tabs` + `FormSection` + `Switch` + `SegmentedControl`                                                 | **C** (escolhida em 09/12/2026): 4 abas do `Tabs` do SDK dentro do `FormModal`                                                                                                                                                                                                                                 | `configuracoes-propostas.html`            |
| Importar planilha                                                                | SDK — `ImportPreviewModal`                                                                                                 | usar do SDK; a leitura do formato do legado é do módulo                                                                                                                                                                                                                                                        | —                                         |
| Trocas de medidor                                                                | SDK — `Modal` + `DataReport` + `FormModal`                                                                                 | usar do SDK                                                                                                                                                                                                                                                                                                    | —                                         |
| Conta do mês à mão (Nova conta, Editar)                                          | SDK — `FormModal` + `Tabs` + `FormSection` (uma aba por utilidade, como as Configurações)                                  | usar do SDK                                                                                                                                                                                                                                                                                                    | —                                         |
| Enviar faturas: leitura por IA                                                   | **não existe**: `@gia-cb/sdk/ai` é só o chat (texto); `bffUpload*` vai para rotas do BFF                                   | **lacuna** — handler `ler-fatura` chamando o Gemini (Google AI Studio) com credencial do hub (decisão do usuário, 08/12/2026)                                                                                                                                                                                  | Q-02                                      |
| Assistente de faturas (um passo por fatura, etapas, prévia da fatura)            | `Modal` (2xl) e os campos do SDK; **não existe** componente de etapas nem prévia de arquivo                                | **B** (escolhida em 08/12/2026): `AssistenteFaturas` + `EtapasFaturas` (bolinhas no rodapé) + `PreviaFatura`                                                                                                                                                                                                   | `assistente-faturas-propostas.html`, Q-04 |
| Tabela de Desvios                                                                | SDK — `DataReport`                                                                                                         | usar do SDK                                                                                                                                                                                                                                                                                                    | —                                         |
| Mercados e Detalhamento (Valores de conta)                                       | SDK — `DataReport` + `SegmentedControl`; workspace — padrão 3 (cards)                                                      | **A com a visão Mercados no desenho da D** (escolhida em 11/12/2026): visões Mercados (duas tabelas lado a lado) e Detalhamento                                                                                                                                                                                | `detalhamentos-propostas.html`            |
| Dados do Diário (água mensal, água e gás diários)                                | Não existe no SDK; tabela simples + `GraficoMensal` do módulo (`fundo`, `legado`) e `SegmentedControl` do SDK              | **Igual ao sistema anterior** (pedido do usuário em 11/12/2026, sem propostas: contas, cores e gráficos do `DadosSection.tsx`); falta o faturamento por dia (P5)                                                                                                                                               | —                                         |
| Gráficos de Mercados e Detalhamento                                              | Não existe no SDK (Q-01 do plano-adega); workspace — `LinhasNoTempo` (sem cor por série, sem pilha)                        | **C** (escolhida em 11/12/2026): dois gráficos pequenos por visão — Mercados: consumo por mercado (colunas empilhadas) + tarifa de cada um (linhas); Detalhamento: valor por utilidade (colunas empilhadas) + contas ÷ faturamento (linha). Componente do módulo `GraficoMensal`; seção recolhível (padrão 10) | `graficos-valores-propostas.html`         |
| Análise de Água (lojas × 4 séries, Variação × Redução)                           | não existe gráfico no SDK; `DataReport` + `SegmentedControl`; workspace — `BarrasRanking`, `ColunasAgrupadas`              | **a decidir** (recomendada A)                                                                                                                                                                                                                                                                                  | `analise-agua-propostas.html`             |
| Auditoria (lista com antes e depois)                                             | SDK — `DataReport` + `AuditDiff`                                                                                           | usar do SDK                                                                                                                                                                                                                                                                                                    | —                                         |
| Exportar planilha                                                                | SDK — `DataReport` + `nomeArquivoExport`                                                                                   | usar do SDK                                                                                                                                                                                                                                                                                                    | —                                         |
| PDF do diário                                                                    | não existe no SDK; workspace — padrão 17 (jsPDF) — **D10**                                                                 | seguir o padrão 17                                                                                                                                                                                                                                                                                             | —                                         |
| Mensagem de erro                                                                 | workspace — padrão 11 (`MensagemErro`)                                                                                     | cópia da referência (padrão 16)                                                                                                                                                                                                                                                                                | —                                         |
| Dica (tooltip só com mouse)                                                      | workspace — padrão 2 (`Dica`)                                                                                              | cópia da referência                                                                                                                                                                                                                                                                                            | —                                         |
| Estado vazio                                                                     | SDK — `EmptyState`                                                                                                         | usar do SDK                                                                                                                                                                                                                                                                                                    | —                                         |
| Histórico de alterações (§16)                                                    | SDK — `logAudit` (navegador) e trigger (só no banco do portal)                                                             | trilha `consumo_auditoria_eventos` no DW, gravada pelo handler na mesma transação + `logAudit` (**D08**)                                                                                                                                                                                                       | Q-01                                      |

**Conta do mês — abas como as Configurações** (pedido do usuário em 09/12/2026): o mesmo
`FormModal` com o `Tabs` do SDK, uma aba por utilidade (Energia, Água, Gás de cozinha, Gás do
ar). O mês de pagamento e o total ficam acima das abas, sempre à vista. Abre na primeira
utilidade que a conta já tem. Conta nova: **Próxima** até **Salvar conta**. Erro abre a
primeira aba com erro e a marca com um ponto vermelho.

**Compra de energia** (pedido do usuário em 09/12/2026, no lugar do switch do mercado livre):
na aba Energia, duas caixas — `Checkbox` do SDK — **Concessionária** e **Mercado livre**.
Aparece o par (consumo e valor) de cada uma marcada; ao menos uma fica marcada. A escolha fica
no navegador pelo `createPersistedStore` do SDK (o `gia validate` reprova `localStorage`
direto) e vale para a próxima conta nova; conta já gravada abre com o que tem. Só a energia.
Provisório até a resposta do Q-02 do Couvert.

**Configurações da loja — C** (escolha do usuário, 09/12/2026, entre as cinco de
`docs/artefatos/configuracoes-propostas.html`; a recomendada era a B):

- **Só peças do SDK**: o `FormModal` (3xl) de sempre, com o `Tabs` logo abaixo da linha da
  última alteração. Nenhum componente novo.
- **4 abas**: Lançamento, Medidores (relógios de água e de gás de cozinha e medidores internos
  de energia, juntos a pedido do usuário em 09/12/2026), Mapa de calor (referências e limites
  de cor) e Metas (em % e diárias). No celular, rótulos curtos e a lista rola para o lado.
- **Barra de rolagem do SDK** (padrão 22; decisão do usuário em 10/12/2026, no lugar da
  rolagem fina de 09/12): a `custom-scrollbar` do `@gia-cb/ui` em toda área que o módulo rola;
  o `DataReport` já a usa. As janelas do SDK (`FormModal`, `ConfirmDialog`) ficam com a barra
  que o SDK der. O canto entre as duas barras fica transparente no `WidthFrame`
  (`dashboard-preco/docs/questionamentos-sdk/Q-03`; apagar quando o SDK pintar o canto). A
  `MensagemErro` é cópia (padrão 16) e não leva a classe: a troca entra pela referência.
- **Um Salvar** grava todas as abas (`gravar-configuracoes`, uma transação). Erro de validação
  abre a primeira aba com erro, na ordem das abas, e marca a aba com um ponto vermelho.
- **Loja sem configuração**: o botão do `FormModal` vira **Próxima** (`saveLabel`) e avança
  de aba em aba; na última, **Salvar configuração**. O `FormModal` não tem botão Anterior: para
  voltar, a pessoa clica na aba.

**Assistente de faturas — B** (escolha do usuário, 08/12/2026, entre as cinco de
`docs/artefatos/assistente-faturas-propostas.html`; a recomendada era a A):

- **Modal do SDK**: o `Modal` em `size="2xl"` (até 1.024 px; tela cheia no celular).
- **Cabeçalho**: “Fatura 3 de 7 · Água · nome do arquivo”.
- **Corpo**: a fatura à esquerda e os campos à direita. No celular, **Campos | Fatura**
  alterna as duas metades.
- **Rodapé**: **Anterior**, as **bolinhas numeradas** (uma por fatura, na cor do estado, mais
  a de **Revisar e enviar**) e **Confirmar e próxima**.
- **Revisar e enviar**: as faturas por mês de pagamento, com o total. Avisa o que falta
  conferir, as faturas repetidas e o mês que já tem conta (o valor de hoje e o novo).
  **Enviar** grava tudo numa transação (`gravar-faturas`).
- **Gravação por utilidade**: cada fatura troca só a sua utilidade no mês; o resto da conta
  fica como está.

Recomendações (07/12/2026) — **escolha adiada pelo usuário** (08/12/2026, “definir depois”):

- **Cartões do Painel — B** (`StatCard` + detalhes por fora + `Badge` como selo): o
  `StatCard` puro (A) mostra 1 dos 6 números e não tem onde pôr o selo; B usa as duas peças do
  SDK sem alterá-las e não depende de dica (funciona no toque). Segunda opção: E (grade
  compacta).
- **Gráfico do Painel — C** (só a razão, um eixo, cópia do `LinhasNoTempo`): a razão já junta
  consumo e faturamento e é o número da meta; evita o eixo duplo. Ressalva: o eixo começa no
  zero e as linhas dos dois anos ficam próximas. A `MolduraGrafico` não entra (tem a permissão
  do `dashboard-contas` fixa no código).
- **Consumo do mês e do dia** (pedido da diretoria, 10/12/2026, escolhas do usuário): nos
  cartões, as duas primeiras linhas dos detalhes, em negrito: **consumo do mês** e **consumo
  do último dia lançado** (com a data), e não a média por dia. No gráfico, uma segunda
  `SegmentedControl` **Por R$ 1.000 | Consumo** troca a linha (o eixo duplo continua fora); o
  eixo do consumo abrevia de 10 mil para cima, porque a `LinhasNoTempo` (cópia, padrão 16) tem
  margem fixa. Depois, a mesma chave passou a valer para os cartões (uma só, no título
  "Indicadores de …", estado na `AbaPainel`): em Consumo, `StatCard` com o consumo do mês e
  média/trimestre/evolução do consumo (`IndicadorUtilidade.consumo`); **meta e selo ficam os
  da razão** (escolha do usuário, 10/12/2026 — o mês em andamento é parcial), com a linha
  "por R$ 1.000" à vista. Por último (mesmo dia, pedido do usuário), a chave foi para o
  **cabeçalho** (`FiltrosBar`, campo "Mostrar"; hoje rótulo "Faturamento"), com o
  estado na view e `medida` em `PropsAba`: vale para o módulo inteiro, sem pesquisar de novo.
  A grade em Consumo tira as colunas Razão (e o Excel também). Para caber, `LARGURA_ENXUTA`
  subiu de 940 para 1.200 px. Depois (pedido do usuário, 10/12/2026): **Consumo | Faturamento**,
  Consumo primeiro e padrão (`useState<Medida>('consumo')`), e o rótulo "Por R$ 1.000" virou
  **Faturamento** nos dois layouts; "consumo por R$ 1.000 de faturamento" fica na dica. Na
  linha enxuta, a loja passou para `w-40` (pedido do usuário), para o título ter mais espaço.
- **Mensal | Diário** (pedido da diretoria, 10/12/2026, escolhas do usuário): segunda chave no
  cabeçalho, ao lado da primeira. Diário = consumo do mês ÷ **dias com consumo lançado**
  (`ResumoMes.dias`, `porDiaLancado`), não ÷ dias do mês — o mês em andamento vale pelos dias
  com leitura. A razão por dia = consumo por dia ÷ (faturamento ÷ dias) × 1.000 = a razão do
  mês (o módulo só tem o faturamento mensal); fica igual. Linha enxuta: 1.200 px com mouse,
  1.320 px no toque. As chaves ficam **antes** da loja e do período (pedido do usuário, mesmo
  dia), na barra completa e na linha enxuta.
- **Mapa de calor pela média dos dias lançados** (pedido do usuário, 10/12/2026): a média por
  dia que a cor compara com a referência passou de total ÷ dias do mês para total ÷ **dias com
  consumo lançado** — o mês em andamento (ex.: dez com 10 dias) não fica mais verde por
  dividir pelos 31 dias. A dica da célula mostra os dias lançados; o Excel leva uma média por
  dia só (a nova).
- **Grade e calculadora** (pedido do usuário, 10/12/2026): o valor e o % do mapa de calor ficam
  num bloco só, e a calculadora do `DataReport` não lê o %. Cinco propostas em
  `docs/artefatos/grade-calculadora-propostas.html` (A e B: subcoluna "vs ref." no grupo da
  utilidade; C: métrica em cima; D: transposta; E: uma utilidade por vez). **Escolhida a B**
  pelo usuário (10/12/2026): no grupo de cada utilidade, consumo (número limpo) | vs ref. (%
  com a cor do mapa de calor, `meta.calculadora: 'percentual'`, valor em fração) | Razão; dois
  níveis de cabeçalho; o Excel ganhou a coluna "vs referência".
- **Meta por dia no lugar do % do trimestre** (decisão do usuário, 10/12/2026): havia duas
  "metas" que não conversavam — a meta em % (razão do último trimestre × 95%, nos cartões) e a
  referência diária (consumo fixo, no mapa de calor) —, e um mês podia ter **Meta batida** e
  ficar vermelho na grade. O usuário apontou que a meta em % **anda**: a loja que bate a meta
  passa a ser cobrada sobre um número menor no mês seguinte. Ficou uma meta só, **fixa e por
  dia** (a coluna da referência diária, sem mudança no banco — restrição do projeto): o selo e
  o mapa de calor comparam a média por dia com ela, nos dois modos (Consumo e Faturamento), e os
  dias do acordeão também ganham cor. Meta por R$ 1.000 ficou de fora (exigiria coluna nova).
  Configurações em 3 abas (Lançamento, Medidores, Metas: meta por dia + tolerância de cor); as
  colunas do % da meta e das "metas diárias" seguem no banco e são regravadas como estão. Por
  enquanto a loja é comparada com ela mesma; a pergunta sobre uma referência de nível da rede
  ficou para os gestores (riscos do `PRD.md`).
- **Grade em acordeão no Diário** (pedido do usuário, 10/12/2026): com a chave em Diário, cada
  mês da grade "Resumo mês a mês" abre os dias lançados (consumo do dia, vs ref. do dia contra
  a mesma referência diária; razão e faturamento só no mês). Árvore no `DataReport` como o SDK
  documenta (linhas de mês e de dia na mesma lista, `enableSorting={false}`, `getRowId` +
  `animateRows`, `linhaNoIntervalo`), no jeito da `TabelaEmArvore` do dashboard-preco; Abrir
  todos / Fechar todos. Desempenho: handler novo `painel-dias` (uma consulta para o período,
  só em Diário, chave de cache debaixo da do `painel`) e só os meses abertos viram linhas.
  As 5 propostas de expandir o gráfico em tabela (`grafico-tabela-propostas.html`) ficaram de
  lado: o usuário preferiu não mudar a estrutura (gráfico + grade).
- **Gás comprado várias vezes no mês** (pergunta do usuário, 10/12/2026): no **Diário**, o
  consumo do mês é a **soma** dos consumos diários (leitura do dia − leitura da véspera), e
  compra no meio do mês não muda a conta. Nas **contas pagas**, o DW guarda **uma conta por
  utilidade por mês** (`consumo_valores_conta`, uma linha por loja e mês;
  `consumo_valores_conta_fatura`, única por loja, mês e utilidade): uma segunda nota de gás no
  mesmo mês substituía a primeira. **Decisão do usuário (10/12/2026): somar.** No
  `gravar-faturas`, cada nota de gás soma consumo e valor ao que o mês já tem, e várias no
  mesmo envio também somam; a fatura do mês fica uma só, com o período do início mais cedo ao
  fim mais tarde e a referência da nota que termina por último. Reenviar a nota idêntica à
  única gravada é recusado (422). O assistente não acusa gás repetido e mostra "hoje + notas
  do envio → fica". No formulário manual (Nova conta/Editar), informa-se a soma.
- **Grade de resumo — A** (`DataReport` como o SDK entrega; cor num bloco dentro da célula,
  com seta e % em texto). Se a área quiser a média por dia à vista (§10), troca-se para a C só
  no `cell` das colunas.
- **Análise de Água — A** (tabela `DataReport` + `SegmentedControl`, selo por série): só
  peças do SDK, de 2 a 30 lojas (e a rede inteira com `.ler-rede`); cor certa por série (no
  faturamento, cair é ruim — S15).

## 9. Questionamentos ao SDK

| Nº   | Tema                                                                               | Situação                                                                                                      | Solução provisória                                                                                                                                                                                  |
| ---- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q-01 | Histórico (§16) de módulo que grava em **banco externo**                           | aberto                                                                                                        | trilha própria no DW, gravada pelo handler na mesma transação, com o usuário da sessão; `logAudit` do navegador depois de cada gravação                                                             |
| Q-02 | Ler a fatura enviada com **IA** e pré-preencher o formulário                       | aberto                                                                                                        | handler do módulo chama um modelo **Gemini** (Google AI Studio) com a chave no hub de Credenciais (proposta B do Q-02, escolhida pelo usuário em 08/12/2026); o cadastro manual continua disponível |
| Q-03 | Leitura da rede (`.ler-rede`) quando a chave é a **Empresa**                       | respondido em 14/12/2026 — procede; a solução virá do SDK (sem data)                                          | `hasPermission('…ler-rede')` nos handlers `lojas-rede` e `analise-agua`, mantido até o SDK ter o modo por Empresa                                                                                   |
| Q-04 | Assistente passo a passo: componente de **etapas** e **prévia** do arquivo enviado | aberto                                                                                                        | `EtapasFaturas` e `PreviaFatura` no módulo, com o `Modal` do SDK; **Abrir a fatura** quando o navegador não mostra PDF                                                                              |
| Q-05 | `DatePicker` no modo mês mostra o mês atual quando o campo está **vazio**          | aberto                                                                                                        | `SeletorMes`: vazio mostra **Escolher o mês**; o clique abre o `DatePicker` do SDK                                                                                                                  |
| Q-06 | `FormModal` aberto sobre um `Modal` não recebe clique (o Radix trava o `body`)     | aberto                                                                                                        | Trocas de medidor: a lista sai da tela enquanto o formulário está aberto e volta ao salvar ou cancelar                                                                                              |
| —    | Componentes de gráfico                                                             | já perguntado: `dashboard-plano-adega/docs/questionamentos-sdk/Q-01-componentes-de-grafico.md` (aberto)       | gráfico em SVG próprio, copiado da referência do workspace                                                                                                                                          |
| —    | `StatCard` sem espaço para detalhes e selo                                         | já perguntado: `dashboard-simphony/docs/questionamentos-sdk/Q-01-statcard-x-barra-de-indicadores.md` (aberto) | `StatCard` + detalhes compostos por fora                                                                                                                                                            |

## 10. Perguntas em aberto

Da leitura de faturas por IA (D11):

- [x] Como ler: modelo **Gemini do Google AI Studio**, pelo handler (usuário, 08/12/2026).
- [x] **Conta do Google AI Studio**: no nível gratuito da API do Gemini, o Google pode usar o
      conteúdo enviado para melhorar os produtos dele; no nível pago (com faturamento ligado),
      não. A fatura traz nome, endereço e documento do titular → usar uma chave de conta
      **paga**. Feito: o time do Portal GIA cadastrou a integração `gemini` no hub, em
      homologação e em produção, com a chave do plano pago e liberada só para este módulo
      (14/12/2026).
- [ ] **Qual modelo** (ex.: um Gemini Flash, mais barato e rápido, ou um Pro) — a escolher no
      teste com faturas reais das concessionárias.
- [ ] A leitura por IA entra na **0.1.0** ou depois?
- [ ] O **arquivo** da fatura fica guardado junto do lançamento (para consulta e auditoria) ou
      só é lido e descartado?
- [ ] Uma fatura enviada pode trazer **várias utilidades** ou meses? A IA separa, ou é uma
      fatura por arquivo?

Do guia (“O que só a área de negócio responde”), sem resposta no registro:

- [ ] **Total do mês ou média por dia?** O Painel escreve “m³/dia”, mas o número é o total do
      mês (S3); o mapa de calor compara esse total com uma referência **diária** e fica tudo
      vermelho (S4). **(suposição)**: o Painel mostra o **total do mês**, com rótulo “m³/mês”,
      e o mapa de calor compara a **média por dia do mês** (total ÷ dias do mês) com a
      referência diária.
- [ ] **A meta compara com o quê?** A média do trimestre inclui o próprio mês avaliado (S6) e
      o mês corrente, incompleto (S7). Fica **igual ao legado** (D12) até a área responder.
- [ ] **Mês sem lançamento é zero ou “sem dado”?** (S8) **(suposição)**: “sem dado” — não entra
      na média nem ganha selo; loja sem o serviço não mostra “Meta batida” (S5).
- [ ] **Dia sem lançamento: o consumo do intervalo entra no mês?** (S16) **(suposição)**: como
      o legado (consumo do dia fica vazio) + o aviso da R14.
- [ ] **Contas: mês de pagamento ou de referência?** Os Desvios usam o de referência; a Análise
      de Água, o de pagamento (S13). **(suposição)**: manter cada tela como está.

Do registro, ainda sem resposta:

- [ ] **D24** (histórico vem junto), **D26–D36** (schema, grafia da loja, trava, tela,
      importação, exportações, correções técnicas, FlowTask, escopo da 0.1.0) — entram com a
      recomendada como **(suposição)**. A **D28** do registro fala da loja `lab cb`; no
      workspace a trava usa a 999 (id 93), padrão 12.
- [ ] **P1** — quem pediu o port, quem usa e quem valida as regras.
- [ ] **P2** — volume e qualidade do dado (consulta de contagens no DW). **Dump de 08/12/2026:**
      58.454 dias de diário, 2.092 resumos, 52 configurações, 14.809 eventos de auditoria,
      116 faturas, 85 lojas. Qualidade: há consumos **negativos** no resumo (ex.: água e gás
      de cozinha em alguns meses da loja 01, leitura digitada abaixo da anterior) e uma data em
      2041 numa loja — o módulo mostra como estão; corrigir é com quem lança.
- [x] **P3** — estrutura real do schema. **Resolvida (08/12/2026):** dump restaurado no
      Postgres local; os handlers foram conferidos e testados contra a estrutura real (as
      diferenças eram só `NOT NULL` e valores padrão, todos atendidos).
- [x] **P4** — **Resolvida (08/12/2026): não é** — o módulo passou a usar o TS2 da Empresa (D05 revista, §4). Histórico: **a ref da operação é o `loc_ref` TS2 em cada loja?** Pré-requisito da D05 (ver
      o risco no §4). Consulta pronta: `docs/consultas/p4-loc-ref-x-operacao.sql` (parte 1 no
      DW, parte 2 no banco do portal). **Primeiro sinal (08/12/2026):** na cópia do DW do
      Postgres local, **nenhum** dos 89 `loc_ref` do diário é ref de operação do cadastro de
      homologação (104 refs, lista do `dashboard-preco/gia.config.ts`): o DW usa o código TS2
      (`35 cb pa`, `27 cb ma`, `lab cb`) e a operação, `35 cb`, `27 cb`, `999 cb`. Falta rodar
      a parte 2 no banco do portal para confirmar loja a loja.
- [x] **Unidade do gás nas faturas (08/12/2026, decisão do usuário):** o consumo fica **como
      vem na fatura** (m³ de gás natural, kg de GLP), igual ao que o DW já guarda — sem
      conversão para kWh PCS. O prompt de conversão (`docs/prompt-modelo/`) fica como
      referência. Teste com 9 faturas de gás reais (`docs/faturas-modelo/`, fora do git): a IA
      (`gemini-3.1-flash-lite`) leu a quantidade certa nas 9, em 1–3 s; nota de GLP a granel
      vem sem período (preenchido à mão).
- [ ] **P5** — de que tabela/visão do DW a API tira o `Total_Pagamento` (pré-requisito da D09).
- [ ] **P6** — quem tem a permissão do legado hoje.
- [ ] **P7** — prazo da entrega ou da saída do legado.
