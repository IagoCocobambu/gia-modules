-- Plano consolidado — versão Postgres (ELEMENT_AT do Trino/Presto → (array_agg(...))[1])
SELECT
  nivel_2 AS "Conta",
  MIN(NULLIF(preco, 0)) AS "Melhor Preço",
  (ARRAY_AGG(loja ORDER BY preco ASC, loja)
     FILTER (WHERE preco IS NOT NULL AND preco <> 0 AND loja IS NOT NULL))[1] AS "Loja Melhor Preço",
  MAX(NULLIF(preco, 0)) AS "Pior Preço",
  (ARRAY_AGG(loja ORDER BY preco DESC, loja)
     FILTER (WHERE preco IS NOT NULL AND preco <> 0 AND loja IS NOT NULL))[1] AS "Loja Pior Preço",
  AVG(NULLIF(preco, 0)) AS "Preço Médio",
  SUM(quantidade) AS "Quantidade",
  AVG(preco) * SUM(quantidade) AS "Total Gasto"
FROM planos_superset.fato_plano_precos_mat
WHERE ano IN (2026)
  AND loja NOT IN ('999.VST TECH HOMOLOG')
  AND nivel_2 NOT IN ('9999 TOTAL', '99999 TOTAL')
GROUP BY nivel_2
ORDER BY "Melhor Preço" DESC
LIMIT 10000;
