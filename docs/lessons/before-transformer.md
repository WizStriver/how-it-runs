# Before the Transformer

**English** · [简体中文](before-transformer.zh-CN.md) · [Project overview](../../README.md)

Start with a sentence you can finish by hand. By the last lesson you will be able to follow a translator as it reads, remembers and writes. The only arithmetic you need at the start is counting and division. Each new symbol appears alongside a number you can change.

[Run the site](../../README.md#run-locally), open **Lesson catalog → Before the Transformer**, and choose the first question. To go directly to an experiment, append its route to the local address. The language switch keeps the current step and inputs.

## Seven experiments

| Question | Something you can verify yourself | Route |
| --- | --- | --- |
| 1. What might come after “the cat”? | Three of four matching sentences end in *naps*. Add two that end in *runs* and the estimate falls to 3/6. For *kitten* the count is empty. Try giving both endings one starting vote. | `/#before-transformer-examples` |
| 2. How can a word become a row of numbers? | Use a word’s ID to look up its two coordinates. Multiply *cat* by *kitten* coordinate by coordinate and sum to get 0.575. Repeating the operation for all three rows gives three scores. | `/#before-transformer-coordinates` |
| 3. How can two numbers become a prediction? | Follow a weight and bias into one neuron. Close its gate and watch two equal scores become probabilities of ½ each. Reopen it to see the distribution change. | `/#before-transformer-network` |
| 4. What changes when you reveal the answer? | Predict, then reveal *runs*. Nudge the weight by 0.001 to measure the slope of the loss. Compare it with backpropagation and try one update. Then replay from the same start, this time updating the word’s coordinates. | `/#before-transformer-learning` |
| 5. How can a reader remember word order? | Compare *dog bites cat* and *cat bites dog*. Their word totals match. A recurrent reader uses yesterday’s state as part of today’s input, so exchanging two words can change its final state. Trace a small change in the first word all the way to the end. | `/#before-transformer-recurrent` |
| 6. Can one fixed-size note carry a whole sentence? | Inspect what the encoder hands the decoder. Compare feeding the decoder the actual previous target word with feeding it its own guess. Find the first step where an earlier mistake changes the next prediction. | `/#before-transformer-translation` |
| 7. Which source word helps with the next translation choice? | Keep a note for each source position. Change the writing step, read the new row of weights, and reconstruct the context by adding the weighted coordinates. Try the four reading questions below the experiment. | `/#before-transformer-alignment` |

## Read a methods paragraph with a pencil

Take this sentence: *“At each output step the decoder reads a weighted sum of source states.”* Draw two source positions. Put 2 and 8 in the first coordinate of their notes. If their shares are ¼ and ¾, the decoder reads 6.5 in that coordinate. Change only the shares to ½ and ½: the source sentence stays the same, but the reading becomes 5. You have identified the stored data, the quantity computed at this step and the meaning of one output coordinate. Lesson 7 lets you do this with full vectors.

When you open a paper, read the task and one example first. Then use these questions on its figures and results:

1. **What goes in and what counts as an answer?** Underline the source, the reference answer and the model’s guess in different places. Could you still run the predictor with the reference covered?
2. **What does one row mean?** Write “positions × coordinates” beside a matrix. Trace one row through the next operation and check how many numbers come out. In a translation table, label the source and writing positions separately.
3. **What has to finish first?** Draw an arrow between successive computations only when a later step needs an earlier result. A recurrent reader has such an arrow between neighboring words. This gives you a baseline for evaluating a paper’s claims about parallel work.
4. **What did the experiment measure?** Training loss scores the probability given to the observed answers. Quality on new translations needs a held-out set and a stated decoding rule. For example, corpus BLEU measures overlap of word sequences with reference translations, clips repeated matches and penalizes overly short output. A better next-word probability on one training example alone cannot tell you the test corpus BLEU. [Original BLEU paper](https://aclanthology.org/P02-1040/)

## Where the ideas came from

The teaching models use fixed, inspectable numbers. The papers below show how researchers used the same ideas in learned models. Read in the order of the concept that puzzled you.

- How can one loss change an earlier weight? [Rumelhart, Hinton & Williams, 1986](https://www.cs.toronto.edu/~hinton/absps/naturebp.pdf)
- How can context accumulate as inputs arrive? [Elman, 1990](https://doi.org/10.1207/s15516709cog1402_1)
- How can a recurrent memory cell choose how much to retain? [Gers, Schmidhuber & Cummins, 2000](https://doi.org/10.1162/089976600300015015)
- Why learn word coordinates and next-word probabilities together? [Bengio et al., 2003](https://www.jmlr.org/papers/v3/bengio03a.html)
- What can a decoder do with a fixed-length representation? [Sutskever, Vinyals & Le, 2014](https://arxiv.org/abs/1409.3215)
- How can a recurrent decoder consult different source positions at each step? [Bahdanau, Cho & Bengio, 2014 preprint](https://arxiv.org/abs/1409.0473)

For more practice with a neuron or a gradient, pick a chapter in the [Nielsen book companion](nielsen.md). Once you can explain the four checks at the end of lesson 7, continue to the [existing Transformer series](transformer.md).

## A three-paper route after Nielsen

[Run the three data flows on one translation](https://wizstriver.github.io/how-it-runs/#transformer-reading-path). The first example pairs two source words, *I agree*, with three target words, *je suis d’accord*. Step through the reference prefix and EOS, then run a numerical experiment for the question that needs a closer look.

| Where to read | Question to bring | What to work out |
| --- | --- | --- |
| Sutskever et al., Figure 1 and §2, Eq. 1 | Why can the output be longer than the input? Which probabilities change if the first target word changes? | Sketch the state passed between the two LSTMs. Multiply every conditional probability along one branch, including EOS. Compare reference scoring with generation. [Seq2Seq paper](https://arxiv.org/pdf/1409.3215) · [Conditional chain](https://wizstriver.github.io/how-it-runs/#before-transformer-translation?study=seq2seq-chain) |
| Bahdanau et al., Figure 1 and §3.1–3.2 | What does the bidirectional encoder store? How can a reference translation teach an alignment scorer? | Work out three source weights, the context and the prediction loss. Change the target word and track one scoring parameter. [Bahdanau paper](https://arxiv.org/pdf/1409.0473) · [Train alignment](https://wizstriver.github.io/how-it-runs/#before-transformer-alignment?study=bahdanau-credit) |
| Vaswani et al., Figure 1 and §3.2, then §3.1 and §3.3–3.5 | Where do Q, K and V come from? Does changing a future word change an earlier row? | Label the shapes through both heads and their concatenated output. Toggle the mask and compare batched positions with separately computed prefixes. Then use §4 for path length, §5 for training and §6 for evidence. [Transformer paper](https://arxiv.org/abs/1706.03762) · [Two-head mask experiment](https://wizstriver.github.io/how-it-runs/#transformer-paper/attention-mask-probe) |

**Read as needed.** Luong §3.1 lets you test dot, general and concat on the same source states. At Add & Norm, compare the original post-norm sublayer and Harvard’s pre-norm example on one input, then trace the identity shortcut and per-feature scale and shift. [Luong paper](https://aclanthology.org/D15-1166/) · [Global scoring experiment](https://wizstriver.github.io/how-it-runs/#before-transformer-alignment?study=luong-global) · [Normalization order experiment](https://wizstriver.github.io/how-it-runs/#transformer-paper/norm-order) · [Harvard implementation](https://nlp.seas.harvard.edu/annotated-transformer/#encoder-and-decoder-stacks)
