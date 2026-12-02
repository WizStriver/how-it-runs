# Designing a visual lesson

**English** · [简体中文](lesson-design.zh-CN.md) · [Contributor guide](../CONTRIBUTING.md)

Start with a moment a reader can predict. In vector search, pause just before the search spends its last distance calculation. Which document could still enter the top three? That question suggests a graph of reachable documents and a ranked result to check the prediction. A swirling field of points would leave the decision hidden.

## Choose a way to show the decision

Write down one small input, one action the reader can take, the first observable change and one quantity that should stay fixed. For a first-time learner, use words or objects they already recognize before introducing the symbols. Pick a row by the question the reader needs to answer.

| What will the reader ask? | How should time advance? | What does the reader do and see? | Starting points below |
| --- | --- | --- | --- |
| What changed in this operation? | One comparison, swap or structural edit per step | Step back and forward. Keep the same item identifiable as its position or owner changes. | 02–05 |
| Where did this value come from? | One calculation or one selected state | Select an output, isolate its inputs and inspect their contribution. Use coordinates or an exact readout alongside motion. | 06, 07, 09, 10, 19, 20 |
| Why did these two results differ? | Same input and comparable unit of work | Edit one input or parameter. Follow the change across aligned views, panels or training checkpoints. | 01, 08, 11, 12 |
| Is this a typical outcome? | Accumulate trials | Run again, then compare counts or distributions with the number of trials visible. | 13 |
| Why did a wait, timeout or recovery happen? | Timestamped events and explicit interventions | Follow a named request or node. Pause on the event that changes its state. | 14, 15 |
| Can I predict, explain or build the next step? | A narrated checkpoint, a turn or an edit | Reveal one decision, commit a prediction or test a construction against its specification. | 16–18 |

The same subject can lead to different choices. “Which B-tree key moved up?” calls for tracking identity through a split. “How often do these insertions split a page?” calls for repeated runs with a count and a denominator. Choose the control that matches the intervention. A budget fits a labeled numeric control. Moving a sample fits direct manipulation with an equivalent keyboard coordinate control.

## Compose views around one run

- **Give each view a question.** Start with one. Cover a proposed second view and try the reader’s task. Keep it if it supplies missing evidence, such as the path that led to a rank. Equivalent text or a table can provide that same evidence for another mode of access.
- **Agree on identity and units.** Share inputs, stable item IDs and the current step, timestamp or selected cell. When comparing runs, agree on a unit such as distance evaluations, elapsed simulated time or epochs. If there is no meaningful common step, compare the labeled endpoints. A change of language, zoom or focus should preserve the underlying calculation.
- **Choose who advances time.** A scrubber, step button or scroll section can select a frame. Give them one cursor. For a simulation, store model time separately from animation speed. Replay interventions in order, including ties and random choices when they affect the result. When an input changes, recompute the run and move to a valid step.
- **Put the consequence near the control.** At 320 px, step or edit using the keyboard and check whether the changed quantity is visible or announced nearby. Use a short labeled value beside the control if the full diagram is farther down. Make the decisive fact readable with motion reduced, sound off and color cues removed.

### Three design decisions

**One method · linear search.** In the contributor tutorial, search `[7, 2, 9]` for `2`. The current index, value and comparison outcome answer “Why did it stop?” Step back from the match to index 0, where 7 differs from the target. The value `9` never needs a comparison frame. [Runnable tutorial](../CONTRIBUTING.md#add-a-lesson)

**Two methods · an approximate neighbor search.** In the existing vector lesson, the graph trace shows which documents can be reached before the budget runs out. The exact ranking identifies which real neighbor went missing. Keep the first query fixed. At budget 8 the exact IDs are B, D, K and the graph returns B, K, I. At 9 it recovers D, raising Recall@3 from 2/3 to 3/3. Count one unit when a new document’s distance is evaluated. The teaching graph has one layer and its budget measures distance evaluations. HNSW’s `efSearch` controls search breadth. Cases 01 and 02 suggest the comparison and traversal techniques without equating those quantities. [Lesson notes](lessons/vector-search.md) · [Trace assertions](../src/lessons/vector/trace.test.ts)

**Combining three methods · a proposed queue lesson.** One FIFO server receives A at time 0 and B at 1. A takes 4 ticks. Ask the reader to predict when B starts (#17), step the arrival and finish events (#14), then compare a second run in which A takes 2 ticks (#01). The queue explains who blocks B. The two event logs show why B waits 3 ticks in the first run and 1 in the second. Compare by simulated time and use the same arrival times. If the question is only “Which request runs next?”, the event trace alone is sufficient.

## Fit the design to this repository

| If the lesson needs… | Where to start |
| --- | --- |
| Discrete steps with existing charts | The foundations series computes frames from controls. Its renderer uses the Nielsen figure types for lines, bars, grids, tables and networks. Reuse a matching series format when it exposes the needed evidence. [Experiment type](../src/lessons/foundations/types.ts) · [Figure renderer](../src/lessons/nielsen/Figure.tsx) |
| A custom trace or an interactive diagram | Compute subject-specific data in the lesson, then feed a frame to the scene and inspector. The shared player supplies an integer step and playback controls. Use a lesson-owned control for clickable cells, drag handles or other direct edits. [Vector calculation](../src/lessons/vector/lessonData.ts) · [Vector scene](../src/lessons/vector/Space.tsx) · [Shared player](../src/player/Playback.tsx) |
| A workload, a history of edits or a continuous signal | For a small fixed workload, precompute timestamped events and let the player visit meaningful events. For open-ended edits or live interventions, keep a lesson-owned command log or simulation state. For a waveform, sample the function at model time. Build only the runtime the question requires. |

When reviewing a lesson, replay the smallest example, inspect one intermediate value independently, then rewind. For linked views, change a parameter during playback and switch languages on a selected item. The graph, readout and explanation should still describe the same run and object. Record the input, action and expected value so another contributor can repeat the check.

## Twenty reference implementations

Each row links to the original work. The implementation and check columns describe how to adapt a technique in a new lesson.

### Trace a change of state

| Case and technique | Implementation in a new lesson | A check to try | Original work |
| --- | --- | --- | --- |
| **01** · Reference search on one map | Feed the same grid, start and goal to each search. Draw expanded cells separately from the returned route. | Move the goal. Do two equally short routes require the same number of expansions? | [Red Blob Games · A*](https://www.redblobgames.com/pathfinding/a-star/introduction.html#diagram-astar) |
| **02** · Follow a search across layers | Key points by ID across layers. Record the entry point, current candidate and inspected neighbors at each descent. | At the bottom, compare the returned neighbor with exhaustive search. | [Jaskamal Kainth · HNSW](https://jaskamalkainth.github.io/blog_posts/experiments/hnsw-simul/) |
| **03** · One heap, two representations | Derive tree positions and array slots from the same indexed entries. Animate a swap by entry ID. | Insert a second 7. Follow the new 7 through both views even when the values match. | [Hello 算法 · Heap](https://www.hello-algo.com/chapter_heap/heap/#3) |
| **04** · Step from a line to its effects | Each step records the program counter, name bindings and heap objects. Draw references to object IDs. | After `b.append(3)`, both names point to the same three-element list. Step back to two elements. | [Python Tutor](https://pythontutor.com/render.html#code=a%20%3D%20%5B1,%202%5D%0Ab%20%3D%20a%0Ab.append%283%29%0Aprint%28a%29&cumulative=false&curInstr=2&heapPrimitives=nevernest&mode=display&origin=opt-frontend.js&py=3&rawInputLstJSON=%5B%5D&textReferences=false) |
| **05** · Expose a structural change | Record insertions and show the affected page before and after a split. Track the promoted key into its parent. | In the three-key example, insert 100 through 103. The new root holds 102. | [PlanetScale · B-trees](https://planetscale.com/blog/btrees-and-database-indexes#what-is-a-b-tree) |

### Connect a representation to a value

| Case and technique | Implementation in a new lesson | A check to try | Original work |
| --- | --- | --- | --- |
| **06** · Inspect one output’s arithmetic | Select an output cell, then resolve its input window, kernel and bias by index from the same forward pass. | Recompute the selected pre-activation from the displayed products and bias. | [CNN Explainer](https://poloclub.github.io/cnn-explainer/) |
| **07** · Move a coordinate system | Draw basis vectors and grid under the same matrix. Pause at the endpoints with coordinates visible. | The two basis vectors land on the matrix columns. Use them to predict a third vector. | [3Blue1Brown · Linear transformations](https://www.3blue1brown.com/lessons/linear-transformations/#matrices) |
| **08** · Drag one sample, refit a projection | Change one coordinate, then recompute the center, principal axes and projected coordinates from all samples. | Track an untouched sample. Its projection can move when the fitted axis turns. | [Setosa · PCA](https://setosa.io/ev/principal-component-analysis/) |
| **09** · Edit the encoded input | Keep the original bytes, edit one value and decode again. Compare the affected image region with the original. | Reset the byte. The decoded image should match the starting image. | [Parametric Press · Unraveling the JPEG](https://parametric.press/issue-01/unraveling-the-jpeg/) |
| **10** · Flip one field in a representation | Derive sign, exponent, fraction and numeric value from one bit pattern. Give each editable bit a named control. | Toggle the sign of `0x3f800000`. The value goes from 1 to −1 with the other fields fixed. | [Float Exposed](https://float.exposed/0x3f800000) |

### Compare outcomes over time or across runs

| Case and technique | Implementation in a new lesson | A check to try | Original work |
| --- | --- | --- | --- |
| **11** · Link training views at one checkpoint | Sample one set of weights for the neuron responses, decision boundary and loss readout. Label the epoch. | Compare learning rates with the same data and initial weights. Pause both at the same epoch. | [TensorFlow Playground](https://playground.tensorflow.org/) |
| **12** · Lay out controlled comparisons | For a parameter sweep, keep input, initialization and stopping rule fixed. For early stopping, vary only the iteration. | Read the panel labels. Which difference comes from perplexity and which from stopping early? | [Distill · How to Use t-SNE Effectively](https://distill.pub/2016/misread-tsne/) |
| **13** · Accumulate evidence over runs | Count moves from each original position (column) to each final position (row). Display the trial count beside the heatmap. | Each column sums to the number of shuffles. Compare the patterns produced by two algorithms. | [Mike Bostock · Visualizing Algorithms](https://bost.ocks.org/mike/algorithms/#shuffling) |
| **14** · Show the request behind a queue | Log arrival, service start and finish by request ID. Replay the same workload under different policies. | Pick a request. Its waiting time equals service start minus arrival, even if the queue later empties. | [Sam Rose · Load Balancing](https://samwho.dev/load-balancing/#when-round-robin-doesn-t-cut-it) |
| **15** · Intervene in a running system | Record the intervention time, node, messages and election term. For reproducible playback keep event order and random timeouts. | Stop the leader. Follow the timeout and votes to see whether a candidate gets a majority. | [RaftScope](https://raft.github.io/raftscope/index.html) |

### Let readers navigate, predict or construct

| Case and technique | Implementation in a new lesson | A check to try | Original work |
| --- | --- | --- | --- |
| **16** · Reveal one decision per scroll step | Map each section to a split ID. Derive the tree node, threshold line and partitioned samples from that split. | Scroll back one section, or use a step button. The same node and partition should return. | [MLU-Explain · Decision Trees](https://mlu-explain.github.io/decision-tree/) |
| **17** · Choose, then see a consequence | Store the reader’s move and the opponent’s strategy separately. Compute the payoff from both moves before revealing the score. | Replay a round against a different strategy and explain when the payoff changes. | [Nicky Case · The Evolution of Trust](https://ncase.me/trust/) |
| **18** · Build to a testable specification | Represent the learner’s circuit as gates and wires. Evaluate every input in the truth table and show a failing row. | For NAND, only input (1, 1) should yield 0. Test the completed part again when composing it. | [NandGame](https://nandgame.com/) |
| **19** · Connect components, sum and sound | Let one amplitude control drive its component curve and the summed waveform. Make audio opt-in and the control keyboard-operable. | Set the second harmonic from 0 to 0.20. At a chosen time the sum must equal the component values added together. | [PhET · Fourier: Making Waves](https://phet.colorado.edu/sims/html/fourier-making-waves/latest/fourier-making-waves_all.html) |
| **20** · Travel from model layout to one tensor | Keep camera position separate from the selected tensor and coordinates. Open a labeled slice when a reader needs an exact value. | Move the camera while keeping an embedding cell selected. Its token, index and value must still agree. | [Brendan Bycroft · LLM Visualization](https://bbycroft.net/llm) |

## Grow the guide with the collection

When a lesson puts an existing technique to work, add a lesson link, a representative input and an observable result to that entry. If a new question needs a different technique, describe its source, the state to retain and a check another contributor can run. Update both language editions together. Keep existing case numbers so earlier discussions can still refer to them.
