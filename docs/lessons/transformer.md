# Transformer, step by step

**English** · [简体中文](transformer.zh-CN.md) · [Project overview](../../README.md)

How does a model read *the cat sat* and choose what comes next? If word vectors, gradients or sequence models are new to you, begin with the four sentences in [Before the Transformer](before-transformer.md). Each lesson has a live diagram, reversible steps, an experiment and a question you can answer by changing the input. The six English vocabulary entries are the same in both language versions so the numbers remain comparable.

Start the site with the [local setup instructions](../../README.md#run-locally). Open the lesson catalog, expand **Transformer, step by step**, and choose the first lesson. You can also append any of the routes below to the local address.

| Part | Experiment | Route |
| --- | --- | --- |
| 1 · Tokens | Move *cat* to the start of the sentence. Its vocabulary ID stays the same. | `/#transformer-tokens` |
| 2 · Embeddings and order | Switch off the position signal and compare the same token at different positions. | `/#transformer-embeddings` |
| 3 · Queries, keys and values | Pick two positions and calculate their scaled dot product. Compare both attention heads. | `/#transformer-queries` |
| 4 · Causal attention | Read the map before and after masking. Follow each value’s share into one output coordinate. | `/#transformer-attention` |
| 5 · Inside a block | Join both heads. Follow the residual path, normalization and per-token feed-forward update. | `/#transformer-block` |
| 6 · Generation | Compare greedy decoding and sampling at the same temperature. Inspect the new distribution after appending the selected token. | `/#transformer-generation` |
| 7 · Learning from error | Reveal a target, change the learning rate and compare its probability and loss after one update. | `/#transformer-learning` |
| 8 · Three architectures | Compare the paths available to an encoder, a causal decoder and a translation decoder with source memory. | `/#transformer-architectures` |

## A prediction to test

In part 4, inspect the middle token of *the cat sat*. Before masking, it has a score for *sat*. After masking, the weight on *sat* is exactly zero. Switch to the first token: it gives itself 100% of the weight even if you switch heads. At the last position all three keys are available. Check that the weights in that row sum to one, allowing for display rounding.

## What runs in the browser

The shared decoder computes with six vocabulary entries, four coordinates, two attention heads and one post-norm block. It uses fixed teaching weights and a whitespace tokenizer for the supplied examples. Real systems learn embeddings and projections from data and often split text into subwords. Part 7 freezes the rest of the model to isolate a single update to the output biases. Part 8 illustrates visibility between source and target positions. Its lines represent permitted connections, not learned alignment weights.

The [numerical model](../../src/lessons/transformer/model.ts) and [model tests](../../src/lessons/transformer/model.test.ts) let you inspect the calculations. For the original encoder–decoder and its attention equations, read [Attention Is All You Need](https://arxiv.org/html/1706.03762). For the next-token objective, see the [Hugging Face causal language modeling guide](https://huggingface.co/docs/transformers/en/tasks/language_modeling).
