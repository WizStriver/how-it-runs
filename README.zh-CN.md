# 原理现场 · How It Runs

[English](README.md) · **简体中文** · [在线体验](https://wizstriver.github.io/how-it-runs/)

[![持续集成](https://github.com/WizStriver/how-it-runs/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/WizStriver/how-it-runs/actions/workflows/ci.yml) · [MIT 许可证](LICENSE)

「原理现场」用可以反复操作的小实验讲清算法和计算机系统。每篇都从一个日常问题开始。你可以先猜一猜，看看理由，再改一个输入验证自己的想法。也可以直接开始实验。

可以先试试[在风味地图上找咖啡](https://wizstriver.github.io/how-it-runs/#vector-search)、[用投票猜下一个词](https://wizstriver.github.io/how-it-runs/#before-transformer-examples)，或是[教电脑认手写数字](https://wizstriver.github.io/how-it-runs/#nielsen-digits)。

首次访问时，网站使用英文和白天主题。在页首选择 **简体中文**，即可在当前步骤切换整站语言。点击页首的月亮可切换到夜间，点击太阳可切回日间。浏览器会记住你选择的主题和语言。

![向量检索运行画面。图中高亮本步探索的连边，右侧同步显示候选距离与待展开队列。](docs/screenshots/zh-CN/vector-search.webp)

## 沿着知识图谱追问

向量数据库里的数是谁算出来的？用查询词 *rich*、正例 *cocoa* 和负例 *berry* 训练一个二维文本编码器。冻结参数后，再给文档和查询算向量。沿用旧索引时，*berry* 仍排第一；用更新后的编码器重建索引，第一名变为 *cocoa*。遇到看不懂的一步，可以带着问题做一个更小的实验，再拿结果回原处验算。[打开从训练到检索的完整实验](https://wizstriver.github.io/how-it-runs/#concept/encoder-to-index) · [比较三组初始坐标的来源](https://wizstriver.github.io/how-it-runs/#concept/encoder-initialization) · [浏览知识图谱](https://wizstriver.github.io/how-it-runs/#knowledge-map)

![中文版知识图谱，展示学习编码器、生成文档向量和检索索引之间的联系。](docs/screenshots/zh-CN/knowledge-map.webp)

## 实验目录

| 实验 | 可以观察什么 |
| --- | --- |
| [向量数据库怎样找到相似内容？](docs/lessons/vector-search.zh-CN.md) | 用可手算的二维词表编码查询，对比扫描全部 12 条资料与在固定单层图上按预算搜索的结果。 |
| [读 Transformer 之前](docs/lessons/before-transformer.zh-CN.md) · 七篇 | 从四句样本学条件概率，亲手更新一个权重，再看早期翻译器怎样按顺序读、凭记忆写和回看原句。 |
| [从零理解 Transformer](docs/lessons/transformer.zh-CN.md) · 8 篇核心课程、2 篇论文研读 | 从三个词出发，亲手运行小型解码器的生成和训练，再追踪《Attention Is All You Need》中的编码器与解码器怎样合作翻译。 |
| [神经网络与深度学习](docs/lessons/nielsen.zh-CN.md) · 6 章与附录，共 26 篇 | 配合 Michael Nielsen 全书，训练一个数字分类器、追踪误差如何回传，再动手检验深层梯度和卷积。 |

试试向量检索的默认查询。预算为 8 次距离计算时，图搜索只找回 **3 个真实近邻中的 2 个**。先停在「停止探索」，看看画布高亮了哪条边，再把预算调到 9，验证下一次比较找回了哪条记录。[查看完整实验说明](docs/lessons/vector-search.zh-CN.md)

## 读 Transformer 之前

第一次学深度学习，可以从四句话开始。选中 cat，四条样本里有三条以 naps 结尾。如果再看到两条以 runs 结尾的句子，应该怎样改口？沿着这个问题，你会学会读词向量、算一次预测、用误差改动权重，再看循环翻译器为什么需要回看原句。[七篇实验与论文读前自测](docs/lessons/before-transformer.zh-CN.md)

![中文版前置实验。左侧列出 the cat 的四条匹配样本，右侧可更换名词或添加以 runs 结尾的样本。](docs/screenshots/zh-CN/before-transformer.webp)

### 读完 Nielsen 后，怎样读原论文？

跟着同一句翻译，先看编码器怎样交接一份定长状态，再看每写一个词怎样重新取用原文，最后拆开原版 Transformer 的编码器和解码器。可以换参考译词、换打分公式，或者替换未来词，带着算出的结果回到自己选的句子。[打开三篇论文的阅读路线](https://wizstriver.github.io/how-it-runs/#transformer-reading-path)

![中文版论文路线，展示 Bahdanau 解码到当前步时可读取的两份原文笔记，以及这一步要预测的参考译词。](docs/screenshots/zh-CN/transformer-reading-path.webp)

## 从零理解 Transformer

准备好追踪模型内部计算时，打开「从零理解 Transformer」，从《一句话怎样进入模型？》开始。每篇都可以改变一项输入，观察计算怎样变化。学到因果注意力时，试着选中第一个词元，先猜它能从几个其他位置读取信息，再走一步验证。[系列导读与各篇入口](docs/lessons/transformer.zh-CN.md)

![中文版因果注意力实验。选中的词元按图中给出的权重混合各可见位置的值。](docs/screenshots/zh-CN/transformer-attention.webp)

### 读懂《Attention Is All You Need》

法语译文已经写出了 *encre*（墨水）。把英语原句从 *red ink* 改成 *blue ink*，解码器怎样选出不同的颜色词？停在「读源句」，看同一个查询怎样从编码器读取两行记忆。如果不清楚两行如何混合，可以沿着这个问题追到 softmax，算出权重，再回到原句解释预测。[打开原论文实验](https://wizstriver.github.io/how-it-runs/#transformer-paper) · [六站研读路线](docs/lessons/transformer.zh-CN.md#研读-2017-年原论文)

![中文版原论文实验。输入 blue ink 时，解码器读取编码器的两行记忆，按照图中显示的注意力权重混合它们的坐标。](docs/screenshots/zh-CN/transformer-paper.webp)

## 神经网络与深度学习

从「一个神经元什么时候会亮？」进入，依次学习六章及附录。想先看一个结果，可以打开第四章「一组小平台怎样逼近整条曲线？」，在第三步改变区间数，看目标曲线与网络输出之间的误差怎样变化。每篇都有可调实验、读前提示和预测题。[逐章导读](docs/lessons/nielsen.zh-CN.md) · [原书 38 个练习与问题组索引](docs/lessons/nielsen-practice.zh-CN.md)

![中文版函数逼近实验。五个区间、边缘陡度 70 时，绿色目标曲线与橙色网络输出在 101 个采样点上的最大误差约为 0.165。](docs/screenshots/zh-CN/nielsen-approximation.webp)

## 本地运行

使用 **Node.js 22.12 或更高版本**及 npm。

```sh
git clone https://github.com/WizStriver/how-it-runs.git
cd how-it-runs
npm ci
npm run dev
```

打开 Vite 在终端显示的本地地址。所有实验计算都在浏览器中完成。预览生产构建时，依次运行 `npm run build` 和 `npm run preview`。

## 项目结构

每篇实验把输入变成一组有顺序的算法状态。视图负责画出当前状态，并解释形成它的决策。共用播放器负责计时、倍速、单步和跳转。这样，排序实验可以画数组，检索实验可以画图，读者仍能用同样的方式逐步观察。

| 模块 | 职责 |
| --- | --- |
| [知识内容架构](docs/content-architecture.zh-CN.md) | 添加主题包、复用跨课程依赖、扩展图谱和实验视图。 |
| [共用播放器](src/player/Playback.tsx) | 为不同主题提供当前步骤与播放控件。 |
| [向量检索实验](src/lessons/vector/) | 一篇完整的参考实现，包括计算过程、步骤数据、SVG 视图与正确性测试。 |

## 参与贡献

一篇好实验可以从一个看得见的决策开始。例如，讲二分查找时，可以先画清楚哪一次比较排除了一半数组。如果现有动画容易产生误解，请告诉我们使用的输入，以及最先让你困惑的那一帧。

- [为一篇新实验选择可视化方式](docs/lesson-design.zh-CN.md)
- [按零基础读者的视角设计和验收每一步](docs/eli5-review.zh-CN.md)
- [添加一篇实验或提交首个拉取请求](CONTRIBUTING.zh-CN.md)
- [提议新实验](https://github.com/WizStriver/how-it-runs/issues/new?template=lesson.yml) · [反馈问题](https://github.com/WizStriver/how-it-runs/issues/new?template=bug.yml)

## 许可证

版权所有 © 2026 WizStriver。本项目采用 [MIT 许可证](LICENSE)。
