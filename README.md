# How It Runs

**English** · [简体中文](README.zh-CN.md) · [Try the live experiments](https://wizstriver.github.io/how-it-runs/)

[![CI](https://github.com/WizStriver/how-it-runs/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/WizStriver/how-it-runs/actions/workflows/ci.yml) · [MIT License](LICENSE)

How It Runs teaches algorithms and computing systems through small experiments you can replay. Start with an everyday question, make a guess, then change one input and see what happens. Every guess comes with an explanation. You can also go straight to the experiment.

Try [finding coffee on a flavor map](https://wizstriver.github.io/how-it-runs/#vector-search), [predicting a word by counting votes](https://wizstriver.github.io/how-it-runs/#before-transformer-examples) or [recognizing a handwritten digit](https://wizstriver.github.io/how-it-runs/#nielsen-digits).

On your first visit, the site opens in English and light mode. Choose **简体中文** in the header to switch the interface and lesson to Chinese at the current step. Use the moon or sun in the header to switch themes. The browser remembers both choices for future visits.

![A vector search in progress. The graph shows the edge being explored, while the inspector lists candidate distances and the remaining queue.](docs/screenshots/en/vector-search.webp)

## Follow a question through the knowledge map

Where do the numbers in a vector database come from? Train a two-coordinate text encoder on the query *rich*, a positive example (*cocoa*) and a negative one (*berry*). Freeze its parameters, encode the documents, then try the query again. Keeping the old index still ranks *berry* first. Rebuilding with the updated encoder puts *cocoa* first. Each unfamiliar step opens a smaller experiment, then brings a numerical result back to the question that prompted it. [Try the full training-to-search experiment](https://wizstriver.github.io/how-it-runs/#concept/encoder-to-index) · [Compare three ways to choose the starting coordinates](https://wizstriver.github.io/how-it-runs/#concept/encoder-initialization) · [Explore the knowledge map](https://wizstriver.github.io/how-it-runs/#knowledge-map)

![English knowledge map showing how learning an encoder connects to encoding documents and searching an index.](docs/screenshots/en/knowledge-map.webp)

## Explore the collection

| Lesson | What you can investigate |
| --- | --- |
| [How does a vector database find similar items?](docs/lessons/vector-search.md) | Encode a query with a hand-calculable 2D vocabulary. Compare an exact scan of 12 records with a budget-limited search on a fixed, single-layer graph. |
| [Before the Transformer](docs/lessons/before-transformer.md) · 7 lessons | Begin with four sentences, train a tiny predictor, then trace how early recurrent translators read, remember and write. |
| [Transformer, step by step](docs/lessons/transformer.md) · 8 core lessons and 2 paper readings | Start with three words and follow a runnable decoder through generation and training. Then trace a translation in the original encoder–decoder from *Attention Is All You Need*. |
| [Neural Networks and Deep Learning](docs/lessons/nielsen.md) · 26 experiments across 6 chapters and an appendix | Read Michael Nielsen’s book with a trainable digit classifier, a backpropagation trace, a function builder and a convolutional learner. |

Try the vector lesson's default query. With a budget of eight distance calculations, the graph finds **two of the three** true nearest neighbors. Before raising the budget to nine, pause on the last search step: the highlighted edge shows exactly which record the next comparison will recover. Follow the [vector search walkthrough](docs/lessons/vector-search.md) to reproduce the result.

## Before the Transformer

First time studying deep learning? Start with four sentences. Three end in *naps* after *the cat*. How should your guess change if you see two more that end in *runs*? Build from this question to word vectors, a trainable predictor and the reasons an early translator might look back at its source. [Seven experiments and paper-reading checks](docs/lessons/before-transformer.md)

![English prerequisite experiment. Four matching sentences follow the cat prompt. Controls let the reader change the noun or add examples ending in runs.](docs/screenshots/en/before-transformer.webp)

### From Nielsen to the original papers

Follow one translation from a fixed-size encoder state to a fresh context at each target word, then compare the encoder and decoder of the original Transformer. Try changing a reference word, a scoring rule or a future token. Each question opens a calculation and brings its result back to the sentence you chose. [Open the three-paper route](https://wizstriver.github.io/how-it-runs/#transformer-reading-path)

![English paper reading path showing the two source annotations and the reference target available at one Bahdanau decoding step.](docs/screenshots/en/transformer-reading-path.webp)

## Transformer, step by step

When you are ready to follow the model itself, open **Transformer, step by step** in the lesson catalog and start with *How does a sentence enter a model?* Each lesson lets you change one part of the calculation. In the attention lesson, select the first token and predict how many other positions can give it information. Step forward to check your answer. [Course guide and chapter routes](docs/lessons/transformer.md)

![English causal attention lesson. The selected token mixes the visible values in proportion to their displayed weights.](docs/screenshots/en/transformer-attention.webp)

### Read *Attention Is All You Need*

The French translation already begins with *encre* (ink). If the English source changes from *red ink* to *blue ink*, how does the decoder choose a different adjective? At **Read source**, watch its query read both encoder rows. Follow the question about mixing those rows down to softmax, then bring the weights back and use them to explain the original prediction. [Open the paper companion](https://wizstriver.github.io/how-it-runs/#transformer-paper) · [Guide to the six stops](docs/lessons/transformer.md#reading-the-2017-paper)

![English paper experiment. The decoder reads two encoder memory rows for blue ink and combines their coordinates using the displayed attention weights.](docs/screenshots/en/transformer-paper.webp)

## Neural Networks and Deep Learning

Start with *When does a neuron switch on?* and work through the book’s six chapters and appendix. For a quick preview, open chapter 4’s curve builder, pause on **Build with finite slopes**, and change the number of intervals. Watch where the network’s output departs from the target. Each experiment includes a chapter primer and a prediction to test. [Chapter guide](docs/lessons/nielsen.md) · [Index of the book’s 38 exercise and problem groups](docs/lessons/nielsen-practice.md)

![English function approximation experiment. With five intervals and steepness 70, the green target and orange network output differ by at most about 0.165 on 101 sampled points.](docs/screenshots/en/nielsen-approximation.webp)

## Run locally

Use **Node.js 22.12 or later** and npm.

```sh
git clone https://github.com/WizStriver/how-it-runs.git
cd how-it-runs
npm ci
npm run dev
```

Open the local address printed by Vite. All lesson calculations run in the browser. To preview the production build, run `npm run build` followed by `npm run preview`.

## How lessons fit together

A lesson turns its inputs into a sequence of algorithm states. Its view draws the current state and explains the decision that produced it. The shared player handles time, speed, stepping and seeking. This lets a sorting lesson draw an array and a retrieval lesson draw a graph while giving the reader the same playback controls.

| Part | Responsibility |
| --- | --- |
| [Content architecture](docs/content-architecture.md) | Add a subject pack, reuse prerequisites across courses and extend graph links or experiment views. |
| [Shared player](src/player/Playback.tsx) | Exposes the current step and playback controls independently of the subject. |
| [Vector lesson](src/lessons/vector/) | A working example of the calculation, step data, SVG view and correctness tests. |

## Contribute

A good lesson starts with a decision a reader can see. If you want to explain binary search, for example, show the comparison that rules out half the array. If an existing animation is misleading, the input and the first confusing frame make a useful bug report.

- [Choose a visual approach for a new lesson](docs/lesson-design.md)
- [Design and review every step for a first-time reader](docs/eli5-review.md)
- [Add a lesson or submit your first pull request](CONTRIBUTING.md)
- [Propose a lesson](https://github.com/WizStriver/how-it-runs/issues/new?template=lesson.yml) · [Report a problem](https://github.com/WizStriver/how-it-runs/issues/new?template=bug.yml)

## License

Copyright © 2026 WizStriver. Distributed under the [MIT License](LICENSE).
