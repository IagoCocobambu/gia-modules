# PRD — Acompanhamento de Consumo (`acompanhamento-consumo`)

- **Versão**: 0.2.1 (14/12/2026; a 0.1.0 foi a 1ª entrega, em 10/12/2026)
- **SDK version mínima**: `@gia-cb/*` 0.1.0-alpha.77 (fixada)
- **Menu**: Controle de Qualidade › Acompanhamento de Consumo (`navGroup: 'controle-de-qualidade'`)
- **Substitui**: a tela Acompanhamento de Consumos do GIA antigo (React dentro do UniGUI),
  nas mesmas tabelas do DW (`acompanhamento_consumos`).
- **Conceito** (regras, decisões e suposições): [`docs/conceito.md`](docs/conceito.md);
  contrato das tabelas: [`docs/contrato-dw.md`](docs/contrato-dw.md).

## 1. Resumo executivo

A loja lança todo dia a leitura dos relógios de **energia, água, gás de cozinha e gás do ar**.
O módulo calcula o consumo do dia, o total do mês e o **consumo para cada R$ 1.000 vendidos**,
compara com a média do período, com o último trimestre e com a **meta por dia** da loja, mostra o mapa
de calor do mês, as **contas pagas** (faturas) com os desvios contra o ano anterior, a
**análise de água** entre lojas e a **auditoria** de tudo o que foi alterado. As faturas podem
ser lidas por **IA** (Gemini, do Google AI Studio): a pessoa envia o arquivo, confere o que foi
lido e aprova.

## 2. Problema / oportunidade

O acompanhamento existe no GIA antigo, mas: o total do mês seguinte ficava errado ao corrigir o
último dia do mês; as datas não eram conferidas no servidor; a exclusão não conferia a loja; o
faturamento que não vinha aparecia como zero; e o cadastro de contas era todo digitado. A
migração para o portal mantém as mesmas tabelas (o histórico continua) e corrige esses pontos.

## 3. Solução proposta

Uma tela só (D01), com a barra de filtros (loja e período até 12 meses) e cinco abas embaixo
(padrão 7): **Painel**, **Diário**, **Valores de conta**, **Análise de Água** e **Auditoria**.
As configurações da loja abrem numa janela (engrenagem), só para quem tem `.configurar`.

Todo acesso ao DW é por handler em `src/server/` (`conventions §17`), com
`GIA_SERVER_DATABASE_URL`. Cada gravação é **uma transação**: grava, refaz as leituras
derivadas, recalcula consumo e evolução do mês tocado **e do seguinte**, regrava o resumo do mês
e o evento da auditoria (padrão 13). Homologação e produção usam o mesmo DW: trava de teste
`ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE` (padrão 12).

## 4. Personas

- **Gerente / equipe da loja** — lança a leitura do dia, corrige, importa planilha, registra
  troca de medidor (`.ler` + `.lancar`).
- **Controle de Qualidade (time central)** — configura as lojas (modo, relógios e medidores,
  meta por dia e tolerância de cor), acompanha a rede na Análise de Água (`.ler` + `.configurar` + `.ler-rede`).
- **Contas a pagar / financeiro** — cadastra e aprova as faturas pagas (`.ler` + `.aprovar`).
- **Diretoria / supervisão** — consulta e exporta (`.ler`; `.ler-rede` para a rede inteira).

## 5. Telas / fluxos

### 5.1 Mapa de telas

- `/acompanhamento-consumo` — tela única com as abas:
  - **Painel**: cartões por utilidade (consumo ou razão do mês, média, último trimestre,
    evolução, meta por dia, selo), gráfico de consumo ou faturamento contra o ano anterior e a
    grade Resumo mês a mês (coluna vs meta; acordeão no Diário).
  - **Diário**: lançamentos do mês (leitura, consumo em 24 h, evolução), novo/editar/excluir,
    importar planilha, trocas de medidor, Exportar e PDF. Botão **Dados** (pedido do usuário,
    11/12/2026: "precisa bater exatamente com o legado", contas e gráficos — código de
    referência `DadosSection.tsx`): seção recolhível acima da tabela, fechada ao abrir, com três
    quadros — **Água - Mensal** (mês, consumo = soma dos dias, dias do mês no calendário,
    m³/dia = consumo ÷ dias do mês, faturamento; mês sem lançamento = 0; gráfico com o
    faturamento em colunas verdes ao fundo, eixo à direita `R$ …k`, e o m³/dia em linha laranja
    suave), **Água - Diário** e **Gás Coz - Diário** (data, leitura anterior — no 1º dia, a do
    último dia do mês anterior, senão 0 —, leitura atual, consumo vazio = 0, faturamento;
    gráfico de colunas consumo | faturamento). Cor contra as referências `agua_mensal`,
    `agua_diario` e `gas_cozinha_diario` (padrões 25/25/115) com a tolerância `heatmap_*`, na
    regra do legado (diferença < tolerância = sem cor). Diferenças decididas pelo usuário (11/12/2026): consumo do mês = soma dos dias sempre — a tela
    do legado, sem os dias carregados, lê o total do resumo como média por dia e mostra total ×
    dias (232,85 m³ virava 7.218,35 m³) —, e números com 2 casas (o legado mostra até 3, e
    `7,511` parecia sete mil). Ainda não bate: o **faturamento por
    dia** (o legado lê a API `total-daily` do DW; sem fonte no módulo até a P5 — coluna "—",
    gráfico sem a barra verde). As referências não aparecem nas Configurações (saíram em 10/12):
    valem as gravadas para a loja ou o padrão.
  - **Valores de conta**: contas por mês de pagamento, Desvios contra o ano anterior, Mercados
    (concessionária e mercado livre lado a lado) e Detalhamento (faturamento, consumo e valor
    de cada utilidade por mês); cadastro manual ou por leitura de faturas por IA.
    Na visão **Mercados**, as duas tabelas usam `mobileLayout="table"` quando a área tem 640 px
    ou mais: cada uma tem só 4 colunas e cabe em ~320 px, mas o `DataReport` vira cartões
    abaixo de ~768 px de largura própria, e cada metade da tela fica abaixo disso. No celular
    (área abaixo de 640 px), cartões, uma tabela embaixo da outra. Mercados e Detalhamento
    têm dois gráficos mês a mês acima das tabelas (Mercados: consumo por mercado e tarifa de
    cada um; Detalhamento: valor das contas por utilidade e contas ÷ faturamento), numa seção
    que o botão **Gráfico** abre e fecha e que recolhe sozinha pela regra das 5 linhas
    (padrão 10).
  - **Análise de Água**: lojas lado a lado (consumo do diário, consumo e valor da conta,
    faturamento), Variação ou Redução.
  - **Auditoria**: quem mudou o quê, com o antes e o depois.
  - **Configurações da loja** (janela).

### 5.2 Fluxos críticos

1. **Lançar o dia**: Diário → Novo lançamento → data, hora, responsável e as leituras →
   avisos (dia anterior faltando, leitura atípica) → Salvar → o mês e o seguinte são
   recalculados.
2. **Corrigir um dia**: editar na linha → Salvar (o servidor recusa trocar para um dia já
   lançado; dia já lançado num lançamento novo pede confirmação para substituir).
3. **Importar planilha**: arquivo do formato da loja → prévia → confirma o ano → grava tudo ou
   nada.
4. **Cadastrar contas por IA**: Valores de conta → Enviar faturas (um ou vários arquivos) →
   abre o **assistente** (proposta B): uma fatura por passo, a fatura ao lado dos campos que a
   IA preencheu, o que ela não leu destacado → **Confirmar e próxima** → **Revisar e enviar**
   (por mês de pagamento, com repetidas e contas já gravadas avisadas) → **Enviar** grava
   todos os meses numa transação só (handler `gravar-faturas`). À mão: **Nova conta** ou
   **Cadastrar** na linha pendente → mês de pagamento no alto e uma aba por utilidade
   (Energia, Água, Gás de cozinha, Gás do ar); a conta nova vai de aba em aba com **Próxima**
   até **Salvar conta**; erro abre a aba do problema.
5. **Acompanhar a meta**: Painel → cartões e grade do período. Cada cartão mostra, em
   negrito, o **consumo do mês** e o **consumo do último dia lançado** (com a data); o gráfico
   troca entre **Consumo** e **Faturamento** (consumo por R$ 1.000 de faturamento), e a frase
   embaixo dele traz os dois consumos (pedido da diretoria, 10/12/2026). A chave **Mostrar:
   Consumo | Faturamento** (Consumo é o padrão)
   fica no **cabeçalho do módulo** e vale para o módulo inteiro na hora (cartões, gráfico e
   grade, sem pesquisar de novo); em Consumo, média, trimestre e evolução são do consumo, a
   grade e o Excel ficam sem as colunas de razão.
   **Meta por dia** (decisão do usuário, 10/12/2026): a meta é um número **fixo** por dia de
   cada utilidade (ex.: energia 1.500 kWh/dia), na aba Metas das Configurações. O selo **Meta
   batida** compara a média por dia do último mês (consumo ÷ dias lançados) com ela, e o mapa de
   calor da grade (coluna **vs meta**) pinta cada mês — e cada dia, no Diário — contra a mesma
   meta, com a tolerância de cor (padrão 5%). Vale igual em Consumo e em Faturamento. Saíram da
   tela a meta em % sobre o trimestre (uma meta que anda: a loja que bate a meta passa a ser
   cobrada sobre um número menor todo mês), as "metas diárias" de água e gás (sem uso em
   nenhuma conta) e a aba Mapa de calor. Sem mudança no banco: a meta por dia usa a coluna da
   antiga referência diária, e as outras colunas continuam gravadas como estão. Aceite: meta
   0 = sem selo e sem cor; selo e cor da grade dizem a mesma coisa para o mês.
   Aceite: trocar a chave muda os três juntos; no celular, a chave fica na barra que recolhe.
   Segunda chave **Mensal | Diário** (pedido da diretoria, 10/12/2026): em Diário, consumo do
   mês ÷ dias com consumo lançado (o handler `painel` devolve `dias` por mês e utilidade) nos
   cartões, no gráfico e na grade; a razão por dia é a do mês. O mapa de calor usa a mesma
   média por dia (÷ dias lançados). As chaves ficam antes da loja e do período. Na grade, cada
   utilidade tem as colunas consumo | vs meta (%) | Razão; aceite: a calculadora soma e tira
   a média do % (pedido do usuário, 10/12/2026). Em Diário, a grade é um acordeão: cada mês
   abre os dias lançados (consumo do dia e vs meta do dia), com Abrir todos / Fechar todos; os
   dias vêm do handler `painel-dias`, buscado só em Diário (pedido do usuário, 10/12/2026).
   Aceite: em Mensal, um mês por linha; em Diário, abrir e fechar um mês, abrir todos os 12
   sem travar a tela, e o Excel com todos os dias.
6. **Comparar a água da rede**: Análise de Água → escolhe as lojas → Variação ou Redução.
   **Desativada nesta versão** (10/12/2026): a aba aparece apagada e não abre; o módulo começa
   pelas contas de gás. Aceite desta versão: clicar na aba não muda a tela.
7. **Ver quem alterou**: Auditoria → filtra por tela e ação → abre o antes e o depois.
8. **Configurar a loja**: engrenagem → 3 abas (Lançamento, Medidores — relógios de água e gás
   e medidores de energia —, Metas: meta por dia e tolerância de cor) e um Salvar para todas; erro abre a aba do problema; loja sem configuração
   vai de aba em aba com Próxima.

## 6. Permissões

| Chave                               | Libera                                                                                                                            | Público sugerido                     |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `acompanhamento-consumo.ler`        | abrir a tela: Painel, Diário, Valores de conta, Análise de Água (lojas do escopo) e Auditoria; **Exportar** e **PDF** (padrão 20) | todos que usam a tela                |
| `acompanhamento-consumo.lancar`     | novo lançamento, editar e excluir um dia, importar planilha, trocas de medidor                                                    | gerentes e equipe das lojas          |
| `acompanhamento-consumo.aprovar`    | enviar faturas (assistente com leitura por IA), conferir, gravar e editar as contas                                               | contas a pagar / financeiro          |
| `acompanhamento-consumo.configurar` | configurações da loja: modo leitura × consumo, relógios, medidores internos, meta por dia e tolerância de cor                     | Controle de Qualidade (time central) |
| `acompanhamento-consumo.ler-rede`   | Análise de Água com todas as lojas da rede, além das do escopo (só leitura; nome imposto pela SDK)                                | Controle de Qualidade e diretoria    |

## 7. Dados

Fonte: **DW**, schema `acompanhamento_consumos` (as mesmas tabelas do GIA antigo; detalhe em
`docs/contrato-dw.md`):

| Tabela                              | Uso                                                         | Lê / grava |
| ----------------------------------- | ----------------------------------------------------------- | ---------- |
| `consumo_diario`                    | um lançamento por loja e dia (leituras, consumos, evolução) | lê e grava |
| `consumo_diario_energia_medidores`  | leituras dos medidores internos de energia                  | lê e grava |
| `consumo_resumo_mensal`             | total do mês por utilidade e faturamento guardado           | lê e grava |
| `consumo_configuracoes`             | configuração da loja                                        | lê e grava |
| `consumo_energia_medidores`         | cadastro dos medidores internos                             | lê e grava |
| `consumo_trocas_medidor`            | trocas de medidor (só registro)                             | lê e grava |
| `consumo_valores_conta` / `_fatura` | contas por mês de pagamento e fatura por utilidade          | lê e grava |
| `consumo_auditoria_eventos`         | trilha de auditoria (antes → depois)                        | lê e grava |

- **Loja**: a **Empresa** do portal; o `loc_ref` do DW é o vínculo **TS2** dela no cadastro
  (`locRefs.TS2`), buscado pelo servidor — a mesma chave que o GIA antigo grava (D05, revista
  em 08/12/2026). Empresa sem TS2 não aparece no seletor.
- **Faturamento** (provisório, até a P5): o guardado em `consumo_resumo_mensal.faturamento`,
  que o GIA antigo grava a cada lançamento. Faltou → a tela avisa e a razão fica vazia (R24).
- **Faturas pelo modelo da concessionária** (antes da IA, pedido de 09/12/2026): PDF com texto
  lido no navegador (`unpdf`, `import()` dinâmico) por um modelo por layout — Comgás, Bahiagás,
  Ultragaz e NF-e de GLP na 0.1.0 —, com conferências da própria fatura (consumo × tarifa =
  valor, leitura atual − anterior = consumo); sem texto, escaneado, sem modelo ou conta que não
  bate → IA. Como adicionar modelo e testar (`npm run modelos`): `docs/leitura-de-faturas.md`.
- **Faturas por IA**: consumo na unidade da fatura (m³ de gás natural, kg de GLP — sem conversão
  para kWh, decisão de 08/12/2026); modelo padrão `gemini-3.5-flash-lite`, com o reserva `gemini-3.1-flash-lite` quando o
  principal está sobrecarregado. O arquivo vai do
  navegador ao handler `ler-fatura`, que o manda ao Gemini
  com a chave do **hub de Credenciais** (`ctx.credencial('gemini')`) e devolve os campos lidos.
  O arquivo não é guardado.

## 8. Integrações

- Handlers (`src/server/`): `lojas`, `lojas-rede`, `painel`, `painel-dias`, `diario`, `contas`, `analise-agua`, `auditoria`,
  `configuracoes` (leitura); `gravar-diario`, `gravar-troca`, `gravar-conta`,
  `gravar-configuracoes`, `gravar-faturas` (gravação, com trava de teste); `ler-fatura` (IA);
  `modo-leitura` (diz à tela se o teste da IA está ligado).
- Secret: `GIA_SERVER_DATABASE_URL`. Trava `ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE` (fechada por
  padrão: só `producao` libera todas as lojas; qualquer outro valor, ou ausente, deixa só a loja de
  teste gravar).
  Opcional: `ACOMPANHAMENTO_CONSUMO_TESTE_IA` (toda fatura à IA, para testar ou
  apresentar; nunca em produção).
- Hub de Credenciais: integração `gemini` (chave de API do Google AI Studio; parâmetro
  opcional `modelo`).
- Cadastro de Empresas do portal: vínculo **TS2** de cada loja (`ctx.empresas()`).

## 9. Riscos / dependências

- **Teste em homologação grava no banco real** (o DW é o mesmo): mitigado pela trava
  `ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE` (padrão 12), **fechada por padrão** desde a 0.2.1 (sem a
  variável com `producao`, só a loja de teste `lab cb` grava), e pela regra de testar só na 999.
- **Produção sem `producao` na trava** (0.2.1): a produção passa a recusar a gravação em toda
  loja que não seja a de teste. Definir a variável antes de instalar (`INTEGRATION.md`).
- **Chave da loja (D05 / P4, resolvida em 08/12/2026)**: o módulo usa o TS2 da Empresa, como o
  GIA antigo. Risco que fica: Empresa sem o TS2 no cadastro do portal não aparece no seletor —
  conferir o cadastro antes da virada.
- **Gás comprado mais de uma vez no mês (resolvido, 10/12/2026)**: as notas de gás do mês
  **somam** (decisão do usuário). Risco que fica: o DW guarda uma fatura por utilidade e mês,
  então as notas somadas não ficam separadas (a auditoria guarda cada envio); quem enviar a
  mesma nota com um valor diferente soma em dobro — a recusa só pega a nota idêntica à única
  já gravada. Aceite: duas notas de gás no mesmo envio ou em envios separados somam consumo e
  valor; a mesma nota enviada de novo é recusada; energia e água continuam trocando.
- **Virada da tela antiga**: até a data combinada, se as duas telas gravarem o mesmo dia, vale
  a última gravação. A tela antiga grava a auditoria no mesmo formato, mas sem as
  configurações e as trocas. Depois da virada, desligar a tela antiga (D25).
- **Faturamento (P5)**: enquanto a fonte direta no DW não é definida, o módulo depende do
  faturamento que o GIA antigo grava no resumo; sem o GIA antigo, os meses novos ficam sem
  faturamento.
- **Leitura por IA**: usa a integração `gemini` do hub, já cadastrada em homologação e em
  produção com a chave do plano pago e liberada só para este módulo (14/12/2026). Fica o risco do
  modelo sobrecarregado no Google (o reserva cobre); sem a IA, o cadastro manual continua.
- **Modelos de fatura**: cada concessionária tem o seu layout, e modelo novo só entra numa
  versão nova do módulo; layout que muda faz as faturas irem para a IA (nada quebra, só fica
  mais lento). Faltam faturas de exemplo de **energia e água** — as de 09/12/2026 são todas de
  gás. A biblioteca de PDF pesa ≈ 500 kB (gzip) num pedaço separado, carregado só ao ler o
  primeiro PDF; conferir no `gia pack` se a regra de tamanho conta só o bundle inicial.
- **Pergunta aos gestores — meta da loja (a fazer)**: hoje a meta compara a loja **com ela
  mesma** (o que se espera de consumo por dia daquela loja). Perguntar aos gestores, depois de
  um tempo de uso: (1) a meta deve continuar por loja ou existir uma **referência de nível** da
  rede (lojas parecidas, por m² ou por cliente)? (2) deve haver uma meta **por R$ 1.000 de
  faturamento**, além da meta de consumo? (exigiria coluna nova no banco, hoje fora de
  questão); (3) a meta deve mudar com a estação (verão × inverno no ar e na energia)? (4)
  quem define e revisa a meta de cada loja, e de quanto em quanto tempo?
- **Questionamentos ao SDK em aberto**: Q-03 (leitura da rede por Empresa — procede, a solução virá do SDK, sem data; até lá fica o `hasPermission`, devolutiva de 14/12/2026), Q-01 (histórico em banco externo), Q-02 (leitura de
  arquivo por IA), Q-04 (assistente passo a passo e prévia do arquivo), Q-05 (mês vazio no `DatePicker`) e Q-06 (`FormModal` sobre `Modal` sem clique) — `docs/questionamentos-sdk/`.
  A escolha **Compra de energia** guardada no navegador usa o `createPersistedStore` do SDK,
  provisório até a resposta do `couvert/docs/questionamentos-sdk/Q-02-lembrar-ultima-loja.md`
  (mesma dúvida: se módulo pode guardar preferência de tela).
- **Prévia da fatura no portal**: o assistente mostra o arquivo escolhido por `blob:` (PDF em
  `<iframe>`, foto em `<img>`). Se a CSP do portal em produção não permitir `blob:` em
  `frame-src`/`img-src`, a prévia fica em branco — o **Abrir em outra aba** continua (Q-04).
  No celular sem visualizador de PDF, a tela mostra **Abrir a fatura**.
- **Medidores internos somando o total de energia (R4, 09/12/2026)**: no dump do DW de
  08/12/2026, a maior parte das lojas com medidores ligados lança só os medidores (total de
  energia zerado) — o caso que a mudança resolve. Uma loja usa um medidor em modo consumo ao
  lado do total oficial em modo leitura: com o módulo, o total dela passa a ser a soma dos
  medidores, e o lançamento é recusado até as configurações serem salvas de novo (modo único).
  Conferir com o Controle de Qualidade, antes da virada, a configuração das lojas com medidores
  ligados (desligar os medidores onde eles não cobrem a loja inteira).
- **Estrutura do DW**: quatro tabelas e várias colunas não têm script no repositório do GIA
  antigo (P3); o módulo segue o contrato levantado do código.

## 10. Métricas de sucesso

- Lojas com o diário em dia (lançamento até o dia anterior).
- Meses com conta cadastrada (pendentes caindo).
- Uso da leitura por IA × cadastro manual; correções feitas pela pessoa antes de aprovar.
- Taxa de erro dos handlers (log da Edge Function com o prefixo `[acompanhamento-consumo`).

## 11. Out-of-scope

- Fechamento de mês / trava de edição de meses antigos (D19).
- Troca de medidor entrando no cálculo do consumo (D15).
- Validação de faixa de leitura e consumo no servidor (D20) — fica o aviso na tela.
- Renomear ou reestruturar tabelas do DW enquanto o GIA antigo existir.
- Job em segundo plano.

## 12. Insumos pra FAQ

Cada aba e cada número (razão, média, trimestre, evolução, meta, mapa de calor, consumo em
24 h, evolução do dia, relógios, medidores internos), avisos de leitura atípica e de dia
anterior faltando, substituir um dia, excluir, importar planilha (formato), trocas de medidor
(só registro), contas e tarifas, Desvios e variação, leitura de faturas por IA (o que ela lê,
conferir e aprovar, o que fazer quando falha), Análise de Água (Variação × Redução, lojas da
rede), auditoria, configurações, permissões, Exportar e PDF, celular, recusa "Este ambiente é
de teste". Perguntas que a FAQ responde (`src/faq.ts`):

1. Como lanço a leitura do dia?
2. Como o consumo do dia é calculado (leitura ou consumo, relógios somados, medidores internos)?
3. O que acontece quando falta a leitura do dia anterior ou a leitura fica menor?
4. Como importo a planilha do mês?
5. O que significam os números dos cartões do Painel (média, último trimestre, evolução)?
6. Como funciona a meta por dia e o selo Meta batida?
7. O que muda nas chaves Consumo | Faturamento e Mensal | Diário?
8. Como leio a grade Resumo mês a mês e as cores do vs meta?
9. Como envio as faturas pagas e confiro a leitura automática?
10. Por que as notas de gás do mês somam e as de energia e água substituem?
11. O que são os Desvios contra o ano anterior, e o que mostram Mercados e Detalhamento?
12. Como vejo quem alterou um lançamento (Auditoria)?
13. Como configuro a loja (modo, relógios, medidores, metas)?
14. Qual permissão libera cada ação, e o Exportar e o PDF?
15. Por que aparece "Este ambiente é de teste" ao gravar?
16. Como uso o módulo no celular?

## 13. Insumos pra tour

| #   | Tela             | Target                                 | Mensagem                                                                      |
| --- | ---------------- | -------------------------------------- | ----------------------------------------------------------------------------- |
| 1   | Barra de filtros | `acompanhamento-consumo-filtros`       | Mostrar (Consumo/Faturamento, Mensal/Diário), loja e período                  |
| 2   | Barra de filtros | `acompanhamento-consumo-pesquisar`     | Pesquisar: carrega o período da loja                                          |
| 3   | Barra de filtros | `acompanhamento-consumo-configuracoes` | Configurações da loja em 3 abas (time central)                                |
| 4   | Conteúdo         | `acompanhamento-consumo-conteudo`      | As abas embaixo: Painel, Diário, Valores de conta, Análise de Água, Auditoria |
| 5   | —                | —                                      | A FAQ explica cada número e regra                                             |

Ver `src/tour.ts`.

## 14. Critérios de aceite

- [ ] Pesquisa exige loja e período de até 12 meses, sem passar do mês atual; no celular a
      barra recolhe ao pesquisar e a seta reabre (padrão 1); fora do celular, com resultado,
      a barra vira uma linha (padrão 8).
- [ ] Painel: os números batem com o exemplo do conceito (R6–R9); selo e cor da grade comparam a
      média por dia com a meta por dia; mês sem lançamento fica
      sem dado (não zero); faturamento ausente é avisado e a razão fica vazia (R24).
- [ ] Diário: consumo em 24 h e evolução como R1–R3; relógios somados (R4); com os medidores
      internos de energia ligados, o total de energia é a soma deles (campo do total à vista,
      só leitura, somando ao vivo; o servidor refaz a soma) e eles seguem o modo da energia;
      no modo leitura, todos os relógios/medidores do dia ou nenhum; modo consumo monta a
      leitura (R2).
- [ ] Salvar, editar e excluir recalculam o mês **e o seguinte** (R5) numa transação só; dia
      já lançado pede confirmação; data futura é recusada (R13).
- [ ] Importação: prévia, confirmação do ano, tudo ou nada (R23).
- [ ] Contas: tarifa calculada; Desvios com a variação sobre o período anterior (R21).
- [ ] Mercados: duas tabelas lado a lado (concessionária e mercado livre), uma linha por conta
      com energia paga no período, tarifa de cada mercado pelo próprio consumo; cards com o
      valor e a tarifa média (valor total ÷ consumo total) de cada um.
- [ ] Detalhamento: por mês de pagamento, faturamento (o do Painel), consumo e valor de cada
      utilidade (energia = conc. + ML); cards de faturamento, energia, valor das contas e
      contas ÷ faturamento (só meses com os dois).
- [ ] Gráficos de Mercados e Detalhamento: dois por visão, iguais aos números da tabela; abertos
      enquanto a tabela mostra 5 linhas, fechados no celular, botão **Gráfico** abre e fecha (a
      escolha vale até recarregar); dica só com mouse; em tela baixa a visão rola e a tabela
      não some.
- [ ] Dados do Diário: botão **Dados** abre e fecha a seção (fechada ao abrir a aba); os números,
      as cores e os gráficos batem com a seção Dados do legado para a mesma loja e mês (exceto o
      faturamento por dia, P5); em tela baixa (com ou sem a seção aberta) a tabela do Diário guarda
      espaço para pelo menos 5 linhas, medido na própria tabela, e a aba rola.
- [ ] Leitura pelo modelo: as faturas de exemplo de Comgás, Bahiagás, Ultragaz e NF-e de GLP
      saem preenchidas sem chamar a IA ("lidos do PDF pelo modelo …"); fatura escaneada, sem
      texto ou de concessionária sem modelo vai para a IA; número trocado no texto (consumo,
      leitura, total) faz a fatura ir para a IA (`npm run modelos` todo ✓).
- [ ] Assistente de faturas (proposta B, R20): um passo por fatura sem rolar (1280, 820 e
      390 px), a fatura ao lado dos campos (no celular, **Campos | Fatura**); bolinhas no
      rodapé com o estado (conferida, pronta, falta campo, a IA não leu, lendo); o que a IA
      não leu fica destacado e o **Confirmar** só liga com tudo certo; falha da leitura mostra
      **Ler de novo** e **Ver o motivo** e o passo segue manual.
- [ ] Fatura lida pela IA: aviso acima dos campos de que a IA pode cometer erros e de que
      cada campo tem de ser conferido com a fatura; sem marcar **Conferi os campos com a
      fatura**, o **Confirmar** avisa e não avança; o **Revisar e enviar** lista as faturas lidas
      pela IA.
- [ ] Revisar e enviar: agrupa por mês de pagamento; fatura repetida (mesma utilidade no mesmo
      mês; no gás, a mesma nota — período, consumo e valor — duas vezes) trava o envio, e o
      servidor recusa também (422); mês com conta gravada mostra hoje → depois; arquivo recusado (tipo ou
      tamanho) listado. **Enviar** grava todos os meses numa transação, cada fatura troca só a
      sua utilidade (a do mercado livre sozinha não muda o período da energia) e a Auditoria
      registra um evento por mês com origem IA. Fechar antes de enviar pede **Descartar**.
- [ ] Auditoria registra diário, contas, configurações e trocas, com antes → depois.
- [ ] **Trava de teste** (fechada por padrão): com `producao` (ou `produção`), todas as lojas
      gravam; com qualquer outro valor, ou sem a variável, só a loja `lab cb` (999) grava e as
      outras respondem 403 "Este ambiente é de teste…" (a tela mostra "Ambiente de teste").
- [ ] Exportar e PDF com `.ler`; tudo alinhado à esquerda (padrão 21).
- [ ] Layout conferido em 1440, 1280, 1024, 900, 820, 768, 640 e 390 px, antes e depois de
      pesquisar (padrão 19).
- [ ] `gia validate` sem erros.

**Critério de pronto**: trava de teste ativa em homologação antes de qualquer teste de
gravação; teste de gravação só na 999.

## 15. Histórico

### 14/12/2026 — 0.2.1

SDK `@gia-cb/*` da alpha.74 para a alpha.77, sem mudança de tela, banco ou permissões. As
alphas 75 a 77 não resolvem nenhum questionamento do módulo (Q-01 a Q-06 seguem nos riscos).
Trava de teste **fechada por padrão** (devolutiva da rodada 2): só `producao` libera todas as
lojas; qualquer outro valor, ou a falta dele, deixa só a loja de teste gravar.

### 11/12/2026 — 0.2.0

Valores de conta ganhou as visões **Mercados** e **Detalhamento** (com gráficos mês a mês) e o
seletor de visão fixo no alto; o Diário ganhou a seção **Dados** (água mensal, água e gás de
cozinha diários, com as contas e os gráficos da tela anterior, menos o consumo do mês × dias) e
guarda pelo menos 5 linhas na tabela em tela baixa. Trocas de medidor voltaram a receber clique
(Q-06). Sem mudança no banco, nas permissões nem no SDK.

### 08/12/2026 — 0.1.0 (em construção)

Conceito aprovado com as respostas do registro de decisões (D01–D23, D25) e as propostas
recomendadas das quatro peças (cartões B, gráfico C, grade A, Análise de Água A).
