# Neural Networks and Deep Learning, an interactive reading guide

**English** · [简体中文](nielsen.zh-CN.md) · [Project overview](../../README.md) · [Exercise and problem index](nielsen-practice.md)

This companion follows Michael Nielsen’s book and assumes no prior deep learning course. Run the site, open **Lesson catalog → Neural Networks and Deep Learning**, or append a route below to the address printed by Vite. Predict a result, step through the calculation, then change one input and explain the difference. [Local setup](../../README.md#run-locally)

Read a formula as a sentence. An input of 1 with weight 2 and bias −1 produces a score of 2 × 1 − 1 = 1. Now ask what changes downstream if the bias increases a little. Chapter 2 builds backpropagation out of precisely this question. Each experiment includes a chapter primer and relevant exercise hints.

## Chapter 1 · From pixels to predictions

| Experiment | Check your understanding | Route |
| --- | --- | --- |
| When does a neuron switch on? | With A and B on, which bias gives sigmoid output exactly 0.5? | `/#nielsen-neurons` |
| How can pixels vote for a digit? | Does flipping a test pixel move the training-loss curve? | `/#nielsen-digits` |
| How does a mini-batch choose an update? | At w = 2, which batches still move the parameter? | `/#nielsen-descent` |

Offline reading · `chap1.html`

- Perceptrons → 1.1
- Sigmoid neurons → 1.1
- The architecture of neural networks → 1.1
- A simple network to classify handwritten digits → 1.2
- Learning with gradient descent → 1.3
- Implementing our network to classify digits → 1.2, 1.3
- Toward deep learning → 1.2

## Chapter 2 · Follow the error backward

| Experiment | Check your understanding | Route |
| --- | --- | --- |
| How does a layer compute all its outputs at once? | Set Target y near a³ or push \|w³₁₁\| large. Which of the two factors in s ⊙ t drops toward zero first? | `/#nielsen-ch2-matrix-forward` |
| How does one error tell each weight what to change? | Why does BP4 imply a weight attached to an inactive neuron (a_in ≈ 0) learns almost nothing on that example? | `/#nielsen-ch2-bp-equations` |
| How do several examples share one update? | Why does matrix mini-batching give the exact same average gradient as looping over samples one by one? | `/#nielsen-ch2-minibatch-step` |
| What work does backpropagation reuse? | Why does the gap between Linear ΔC and Exact ΔC widen when you push \|Δw²₁₁\| toward 0.5? | `/#nielsen-ch2-speed-big-picture` |

Offline reading · `chap2.html`

- Warm up: a fast matrix-based approach to computing the output from a neural network → 2.1
- The two assumptions we need about the cost function → 2.1
- The Hadamard product, s ⊙ t → 2.1
- The four fundamental equations behind backpropagation → 2.2
- Proof of the four fundamental equations (optional) → 2.2
- The backpropagation algorithm → 2.3
- The code for backpropagation → 2.3
- In what sense is backpropagation a fast algorithm? → 2.4
- Backpropagation: the big picture → 2.4

## Chapter 3 · Make learning work on new data

| Experiment | Check your understanding | Route |
| --- | --- | --- |
| Why can a confidently wrong neuron learn slowly? | Why does cross-entropy learn smoothly at large positive z₀ = 4 when target is 0, whereas quadratic cost stalls? | `/#nielsen-ch3-cross-entropy-softmax` |
| When does a closer fit make worse predictions? | Why does L1 produce exact zeros in w₁..w₆ while L2 shrinks weights without hitting zero? | `/#nielsen-ch3-overfitting-l1-l2` |
| What changes when training hides some neurons? | Why do we multiply weights by p at test time (instead of keeping weights unscaled when all neurons are turned back on)? | `/#nielsen-ch3-dropout-augmentation` |
| How large should the starting weights be? | Wait—if cross-entropy already cures output-layer saturation, why do hidden layers still suffer under N(0, 1) initialization? | `/#nielsen-ch3-weight-init` |
| How do you choose a learning rate and when to stop? | Why does splitting into train / validation / test matter if we tune η and λ repeatedly? | `/#nielsen-ch3-hyperparams-splits` |
| What helps an optimizer move through a narrow valley? | Why can momentum (μ = 0.9) beat plain SGD in a narrow ravine without computing a single second derivative? | `/#nielsen-ch3-momentum-neurons-stories` |

Offline reading · `chap3.html`

- The cross-entropy cost function → 3.1
- Introducing the cross-entropy cost function → 3.1
- Using the cross-entropy to classify MNIST digits → 3.1
- What does the cross-entropy mean? Where does it come from? → 3.1
- Softmax → 3.1
- Overfitting and regularization → 3.2
- Regularization → 3.2
- Why does regularization help reduce overfitting? → 3.2
- Other techniques for regularization → 3.3
- Weight initialization → 3.4
- Handwriting recognition revisited: the code → 3.5
- How to choose a neural network's hyper-parameters? → 3.5
- Other techniques → 3.6
- Variations on stochastic gradient descent → 3.6
- Other models of artificial neuron → 3.6
- On stories in neural networks → 3.6

## Chapter 4 · Construct an approximation

| Experiment | Check your understanding | Route |
| --- | --- | --- |
| How can smooth neurons build a local bump? | If you double k, must the location of the left edge change? | `/#nielsen-bumps` |
| How do small plateaus approximate a curve? | Does a smaller sampled error establish exact equality over the entire interval? | `/#nielsen-approximation` |
| How do intervals become a two-dimensional tile? | What happens when x is inside its band but y is near zero? | `/#nielsen-towers` |

Offline reading · `chap4.html`

- Two caveats → 4.1, 4.2
- Universality with one input and one output → 4.1, 4.2
- Many input variables → 4.3
- Extension beyond sigmoid neurons → 4.1
- Fixing up the step functions → 4.2
- Conclusion → 4.2, 4.3

## Chapter 5 · Diagnose depth

| Experiment | Check your understanding | Route |
| --- | --- | --- |
| Why can a gradient disappear or explode? | Why does increasing w from 1 to 6 at bias b = 0 fail to cause exploding gradients in sigmoid layers? | `/#nielsen-ch5-vanishing-exploding` |
| Can the same layers amplify one direction and erase another? | Why is stabilizing wide networks harder than picking one scalar weight w ≈ 4? | `/#nielsen-ch5-wide-matrix-products` |
| How do activation, initialization and momentum interact? | Why does fixing only the gradient formula fail if a sigmoid hidden layer already starts saturated or momentum μ = 0 gets stuck on flat ravines? | `/#nielsen-ch5-other-obstacles` |

Offline reading · `chap5.html`

- The vanishing gradient problem → 5.1
- What's causing the vanishing gradient problem? Unstable gradients in deep neural nets → 5.1
- Unstable gradients in more complex networks → 5.2
- Other obstacles to deep learning → 5.3

## Chapter 6 · Choose and evaluate architectures

| Experiment | Check your understanding | Route |
| --- | --- | --- |
| How does a filter find the same edge twice? | Does advancing the window create another set of nine weights? | `/#nielsen-convolution` |
| How does an image error reach a shared filter? | Set η to zero. Which calculations can still be nonzero? | `/#nielsen-train-convnet` |
| What does a better vision score establish? | With the default true class, can model B move it into first place? | `/#nielsen-vision-evaluation` |
| How can a network remember an earlier input? | If new writing is closed, what value of f preserves the initial memory exactly in this model? | `/#nielsen-sequence-memory` |
| How is generating an input different from labeling it? | At w = 0, can the input bit tell you anything about the hidden bit? | `/#nielsen-generative-models` |
| When does a better benchmark help real users? | Keep 40% unfamiliar requests and 25% feedback. Can the two scorecards disagree about the redesign? | `/#nielsen-feedback` |

Offline reading · `chap6.html`

- Introducing convolutional networks → 6.1
- Convolutional neural networks in practice → 6.2, 6.3
- The code for our convolutional networks → 6.2
- Recent progress in image recognition → 6.3
- Other approaches to deep neural nets → 6.4, 6.5
- On the future of neural networks → 6.5, 6.6

## Appendix · What would count as evidence?

| Experiment | Check your understanding | Route |
| --- | --- | --- |
| Does a simple explanation have to be the true one? | If both rules agree on all six observed cases, what observation should come next? | `/#nielsen-simple-rules` |

The appendix is `sai.html`. Weigh evidence for plasticity and specialization, then write down a prediction an observation could falsify.

## Put the chapters together

Train the chapter 1 digit model for 80 epochs, flip one probe pixel and record its class scores and training curve. Explain why only one changes. In chapter 5, vary depth and weight and find two settings that shrink and amplify an early gradient. Finish in chapter 6 by predicting the effect of a zero learning rate before running the convolution update. Connect the input, prediction, loss, gradient and update in your own words.

## Edition, scale and source locations

Michael A. Nielsen, *Neural Networks and Deep Learning*, Determination Press, 2015. The course follows the six chapters and appendix in an offline HTML copy. It maps 48 named instructional sections and subsections and indexes 38 exercise and problem groups. The explanations, figures, hints and runnable examples here are original. Consult your own copy for the book. The publication site carries a note from the author. [Author’s note](https://neuralnetworksanddeeplearning.com/)

The digit experiment trains on three original 3 × 5 glyphs. The convolutional learner uses 6 × 6 inputs so every operation fits on screen. MNIST and ImageNet results, Theano and the hardware discussion describe the book’s historical experiments. To follow the implementation in the book, map the example-by-example passes in `network.py` to chapter 2, the losses, initialization and evaluation in `network2.py` to chapter 3, and the batched convolutional and pooling layers in `network3.py` to chapter 6.

In the snapshot, `index.html` is the contents, `about.html` gives the author’s aims and `exercises_and_problems.html` explains how to approach the exercises. For publication context see `faq.html`, `acknowledgements.html`, `supporters.html` and `bugfinder.html`. The source text, artwork and code retain their own terms.
