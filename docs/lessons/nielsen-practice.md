# Exercise and problem index

**English** · [简体中文](nielsen-practice.zh-CN.md) · [Chapter guide](nielsen.md)

The 38 entries cover every numbered exercise or problem group in the six chapters. A group may contain several questions. Open the HTML file in your own offline copy and use its fragment to locate the group. Each original hint suggests a first move and a companion experiment. Full-dataset runs and open research questions require separate experiments.

<a id="chapter-1"></a>

## Chapter 1

| Offline location | Practice goal | First move | Experiment route |
| --- | --- | --- | --- |
| `chap1.html#exercises_191892` | Scaling a threshold | Multiply every weight and the bias by a positive number. Track the sign of the score, then take the sigmoid limit. Handle a zero score separately. | `/#nielsen-neurons` |
| `chap1.html#exercise_513527` | Encode a winning digit in bits | Make one output per bit. For the low bit, collect the inputs representing odd digits. Start with an ideal one-hot winner, then examine imperfect scores. | `/#nielsen-digits` |
| `chap1.html#exercises_647181` | Find the steepest direction | Fix the length of a proposed displacement. Minimize its dot product with the gradient. In one dimension only the two signs compete. | `/#nielsen-descent` |
| `chap1.html#exercise_263792` | Batch size one | Follow the slope for one example, then for all examples. Count how often each method updates and how much the chosen direction varies. | `/#nielsen-descent` |
| `chap1.html#exercise_717502` | Unpack a matrix product | Pick one row of W. Multiply matching inputs, sum them and add just that row’s bias before applying the activation. | `/#nielsen-digits` |
| `chap1.html#exercise_420023` | Test a classifier without hidden units | Hold the split, training budget and seeds fixed. Compare both per-class errors and held-out accuracy. The three-glyph lab can explain the shape change. | `/#nielsen-digits` |

<a id="chapter-2"></a>

## Chapter 2

| Offline location | Practice goal | First move | Experiment route |
| --- | --- | --- | --- |
| `chap2.html#problem_543309` | Translate two forms of the error equations | Introduce a diagonal matrix containing the local derivatives. Multiply it by a vector and compare every component with the elementwise form. | `/#nielsen-ch2-bp-equations` |
| `chap2.html#exercise_522523` | Derive bias and weight sensitivities | Write z = wa + b. Hold the incoming activation fixed. Follow a unit perturbation in b and then in w through the downstream error. | `/#nielsen-ch2-bp-equations` |
| `chap2.html#exercises_675621` | Change a local derivative | Replace the activation at one node and identify the single chain-rule factor that changes. Then replace all activations by the identity. | `/#nielsen-ch2-bp-equations` |
| `chap2.html#problem_269962` | Backpropagate a whole matrix of examples | Stack examples as columns. Form the outer products in one matrix multiplication and sum the bias errors along the batch axis. Divide by the batch size once. | `/#nielsen-ch2-minibatch-step` |

<a id="chapter-3"></a>

## Chapter 3

| Offline location | Practice goal | First move | Experiment route |
| --- | --- | --- | --- |
| `chap3.html#exercise_35813` | Differentiate a sigmoid | Differentiate the reciprocal 1/(1+exp(−z)). Rearrange until the expression contains only the output and its complement. | `/#nielsen-ch3-cross-entropy-softmax` |
| `chap3.html#exercises_824189` | Distinguish target from probability | Start with a target of one and a very small prediction. Then allow fractional targets and minimize the cost as a function of the prediction. | `/#nielsen-ch3-cross-entropy-softmax` |
| `chap3.html#problems_382219` | Compare output gradients | Keep the same input and target. Derive the weight gradient under quadratic loss with sigmoid and then with a linear output. Circle the saturation factor. | `/#nielsen-ch3-cross-entropy-softmax` |
| `chap3.html#problem_712707` | Separate feature scale from saturation | Compare the bias and weight gradients for a nearly zero input feature. Explain which factor a change of loss can cancel. | `/#nielsen-ch3-cross-entropy-softmax` |
| `chap3.html#exercise_332838` | Check normalization | Choose three zero logits. Calculate the sum of three independent sigmoids and then of a softmax over the same logits. | `/#nielsen-ch3-cross-entropy-softmax` |
| `chap3.html#exercises_193619` | Trace competition in softmax | Increase one score and hold the others fixed. The shared denominator changes for every output. Derive the signs on and off the Jacobian diagonal. | `/#nielsen-ch3-cross-entropy-softmax` |
| `chap3.html#problem_905066` | Recover logits up to a constant | Take logarithms of two positive class probabilities and subtract. Identify which term cancels and what information cannot be recovered. | `/#nielsen-ch3-cross-entropy-softmax` |
| `chap3.html#problems_805405` | Sharpen class probabilities and derive the update | Differentiate the negative log probability of the target. Next scale all logits together. Treat a tie at the maximum separately when taking a limit. | `/#nielsen-ch3-cross-entropy-softmax` |
| `chap3.html#exercise_195778` | Choose label-preserving transformations | Draw a 6 and rotate it. State when the transformed sample violates the very label the training code would reuse. | `/#nielsen-ch3-dropout-augmentation` |
| `chap3.html#problem_455958` | Design a learning-curve experiment | Train with nested subsets and fixed validation data. Report uncertainty across seeds. A finite curve alone cannot settle its asymptote. | `/#nielsen-ch3-dropout-augmentation` |
| `chap3.html#exercise_319349` | Track variance through a weighted sum | Condition on the inputs. Add independent variances, include the bias term, then take the square root only at the end. | `/#nielsen-ch3-weight-init` |
| `chap3.html#problem_735589` | Compare initialization and weight decay | One choice changes the initial distribution. The other multiplies existing weights during every update. Track the variance across several decay-only steps. | `/#nielsen-ch3-weight-init` |
| `chap3.html#problems_201277` | Implement stable loss and penalty updates | Try sign-based L1 updates and inspect behavior around zero. For cross-entropy, simplify the output delta algebraically before evaluating saturated outputs. | `/#nielsen-ch3-overfitting-l1-l2` |
| `chap3.html#problem_831601` | Stop using validation evidence | Store the best checkpoint and count epochs since improvement. Test a plateau followed by a recovery, and distinguish the best epoch from the stopping epoch. | `/#nielsen-ch3-hyperparams-splits` |
| `chap3.html#exercise_336628` | Build a learning-rate schedule | Record each validation plateau, each change of learning rate and the final stopping decision in a trace. Reset patience at the intended moment. | `/#nielsen-ch3-hyperparams-splits` |
| `chap3.html#exercise_281746` | Choose an objective for tuning | Ask where the learning rate enters the training trajectory and where the penalty enters the loss. Check which data should judge the choice. | `/#nielsen-ch3-hyperparams-splits` |
| `chap3.html#exercise_603875` | Probe momentum outside its usual range | Set the new gradient to zero and watch the old velocity for five steps. Its sign and magnitude tell different parts of the story. | `/#nielsen-ch3-momentum-neurons-stories` |
| `chap3.html#problem_713937` | Add velocity to SGD | Maintain one velocity per parameter. Verify that zero momentum recovers SGD and that resetting velocity every batch destroys the memory. | `/#nielsen-ch3-momentum-neurons-stories` |
| `chap3.html#exercise_589023` | Relate tanh and sigmoid | Expand tanh in exponentials and substitute half the input. Check at zero and at a nonzero point before rearranging algebraically. | `/#nielsen-ch3-momentum-neurons-stories` |

<a id="chapter-4"></a>

## Chapter 4

| Offline location | Practice goal | First move | Experiment route |
| --- | --- | --- | --- |
| `chap4.html#problem_863961` | Explore the one-hidden-layer existence question | The displayed rectangle uses a second hidden layer to intersect strips. Identify that dependency before looking for a different family of two-dimensional building blocks. | `/#nielsen-towers` |
| `chap4.html#problems_963556` | Compare ReLU and linear building blocks | Combine shifted ReLUs to make a bent piecewise-linear curve. Compose affine maps and check whether a bend can appear without a nonlinear activation. | `/#nielsen-bumps` |

<a id="chapter-5"></a>

## Chapter 5

| Offline location | Practice goal | First move | Experiment route |
| --- | --- | --- | --- |
| `chap5.html#exercise_255808` | Test the local slope argument | Track weight times activation derivative at each layer. A large possible derivative is only an upper bound. The visited inputs determine the actual product. | `/#nielsen-ch5-vanishing-exploding` |
| `chap5.html#problems_778071` | Find a narrow pass-through region | For sigmoid, the slope peaks at one quarter. Examine where the weighted slope can exceed one, then use a local linear expansion to approximate an identity on a bounded interval. | `/#nielsen-ch5-vanishing-exploding` |

<a id="chapter-6"></a>

## Chapter 6

| Offline location | Practice goal | First move | Experiment route |
| --- | --- | --- | --- |
| `chap6.html#problem_366128` | Accumulate gradients for a shared filter | Differentiate a single window, then add the contribution from every use of the same weight. Route max-pooling errors through the selected winner. | `/#nielsen-train-convnet` |
| `chap6.html#exercise_683491` | Remove a dense hidden layer | Trace the shape entering softmax before and after removing the hidden layer. Compare held-out accuracy using equal training budgets and several seeds. | `/#nielsen-vision-evaluation` |
| `chap6.html#problem_834310` | Compare activations under matched conditions | Swap sigmoid and tanh while keeping data and optimizer settings recorded. Look at initial activation statistics as well as final validation error. | `/#nielsen-train-convnet` |
| `chap6.html#problem_437600` | Shift an input across a pooling boundary | Translate a stroke by one pixel. Follow the feature map and pooled cells. Include an edge case where padding or cropping changes the input. | `/#nielsen-convolution` |
| `chap6.html#problems_269956` | Plan a reproducible CNN training run | Check early stopping, arbitrary-split evaluation, schedules, augmentation and save/load round trips in isolation. Log train/validation curves and layerwise activation and gradient scales when changing ReLU initialization. | `/#nielsen-train-convnet` |

<a id="chapter-7"></a>

## Appendix

The discussion in `sai.html` ends with an open question. In `/#nielsen-simple-rules`, construct two rules that fit all observations so far. Name one new observation that separates them and explain what it would still leave unresolved.
