# Changelog — Acompanhamento de Consumo

## 0.2.1 — 14/12/2026

Atualização do SDK e trava de teste fechada por padrão. Sem mudança de tela, banco ou
permissões.

- **Trava de teste fechada por padrão** (devolutiva do time do Portal GIA, rodada 2): só o valor
  **`producao`** (ou `produção`; maiúsculas, acento e espaços nas pontas não contam) em
  `ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE` libera a gravação em todas as lojas. **Qualquer outro
  valor, ou a variável ausente, deixa gravar só a loja de teste** (código `lab cb` no DW, a
  `999.CB TECH HOMOLOG`) e recusa as outras com 403. Antes, sem a variável, todas as lojas
  gravavam: se o ambiente esquecesse de cadastrá-la, a trava ficava aberta; e o valor tinha de
  ser o id da Empresa de teste (agora o id não é mais preciso). Nos cinco handlers que gravam
  (`gravar-diario`, `gravar-troca`, `gravar-conta`, `gravar-configuracoes`, `gravar-faturas`).
  **Produção precisa definir `producao` antes de instalar a 0.2.1** (`INTEGRATION.md`). A FAQ
  diz para avisar o time do Portal se a recusa aparecer no portal de uso normal.
- **Trava declarada no `config.secrets`** dos 5 handlers que gravam: passa a sair nos
  `secrets_required` do `_meta.json`, e o `gia install` a mostra ao time GIA para cadastrar em
  cada ambiente. Na 0.2.0 ela ficava fora (regra antiga do padrão 12), e o `gia install` não a
  listava. O `config` fica numa linha só (`// prettier-ignore`), como o codegen pede.

- **SDK `@gia-cb/*` 0.1.0-alpha.74 → 0.1.0-alpha.77** (pedido do usuário). O que mudou e o
  efeito aqui:
  - alpha.75: o `nome` de `ctx.formulario()` termina na extensão do tipo real. O módulo não usa
    `ctx.formulario()` nem `ctx.anexos` (as faturas vão em base64 para o `ler-fatura`): nada muda.
  - alpha.76: **mais de uma rede** (Coco Bambu e Cajú Limão). `ctx.empresas()` traz a
    `organizacao`; `ctx.credencial(id, { empresaId })` dá a credencial da rede da loja; a
    `.ler-rede` responde pela família (`-gcb`/`-cjl`). O módulo segue só no Coco Bambu: a
    credencial `gemini` continua sem `empresaId` e o `hasPermission('…ler-rede')` da Análise de
    Água continua valendo (Q-03). Nenhum texto da tela cita a marca.
  - alpha.77: filtro do catálogo do Simphony por rede (`useOrganizacaoDoCatalogo`). Não se aplica
    (o módulo não lê catálogo).
  - `@gia-cb/ui` ganhou `Indicador` e `EscolhaDeOrganizacoes`. Os cartões do Painel continuam os
    do módulo: trocar pelo `Indicador` muda o visual e fica para quando for pedido.
  - Contornos que continuam, porque o SDK não mudou essas peças: `SeletorMes` (Q-05,
    `DatePicker` do modo mês sem `placeholder`), a lista de trocas fechando sob o formulário
    (Q-06, `FormModal` igual) e o canto da barra de rolagem no `WidthFrame` (`dashboard-preco`
    Q-03, `styles.css` igual).
- Versão do manifesto (`src/module.ts`) e do `package.json` em 0.2.1. O `package-lock.json` só
  muda nos quatro pacotes `@gia-cb`.

## 0.2.0 — 11/12/2026

Recursos novos em Valores de conta e no Diário, depois da 1ª entrega. Sem mudança no banco,
nas permissões nem na versão do SDK (`@gia-cb/*` 0.1.0-alpha.74).

- **Diário com pelo menos 5 linhas** (11/12/2026, pedido do usuário): em tela baixa, com ou sem a
  seção Dados aberta, a tabela do Diário guarda altura para 5 linhas (medida na própria tabela:
  moldura, cabeçalho e altura da linha) e a aba rola, em vez de espremer a tabela em 3 linhas.
- **Dados no Diário** (11/12/2026, pedido do usuário: a seção Dados do sistema anterior,
  batendo exatamente com o código dele): botão **Dados** na barra da tabela abre, acima dela, os
  quadros **Água - Mensal** (consumo, dias do mês, m³/dia e faturamento de cada mês; gráfico com
  o faturamento em colunas ao fundo e o m³/dia em linha suave) e **Água - Diário** / **Gás Coz -
  Diário** (leitura anterior, leitura atual, consumo e faturamento de cada dia; gráfico de
  colunas consumo | faturamento), com as mesmas contas, cores e referências do legado — menos o
  erro do legado que, sem os dias carregados, mostrava o consumo do mês × dias (aqui o consumo é
  sempre a soma dos dias) — e números com 2 casas (decisão do usuário). Falta só o faturamento
  por dia (P5). `DadosDiario.tsx`; o `GraficoMensal` ganhou `fundo` (colunas com
  eixo à direita, atrás ou ao lado) e `legado` (grade tracejada, canto reto, linha suave,
  legenda embaixo).
- **Gráficos em Mercados e Detalhamento** (11/12/2026, pedido do usuário; proposta C de
  `docs/artefatos/graficos-valores-propostas.html`): dois gráficos mês a mês acima das tabelas
  de cada visão — em Mercados, o consumo por mercado (colunas empilhadas) e a tarifa de cada um
  (linhas); em Detalhamento, o valor das contas por utilidade (colunas empilhadas) e contas ÷
  faturamento (linha). Seção recolhível com o botão **Gráfico** e a regra das 5 linhas
  (padrão 10, `use-cabe-secao.ts`). Componente novo `graficos/GraficoMensal.tsx` (a cópia da
  `LinhasNoTempo` não recebe cor por série nem empilha); cores validadas para daltonismo nos
  dois temas (`cores-graficos.ts`). Em tela baixa (visto em 1024 × 768), as tabelas das duas
  visões guardam uma altura mínima e a visão rola, em vez de espremer a tabela até não mostrar
  nenhuma linha.
- **Seletor de visão fixo em Valores de conta** (11/12/2026): o seletor Contas / Desvios /
  Mercados / Detalhamento e os botões **Enviar faturas** e **Nova conta** ficam numa linha
  própria no alto da aba, no mesmo lugar nas quatro visões. Antes cada visão os punha num lugar
  (na barra da tabela, abaixo do aviso de pendentes ou dos totais; em Mercados, entre os totais e
  as tabelas), e eles mudavam de posição a cada troca.
- **Valores de conta: visões Mercados e Detalhamento** (11/12/2026, pedido do usuário; proposta
  A com a visão Mercados no desenho da D, `docs/artefatos/detalhamentos-propostas.html`): o
  seletor da aba passou a ter **Contas | Desvios | Mercados | Detalhamento**, trazendo os dois
  blocos que faltavam do GIA antigo.
  - **Mercados**: energia da concessionária e do mercado livre em duas tabelas lado a lado,
    uma linha por conta com energia paga no período, pelo mês de referência da fatura de
    energia (como no legado). Cards com o valor e a tarifa média de cada mercado. Diferenças
    do legado: cada mercado com o próprio consumo e tarifa = valor ÷ esse consumo (o legado
    repete o consumo total da fatura nas duas tabelas e divide cada valor por ele); tarifa
    média = valor total ÷ consumo total (D14), não a média das tarifas; total nos cards, não
    numa linha da tabela (padrão 3).
  - **Detalhamento**: por mês de pagamento, o faturamento do mês (o do Painel — o handler
    `painel`, buscado só nesta visão) e o consumo e o valor de cada utilidade, com a energia
    somando concessionária e mercado livre. Cards de faturamento, energia, valor das contas e
    contas ÷ faturamento. Mesmas linhas do legado; o total sai da tabela para os cards.
  - O indicador da barra de totais virou um componente próprio (`Indicador.tsx`), usado nas
    três visões.
- **Trocas de medidor: formulário sem clique** (11/12/2026): o **Registrar troca** (e o
  **Editar**) abria por cima da lista e nenhum campo recebia o clique — a Utilidade parecia
  desabilitada. A lista agora sai da tela enquanto o formulário está aberto e volta ao salvar ou
  cancelar (Q-06).
- **Aviso dos campos lidos pela IA em amarelo** (11/12/2026, pedido do usuário): no Enviar
  faturas, o aviso “Campos lidos pela IA” passou do azul para um amarelo neutro (o `warning` do
  SDK com transparência, texto na cor normal, ícone em amarelo). Até a pessoa marcar **Conferi
  os campos com a fatura**, um halo amarelo cresce em volta e um brilho suave aparece por
  dentro, devagar (2,8 s por ciclo); sem animação com movimento reduzido. O texto não mudou.

## 0.1.0 — 10/12/2026 (1ª entrega)

Primeira versão, migrada da tela Acompanhamento de Consumos do GIA antigo, nas mesmas tabelas
do DW (`acompanhamento_consumos`).

- **Nota de gás repetida no envio** (10/12/2026): a mesma nota de gás (mesma utilidade, período,
  consumo e valor) duas vezes no **Enviar faturas** — em qualquer mês do envio — trava o
  **Revisar e enviar** com o aviso das duas faturas, e o `gravar-faturas` recusa (422) antes de
  tocar o banco. Antes ela era somada duas vezes. Notas de gás diferentes continuam somando.
- **Consumo do mês e do dia no Painel** (10/12/2026, pedido da diretoria): cada cartão mostra,
  em negrito, o consumo do mês e o do último dia lançado (com a data); o gráfico ganhou a chave
  **Por R$ 1.000 | Consumo** e a frase embaixo dele traz os dois consumos. O handler `painel`
  passou a devolver `ultimoDia` (último dia com consumo de cada utilidade no último mês).
  A chave **Por R$ 1.000 | Consumo** vale também para os cartões (uma chave só para cartões
  e gráfico): em Consumo, número grande = consumo do mês, e média, trimestre e evolução sobre
  o consumo (a meta virou depois a **meta por dia**, abaixo). Por fim, a chave foi
  para o **cabeçalho do módulo** (campo **Mostrar**) e vale para o módulo inteiro: cartões,
  gráfico e grade (em Consumo, a grade e o Excel saem sem as colunas de razão). A linha
  enxuta da barra (padrão 8) passou a exigir 1.200 px de área; abaixo disso fica a barra
  completa, em duas linhas. Depois (pedido do usuário), a chave virou **Consumo |
  Faturamento**: Consumo primeiro e como padrão, e "Por R$ 1.000" passou a se chamar
  **Faturamento** (o "consumo por R$ 1.000 de faturamento" ficou na dica). Na linha enxuta,
  o campo da loja passou de `w-56` para `w-40`, para sobrar espaço ao título.
- **Meta por dia** (10/12/2026, decisão do usuário): a meta passa a ser um número fixo por dia
  de cada utilidade (a antiga referência diária do mapa de calor). O selo **Meta batida** e o
  mapa de calor da grade (coluna **vs meta**, antes **vs ref.**) comparam a média por dia com
  ela, em Consumo e em Faturamento; os dias do acordeão também. Saiu a meta em % sobre o
  último trimestre. Configurações em 3 abas: a aba Mapa de calor e as "metas diárias" de água
  e gás (sem uso) saíram; a aba Metas tem a meta por dia e a tolerância de cor. Sem mudança no
  banco. A tolerância vale **inclusive**: com 5%, exatamente 5% acima ou abaixo da meta ainda
  fica sem cor; 6% já pinta.
- **Grade em acordeão no Diário** (10/12/2026, pedido do usuário): com a chave em Diário, cada
  mês do "Resumo mês a mês" abre os dias lançados (consumo e vs meta do dia), com Abrir todos /
  Fechar todos; o Excel leva todos os dias. Handler novo `painel-dias` (só leitura, buscado só
  em Diário). Em Mensal, nada muda.
- **Notas de gás do mês somam** (10/12/2026, decisão do usuário): no Enviar faturas, cada
  nota de gás (cozinha e ar) soma consumo e valor ao mês, em envios separados ou no mesmo
  envio; o período vai da primeira à última nota. A mesma nota reenviada é recusada. Energia e
  água continuam trocando. O assistente avisa a soma; o formulário da conta explica que se
  informa a soma das notas.
- **Grade com a coluna vs meta** (10/12/2026, proposta B escolhida pelo usuário): o consumo e
  a diferença contra a meta por dia ficam em colunas separadas no grupo de cada utilidade; a
  cor do mapa de calor vai para o %, e a calculadora do `DataReport` lê os dois. O Excel ganhou
  a coluna "vs meta".
- **Mapa de calor pela média dos dias lançados** (10/12/2026, pedido do usuário): a cor da
  grade compara com a meta por dia o total ÷ dias com consumo lançado (antes, ÷ dias do mês, o
  que deixava o mês em andamento sempre abaixo da referência). As chaves **Mostrar** ficam
  antes da loja e do período.
- **Chave Mensal | Diário** no cabeçalho (10/12/2026, pedido da diretoria): em Diário, média
  por dia = consumo do mês ÷ dias com consumo lançado, nos cartões, no gráfico e na grade
  (coluna kWh/dia); o Excel ganhou a coluna "por dia lançado". O handler `painel` passou a
  devolver `dias` por mês e utilidade. A linha enxuta passa a exigir 1.200 px com mouse e
  1.320 px no toque (o Configurações leva o rótulo).
- **Análise de Água desativada por enquanto** (10/12/2026, pedido da diretoria: o módulo
  começa pelas contas de gás). A aba aparece apagada na barra e não abre; o componente, os
  handlers `analise-agua`/`lojas-rede` e a permissão `.ler-rede` continuam no pacote. Para
  ligar, tirar o `emBreve` da aba em `src/helpers.ts`.
- Tela única em **Controle de Qualidade › Acompanhamento de Consumo**: loja e período (até 12
  meses) e cinco abas embaixo — Painel, Diário, Valores de conta, Análise de Água e Auditoria
  — mais as configurações da loja numa janela.
- Gravação em transação única, com o recálculo do mês tocado **e do seguinte** (o legado
  deixava o dia 1 do mês seguinte desatualizado), auditoria de diário, contas, configurações
  e trocas de medidor, e trava de teste `ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE`.
- Datas conferidas no servidor (sem data futura; dia já lançado pede confirmação); exclusão
  confere a loja e apaga as leituras dos medidores internos do dia.
- Faturas lidas por IA (Gemini, Google AI Studio, chave no hub de Credenciais) num
  **assistente passo a passo** (proposta B): uma fatura por passo, ao lado dos campos; bolinhas
  com o estado de cada uma; **Revisar e enviar** por mês de pagamento, com repetidas e contas
  já gravadas avisadas; tudo gravado no fim, numa transação (handler `gravar-faturas`), cada
  fatura trocando só a sua utilidade. O formulário da conta ficou só para o lançamento à mão.
- **Leitura pelo modelo da concessionária antes da IA**: o PDF com texto é lido no navegador
  (`unpdf`, carregado só ao ler um PDF) por um modelo por layout — **Comgás**, **Bahiagás**,
  **Ultragaz** e **NF-e de GLP** —, com conferências da própria fatura; na hora e sem gastar
  IA. Foto, PDF escaneado, concessionária sem modelo ou conta que não bate vão para a IA, e o
  log do `ler-fatura` diz o motivo. A tela mostra quem leu; **Ler com a IA** força a IA. Teste
  dos modelos: `npm run modelos` (faturas de exemplo fora do git); guia em
  `docs/leitura-de-faturas.md`.
- Leitura por IA resistente a pico de uso no Google: modelo padrão `gemini-3.5-flash-lite`,
  reserva `gemini-3.1-flash-lite` quando o principal está sobrecarregado, e o assistente tenta
  de novo sozinho (até 3 vezes) quando a IA responde 503.
- Configurações da loja em **3 abas** do SDK (Lançamento, Medidores — relógios de água e gás e
  medidores de energia —, Metas), escolha C das propostas. Um Salvar grava
  todas; erro abre a aba do problema; na loja sem configuração, **Próxima** leva de aba em aba
  até **Salvar configuração**.
- Conta do mês (Nova conta, Editar) com **uma aba por utilidade** (Energia, Água, Gás de
  cozinha, Gás do ar), como as Configurações; o mês de pagamento e o total ficam acima das
  abas. Na conta nova, **Próxima** passa pelas utilidades até **Salvar conta**.
- **Aviso de meses pendentes só com meses fechados** (Valores de conta): o mês atual (e
  qualquer seguinte) continua **Pendente** na tabela, mas não entra mais na contagem do aviso —
  a conta dele ainda não chegou. Antes, numa loja em dia, o aviso ficava sempre com "1 mês".
- **Aviso da IA em tom informativo** (azul `info`, ícone ✦), no lugar do amarelo de alerta: na
  fatura lida pela IA, no lembrete do **Revisar e enviar** e no aviso de marcar **Conferi os
  campos com a fatura**.
- **Teste da IA — `ACOMPANHAMENTO_CONSUMO_TESTE_IA`**: com `1` (ou `true`/`sim`), toda fatura do
  assistente vai para a IA, sem os modelos (motivo `teste-ia` no log), e o assistente mostra a
  faixa "Modo de teste da IA". Handler novo `modo-leitura` (pede `.aprovar`). Para apresentar ou
  testar; em produção não se define.
- **Seletor de mês sem passar da borda**: no celular e na coluna estreita dos campos do
  assistente (tablet em pé), o mês aparece sem as setas `« ‹ › »` (`controls` do `DatePicker`
  do SDK) e o toque abre a grade de meses; nos campos acima de ~380 px, as setas continuam.
- **Aviso da leitura pela IA** no assistente de faturas: a fatura lida pela IA mostra, acima dos
  campos, que a IA pode cometer erros e que cada campo tem de ser conferido com a fatura; só é
  confirmada depois de marcar **Conferi os campos com a fatura** (marcação que volta a zero ao
  ler de novo). Enquanto a IA lê, o passo já avisa disso, e o **Revisar e enviar** lista as
  faturas lidas pela IA, com o atalho para conferir de novo.
- Na energia da conta do mês, **Compra de energia** com duas caixas — **Concessionária** e
  **Mercado livre** — no lugar do switch: aparece o par de cada uma marcada (uma, outra ou as
  duas; ao menos uma). A escolha fica no navegador (`createPersistedStore` do SDK) e vale para a próxima conta
  nova; conta já gravada abre com o que tem. Só a energia; água e gás não mudam.
- Barra de rolagem do SDK (padrão 22, decisão do usuário em 10/12/2026): a `custom-scrollbar`
  do `@gia-cb/ui` em toda área do módulo que rola (o `DataReport` já a usa desde a alpha.73).
  Saíram a `ROLAGEM_FINA` e o CSS das janelas (`CSS_ROLAGEM_FINA_JANELAS`). O canto entre as
  duas barras fica transparente no `WidthFrame` até o SDK pintá-lo
  (`dashboard-preco/docs/questionamentos-sdk/Q-03`).
- **Ler de novo** também na fatura já lida (embaixo dos campos); se a pessoa já mudou ou
  preencheu algum campo, a tela pergunta antes de trocar pelo que a IA ler.
- Faturamento ausente é avisado, não mostrado como zero.
- **Medidores internos de energia somam o total** (09/12/2026): ligados nas configurações (com
  ao menos um ativo), o total de energia da loja é a soma deles — no GIA antigo eles ficavam
  fora do total e a loja lançava o relógio geral à parte. No Novo lançamento, o campo do total
  (energia, e também água e gás de cozinha com relógios) fica à vista, soma ao vivo e não
  aceita digitação; o servidor refaz a soma e ignora o total do corpo. Os medidores passam a
  seguir o modo da energia (as configurações gravam assim; modo diferente recusa o lançamento
  com aviso). No modo leitura, a tela pede todos os relógios/medidores do dia ou nenhum. A
  importação de planilha ignora a coluna do total de energia quando há medidores.
- Mês sem nenhum dia lançado no diário fica sem dado no Painel e na Análise de Água, mesmo
  quando o resumo do mês existe só com o faturamento (consumo zerado).
- A loja é a **Empresa**: o módulo busca no cadastro o código TS2 dela, a mesma chave com que
  o DW guarda o histórico (conferido no dump do DW de 08/12/2026). A Análise de Água com a
  rede lista os códigos de loja do DW (handler `lojas-rede`).
- SDK `0.1.0-alpha.73` fixada (subiu da alpha.72 em 09/12/2026). A alpha.73 só acrescenta
  APIs que o módulo não usa (designar responsável: `useUsuariosComPermissao` com filtros,
  `ctx.usuariosComPermissao`, `ctx.requireUsuarioElegivel`; `tipo` no `ctx.perfilUsuario()`);
  nenhum dos questionamentos Q-01 a Q-05 foi atendido por ela.
- SDK `0.1.0-alpha.74` fixada (subiu da alpha.73 em 09/12/2026, nos quatro pacotes `@gia-cb/*`).
  A alpha.74 só acrescenta arquivo e captcha na rota pública (`anexos: true`,
  `ctx.formulario()`, `ctx.captcha`, `ctx.anexos`), que o módulo não usa; os exports do
  `@gia-cb/ui` não mudaram e nenhum questionamento foi atendido. `gia validate` 52/52 e tela
  conferida no `gia dev`.
