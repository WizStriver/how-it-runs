# 读 Transformer 之前

[English](before-transformer.md) · **简体中文** · [项目首页](../../README.zh-CN.md)

起点是一句你能凭几个例子补全的话。到第七篇，你可以跟着翻译器读原句、记信息、写译文，并指出每一步的数字来自哪里。开始时只需要会计数和除法。每个新符号都有一组能亲手改变的数。

[启动网站](../../README.zh-CN.md#本地运行)，切换到「简体中文」，在「实验目录 → 读 Transformer 之前」选择第一篇。也可以在本地地址后加上下表中的路径。切换语言会保留当前步骤和输入。

## 七个实验

| 要回答的问题 | 动手验证 | 路径 |
| --- | --- | --- |
| 1. “the cat” 后面可能接什么词？ | 匹配的四句里有三句以 naps（打盹）结尾。再加两句以 runs（奔跑）结尾的，估计就降到 3/6。换成没见过的 kitten，看看给两个结尾各垫一票会怎样。 | `/#before-transformer-examples` |
| 2. 一个词怎样变成一行数？ | 用编号找到词的两个坐标。把 cat 和 kitten 的对应坐标相乘再相加，得到 0.575。让三行都做一遍，会得到三个分数，这就是一次矩阵乘向量。 | `/#before-transformer-coordinates` |
| 3. 两个数怎样变成一次预测？ | 顺着一个神经元追踪权重和偏置。把它的门关上，两个相等的分数会变成各 ½ 的概率。再开门，找出概率从哪一步开始改变。 | `/#before-transformer-network` |
| 4. 揭开正确答案后，模型到底改了哪里？ | 先猜，再揭开 runs。把权重轻推 0.001，量出损失的斜率，与反向传播的结果核对，再更新一次。然后回到同一起点，改为只更新这个词的坐标。 | `/#before-transformer-learning` |
| 5. 读到下一个词时，怎样记住上一个词？ | 比较 dog bites cat 和 cat bites dog。每个词出现的次数相同，「谁咬谁」却反了。逐步看循环网络怎样把前一步的状态带进来，再追踪开头的一点变化能传多远。 | `/#before-transformer-recurrent` |
| 6. 一份长度固定的笔记，装得下整句话吗？ | 看编码器交给解码器什么。把「上一步正确的译词」换成「模型上一步自己猜的词」，找出前一次猜错究竟从哪一步开始影响后一次预测。 | `/#before-transformer-translation` |
| 7. 翻译到这一步，回看原句哪个词最有用？ | 为原句每个位置保留一份笔记。切换正在写的译词，读出一行新的份额，用它们把笔记逐坐标加起来。最后试着回答实验下方的四道读前自测题。 | `/#before-transformer-alignment` |

## 第一次读方法部分，可以怎样下笔？

拿这句话试试：「解码器每写一个词，都要读取源状态的加权和。」画出两个原文位置，假设两份笔记的第一个坐标分别是 2 和 8。这一步各取 ¼ 和 ¾，读出的第一个坐标就是 6.5。下一步两边各取一半，原文没变，读数已经变成 5。现在你可以在句子里圈出存下来的量、每一步重新算的量，以及一个输出坐标的含义。第七篇可以用完整向量复算。

打开论文，先读任务和一条输入输出示例。再带着四个问题看方法图和结果表：

1. **输入是什么，怎样算答对？** 分别标出原句、参考译文和模型猜测。把参考译文遮起来，哪些步骤仍然能运行？
2. **矩阵的一行代表什么？** 在矩阵旁写下「位置数 × 每个位置的坐标数」。跟着其中一行走完下一次运算，检查输出有几个数。翻译图中，把原文位置和译文位置分开标记。
3. **哪一步必须等上一步？** 只有后一步需要前一步的结果时才连箭头。循环网络读相邻两个词时就有这样的依赖。有了这个参照，再看作者谈并行计算时，便能问清楚究竟省掉了哪一次等待。
4. **结果表在衡量什么？** 训练损失看模型给真实答案分了多少概率。检验新句子的翻译质量，还要看留出的测试集和生成译文的规则。例如，语料级 BLEU 会比较译文与参考译文里连续词组的重合程度，限制重复匹配的次数，并惩罚过短的输出。仅凭某一条训练句子的下一词概率提高，还推不出测试集的 BLEU 会提高。[BLEU 原始论文](https://aclanthology.org/P02-1040/)

## 这些问题来自哪些早期工作？

实验使用可以逐项检查的教学数字。下面的原始研究展示了这些思想如何用于可训练的模型。哪一环卡住了，就从对应的问题读起。

- 损失怎样改变前面一层的权重？[Rumelhart、Hinton 与 Williams，1986](https://www.cs.toronto.edu/~hinton/absps/naturebp.pdf)
- 按次序读入信息时，上下文怎样逐步累积？[Elman，1990](https://doi.org/10.1207/s15516709cog1402_1)
- 循环网络的遗忘门怎样选择保留多少旧记忆？[Gers、Schmidhuber 与 Cummins，2000](https://doi.org/10.1162/089976600300015015)
- 为什么可以同时学词的坐标和下一个词的概率？[Bengio 等，2003](https://www.jmlr.org/papers/v3/bengio03a.html)
- 解码器怎样凭一份定长表示生成序列？[Sutskever、Vinyals 与 Le，2014](https://arxiv.org/abs/1409.3215)
- 循环解码器每次写词时，怎样重新取用不同的原文位置？[Bahdanau、Cho 与 Bengio，2014 年预印本](https://arxiv.org/abs/1409.0473)

想多练一次神经元或梯度计算，可以按需翻阅 [Nielsen 全书配套实验](nielsen.zh-CN.md)。当你能解释第七篇最后四个答案的理由，就可以继续学[已有的 Transformer 系列](transformer.zh-CN.md)。

## 读过 Nielsen 的三篇论文路线

[在同一个句对上运行三个模型的数据流](https://wizstriver.github.io/how-it-runs/#transformer-reading-path)。第一组例子是两个源词 *I agree* 对应三个译词 *je suis d’accord*。播放器逐步显示参考前缀和 EOS。每个节点另有可改输入的数值实验。

| 读哪一处 | 带着什么问题读 | 怎样验证自己读懂了 |
| --- | --- | --- |
| Sutskever 等，图 1、§2 式 1 | 为什么输出可以比输入长？如果改了首词，后面的概率还能照抄吗？ | 画出两个 LSTM 交接状态的箭头，沿分支把 EOS 也乘进去。核对用给定前缀打分和自行生成的区别。[Seq2Seq 原文](https://arxiv.org/pdf/1409.3215) · [条件概率链](https://wizstriver.github.io/how-it-runs/#before-transformer-translation?study=seq2seq-chain) |
| Bahdanau 等，图 1、§3.1–3.2 | 双向编码器留下什么？只有正确译词时，谁告诉模型该看哪个源词？ | 逐项算出三个源位置的权重、上下文和预测损失，换一个参考译词，看同一个打分参数向哪边移动。[Bahdanau 原文](https://arxiv.org/pdf/1409.0473) · [从译词损失学对齐](https://wizstriver.github.io/how-it-runs/#before-transformer-alignment?study=bahdanau-credit) |
| Vaswani 等，图 1、§3.2，再读 §3.1、§3.3–3.5 | Q、K、V 来自哪里？把未来词换掉，前面一行会跟着变吗？ | 写下每个头的矩阵形状，检查拼接后的输出。开关遮罩，比较一次计算所有位置与逐前缀重算。再到 §4 比路径、§5 看训练、§6 读指标。[Transformer 原文](https://arxiv.org/abs/1706.03762) · [双头遮罩实验](https://wizstriver.github.io/how-it-runs/#transformer-paper/attention-mask-probe) |

**按需读。** 不清楚点积为何能打分时，读 Luong §3.1。在同样的源状态上换用 dot、general 或 concat，观察 softmax 后各位置占多少。读到 Add & Norm 时，用同一组输入对照原文的后归一化和 Harvard 示例的前归一化，再按需要补恒等捷径、逐特征的缩放与平移。[Luong 原文](https://aclanthology.org/D15-1166/) · [全局打分实验](https://wizstriver.github.io/how-it-runs/#before-transformer-alignment?study=luong-global) · [归一化顺序实验](https://wizstriver.github.io/how-it-runs/#transformer-paper/norm-order) · [Harvard 代码](https://nlp.seas.harvard.edu/annotated-transformer/#encoder-and-decoder-stacks)
