# Acompanhamento de Consumo — o que é e como funciona

> Portal GIA · menu **Controle de Qualidade › Acompanhamento de Consumo** · versão 0.1.0

## Em uma frase

Cada loja anota todo dia o número dos relógios de **energia, água, gás de cozinha e gás do
ar-condicionado**. O módulo transforma essas leituras em **consumo**, compara o consumo com o
que a loja **vendeu** e mostra se ela está **dentro da meta**. Também guarda as **contas pagas**
de cada mês.

## Para que serve

- Saber **quanto cada loja gasta** de energia, água e gás, por dia e por mês.
- Comparar lojas e meses de forma justa: em vez do consumo puro, olhamos o **consumo para cada
  R$ 1.000 vendidos**. Uma loja que vendeu mais pode gastar mais sem estar desperdiçando.
- Avisar quando o consumo sai do normal (leitura estranha, mês acima da referência, meta não
  batida).
- Conferir as **faturas** da concessionária contra o mesmo mês do ano anterior.

## O caminho de uma leitura

Um exemplo com a água, do relógio até a meta:

| Etapa                      | O que acontece                            | Exemplo                                                    |
| -------------------------- | ----------------------------------------- | ---------------------------------------------------------- |
| 1. A loja anota a leitura  | O número que aparece no relógio, todo dia | 7.844,90 m³ em 2 de novembro                               |
| 2. Vira consumo do dia     | Leitura de hoje − leitura de ontem        | 7.844,90 − 7.819,60 = **25,30 m³**                         |
| 3. Soma no mês             | Todos os consumos do mês                  | novembro = **669,99 m³**                                   |
| 4. Divide pelo faturamento | Consumo ÷ faturamento × 1.000             | 669,99 ÷ 612.000 × 1.000 = **1,0948 m³ por R$ 1.000**      |
| 5. Compara com a meta      | Meta = 95% da média dos 3 últimos meses   | meta 1,0695 · a loja ficou em 1,0948 → **meta não batida** |

O consumo do dia só existe quando **o dia anterior também foi lançado**. Por isso é importante
lançar **todos os dias**.

## Como usar, em 3 passos

1. Escolha a **loja**. Só aparecem as lojas do seu acesso.
2. Escolha o **período**: mês inicial e final, até 12 meses, sem passar do mês atual.
3. Clique em **Pesquisar**.

A loja e o período valem para todas as abas. As abas ficam **embaixo da tela**:

| Aba                  | Para que serve                                                                                                | Quem mais usa                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| **Painel**           | Visão do período: consumo por R$ 1.000, meta, gráfico e mapa de calor mês a mês                               | Gestores, Controle de Qualidade |
| **Diário**           | Lançar e corrigir a leitura de cada dia, importar planilha, registrar troca de medidor, baixar planilha e PDF | Equipe da loja                  |
| **Valores de conta** | Cadastrar as contas pagas (com leitura das faturas por IA) e ver os desvios contra o ano anterior             | Quem cuida das contas           |
| **Análise de Água**  | Comparar várias lojas lado a lado, contra o ano anterior                                                      | Gestores, Controle de Qualidade |
| **Auditoria**        | Ver quem alterou o quê, quando, com o antes e o depois                                                        | Gestores, Controle de Qualidade |

## Painel

### Os cartões (um por utilidade)

| Número               | O que é                                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Razão do mês**     | Consumo do último mês ÷ faturamento × 1.000                                                                         |
| **Média**            | Média das razões dos meses do período                                                                               |
| **Último trimestre** | Média das razões dos 3 últimos meses                                                                                |
| **Evolução**         | Quanto o trimestre está acima ou abaixo da média. **Negativo é bom**: a loja está gastando menos                    |
| **Meta**             | Último trimestre × 95% (o % pode ser mudado nas configurações)                                                      |
| **Selo**             | **Meta batida** · **Não batida** · **Sem dado** (faltou consumo ou faturamento, ou a loja não usa aquela utilidade) |

### O gráfico

Mostra a razão de cada mês (linha cheia) contra o mesmo mês do ano anterior (linha
tracejada). Escolha a utilidade acima do gráfico.

### O mapa de calor

É uma tabela com um mês por linha. A cor compara a **média por dia** do mês com a
**referência diária** da loja:

- 🟥 **vermelho**: gastou **acima** da referência;
- 🟩 **verde**: gastou **abaixo** da referência;
- sem cor: dentro da margem (5%) ou sem referência configurada.

Quanto mais longe da referência, mais forte a cor. A seta e o % na célula dizem o mesmo em
texto.

> **Mês sem dado nunca vira zero.** Se a loja não lançou ou o faturamento não veio, aparece
> **—** e a conta não é feita.

## Diário

Uma linha por dia: a **leitura**, o **consumo em 24 h** e a **evolução** (quanto o consumo
mudou em relação ao dia anterior) de cada utilidade.

**Lançar o dia**

- **Novo lançamento**: data, hora, quem leu o relógio e as leituras.
- Um lançamento por loja e por dia. Lançar de novo o mesmo dia **substitui** (a tela pergunta
  antes).
- Dá para **editar** (lápis) e **excluir** (lixeira) qualquer dia. Tudo vai para a Auditoria.
- Datas futuras não são aceitas.

**Leitura ou consumo?** Cada loja escolhe, por utilidade:

- **Leitura** (o normal): você digita o número do relógio e o sistema calcula o consumo.
- **Consumo**: você digita o consumo do dia e o sistema monta a leitura.

**A tela avisa antes de salvar quando:**

- **falta o dia anterior**: o consumo deste dia ficará vazio, e você pode salvar e lançar o
  dia que falta depois;
- **a leitura parece estranha**: consumo negativo, ou mais de 5 vezes o normal dos últimos
  dias. Confira o relógio e, se estiver certo, confirme.

**Outras ações da aba**

- **Importar planilha** (.xlsx ou .csv), com prévia antes de gravar. O botão de modelo traz o
  mês pronto para preencher.
- **Trocas de medidor**: quando a concessionária troca o relógio, registre a leitura final do
  antigo e a inicial do novo.
- **Exportar** (planilha) e **PDF** do mês.

**Vários relógios ou medidores:** com relógios extras ligados (até 5 de água e 2 de gás de
cozinha) ou com os **medidores internos de energia** ligados (cozinha, bar, shopping…), o
total é a **soma** deles. No Novo lançamento, o campo do total (ex.: _Energia — soma dos
medidores_) fica à vista, vai somando enquanto você preenche cada medidor e não aceita
digitação. No modo leitura, preencha todos os relógios do dia (ou nenhum): com um vazio, a
soma cairia e o consumo sairia errado.

## Valores de conta

As contas são guardadas pelo **mês em que foram pagas**, com uma fatura por utilidade (energia
da concessionária, energia do mercado livre, água, gás).

### Enviar faturas com leitura por IA

1. Clique em **Enviar faturas** e escolha os arquivos (PDF ou foto). Pode mandar várias de
   uma vez.
2. A IA lê cada fatura e preenche: utilidade, mês de pagamento, mês de referência, período da
   leitura, consumo e valor.
3. Um passo por fatura: **a fatura fica ao lado dos campos**. Confira tudo. O que a IA não
   conseguiu ler fica em branco e destacado em amarelo.
4. **Confirmar e próxima**, até a última.
5. No passo **Revisar e enviar**, confira o resumo e clique em **Enviar**. **Nada é gravado
   antes disso.**

As bolinhas no rodapé mostram o andamento: ✓ verde = conferida · amarela = falta campo ·
vermelha = a IA não leu (preencha à mão ou clique em **Ler de novo**).

Cada fatura troca só a sua utilidade naquele mês. O resto da conta continua como estava.

### Desvios

Compara cada mês com o mesmo mês do ano anterior:

- **Diferença** = ano anterior − atual. Positiva = a loja **reduziu**.
- **Variação** = soma das diferenças ÷ consumo do ano anterior.
- **Tarifa média** = valor total ÷ consumo total.

## Análise de Água

Coloca várias lojas lado a lado, cada uma no período pesquisado contra o mesmo período do ano
anterior, em quatro números: **consumo lançado no diário**, **consumo da conta**, **valor da
conta** e **faturamento**.

Há dois jeitos de ver: **Variação** (quanto mudou sobre o ano anterior) ou **Redução** (quanto
a loja economizou). A cor diz se é bom: consumo e conta **caindo** é bom (verde); faturamento
**subindo** é bom.

A aba começa com a loja pesquisada, e você marca outras do seu acesso. Quem tem a permissão de
**ver a rede** pode comparar todas as lojas (só consulta).

## Auditoria

Tudo o que é gravado fica registrado: **quem**, **quando**, em que **tela**, que **ação**
(criou, alterou, excluiu, importou) e o **antes e depois** de cada campo. Clique numa linha
para ver os detalhes. Dá para filtrar e exportar.

## Configurações da loja (engrenagem)

Só para quem tem a permissão de configurar (time central):

| Configuração                                                   | Padrão                             |
| -------------------------------------------------------------- | ---------------------------------- |
| Modo de lançamento de cada utilidade                           | Leitura                            |
| Relógios extras de água / gás de cozinha                       | Desligados (até 5 / até 2)         |
| Medidores internos de energia                                  | Nenhum                             |
| Referência diária: energia · água · gás de cozinha · gás do ar | 1.500 kWh · 25 m³ · 115 m³ · 50 m³ |
| Margem do mapa de calor (abaixo dela, sem cor)                 | 5%                                 |
| Meta (sobre o último trimestre)                                | 95%                                |

Toda mudança de configuração também vai para a Auditoria.

## No celular

- Ao pesquisar, os filtros **recolhem** para sobrar tela. A seta no topo reabre.
- As tabelas viram **cartões**, um por linha.
- Lançar a leitura pelo celular, na frente do relógio, é o uso mais rápido.

## Quem pode fazer o quê

| Permissão                                            | O que libera                                                        |
| ---------------------------------------------------- | ------------------------------------------------------------------- |
| **Consultar** (`acompanhamento-consumo.ler`)         | Ver todas as abas das lojas do seu acesso, Exportar e PDF           |
| **Lançar** (`acompanhamento-consumo.lancar`)         | Lançar, editar e excluir dias, importar planilha, trocas de medidor |
| **Contas** (`acompanhamento-consumo.aprovar`)        | Enviar e conferir as faturas (IA) e editar as contas                |
| **Configurar** (`acompanhamento-consumo.configurar`) | Configurações da loja                                               |
| **Ver a rede** (`acompanhamento-consumo.ler-rede`)   | Análise de Água com todas as lojas da rede (só consulta)            |

Sem a permissão, o botão não aparece. Peça ao seu gestor a que faltar.

## Dúvidas rápidas

**Por que o consumo do dia ficou vazio?**
Falta o lançamento do dia anterior. Lance o dia que falta e o consumo aparece.

**Corrigi o último dia do mês. O mês seguinte muda?**
Sim, o dia 1 do mês seguinte é recalculado junto.

**Por que a razão do mês está vazia?**
Faltou o consumo ou o faturamento daquele mês. O sistema nunca calcula com zero.

**A IA leu a fatura errado.**
Corrija o campo antes de confirmar, ou clique em **Ler de novo**. Nada é gravado antes do
**Enviar**.

**A troca de medidor corrige o consumo?**
Não, ela fica só registrada. O consumo do dia da troca é a diferença das leituras.

**Apareceu "Este ambiente é de teste".**
No ambiente de testes só a loja de teste pode ser alterada. As outras podem ser consultadas.

Cada número da tela também está explicado na **FAQ** do módulo (botão de ajuda no portal).

## Palavras que aparecem na tela

| Palavra               | Significado                                                               |
| --------------------- | ------------------------------------------------------------------------- |
| **Utilidade**         | Energia, água, gás de cozinha ou gás do ar                                |
| **Leitura**           | O número acumulado que aparece no relógio                                 |
| **Consumo em 24 h**   | Leitura de hoje − leitura de ontem                                        |
| **Evolução**          | Quanto o consumo mudou em relação ao período anterior, em %               |
| **Razão**             | Consumo para cada R$ 1.000 vendidos                                       |
| **Referência**        | Consumo diário esperado da loja, usado na cor do mapa de calor            |
| **Meta**              | O limite da razão para a loja estar bem: 95% da média dos 3 últimos meses |
| **Mês de pagamento**  | Mês em que a conta foi paga (é como as contas são guardadas)              |
| **Mês de referência** | Mês do consumo cobrado na fatura                                          |
