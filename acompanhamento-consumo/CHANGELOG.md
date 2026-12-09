# Changelog — Acompanhamento de Consumo

## 0.1.0 — em construção (08/12/2026)

Primeira versão, migrada da tela Acompanhamento de Consumos do GIA antigo, nas mesmas tabelas
do DW (`acompanhamento_consumos`).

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
- Leitura por IA resistente a pico de uso no Google: modelo padrão `gemini-3.5-flash-lite`,
  reserva `gemini-3.1-flash-lite` quando o principal está sobrecarregado, e o assistente tenta
  de novo sozinho (até 3 vezes) quando a IA responde 503.
- **Ler de novo** também na fatura já lida (embaixo dos campos); se a pessoa já mudou ou
  preencheu algum campo, a tela pergunta antes de trocar pelo que a IA ler.
- Faturamento ausente é avisado, não mostrado como zero.
- Mês sem nenhum dia lançado no diário fica sem dado no Painel e na Análise de Água, mesmo
  quando o resumo do mês existe só com o faturamento (consumo zerado).
- A loja é a **Empresa**: o módulo busca no cadastro o código TS2 dela, a mesma chave com que
  o DW guarda o histórico (conferido no dump do DW de 08/12/2026). A Análise de Água com a
  rede lista os códigos de loja do DW (handler `lojas-rede`).
- SDK `0.1.0-alpha.73` fixada (subiu da alpha.72 em 09/12/2026). A alpha.73 só acrescenta
  APIs que o módulo não usa (designar responsável: `useUsuariosComPermissao` com filtros,
  `ctx.usuariosComPermissao`, `ctx.requireUsuarioElegivel`; `tipo` no `ctx.perfilUsuario()`);
  nenhum dos questionamentos Q-01 a Q-05 foi atendido por ela.
