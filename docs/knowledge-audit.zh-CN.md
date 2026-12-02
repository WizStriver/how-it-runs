# 知识依赖排查记录

[English](knowledge-audit.md) · **简体中文** · [知识图谱](https://wizstriver.github.io/how-it-runs/#knowledge-map)

排查从读者能在实验里观察到的决策出发。我们逐篇找出会让初学者卡住的计算或推断，核对能解释它的现有实验，并为缺少的基础操作补上可运行的小实验。

打开中间一列的问题，就能回到它所属的课程做实验。回程后，拿最后一列的判断标准检验原来的输入。下表为每一篇选了一条代表路径，该篇在图谱中的节点还列出了其他追问与应用。

## 向量检索

即便看懂图搜索的动画，读者仍可能不知道坐标是谁给的。咖啡实验的风味表是手工设定的，另一个编码器实验让相关性标注调整六个共享参数，冻结参数后重新编码文档入库。它下面的追问分别拆开一次坐标更新和一次词元聚合。[打开咖啡实验](https://wizstriver.github.io/how-it-runs/#vector-search)

| 出发点 | 带着问题追溯 | 回来验证什么 |
| --- | --- | --- |
| 咖啡检索 | [向量数据库里的向量是怎么来的？](https://wizstriver.github.io/how-it-runs/#vector-search?study=encoder-to-index) | 用一组三元标注训练一张有六个参数的共享表。训练后的查询读取旧索引时，berry 排第一（0.5），用新编码器把文档重新入库后，cocoa 排第一（0.625）。 |
| 咖啡检索 | [咖啡示例的坐标从哪里来？](https://wizstriver.github.io/how-it-runs/#vector-search?study=vec-vocab) | 数实际命中的风味词。默认查询的均值是 [8.67, 2]，改一个词，再核对均值。 |
| 咖啡检索 | [训练数据怎样改变一个嵌入？](https://wizstriver.github.io/how-it-runs/#vector-search?study=vec-embed-learn) | 在二维训练例子里，一步更新把锚点从 [6, 4] 移到 [6.78, 3.1]。换一个正例，看移动方向怎样变化。 |
| 咖啡检索 | [多个词元行怎样得到一个文档行？](https://wizstriver.github.io/how-it-runs/#vector-search?study=vec-doc-pooling) | 在这个均值池化例子里，两条有效行之和是 [16, 3]。比较两条填充行进入或离开分母时，结果怎样变化。 |
| 咖啡检索 | [两套编码的坐标可以直接比较吗？](https://wizstriver.github.io/how-it-runs/#vector-search?study=vec-same-encoder) | 保留入库记录的坐标，交换查询的两个轴，再查前三名。查询编码和文档编码要落在可对齐比较的空间里。 |
| 咖啡检索 | [用哪种相似性定义挑第一名？](https://wizstriver.github.io/how-it-runs/#vector-search?study=vec-distance) | 保持向量不变，切换欧氏距离、余弦和点积，找出当前度量的第一名。 |
| 咖啡检索 | [哪些候选根本没有算过距离？](https://wizstriver.github.io/how-it-runs/#vector-search?study=vec-exact-vs-graph) | 把访问过的节点和十二条资料的精确排名对照，找出少算的那次距离具体影响哪一个近邻。 |
| 咖啡检索 | [漏掉一个近邻，召回率会怎样？](https://wizstriver.github.io/how-it-runs/#vector-search?study=vec-ann-recall) | 按精确前三名计算交集。默认查询的预算从八次增加到九次，就能找回第三个近邻。 |

## 读 Transformer 之前

| 原实验 | 带着问题追溯 | 回来验证什么 |
| --- | --- | --- |
| [“the cat” 后面可能接什么词？](https://wizstriver.github.io/how-it-runs/#before-transformer-examples) | [对这个开头要数哪些记录？一条都没有时怎么算？](https://wizstriver.github.io/how-it-runs/#before-transformer-examples?study=lang-count) | 改变样本，找出分母，再查看没有匹配样本时会发生什么。 |
| [一个词怎样变成一行数？](https://wizstriver.github.io/how-it-runs/#before-transformer-coordinates) | [这个编号怎样指向一行坐标？](https://wizstriver.github.io/how-it-runs/#before-transformer-coordinates?study=lookup) | 指出当前词的编号对应哪一行，按顺序读出坐标。 |
| [两个数怎样变成一次预测？](https://wizstriver.github.io/how-it-runs/#before-transformer-network) | [当前神经元的输入有多少能通过门？](https://wizstriver.github.io/how-it-runs/#before-transformer-network?study=lang-gate) | 从当前输入的加权和出发，跟到激活值，再到句尾概率。 |
| [揭开正确答案后，模型到底改了哪里？](https://wizstriver.github.io/how-it-runs/#before-transformer-learning) | [给实际句尾的这个概率带来多少损失？](https://wizstriver.github.io/how-it-runs/#before-transformer-learning?study=lang-log-loss) | 更新一次，再看实际句尾的概率怎样变化。 |
| [读到下一个词时，怎样记住上一个词？](https://wizstriver.github.io/how-it-runs/#before-transformer-recurrent) | [改变词序为什么能改变最终记忆？](https://wizstriver.github.io/how-it-runs/#before-transformer-recurrent?study=lang-carry) | 交换两个词，追踪哪一个输入要经过更多步才能影响最终状态。 |
| [一份长度固定的笔记，装得下整句话吗？](https://wizstriver.github.io/how-it-runs/#before-transformer-translation) | [第二次解码实际读入的是哪个上一词？](https://wizstriver.github.io/how-it-runs/#before-transformer-translation?study=lang-feedback) | 指出上一个目标词，以及此时还能从原句带过来的信息。 |
| [翻译到这一步，回看原句哪个词最有用？](https://wizstriver.github.io/how-it-runs/#before-transformer-alignment) | [三个原文笔记分别怎样参与这次读出？](https://wizstriver.github.io/how-it-runs/#before-transformer-alignment?study=mix) | 拿当前译文位置的一行权重，混合三份原文笔记。 |

## 从零理解 Transformer

| 原实验 | 带着问题追溯 | 回来验证什么 |
| --- | --- | --- |
| [一句话怎样进入模型？](https://wizstriver.github.io/how-it-runs/#transformer-tokens) | [分词规则怎样改变一段文字里词元的个数？](https://wizstriver.github.io/how-it-runs/#transformer-tokens?study=subwords) | 对照切分规则在哪里划边界，再给其中一个词元查编号。 |
| [模型怎样知道一个词在哪里？](https://wizstriver.github.io/how-it-runs/#transformer-embeddings) | [给这一行加上位置信号后，哪些数发生变化？](https://wizstriver.github.io/how-it-runs/#transformer-embeddings?study=phase) | 打开或关闭位置信号，对照当前行中的数。 |
| [一个词元怎样给另一个打分？](https://wizstriver.github.io/how-it-runs/#transformer-queries) | [选中的查询和键怎样算出点积？](https://wizstriver.github.io/how-it-runs/#transformer-queries?study=dot) | 取当前头的查询与键，核对点积以及缩放后的打分。 |
| [哪些词元可以交换信息？](https://wizstriver.github.io/how-it-runs/#transformer-attention) | [加掩码后，当前读取位置能用哪些键？](https://wizstriver.github.io/how-it-runs/#transformer-attention?study=causal-attention) | 选靠前的一行，检查未来词那一列的权重。 |
| [一个完整的 Transformer 层做了什么？](https://wizstriver.github.io/how-it-runs/#transformer-block) | [在哪一步把原来的输入行加回来？](https://wizstriver.github.io/how-it-runs/#transformer-block?study=ffn-postnorm) | 跟踪同一行在残差相加前和归一化后的值。 |
| [模型怎样选出下一个词元？](https://wizstriver.github.io/how-it-runs/#transformer-generation) | [当前解码规则怎样把这些概率变成一个词？](https://wizstriver.github.io/how-it-runs/#transformer-generation?study=lang-sample) | 固定各词概率，把抽样得到的词和概率最大的词对照。 |
| [一次预测怎样让模型学到东西？](https://wizstriver.github.io/how-it-runs/#transformer-learning) | [训练前缀之后的已知答案来自哪个词元？](https://wizstriver.github.io/how-it-runs/#transformer-learning?study=lang-shift) | 找到前缀之后的参照词，更新偏置后再检查它的损失。 |
| [为什么 Transformer 有不同的架构？](https://wizstriver.github.io/how-it-runs/#transformer-architectures) | [当前译文查询可以读到哪些原文行？](https://wizstriver.github.io/how-it-runs/#transformer-architectures?study=cross-attention) | 沿着一次译文查询，数出它能读取几个原文位置。 |

## 神经网络与深度学习

| 原实验 | 带着问题追溯 | 回来验证什么 |
| --- | --- | --- |
| [一个神经元什么时候会亮？](https://wizstriver.github.io/how-it-runs/#nielsen-neurons) | [按我选的两个开关和偏置，平滑门开了多少？](https://wizstriver.github.io/how-it-runs/#nielsen-neurons?study=book-sigmoid) | 读出所选开关、偏置对应的激活值。 |
| [像素怎样变成一个数字判断？](https://wizstriver.github.io/how-it-runs/#nielsen-digits) | [我翻转的像素连到第几个输入格？](https://wizstriver.github.io/how-it-runs/#nielsen-digits?study=book-pixel) | 找出翻转那个像素时，哪一根输入线发生变化。 |
| [一个小批量怎样决定更新方向？](https://wizstriver.github.io/how-it-runs/#nielsen-descent) | [我选的小批量给权重传去多大的平均斜率？](https://wizstriver.github.io/how-it-runs/#nielsen-descent?study=book-mean) | 用当前小批量的斜率判断下一步移动方向。 |
| [一层神经元怎样一次算出所有输出？](https://wizstriver.github.io/how-it-runs/#nielsen-ch2-matrix-forward) | [第一行权重和偏置怎样合成一个隐藏元的总分？](https://wizstriver.github.io/how-it-runs/#nielsen-ch2-matrix-forward?study=affine) | 由输入和对应的那行权重还原一个隐藏元的总分。 |
| [一次预测误差怎样分到每个权重？](https://wizstriver.github.io/how-it-runs/#nielsen-ch2-bp-equations) | [传到这个输出的误差怎样变成权重梯度？](https://wizstriver.github.io/how-it-runs/#nielsen-ch2-bp-equations?study=book-chain) | 从输出误差推回当前权重的梯度。 |
| [多个样本怎样共同决定一次更新？](https://wizstriver.github.io/how-it-runs/#nielsen-ch2-minibatch-step) | [样本给这个权重的梯度方向有分歧时，怎样合并？](https://wizstriver.github.io/how-it-runs/#nielsen-ch2-minibatch-step?study=book-mean) | 平均各样本对同一权重的贡献，再核对它的更新。 |
| [反向传播究竟省去了哪些重复计算？](https://wizstriver.github.io/how-it-runs/#nielsen-ch2-speed-big-picture) | [用单侧差分检查当前所有参数的斜率，需要前向计算多少次？](https://wizstriver.github.io/how-it-runs/#nielsen-ch2-speed-big-picture?study=gradient) | 按选中的参数数目，算出单侧差分需要多少次前向求值。 |
| [一个自信却答错的神经元，为什么会学得很慢？](https://wizstriver.github.io/how-it-runs/#nielsen-ch3-cross-entropy-softmax) | [为什么在我选的总分下，平方损失的梯度更小？](https://wizstriver.github.io/how-it-runs/#nielsen-ch3-cross-entropy-softmax?study=book-sigmoid) | 固定当前总分，对照平方损失和交叉熵给出的梯度。 |
| [训练集拟合得更好，预测为什么反而变差？](https://wizstriver.github.io/how-it-runs/#nielsen-ch3-overfitting-l1-l2) | [哪个误差能反映对未参与拟合的验证点预测得怎样？](https://wizstriver.github.io/how-it-runs/#nielsen-ch3-overfitting-l1-l2?study=book-heldout) | 用验证误差比较当前的拟合结果。 |
| [训练时暂时关掉一些神经元，会发生什么？](https://wizstriver.github.io/how-it-runs/#nielsen-ch3-dropout-augmentation) | [这次显示的训练掩码保留了几个隐藏元的输出？](https://wizstriver.github.io/how-it-runs/#nielsen-ch3-dropout-augmentation?study=dropout) | 按画面上的训练掩码，数出保留的输出。 |
| [网络刚开始学习时，权重应该多大？](https://wizstriver.github.io/how-it-runs/#nielsen-ch3-weight-init) | [在当前输入数量下，朴素初始化所得总分的分布有多宽？](https://wizstriver.github.io/how-it-runs/#nielsen-ch3-weight-init?study=spread) | 改变输入数量，再核对初始打分的分散程度。 |
| [怎样选学习率，又该什么时候停止训练？](https://wizstriver.github.io/how-it-runs/#nielsen-ch3-hyperparams-splits) | [按当前验证曲线和耐心值，训练在哪一轮停止？](https://wizstriver.github.io/how-it-runs/#nielsen-ch3-hyperparams-splits?study=book-heldout) | 用所选的耐心值指出停止训练的轮次。 |
| [误差曲面像一条窄谷时，怎样让优化走得更稳？](https://wizstriver.github.io/how-it-runs/#nielsen-ch3-momentum-neurons-stories) | [我选择的动量系数能把上一步位移保留多少？](https://wizstriver.github.io/how-it-runs/#nielsen-ch3-momentum-neurons-stories?study=book-velocity) | 按当前动量系数算出这一步继承的位移。 |
| [平滑神经元怎样拼出一块凸台？](https://wizstriver.github.io/how-it-runs/#nielsen-bumps) | [在我的探测位置，两扇门相减后还剩多少？](https://wizstriver.github.io/how-it-runs/#nielsen-bumps?study=book-interval) | 核对凸台在探测位置的高度。 |
| [一组小平台怎样逼近整条曲线？](https://wizstriver.github.io/how-it-runs/#nielsen-approximation) | [按现在的平台数，一个区间有多宽？](https://wizstriver.github.io/how-it-runs/#nielsen-approximation?study=book-interval) | 按平台数还原其中一区间的宽度。 |
| [一维区间怎样围成二维小块？](https://wizstriver.github.io/how-it-runs/#nielsen-towers) | [当前探测点能同时打开两个方向的门吗？](https://wizstriver.github.io/how-it-runs/#nielsen-towers?study=book-interval) | 查看当前探测点能否同时打开两个方向的门。 |
| [为什么梯度穿过多层后会消失或爆炸？](https://wizstriver.github.io/how-it-runs/#nielsen-ch5-vanishing-exploding) | [沿当前深度把局部倍率逐层相乘，第一层收到多少梯度？](https://wizstriver.github.io/how-it-runs/#nielsen-ch5-vanishing-exploding?study=book-chain) | 用当前深度算出抵达第一层的梯度。 |
| [同一组网络层能放大一个方向，却削弱另一个吗？](https://wizstriver.github.io/how-it-runs/#nielsen-ch5-wide-matrix-products) | [若只有第一个输出传回误差，起点误差的第一个坐标是多少？](https://wizstriver.github.io/how-it-runs/#nielsen-ch5-wide-matrix-products?study=dot) | 沿所选网络层追踪回传误差的第一个分量。 |
| [激活函数、初始化与动量怎样共同影响学习？](https://wizstriver.github.io/how-it-runs/#nielsen-ch5-other-obstacles) | [按我选的激活和初始化尺度，第一层平均有多敏感？](https://wizstriver.github.io/how-it-runs/#nielsen-ch5-other-obstacles?study=book-sigmoid) | 在所选激活与初始化尺度下核对第一层的敏感度。 |
| [同一个滤波器怎样在不同位置寻找边缘？](https://wizstriver.github.io/how-it-runs/#nielsen-convolution) | [在我选的窗口处，当前滤镜的响应是多少？](https://wizstriver.github.io/how-it-runs/#nielsen-convolution?study=book-window) | 算出滤镜在所选窗口处的响应。 |
| [分类误差怎样传回共享滤波器？](https://wizstriver.github.io/how-it-runs/#nielsen-train-convnet) | [把所有位置的贡献汇总后，一个共享滤镜权重会移动多少？](https://wizstriver.github.io/how-it-runs/#nielsen-train-convnet?study=book-branches) | 把各位置的贡献加起来，检查一个共享滤镜权重的改变量。 |
| [图像识别分数变高，能说明什么？](https://wizstriver.github.io/how-it-runs/#nielsen-vision-evaluation) | [按当前混合比例，真实类别分到多少集成概率？](https://wizstriver.github.io/how-it-runs/#nielsen-vision-evaluation?study=mix) | 按所选混合比例，算出真实类别的集成概率。 |
| [网络如何记住更早的输入？](https://wizstriver.github.io/how-it-runs/#nielsen-sequence-memory) | [反复乘以当前遗忘门之后，原来的记忆还剩多少？](https://wizstriver.github.io/how-it-runs/#nielsen-sequence-memory?study=book-chain) | 按当前遗忘门算出最初的记忆还剩多少。 |
| [生成输入和给输入分类有什么不同？](https://wizstriver.github.io/how-it-runs/#nielsen-generative-models) | [固定当前可见位后，隐藏位取 1 的概率是多少？](https://wizstriver.github.io/how-it-runs/#nielsen-generative-models?study=book-sigmoid) | 固定可见位，核对隐藏位等于 1 的概率。 |
| [基准分数提高了，用户一定受益吗？](https://wizstriver.github.io/how-it-runs/#nielsen-feedback) | [哪些陌生请求实际进入了当前的反馈统计？](https://wizstriver.github.io/how-it-runs/#nielsen-feedback?study=book-sample) | 指出当前反馈统计实际包含哪些陌生请求。 |
| [一个简单的解释，一定是真的吗？](https://wizstriver.github.io/how-it-runs/#nielsen-simple-rules) | [现有的观测有没有覆盖两条规则给出不同预测的那一格？](https://wizstriver.github.io/how-it-runs/#nielsen-simple-rules?study=book-sample) | 检查现有观测是否覆盖了两条规则预测不同的情况。 |

## 读懂《Attention Is All You Need》

论文研读已有逐层追问与返回的路径。知识图谱将六个研读站及其共用的向量、点积、仿射变换、均值、份额、混合和 softmax 实验连到全站。「包含的主题」通向研读站，「前置知识」通向解答当前问题所需的更小计算。[打开论文研读](https://wizstriver.github.io/how-it-runs/#transformer-paper)

| 研读站 | 带着问题追溯 | 回来验证什么 |
| --- | --- | --- |
| [追踪一个译词](https://wizstriver.github.io/how-it-runs/#transformer-paper/translation) | [两个原始分数怎样变成总和为一的概率？](https://wizstriver.github.io/how-it-runs/#transformer-paper/translation/probability) | 换掉英语原句里的一个词，追踪同一个解码器查询。缺哪一步，就去验证查表、点积、份额或混合。 |
| [拆开模型](https://wizstriver.github.io/how-it-runs/#transformer-paper/architecture) | [换成论文中的真实模型，这条路径上传的矩阵是什么尺寸？](https://wizstriver.github.io/how-it-runs/#transformer-paper/architecture/blueprint) | 还原编码器和解码器矩阵的尺寸，并区分三条注意力通路、缩放、多头投影、前馈层、残差归一化、共享嵌入和位置相位。 |
| [比较信息路径](https://wizstriver.github.io/how-it-runs/#transformer-paper/complexity) | [首尾两个词元之间要传递几次？](https://wizstriver.github.io/how-it-runs/#transformer-paper/complexity/path-count) | 先数消息从第一个位置传到最后一个位置要几轮，再与构造注意力矩阵的计算量对照。 |
| [训练翻译器](https://wizstriver.github.io/how-it-runs/#transformer-paper/training) | [Adam 怎样把斜率变成一次权重更新？](https://wizstriver.github.io/how-it-runs/#transformer-paper/training/adam) | 跟踪一个梯度经过优化器的变化。这一站还分别处理学习率、组批、子词、标签平滑和 dropout。 |
| [读懂实验结果](https://wizstriver.github.io/how-it-runs/#transformer-paper/evidence) | [哪些候选译文有机会进入 BLEU 评测？](https://wizstriver.github.io/how-it-runs/#transformer-paper/evidence/beam) | 运行短译句的束搜索和长度修正，再分别核对 BLEU、按子词计算的困惑度、消融实验与句法分析 F1 的含义。 |
| [解读注意力图](https://wizstriver.github.io/how-it-runs/#transformer-paper/interpretation) | [两个词分别贡献多少，怎样汇成一个输出？](https://wizstriver.github.io/how-it-runs/#transformer-paper/interpretation/mix) | 让各个权重乘上各自携带的值，核对转移最大权重是否真的改变了输出坐标。 |

### 从论文继续追到可跨课程复用的计算

| 出发实验 | 更小的问题 | 回来验证什么 |
| --- | --- | --- |
| [同一个解码思路能输出短语树吗？](https://wizstriver.github.io/how-it-runs/#transformer-paper/parsing) | [给这棵预测树打分时，哪些括号算命中？](https://wizstriver.github.io/how-it-runs/#transformer-paper/parsing/overlap-counts) | 先找出召回率和精确率各自的分母，再计算括号匹配的 F1。向量检索也用同样的操作检查近邻命中情况。 |
| [模型遇到实际词元时有多意外？](https://wizstriver.github.io/how-it-runs/#transformer-paper/perplexity) | [用什么相同的概率替换两步，仍能保留当前乘积？](https://wizstriver.github.io/how-it-runs/#transformer-paper/perplexity/mean-factor) | 用两个相等的因子替换不等的正概率，并验证乘积。BLEU 合并不同阶 n 元组精确率时也需要这一运算。 |
| [丢掉一个信号后，什么还在？](https://wizstriver.github.io/how-it-runs/#transformer-paper/dropout) | [单次要么全保留要么全丢弃，平均怎么还能是 0.9？](https://wizstriver.github.io/how-it-runs/#transformer-paper/dropout/weighted-outcomes) | 把一次随机掩码的结果与所有可能结果按概率加权后的平均值对照，再解释保留的激活量。 |

## 论文之间的衔接

[三篇论文的同句对照](https://wizstriver.github.io/how-it-runs/#transformer-reading-path)把 Nielsen 中的循环记忆、梯度和输出概率接到序列翻译。定长状态与变长概率链、双向原文笔记、从译词损失训练加性打分、Luong 三种全局打分，以及遮罩开关下的双头输出，都有独立的双语实验。阅读路线的回程题按读者选中的源句和译文位置生成。[逐篇问题、验算与原文](lessons/before-transformer.zh-CN.md#读过-nielsen-的三篇论文路线)

## 验证范围

这些依赖关系对应本仓库实际实现的例子。咖啡坐标、小型语言模型和原书实验均可用小输入在浏览器中逐步核算，论文报告的指标沿用作者各自的数据集和评测条件。[实验设计指南](lesson-design.zh-CN.md)
