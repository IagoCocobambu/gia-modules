# Leitura de faturas: modelos primeiro, IA depois

Documento para quem desenvolve o módulo. Explica como o assistente de faturas lê cada arquivo e
**como adicionar o modelo de uma concessionária nova**.

## Como funciona

```text
arquivo enviado
 ├─ PDF ──► texto do PDF (no navegador, unpdf) ──► modelo da concessionária ──► conferências ──► campos ✓
 │            │ sem texto / escaneado               │ nenhum reconhece          │ algo não bate
 │            ▼                                     ▼                           ▼
 └─ foto ─────────────────────────────────────────► IA (handler ler-fatura, Gemini) ──► campos ✓
```

1. **Texto do PDF** (`src/leitura-pdf/index.ts`, `textoDoPdf`). O `unpdf` (pdf.js sem worker)
   entra por `import()` dinâmico, fora do bundle inicial. Os pedaços de texto viram **linhas**
   pela altura na página; na mesma linha, colunas afastadas ficam separadas por `|`.
2. **Filtros antes dos modelos** (`lerComOsModelos`):
   - menos de 200 caracteres de texto → **IA** (`sem-texto`: o PDF é uma imagem);
   - gerado por app de digitalização (Adobe Scan, CamScanner, Lens…) → **IA** (`digitalizado`:
     o texto vem de OCR, com números trocados).
3. **Modelo**: o primeiro de `MODELOS` (`src/leitura-pdf/modelos/index.ts`) cujo `reconhece`
   devolve `true` lê os campos. Nenhum reconhece → **IA** (`sem-modelo`).
4. **Conferências**: faltou campo (fora os de `podeFaltar`) → **IA** (`modelo-incompleto`);
   formato errado, período de leitura fora de 7 a 70 dias, consumo ou valor ≤ 0, ou uma conta
   da própria fatura que não bate (`conferir` do modelo) → **IA** (`modelo-nao-confere`).
5. **IA**: a chamada ao `ler-fatura` leva o `motivo`, que vai **só para o log** do servidor
   (`[acompanhamento-consumo/ler-fatura] leitura por IA: motivo sem-modelo, application/pdf.`).
   É por ele que se vê qual concessionária mais precisa de modelo.

Na tela, acima dos campos, aparece quem leu ("lidos do PDF pelo modelo Comgás" ou "lidos pela
IA"). **Ler com a IA** (ou **Ler de novo**) manda a fatura direto para a IA. A pessoa sempre
confere antes de gravar; a auditoria do envio conta quantas faturas cada um leu.

### Modelos de hoje

| Modelo      | Arquivo       | O que lê                                                      | Confere                                                                                               |
| ----------- | ------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Comgás      | `comgas.ts`   | conta de gás (SP)                                             | consumo × tarifa = fornecimento; total = valor a pagar                                                |
| Bahiagás    | `bahiagas.ts` | nota fiscal fatura de gás (BA)                                | leitura atual − anterior = medido; faturado = quantidade; quantidade × tarifa = total = valor a pagar |
| Ultragaz    | `ultragaz.ts` | demonstrativo de GLP a granel com medidor (m³)                | leitura final − inicial = m³; total do faturamento = valor a pagar                                    |
| NF-e de GLP | `nfe-glp.ts`  | DANFE de GLP (Nacional Gás, Supergasbras…), consumo em **kg** | quantidade × preço = total do produto = total da nota                                                 |

Das faturas de exemplo de 09/12/2026, **ficaram com a IA**: a CEG (RJ) — o PDF dela sai com o
texto fora de ordem e as colunas misturadas —, uma Necta escaneada e um PDF que é só imagem.

## Como adicionar um modelo

Exemplo: chegou uma fatura de energia da "Distribuidora X" que hoje vai para a IA (no log:
`motivo sem-modelo`).

1. **Pegue faturas de exemplo**, de preferência de **dois meses** diferentes (para não amarrar
   o modelo a um valor de um mês só), e salve em `docs/faturas-modelo/`. A pasta está no
   `.gitignore`: é dado de loja e **nunca** vai para o git.
2. **Veja o texto como o modelo vê**:

   ```bash
   npm run modelos -- --texto "Fatura Distribuidora X - jul.pdf"
   ```

   Cada linha sai numerada, com as colunas separadas por `|`. Ache os rótulos fixos ao lado
   de cada campo ("Vencimento", "Leitura anterior", "Total a pagar"…) e uma frase que só essa
   concessionária tem (nome, CNPJ, título do documento) para o `reconhece`.

   Para ver o PDF de outros jeitos, o `dev/ver-texto-pdf.ts` recebe o caminho de qualquer PDF:

   ```bash
   npm run pdf -- "caminho/fatura.pdf"              # linhas, como os modelos leem
   npm run pdf -- "caminho/fatura.pdf" --bruto      # texto corrido, na ordem do arquivo
   npm run pdf -- "caminho/fatura.pdf" --posicoes   # cada pedaço com x, y e largura
   npm run pdf -- "caminho/fatura.pdf" --pagina 2   # só uma página
   ```

3. **Crie o arquivo** `src/leitura-pdf/modelos/distribuidora-x.ts`, copiando um modelo parecido
   (`comgas.ts` é o mais simples). Use as funções de `../texto`:
   - `grupo(t, /Vencimento \| (\d{2}\/\d{2}\/\d{4})/)` — o primeiro grupo da expressão no texto;
   - `acharLinha(t, /^Leitura anterior/)` + `colunas(t.linhas[i + 1])` — o valor na linha de baixo
     de um cabeçalho;
   - `dataBR`, `mesBR`, `numeroBR` — `22/07/2026` → `2026-07-22`, `jul/2026` → `2026-07`,
     `1.234,56` → `1234.56`;
   - `quase(a, b)` para contas com arredondamento e `mesmaLeitura(a, b)` para diferença de
     leituras (tem de bater).

   O modelo tem:
   - `id` (curto, sem espaço) e `nome` (aparece na tela);
   - `reconhece`: **estrito** — dois modelos não podem reconhecer o mesmo PDF;
   - `ler`: devolve os campos (o que não achar, `null`). `mesPagamento` é o mês do
     **vencimento**; `mesReferencia` é o impresso na fatura (sem ele, o mês do fim da leitura);
   - `conferir`: **pelo menos uma conta** que a própria fatura permite (consumo × tarifa =
     valor, leitura atual − anterior = consumo, soma dos itens = total). É o que impede um
     número lido da coluna errada de passar;
   - `podeFaltar`: só se o documento às vezes não traz um campo (ex.: NF-e sem período).

4. **Registre** o modelo em `src/leitura-pdf/modelos/index.ts` (`MODELOS`).
5. **Diga o que esperar** em `docs/faturas-modelo/esperado.json` (fora do git), pelo nome do
   arquivo:

   ```json
   "Fatura Distribuidora X - jul.pdf": {
     "modelo": "distribuidora-x",
     "leitura": { "utilidade": "energia", "mercadoLivre": false, "mesPagamento": "2026-07",
                  "mesReferencia": "2026-06", "inicio": "2026-05-28", "fim": "2026-06-27",
                  "consumo": 15452.6, "valor": 13980.12 }
   }
   ```

   Para uma fatura que deve ir para a IA: `{ "modelo": null }`.

6. **Rode o teste**, que lê todas as faturas da pasta e compara:

   ```bash
   npm run modelos
   ```

   Tudo tem de sair com ✓ — inclusive as faturas dos **outros** modelos (o `reconhece` novo não
   pode pegar PDF que não é dele). Uma boa prova: troque à mão um número no texto e veja a
   fatura ir para a IA.

7. **Confira na tela** (`gia dev`, Empresa 999): Enviar faturas → o passo mostra "lidos do PDF
   pelo modelo Distribuidora X" e os campos certos.
8. **Entregue**: o modelo vai numa **versão nova** do módulo (linha no `CHANGELOG.md`, tabela
   "Modelos de hoje" acima, `gia pack`). Até lá, as faturas dessa concessionária continuam
   sendo lidas pela IA.

### Testar a IA com qualquer fatura

Para ver a IA trabalhando com faturas que um modelo leria (apresentação, teste do
comportamento da tela), ligue no `.env`:

```bash
ACOMPANHAMENTO_CONSUMO_TESTE_IA=1
```

Aceita `1`, `true`, `sim` ou `verdadeiro`; `0`, `false` ou vazio desliga. Reinicie o `gia dev` e
recarregue a página. Ligada, o assistente pula os modelos, toda fatura vai para a IA (motivo
`teste-ia` no log) e aparece a faixa **Modo de teste da IA** no topo. Em produção, não defina.

### Quando o layout de uma concessionária muda

O `reconhece` ou as conferências deixam de passar e as faturas vão para a IA sozinhas: nada
quebra na tela. No log aparece `modelo-incompleto` ou `modelo-nao-confere` para aquele modelo.
Corrija com a fatura nova seguindo os passos 2 a 8 e mantenha a antiga no teste, se as duas
versões ainda circulam.

### Por que no navegador

O handler do portal só importa de `@gia-cb/sdk/server` (sem pacotes npm), então o pdf.js não
roda lá. No navegador, a leitura é instantânea, não gasta IA e o arquivo nem sai da máquina
quando o modelo lê. O resultado só **pré-preenche** o assistente: nada é gravado sem a pessoa
conferir e enviar.

### Fotos e OCR

Foto vai direto para a IA. Um OCR antes (ex.: Tesseract) foi avaliado e ficou de fora: na fatura
escaneada de exemplo, o texto do OCR trouxe "202I" por "2021" e "0712026" por "07/2026", e um
dígito trocado no consumo passa nas conferências; além disso, ele pesa alguns MB e leva vários
segundos por página no celular. Reavaliar se o log mostrar muitas fotos e erros da IA nelas.

### Por que modelos em código (decisão de 09/12/2026)

Foram avaliadas outras formas de criar modelos: regras âncora → valor guardadas no banco e
editadas numa tela, caixas desenhadas sobre o PDF, pares rótulo: valor com dicionário de
sinônimos, a IA escrevendo o modelo para uma pessoa aprovar e o XML da nota eletrônica. Todas
tiram o desenvolvedor do caminho, mas cada uma pede uma tela de administração, um motor de
regras ou uma integração nova, e ainda falham nos layouts tortos. Ficou o **modelo em código**,
feito por quem desenvolve: é a entrega mais rápida, e modelo novo vai numa versão nova do
módulo (até lá, a IA lê). Rever se o número de concessionárias sem modelo crescer muito.
