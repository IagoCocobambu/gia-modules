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
- Faturas lidas por IA (Gemini, Google AI Studio, chave no hub de Credenciais), com revisão e
  aprovação antes de gravar.
- Faturamento ausente é avisado, não mostrado como zero.
- A loja é a **Empresa**: o módulo busca no cadastro o código TS2 dela, a mesma chave com que
  o DW guarda o histórico (conferido no dump do DW de 08/12/2026). A Análise de Água com a
  rede lista os códigos de loja do DW (handler `lojas-rede`).
- SDK `0.1.0-alpha.72` fixada.
