# How does a vector database find similar items?

**English** · [简体中文](vector-search.zh-CN.md) · [Project overview](../../README.md)

A text query and 12 coffee records share a two-dimensional flavor space. Follow one query from words to coordinates and on to a ranked result. The page opens paused at `/#vector-search` on the local dev server. If the interface is in Chinese, select **English** in the header.

## Where the stored vectors come from

Follow a single text encoder from supervision to retrieval. It starts with three hand-set word rows, trains on one query/positive/negative triple, then freezes the new table. The held-out two-word document *cocoa berry* receives the average of its two rows. Try all three settings: original encoder, new query encoder with the old document index, and new encoder on both sides. Under the last setting the dot-product scores are 0.625 for *cocoa*, 0.375 for *cocoa berry* and 0.125 for *berry*. Compare that with the hand-authored flavor table and Euclidean distance in the main coffee lesson. [Start with the original coffee question](https://wizstriver.github.io/how-it-runs/#vector-search?study=encoder-to-index)

Production systems have several ways to learn and combine token representations. Sentence-BERT describes sentence-vector pooling and pair/triplet training; Dense Passage Retrieval trains separate question and passage encoders to score in a compatible space. An index then searches vectors using its configured metric. [Sentence-BERT](https://aclanthology.org/D19-1410/) · [Dense Passage Retrieval](https://aclanthology.org/2020.emnlp-main.550/) · [Faiss documentation](https://faiss.ai/)

## Follow a query

| Chapter in the app | What to watch |
| --- | --- |
| Text encoding | The default query matches citrus, berry and floral. Their vectors are `[9, 2]`, `[10, 3]` and `[7, 1]`. Averaging each coordinate gives approximately `[8.67, 2]`. Each coffee record was encoded from its flavor description using the same rule. |
| Measuring distance | Watch the horizontal and vertical differences form the two sides of a right triangle. The length of its diagonal is the Euclidean distance from the query to the record. Both axes use the same scale. |
| Exact search | Step through all 12 records. The nearest three are Citrus Drip, Berry Natural and Berry Honey, in that order. A smaller distance ranks higher, with the document ID breaking ties. |
| Graph search | Follow the search from its entry point along prebuilt edges. Each newly scored record consumes one unit of budget. Pause at **Stop searching** to see which candidates are still in the queue. |
| Compare results | At the default budget of 8, the graph misses Berry Natural. Select **Adjust search budget** and raise the budget to 9. The search follows Citrus Drip → Berry Natural, and recall@3 rises from 2/3 to 3/3. |

Use **Play** or **Pause** to control the animation, and **Previous step** or **Next step** to inspect individual frames. Under **Parameters**, try the query `apple and tea`. The encoder counts repeated terms, skips unrecognized words, and asks you to revise a query with no recognized terms. Expand the document table to inspect the flavor descriptions and stored vectors.

## What the model captures

The hand-authored vocabulary makes the arithmetic reproducible. In a trained sentence encoder, the representation can depend on context, and individual dimensions rarely have names like “fruitiness.” This lesson uses a fixed, single-layer graph to isolate the choice between exploring another neighbor and stopping. HNSW also includes graph construction and multiple levels. The experiment measures the number of distance calculations. Measuring database latency would require a separate benchmark.

For the implementation, see the [calculation and trace](../../src/lessons/vector/lessonData.ts) and [correctness tests](../../src/lessons/vector/trace.test.ts). See also the [Sentence Transformers similarity guide](https://www.sbert.net/docs/sentence_transformer/usage/semantic_textual_similarity.html) · [Original HNSW paper](https://arxiv.org/abs/1603.09320).
