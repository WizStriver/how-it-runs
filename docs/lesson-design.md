# Designing a visual lesson

**English** · [简体中文](lesson-design.zh-CN.md) · [Contributor guide](../CONTRIBUTING.md)

## ELI5 comes first

Use the [ELI5 review guide](eli5-review.md) for every lesson and prerequisite. Before coding, rehearse the example with one changed input. Before merging, replay every frame, check a boundary case, and record what you observed. The guide includes a walkthrough, regression examples and the automated checks.

Assume a curious reader who has never studied the subject. Give them a situation they can reason about before introducing a technical name. Keep the exact computation available so they can explain a second example on their own.

1. **Start with a choice.** Two cups are equally fruity. You prefer a light roast. Which cup would you try? Give enough information for one defensible answer.
2. **Make the clue visible.** The fruit scores tie. Roast decides. Point to both scores on the map, let the reader choose another cup and show the arithmetic that put it there. The explanation must match a control the reader can actually use.
3. **Introduce the name after the action.** Draw a straight line, measure it, then name Euclidean distance. Mark the boundary of the analogy. A café can name its two axes. A trained text model usually has dimensions that are hard to name.
4. **Ask for a new prediction.** Change one detail, let the reader try again and direct them back to the relevant step after a miss. Keep the opening optional so anyone can go straight to the experiment.

Review both languages from a cold start. Cover the formulas and ask whether a newcomer can describe what moved, why it moved and what a different input would do. Then uncover the formulas and check every number. A successful build checks coverage. A fresh reader still needs to judge whether the question makes sense.

### Review the experiment with the opening skipped

Go straight to the animation. At each step, a reader should be able to answer these questions using what is on screen.

| Question | Evidence to keep in view |
| --- | --- |
| Where did this number come from? | Point to the input, the previous result or the chosen starting value. Label any numbers picked to make an example easy to draw. |
| What changed it? | Show one operation with its actual operands. For a large table, let the reader choose one cell and follow its entire calculation. Mark rounded results with ≈. |
| What does the motion mean? | Follow the same object through the picture and the calculation. In graph search, a link tells us which cup to visit. A separate line measures its distance from the query. |
| Can I check it myself? | Change one input, work the result out independently, and go back a step. The picture, words and arithmetic should still agree. Include a boundary case such as an empty count or a tie. |

For example, if a convolution window contributes 1 in each row, reveal the nine products, the three row sums, then 1 + 1 + 1 = 3. Move the window and let the reader repeat the calculation. A historical claim needs a visible source and its limits instead of an invented calculation.

In a new player, mark the experiment with `data-experiment` and the current explanation with `data-step-cue`. Test the Next button by tapping it at 320 px in both languages. Check keyboard stepping and reduced motion too. Inspecting a value during playback should pause the experiment.

## Choose what to animate

Start with a moment a reader can predict. In vector search, pause just before the search spends its last distance calculation. Which document could still enter the top three? That question suggests a graph of reachable documents and a ranked result to check the prediction. A swirling field of points would leave the decision hidden.

## Follow a question down, then rebuild the answer

A learner who pauses on an unfamiliar operation should be able to explain that same operation when they return. Make this a requirement for every new or revised lesson.

1. Write the question someone could ask **at this frame and input**. In the coffee search, “Who chose the numbers for citrus?” and “Which tokens enter the denominator of this average?” lead to different experiments.
2. Find the smallest missing operation. Link an existing experiment when it demonstrates that operation. Otherwise add a bilingual experiment with a changeable input, visible intermediate values and a checkable prediction. Continue down until the learner can work the example with the quantities on the screen.
3. Carry the question into each prerequisite. Preserve the original input, frame and relevant controls. Use matching presets when two experiments share an example. When examples differ, explain how the operation transfers.
4. On return, show the child’s computed result and ask the learner to apply it to the original case. Explain the answer from the original inputs. Offer another attempt after an incorrect answer. Repeat on **each** return in a multi-level trail.
5. Add the relationship to the knowledge map. A prerequisite edge answers “What do I need for this operation?” Its reverse answers “Where do I use it?” A series containing a chapter is a separate relationship. Keep immediate questions near the operation; put broader exploration in the map.

For a contribution, use a stable concept ID, paired English/Chinese questions and an input-dependent return check. Review at least one non-default case, including a full round trip, a language switch and a narrow screen. Use the audit to find existing concepts before adding a new one. [Question and return types](../src/knowledge/types.ts) · [Coverage audit](knowledge-audit.md)

## Choose a way to show the decision

Write down one small input, one action the reader can take, the first observable change and one quantity that should stay fixed. For a first-time learner, use words or objects they already recognize before introducing the symbols. Pick a row by the question the reader needs to answer.

| What will the reader ask? | How should time advance? | What does the reader do and see? | Starting points below |
| --- | --- | --- | --- |
| What changed in this operation? | One comparison, swap or structural edit per step | Step back and forward. Keep the same item identifiable as its position or owner changes. | [02–05](#case-02) |
| Where did this value come from? | One calculation or one selected state | Select an output, isolate its inputs and inspect their contribution. Use coordinates or an exact readout alongside motion. | [06](#case-06), [07](#case-07), [09](#case-09), [10](#case-10), [19](#case-19), [20](#case-20) |
| Why did these two results differ? | Same input and comparable unit of work | Edit one input or parameter. Follow the change across aligned views, panels or training checkpoints. | [01](#case-01), [08](#case-08), [11](#case-11), [12](#case-12) |
| Is this a typical outcome? | Accumulate trials | Run again, then compare counts or distributions with the number of trials visible. | [13](#case-13) |
| Why did a wait, timeout or recovery happen? | Timestamped events and explicit interventions | Follow a named request or node. Pause on the event that changes its state. | [14](#case-14), [15](#case-15) |
| Can I predict, explain or build the next step? | A narrated checkpoint, a turn or an edit | Reveal one decision, commit a prediction or test a construction against its specification. | [16–18](#case-16) |

The same subject can lead to different choices. “Which B-tree key moved up?” calls for tracking identity through a split. “How often do these insertions split a page?” calls for repeated runs with a count and a denominator. Choose the control that matches the intervention. A budget fits a labeled numeric control. Moving a sample fits direct manipulation with an equivalent keyboard coordinate control.

## Compose views around one run

- **Give each view a question.** Start with one. Cover a proposed second view and try the reader’s task. Keep it if it supplies missing evidence, such as the path that led to a rank. Equivalent text or a table can provide that same evidence for another mode of access.
- **Agree on identity and units.** Share inputs, stable item IDs and the current step, timestamp or selected cell. When comparing runs, agree on a unit such as distance evaluations, elapsed simulated time or epochs. If there is no meaningful common step, label each run’s conditions and compare the endpoints. A change of language, zoom or focus should preserve the underlying calculation.
- **Choose who advances time.** A scrubber, step button or scroll section can select a frame. Give them one cursor. For a simulation, store model time separately from animation speed. Replay interventions in order. Record the order of simultaneous events and any random choices that affect the result. When an input changes, recompute the run and move to a valid step.
- **Put the consequence near the control.** At 320 px, step or edit using the keyboard and check whether the changed quantity is visible or announced nearby. Use a short labeled value beside the control if the full diagram is farther down. Make the decisive fact readable with motion reduced, sound off and color cues removed.

### Three design decisions

**One method · linear search.** In the contributor tutorial, search `[7, 2, 9]` for `2`. The current index, value and comparison outcome answer “Why did it stop?” Step back from the match to index 0, where 7 differs from the target. The value `9` never needs a comparison frame. [Runnable tutorial](../CONTRIBUTING.md#add-a-lesson)

**Two methods · an approximate neighbor search.** In the existing vector lesson, the graph trace shows which documents can be reached before the budget runs out. The exact ranking identifies which real neighbor went missing. Keep the first query fixed. At budget 8 the exact IDs are B, D, K and the graph returns B, K, I. At 9 it recovers D, raising Recall@3 from 2/3 to 3/3. Count one unit when a new document’s distance is evaluated. This lesson counts distance evaluations on a single-layer graph. HNSW’s `efSearch` sets the breadth of its candidate search. Borrow the comparison from case 01 and the traversal from case 02 while keeping those two controls distinct. [Lesson notes](lessons/vector-search.md) · [Trace assertions](../src/lessons/vector/trace.test.ts)

**Combining three methods · a proposed queue lesson.** One FIFO server receives A at time 0 and B at 1. A takes 4 ticks. Ask the reader to predict when B starts (#17), step the arrival and finish events (#14), then compare a second run in which A takes 2 ticks (#12). The queue explains who blocks B. The two event logs show why B waits 3 ticks in the first run and 1 in the second. Compare by simulated time and use the same arrival times. If the question is only “Which request runs next?”, the event trace alone is sufficient.

## Fit the design to this repository

For a standalone topic, start with the contributor tutorial’s `src/lessons/<topic>/Lesson.tsx` and register its ID. Use the shared typography, colors and focus styles. Extend the foundations or Nielsen outline when contributing a chapter to that series. [Content architecture](content-architecture.md) · [Base styles](../src/base.css)

| If the lesson needs… | Where to start |
| --- | --- |
| Discrete steps with existing charts | A standalone lesson can pass a `Figure` to `ExperimentFigure` for lines, bars, grids, tables or networks. The consuming page supplies the figure styles. The foundations page shows the imports. [Figure type](../src/lessons/nielsen/types.ts) · [Renderer](../src/lessons/nielsen/Figure.tsx) · [Usage and styles](../src/lessons/foundations/Lesson.tsx) |
| A custom trace or an interactive diagram | Put the algorithm in a pure TypeScript function. Feed the same result to the diagram and inspector. For a small graph, SVG can draw nodes keyed by ID. Use lesson-owned controls for editable cells or draggable nodes. [Vector calculation](../src/lessons/vector/lessonData.ts) · [Vector scene](../src/lessons/vector/Space.tsx) · [Shared player](../src/player/Playback.tsx) |
| A workload, a history of edits or a continuous signal | `usePlayback` advances through a finite sequence of integer frame indices. A fixed workload can precompute timestamped events and expose those frames. For open-ended edits, the lesson owns its command history. For a live simulation, it also owns the model clock. For a waveform, sample the function at model time. |

Use language-independent IDs or indices for selections and keep numeric results in the model. In `*.test.ts`, compare the frame count and key values under both languages for equivalent inputs. Translate labels at display time. [Vector test examples](../src/lessons/vector/trace.test.ts)

When reviewing a lesson, replay the smallest example, inspect one intermediate value independently, then rewind. For linked views, change a parameter during playback and switch languages on a selected item. The graph, readout and explanation should still describe the same run and object. Record the input, action and expected value so another contributor can repeat the check.

## Twenty reference implementations

Case numbers follow the original survey. A technique can answer several of the questions above. Each row links to the original work and suggests an implementation and a check for a new lesson. For an editable map, tree, bit or queue (01, 05, 10, 14), give the action a keyboard path as well. For example, a native toggle button can expose a bit’s name and state, with a text readout of the value.

### Trace a change of state

| Case and technique | Implementation in a new lesson | A check to try | Original work |
| --- | --- | --- | --- |
| **01** · Reference search on one map <a name="case-01"></a> | Feed the same grid, start and goal to each search. Draw expanded cells separately from the returned route. | Move the goal. If two searches return equally short routes, did they expand the same number of cells? | [Red Blob Games · A*](https://www.redblobgames.com/pathfinding/a-star/introduction.html#diagram-astar) |
| **02** · Follow a search across layers <a name="case-02"></a> | Key points by ID across layers. Record the entry point, current candidate and inspected neighbors at each descent. | At the bottom, compare the returned neighbor with exhaustive search. | [Jaskamal Kainth · HNSW](https://jaskamalkainth.github.io/blog_posts/experiments/hnsw-simul/) |
| **03** · One heap, two representations <a name="case-03"></a> | Derive tree positions and array slots from the same indexed entries. Animate a swap by entry ID. | In the illustrated insertion, follow the new 7 through both views. A free-entry version needs its own insert control. | [Hello 算法 · Heap](https://www.hello-algo.com/chapter_heap/heap/#3) |
| **04** · Step from a line to its effects <a name="case-04"></a> | Each step records the program counter, name bindings and heap objects. Draw references to object IDs. | After `b.append(3)`, both names point to the same three-element list. Step back to two elements. | [Python Tutor](https://pythontutor.com/render.html#code=a%20%3D%20%5B1,%202%5D%0Ab%20%3D%20a%0Ab.append%283%29%0Aprint%28a%29&cumulative=false&curInstr=2&heapPrimitives=nevernest&mode=display&origin=opt-frontend.js&py=3&rawInputLstJSON=%5B%5D&textReferences=false) |
| **05** · Expose a structural change <a name="case-05"></a> | Record insertions and show the affected page before and after a split. Track the promoted key into its parent. | In the three-key example, insert 100 through 103. The new root holds 102. | [PlanetScale · B-trees](https://planetscale.com/blog/btrees-and-database-indexes#what-is-a-b-tree) |

### Connect a representation to a value

| Case and technique | Implementation in a new lesson | A check to try | Original work |
| --- | --- | --- | --- |
| **06** · Inspect one output’s arithmetic <a name="case-06"></a> | Select an output cell, then resolve its input window, kernel and bias by index from the same forward pass. | Recompute the selected pre-activation from the displayed products and bias. | [CNN Explainer](https://poloclub.github.io/cnn-explainer/) |
| **07** · Move a coordinate system <a name="case-07"></a> | Draw basis vectors and grid under the same matrix. Pause at the endpoints with coordinates visible. | The two basis vectors land on the matrix columns. Use them to predict a third vector. | [3Blue1Brown · Linear transformations](https://www.3blue1brown.com/lessons/linear-transformations/#matrices) |
| **08** · Drag one sample, refit a projection <a name="case-08"></a> | Change one coordinate, then recompute the center, principal axes and projected coordinates from all samples. | Track an untouched sample. Its projection can move when the fitted axis turns. | [Setosa · PCA](https://setosa.io/ev/principal-component-analysis/) |
| **09** · Edit the encoded input <a name="case-09"></a> | Keep the original bytes, edit one value and decode again. Compare the affected image region with the original. | Reset the byte. The decoded image should match the starting image. | [Parametric Press · Unraveling the JPEG](https://parametric.press/issue-01/unraveling-the-jpeg/) |
| **10** · Flip one field in a representation <a name="case-10"></a> | Derive sign, exponent, fraction and numeric value from one bit pattern. Give each editable bit a named control. | Toggle the sign of `0x3f800000`. The value goes from 1 to −1 with the other fields fixed. | [Float Exposed](https://float.exposed/0x3f800000) |

### Compare outcomes over time or across runs

| Case and technique | Implementation in a new lesson | A check to try | Original work |
| --- | --- | --- | --- |
| **11** · Link training views at one checkpoint <a name="case-11"></a> | Sample one set of weights for the neuron responses, decision boundary and loss readout. Label the epoch. | Compare learning rates with the same data and initial weights. Pause both at the same epoch. | [TensorFlow Playground](https://playground.tensorflow.org/) |
| **12** · Lay out controlled comparisons <a name="case-12"></a> | For a parameter sweep, keep input, initialization and stopping rule fixed. For early stopping, vary only the iteration. | Read the panel labels. Which difference comes from perplexity and which from stopping early? | [Distill · How to Use t-SNE Effectively](https://distill.pub/2016/misread-tsne/) |
| **13** · Accumulate evidence over runs <a name="case-13"></a> | Count moves from each original position (column) to each final position (row). Display the trial count beside the heatmap. | Each column sums to the number of shuffles. Compare the patterns produced by two algorithms. | [Mike Bostock · Visualizing Algorithms](https://bost.ocks.org/mike/algorithms/#shuffling) |
| **14** · Show the request behind a queue <a name="case-14"></a> | Log arrival, service start and finish by request ID. Replay the same workload under different policies. | Pick a request. Its waiting time equals service start minus arrival, even if the queue later empties. | [Sam Rose · Load Balancing](https://samwho.dev/load-balancing/#when-round-robin-doesn-t-cut-it) |
| **15** · Intervene in a running system <a name="case-15"></a> | Record the intervention time, node, messages and election term. For reproducible playback keep event order and random timeouts. | Stop the leader. Follow the timeout and votes to see whether a candidate gets a majority. | [RaftScope](https://raft.github.io/raftscope/index.html) |

### Let readers navigate, predict or construct

| Case and technique | Implementation in a new lesson | A check to try | Original work |
| --- | --- | --- | --- |
| **16** · Reveal one decision per scroll step <a name="case-16"></a> | Map each section to a split ID. Derive the tree node, threshold line and partitioned samples from that split. | Scroll back one section, or use a step button. The same node and partition should return. | [MLU-Explain · Decision Trees](https://mlu-explain.github.io/decision-tree/) |
| **17** · Choose, then see a consequence <a name="case-17"></a> | Store the reader’s move and the opponent’s strategy separately. Compute the payoff from both moves before revealing the score. | Replay a round against a different strategy and explain when the payoff changes. | [Nicky Case · The Evolution of Trust](https://ncase.me/trust/) |
| **18** · Build to a testable specification <a name="case-18"></a> | Represent the learner’s circuit as gates and wires. Evaluate every input in the truth table and show a failing row. | For NAND, only input (1, 1) should yield 0. Test the completed part again when composing it. | [NandGame](https://nandgame.com/) |
| **19** · Connect components, sum and sound <a name="case-19"></a> | Let one amplitude control drive its component curve and the summed waveform. Make audio opt-in and the control keyboard-operable. | Set the second harmonic from 0 to 0.20. At a chosen time the sum must equal the component values added together. | [PhET · Fourier: Making Waves](https://phet.colorado.edu/sims/html/fourier-making-waves/latest/fourier-making-waves_all.html) |
| **20** · Travel from model layout to one tensor <a name="case-20"></a> | Keep camera position separate from the selected tensor and coordinates. Open a labeled slice when a reader needs an exact value. | Move the camera while keeping an embedding cell selected. Its token, index and value must still agree. | [Brendan Bycroft · LLM Visualization](https://bbycroft.net/llm) |

## Grow the guide with the collection

When a lesson puts an existing technique to work, add a lesson link, a representative input and an observable result to that entry. If a new question needs a different technique, describe its source, the state to retain and a check another contributor can run. Update both language editions together. Append new numbered entries so earlier discussions can still refer to the original cases.
