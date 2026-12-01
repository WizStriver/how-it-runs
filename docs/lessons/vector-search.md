# How does a vector database find similar items?

**English** · [简体中文](vector-search.zh-CN.md) · [Project overview](../../README.md)

A text query and 12 coffee records share a two-dimensional flavor space. Follow one query from words to coordinates and on to a ranked result. The page opens paused at `/#vector-search` on the local dev server.

## Follow a query

| Chapter in the app | What to watch |
| --- | --- |
| 文本向量化 · Text encoding | The default query contains citrus (柑橘), berries (莓果) and floral notes (花香). Their vectors are `[9, 2]`, `[10, 3]` and `[7, 1]`. Averaging each coordinate gives approximately `[8.67, 2]`. The encoder applies the same rule to each document's flavor description. |
| 度量相似性 · Distance | See how the horizontal and vertical differences produce a Euclidean distance. The axes use the same scale, so the drawn segment reflects the calculation. |
| 精确检索 · Exact search | Step through all 12 records. The nearest three are 柑橘手冲, 莓果日晒 and 果蜜特调, in that order. A smaller distance ranks higher, with the document ID breaking ties. |
| 图索引检索 · Graph search | The search starts at a fixed entry point. It expands nearby candidates along prebuilt edges. Each newly scored document consumes one unit of budget. At **停止探索** (Stop), the queue can still contain unexplored candidates. |
| 结果对照 · Compare results | At the default budget of 8, the graph misses 莓果日晒. Select **调整搜索预算** (Adjust budget) and raise it to 9. The search follows 柑橘手冲 → 莓果日晒, and recall@3 rises from 2/3 to 3/3. |

Use **播放 / 暂停** to play or pause, and **上一步 / 下一步** to inspect individual frames. Under **实验参数** (Parameters), try a new query such as `苹果和茶感` (apple and tea notes). The encoder counts repeated terms, skips unrecognized words, and asks you to revise a query with no recognized terms. Expand the document table to inspect the flavor descriptions and stored vectors.

## What the model captures

The hand-authored vocabulary makes the arithmetic reproducible. In a trained sentence encoder, the representation can depend on context, and individual dimensions rarely have names like “fruitiness.” This lesson uses a fixed, single-layer graph to isolate the choice between exploring another neighbor and stopping. HNSW also includes graph construction and multiple levels. The experiment measures the number of distance calculations. Measuring database latency would require a separate benchmark.

For the implementation, see the [calculation and trace](../../src/lessons/vector/lessonData.ts) and [correctness tests](../../src/lessons/vector/trace.test.ts). See also the [Sentence Transformers similarity guide](https://www.sbert.net/docs/sentence_transformer/usage/semantic_textual_similarity.html) · [Original HNSW paper](https://arxiv.org/abs/1603.09320).
