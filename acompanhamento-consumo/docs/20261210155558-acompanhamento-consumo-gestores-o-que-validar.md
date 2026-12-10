# Acompanhamento de Consumo — o que é e o que validar

10/12/2026 · cópia do documento compartilhado com os gestores
(https://claude.ai/artifact/GLnHBhhhUwGMqX15R7dZbK). As respostas dos gestores ficam no documento
online; atualize esta cópia quando ele mudar.

O módulo acompanha o consumo de energia, água e gás de cada loja, compara com a meta e guarda as contas pagas. Para colocá-lo em uso, precisamos que os gestores validem as regras e respondam às dúvidas do fim deste documento.

## O que o módulo faz

A loja lança todo dia a leitura dos relógios, e o módulo transforma isso em consumo do dia, do mês e por R$ 1.000 vendidos. Ele fica no portal, organizado em abas na parte de baixo da tela.

| Aba | Para que serve | Quem usa |
| --- | --- | --- |
| Painel | Ver o consumo do mês de cada utilidade, a meta, o gráfico do ano e o resumo mês a mês | Loja, gestores, time central |
| Diário | Lançar a leitura de cada dia (ou importar uma planilha) e registrar troca de relógio | Loja |
| Valores de conta | Enviar e conferir as faturas pagas (consumo e valor) e comparar com o mesmo mês do ano anterior | Loja, time central |
| Auditoria | Ver quem alterou o quê, quando, com o antes e o depois | Time central |
| Análise de Água | Comparar a água entre lojas da rede (desligada por enquanto: o módulo começa só pelo gás) | Diretoria |

As utilidades acompanhadas são **energia, água, gás de cozinha e gás do ar-condicionado**. As configurações de cada loja (modo de lançamento, relógios e metas) ficam com o time central.

## Como funciona no dia a dia

1. **A loja lança a leitura do dia** no Diário. Há dois jeitos, definidos por loja e por utilidade:
   - **Leitura do relógio**: a loja digita o número do relógio, e o consumo do dia é a diferença para o dia anterior.
   - **Consumo do dia**: a loja digita direto quanto consumiu.
2. **O módulo calcula o consumo.** Loja com mais de um relógio (até 5 de água e 2 de gás de cozinha) ou com medidores internos de energia tem o total como a **soma** deles.
3. **O mês vai se formando** com a soma dos dias lançados. O mês em andamento vale pelos dias que já têm leitura.
4. **O Painel compara** o consumo com a meta da loja, com a média do período e com o mesmo mês do ano anterior.
5. **As faturas pagas entram** pela aba Valores de conta. A pessoa envia o PDF ou a foto, o módulo lê e preenche, e a pessoa confere e aprova.
6. **Tudo fica registrado** na Auditoria: quem lançou, alterou ou excluiu, com o antes e o depois.

Se falta a leitura do dia anterior, o módulo avisa e o consumo daquele dia fica vazio. Leitura menor que a anterior (consumo negativo) é aceita, com aviso na tela; em geral é erro de digitação, e a correção fica com quem lança.

## Como os números são calculados

Os exemplos usam números inventados, para mostrar só a conta.

| Número | Como é calculado | Exemplo |
| --- | --- | --- |
| Consumo do dia | Leitura do dia − leitura do dia anterior | 10.520 − 10.480 = 40 m³ |
| Consumo do mês | Soma dos consumos dos dias lançados | 30 dias de 40 m³ = 1.200 m³ |
| Média por dia | Consumo do mês ÷ dias com consumo lançado | 1.200 ÷ 30 = 40 m³/dia |
| Consumo por R$ 1.000 vendidos | Consumo do mês ÷ faturamento do mês × 1.000 | 1.200 ÷ 800.000 × 1.000 = 1,5 m³ |
| Média do período | Média simples dos meses pesquisados (mês sem lançamento fica fora) | — |
| Último trimestre | Média dos 3 últimos meses do período | — |
| Evolução | (último trimestre − média do período) ÷ média | negativa = a loja passou a gastar menos |

No topo da tela, duas chaves mudam o que se vê, sem pesquisar de novo:

- **Consumo ou Faturamento**: mostra o consumo (kWh, m³) ou o consumo por R$ 1.000 vendidos.
- **Mensal ou Diário**: mostra o total do mês ou a média por dia. Em Diário, o resumo mês a mês abre cada mês para mostrar os dias.

Mês sem lançamento aparece como **—** (sem dado), nunca como zero. Quando o faturamento de um mês não veio, a tela avisa e o consumo por R$ 1.000 desse mês fica vazio.

## Meta e cores

Cada loja tem uma **meta por dia** fixa para cada utilidade, e o módulo compara a média por dia de cada mês com ela. A meta não muda sozinha com o tempo: quem a define e revisa é uma das dúvidas do fim do documento.

Nas configurações da loja ficam dois números por utilidade:

- **Meta por dia**: quanto a loja deveria consumir por dia. Ex.: 25 m³/dia de água.
- **Tolerância de cor**: quanto a loja pode se afastar da meta sem ganhar cor. Ex.: 5%.

Com esses dois, a diferença é (média por dia − meta) ÷ meta. Com meta de 25 m³/dia e tolerância de 5%:

| Média por dia | Diferença para a meta | Cor na tela |
| --- | --- | --- |
| 23,50 m³ | 6% abaixo | verde |
| 23,75 m³ | 5% abaixo | sem cor |
| 25,00 m³ | na meta | sem cor |
| 26,25 m³ | 5% acima | sem cor |
| 26,50 m³ | 6% acima | vermelho |

Quanto mais longe da faixa, mais forte a cor. O cartão de cada utilidade mostra o selo **Meta batida** quando a média por dia do mês fica igual ou abaixo da meta, e **Não batida** quando passa. A mesma meta vale nas duas visões (Consumo e Faturamento): nas duas, o que se compara é o consumo por dia. Loja com meta 0 fica sem cor e sem selo.

## Contas pagas (faturas)

**Até agora, só testamos faturas de gás.** Nenhuma fatura de energia ou de água passou pelo módulo, então o comportamento com elas ainda não foi verificado.

Como uma fatura entra:

1. A pessoa envia o PDF ou a foto da fatura na aba Valores de conta.
2. O módulo lê a fatura e preenche consumo, valor, mês de referência e período de leitura. PDF de concessionária conhecida é lido pelo modelo daquela concessionária; o resto (foto, PDF escaneado, concessionária sem modelo) vai para a leitura por inteligência artificial.
3. A pessoa confere o que foi lido, corrige se precisar e aprova. Nada é gravado sem essa aprovação.

Como as faturas do mesmo mês se juntam:

| Utilidade | Duas faturas no mesmo mês | Situação |
| --- | --- | --- |
| Gás de cozinha e gás do ar | As notas **somam** (a loja pode comprar gás mais de uma vez no mês) | Testado com faturas reais |
| Energia e água | A fatura nova **substitui** a anterior | Não testado com fatura real |

A mesma nota de gás enviada duas vezes é recusada. Depois que o mês tem duas notas somadas, o sistema guarda só o total, então uma nota não pode ser tirada sozinha: a correção é pelo botão Editar.

Os modelos de leitura que existem hoje são todos de concessionárias de gás. Para energia e água, as faturas vão para a leitura por inteligência artificial até termos exemplos para criar os modelos.

## O que precisamos validar antes de colocar em uso

- [ ] **Faturas de energia e de água**: conseguir faturas reais de algumas lojas e testar o envio, a leitura e a gravação. Até agora só o gás foi testado.
- [ ] **Meta de cada loja**: hoje todas estão com o valor padrão (energia 1.500 kWh/dia, água 25 m³/dia, gás de cozinha 115 m³/dia, gás do ar 50 m³/dia). Com meta folgada demais, a loja fica sempre verde; cada loja precisa da sua.
- [ ] **Medidores internos de energia**: conferir com o Controle de Qualidade as lojas com medidores ligados. O total de energia dessas lojas passa a ser a soma dos medidores, o que só está certo se eles cobrem a loja inteira.
- [ ] **Cadastro das lojas**: toda loja precisa ter o seu código no cadastro do portal; sem ele, ela não aparece na lista.
- [ ] **Leituras erradas no histórico**: há meses com consumo negativo e lançamento com data futura. O módulo mostra como está gravado; corrigir é com quem lança.
- [ ] **Faturamento**: definir de onde vem o faturamento oficial de cada mês. Hoje ele vem do que a tela atual grava; sem ela, os meses novos ficariam sem faturamento.
- [ ] **Leitura por inteligência artificial**: aprovar o uso do serviço pago. As faturas têm dados de cliente e fornecedor, por isso não usamos a versão gratuita.
- [ ] **Troca da tela atual**: combinar a data. Até lá, se as duas telas gravarem o mesmo dia, vale a última gravação.

## Dúvidas para os gestores

As quatro primeiras são sobre a meta e podem ser respondidas depois de um tempo de uso. A coluna Resposta é para preencher no documento online.

| # | Dúvida | Por que importa | Resposta |
| --- | --- | --- | --- |
| 1 | A meta continua comparando a loja **com ela mesma**, ou deve existir uma referência da rede (lojas parecidas, por m², por cliente)? | Hoje uma loja que sempre gastou muito fica verde se tiver uma meta alta. Uma referência da rede mostraria quem está fora do padrão. | |
| 2 | Precisa de uma meta de **consumo por R$ 1.000 vendidos**, além da meta de consumo? | Num mês de muita venda, a loja gasta mais e fica vermelha, mesmo gastando menos por venda. Essa meta exigiria mudança no banco de dados, hoje fora de questão. | |
| 3 | A meta deve mudar com a **estação do ano**? | No verão o ar-condicionado e a energia sobem; uma meta só para o ano todo deixa o verão vermelho e o inverno verde. | |
| 4 | **Quem define e revisa** a meta de cada loja, e de quanto em quanto tempo? | Hoje todas as lojas estão com o valor padrão. | |
| 5 | Quem é o **responsável pelo módulo**: quem pediu, quem usa e quem valida as regras? | Para ter a quem levar as próximas dúvidas e quem aprove a entrega. | |
| 6 | **Quem recebe cada acesso** (consultar, lançar, aprovar faturas, configurar a loja)? | Para liberar as permissões certas a cada pessoa no portal. | |
| 7 | Qual o **prazo** para o módulo entrar em uso e a tela atual sair? | Enquanto as duas existirem, uma pode gravar por cima da outra. | |
| 8 | Quando ligar a **Análise de Água** e quem deve ver todas as lojas da rede? | A aba está pronta, mas desligada porque o módulo começa só pelo gás. | |
| 9 | Está certo o módulo começar fazendo **o mesmo que a tela atual**, com o histórico que já existe, e as melhorias deste documento? | Algumas escolhas de início foram feitas por suposição e precisam de um ok. | |
