# 从零理解 Transformer

[English](transformer.md) · **简体中文** · [项目首页](../../README.zh-CN.md)

模型怎样读懂「the cat sat」（那只猫坐下了），然后选出下一项？如果是第一次学词向量、梯度或序列模型，先从[《读 Transformer 之前》](before-transformer.zh-CN.md)的四条样本入手。每篇都有可逐步回放的图、可以修改的输入，以及一个能亲手验证的问题。中英文界面使用同一组英文词元，方便直接对照数字。

按[本地运行说明](../../README.zh-CN.md#本地运行)启动网站，在页首切换到「简体中文」，打开「实验目录」，展开「从零理解 Transformer」并选择第一篇。也可以在本地地址后加上下表中的路径，直接进入某一篇。

| 篇目 | 动手验证 | 路径 |
| --- | --- | --- |
| 1 · 词元 | 把 cat 移到句首，看它的词表编号是否变化。 | `/#transformer-tokens` |
| 2 · 向量与顺序 | 关闭位置信号，对照同一个词元出现在不同位置时的输入行。 | `/#transformer-embeddings` |
| 3 · 查询、键与值 | 选两个位置，亲手算一次缩放点积，再换一个注意力头。 | `/#transformer-queries` |
| 4 · 因果注意力 | 对照遮盖前后的矩阵，追踪各位置对输出第一个坐标的贡献。 | `/#transformer-attention` |
| 5 · 一个完整的层 | 拼接两个头，追踪残差连接、层归一化和逐位置前馈运算。 | `/#transformer-block` |
| 6 · 逐词生成 | 在相同温度下比较贪心与采样，将选中的词元接回输入，再看下一轮概率。 | `/#transformer-generation` |
| 7 · 从误差中学习 | 揭开实际目标，改变学习率，对比一次更新前后的目标概率和损失。 | `/#transformer-learning` |
| 8 · 三种架构 | 比较编码器、因果解码器，以及可以读取源句的翻译解码器的信息路径。 | `/#transformer-architectures` |
| 原论文研读 · Attention Is All You Need | 跟着一个译词追问每步的计算，再读原论文中的实验。 | `/#transformer-paper` |

## 研读 2017 年原论文

从英语 *red ink* 和已经给定的法文开头 *encre*（墨水）出发。保持这个开头不变，把原句改成 *blue ink*。同一个解码器查询读到了不同的编码器记忆，接下来的颜色词就从 *rouge*（红色的）变成 *bleue*（蓝色的）。开场实验只用两个坐标和两个候选词，每一步都可以自己验算。[运行翻译实验](https://wizstriver.github.io/how-it-runs/#transformer-paper)

| 站点 | 可以追问什么 |
| --- | --- |
| [1 · 追踪一个译词](https://wizstriver.github.io/how-it-runs/#transformer-paper) | 原句只换一个词，为什么 *encre* 后面就接上了不同的法文词？ |
| [2 · 拆开模型](https://wizstriver.github.io/how-it-runs/#transformer-paper/architecture) | 训练时，译文右移一格输入解码器，遮住未来位置。生成时，解码器读入自己已选出的词。这两种情况下，它如何查阅源句？ |
| [3 · 比较信息路径](https://wizstriver.github.io/how-it-runs/#transformer-paper/complexity) | 不同架构要让相距很远的两个词交换信息，分别要做多少计算、串行走多少步？ |
| [4 · 训练翻译器](https://wizstriver.github.io/how-it-runs/#transformer-paper/training) | 学习率、随机丢弃和目标概率各自如何影响训练？ |
| [5 · 读懂实验结果](https://wizstriver.github.io/how-it-runs/#transformer-paper/evidence) | 翻译得分、模型变体和句法分析结果各自衡量了什么？ |
| [6 · 解读注意力图](https://wizstriver.github.io/how-it-runs/#transformer-paper/interpretation) | 改变一行注意力权重，什么时候才会改变它的输出？ |

可以完整走一遍这样的追问。停在「读源句」，点开关于两行源句如何混合的问题。在小实验里选择分数 `[4, 5]`，再追问怎么换算成权重。Softmax 算出约 `[0.27, 0.73]`。答完这题，拿着结果回到两张值卡，把 `[8, 2]` 和 `[0, 6]` 按权重混合，得到约 `[2.15, 4.92]`。再返回一次，就能用同样的算法解释刚才那句英语的编码器记忆如何混合，并预测下一个法语词。[原论文与版本记录](https://arxiv.org/abs/1706.03762)

## 先猜，再验证

进入第四篇，在「the cat sat」里选中间的 cat。遮盖之前，它对后面的 sat 也有一个匹配分数。应用掩码后，sat 的权重恰好为零。把读取位置移到第一个词元，即使换头，它也会把 100% 的份额分给自己。最后一个位置则能读取全部三个键。试着把最后一行的份额加起来，显示值可能有舍入误差。

## 浏览器里实际计算了什么

这个解码器使用六项词表、四个坐标、两个注意力头和一个后归一化层。为了便于观察，它采用固定的教学权重，对示例文本按空格切分。真实系统从数据中学习嵌入与投影，分词时也经常会把单词继续拆开。第七篇固定其余参数，把一次输出偏置更新单独拿出来看。第八篇展示源句和译文之间的可见关系，连线表示允许读取哪些位置，具体对齐权重需要由模型计算。

可以直接查看[数值模型](../../src/lessons/transformer/model.ts)和[模型测试](../../src/lessons/transformer/model.test.ts)。原始编码器、解码器与注意力公式见[原始论文《Attention Is All You Need》](https://arxiv.org/html/1706.03762)。下一词元预测目标见 [Hugging Face 因果语言建模指南](https://huggingface.co/docs/transformers/en/tasks/language_modeling)。
