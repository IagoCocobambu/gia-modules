# Gasto a mais sobre faturamento — o que estava errado e como ficou

> Aba **Plano Individual** do Dashboard de Preços. Explicação para quem usa o número, sem
> termos técnicos. Conferido no DW em 30/11/2026, com 2026 de janeiro a outubro.

## O que o número quer dizer

Quanto a rede **pagou a mais** por comprar acima do **menor preço da rede** naquele mês, em
porcentagem do **faturamento**.

Exemplo: se uma loja pagou R$ 60,00 o kg do camarão e a loja que comprou mais barato na rede
pagou R$ 40,00, cada kg custou R$ 20,00 a mais. Somando todos os itens e todas as lojas do
mês, e dividindo pelo faturamento das lojas, sai o “gasto a mais sobre faturamento”.

## O sintoma

No Superset, o número era **−0,18%** praticamente todo mês (de −0,16% a −0,24%).

- **Negativo**, quando “gasto a mais” não pode ser menor que zero;
- **Quase igual em todos os meses**, mesmo com o gasto variando bastante de um mês para
  outro.

## Por que dava esse número

Eram quatro problemas na conta:

1. **O menor preço era quase sempre zero.** Toda loja aparece na lista de cada item, mesmo
   quando não comprou; a loja que não comprou fica com preço R$ 0,00. A conta pegava esse
   zero como “o menor preço da rede”. Com o menor preço em zero, “o que pagou a mais” virava
   **tudo o que a loja pagou**.
2. **A conta estava ao contrário.** Fazia _menor preço − preço pago_, que dá sempre um número
   negativo. Por isso o sinal de menos.
3. **O faturamento era somado 101 vezes.** O faturamento da loja se repete em cada linha de
   item (são 101 linhas por loja). Somando tudo, cada loja entrava 101 vezes. Em janeiro, o
   faturamento da conta era R$ 15,1 bilhões, quando o das lojas foi R$ 158,5 milhões.
4. **Juntava produtos diferentes do CB e da Vasto** que têm o mesmo número no plano (o
   bacalhau do CB com o bijupirá da Vasto, por exemplo).

Juntando tudo, janeiro dava: −R$ 26,7 milhões (todo o gasto, com sinal trocado) ÷ R$ 15,1
bilhões (o faturamento 101 vezes) = **−0,18%**. Ou seja, o número não media o que pagamos a
mais: era o gasto total dividido por um faturamento 101 vezes maior.

## Como ficou

Para cada item, em cada mês:

1. O **menor preço da rede** é o menor preço **pago** pelo mesmo produto (só as lojas que
   compraram; o item do CB e o da Vasto são produtos diferentes).
2. Para cada loja, **o que pagou a mais** = (preço pago − menor preço) × quantidade. A loja do
   menor preço fica com zero.
3. Soma-se o que pagou a mais de todos os itens e lojas do mês.
4. Divide-se pelo **faturamento das lojas, contado uma vez por loja**.

| Mês         |    Pago a mais | Faturamento das lojas | Gasto a mais sobre faturamento | No Superset |
| ----------- | -------------: | --------------------: | -----------------------------: | ----------: |
| 01/2026     |      R$ 8,5 mi |           R$ 158,5 mi |                          5,37% |      −0,18% |
| 02/2026     |     R$ 11,7 mi |           R$ 138,4 mi |                          8,42% |      −0,24% |
| 03/2026     |     R$ 10,7 mi |           R$ 158,1 mi |                          6,80% |      −0,18% |
| 04/2026     |      R$ 9,5 mi |           R$ 149,7 mi |                          6,33% |      −0,18% |
| 05/2026     |      R$ 8,5 mi |           R$ 171,3 mi |                          4,94% |      −0,17% |
| 06/2026     |      R$ 9,1 mi |           R$ 149,8 mi |                          6,08% |      −0,19% |
| 07/2026     |      R$ 8,4 mi |           R$ 152,7 mi |                          5,53% |      −0,19% |
| 08/2026     |     R$ 10,5 mi |           R$ 165,6 mi |                          6,37% |      −0,18% |
| 09/2026     |     R$ 11,2 mi |           R$ 153,3 mi |                          7,31% |      −0,18% |
| 10/2026     |      R$ 8,9 mi |           R$ 159,8 mi |                          5,55% |      −0,16% |
| **Período** | **R$ 97,0 mi** |        **R$ 1,56 bi** |                      **6,23%** |      −0,18% |

No **período**, a porcentagem é o total pago a mais dividido pelo faturamento total (e não a
média das porcentagens dos meses), para que um mês pequeno não pese igual a um mês grande.

## Cuidados

- **Preço fora da curva entra como vem.** Um lançamento de R$ 1.340,00 o kg de camarão (quando
  o normal é ~R$ 60,00) conta como pago a mais. Esses casos aparecem na aba Plano
  Consolidado, na coluna **Pior preço**, com a loja e o mês.
- **Comparar com o menor preço da rede** supõe que todas as lojas poderiam comprar por ele;
  frete e fornecedor de cada região podem explicar parte da diferença.
