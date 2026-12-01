# 全书练习索引

[English](nielsen-practice.md) · **简体中文** · [逐章导读](nielsen.zh-CN.md)

下面的 38 行对应原书六章全部带编号的练习组和问题组。一组可以包含多道题。先在个人离线副本中打开相应 HTML 文件，按编号定位题组，再用表中实验检查第一步。提示为本项目原创。涉及完整数据集、长时间训练或开放性研究的问题，需要另行实施和记录实验。

<a id="chapter-1"></a>

## 第 1 章

| 离线位置 | 练习目标 | 第一步 | 实验路由 |
| --- | --- | --- | --- |
| `chap1.html#exercises_191892` | 阈值与缩放 | 把所有权重和偏置同乘正数。先看加权和的符号，再取 sigmoid 极限。单独处理加权和等于零的情况。 | `/#nielsen-neurons` |
| `chap1.html#exercise_513527` | 把数字编码为二进制位 | 每个二进制位设一个输出。最低位收集代表奇数的输入。先假设正确类别为 1、其余为 0，再分析有误差的分数。 | `/#nielsen-digits` |
| `chap1.html#exercises_647181` | 找出最陡的方向 | 固定位移长度，让位移与梯度的点积尽量小。一维时只需比较两个符号。 | `/#nielsen-descent` |
| `chap1.html#exercise_263792` | 批量大小为一 | 先沿一个样本的斜率走，再沿全部样本的平均斜率走。分别统计更新次数和方向的波动。 | `/#nielsen-descent` |
| `chap1.html#exercise_717502` | 展开矩阵乘法 | 挑 W 的一行，与输入逐项相乘求和，只加这一行的偏置，再做激活。 | `/#nielsen-digits` |
| `chap1.html#exercise_420023` | 检验去掉隐藏层的分类器 | 固定数据划分、训练预算与种子。比较各类错误和留出集准确率。小字形实验可以帮你看清结构变化。 | `/#nielsen-digits` |

<a id="chapter-2"></a>

## 第 2 章

| 离线位置 | 练习目标 | 第一步 | 实验路由 |
| --- | --- | --- | --- |
| `chap2.html#problem_543309` | 翻译两种误差方程 | 把局部导数放进对角矩阵。用它乘一个向量，逐分量与逐元素乘法对照。 | `/#nielsen-ch2-bp-equations` |
| `chap2.html#exercise_522523` | 推导偏置与权重的敏感度 | 写出 z = wa + b，固定上游激活。分别追踪 b 与 w 增加一个微小量后，变化怎样传到损失。 | `/#nielsen-ch2-bp-equations` |
| `chap2.html#exercises_675621` | 替换一个局部导数 | 先替换一个节点的激活函数，找出链式法则中变化的因子。再把所有激活函数换成恒等映射。 | `/#nielsen-ch2-bp-equations` |
| `chap2.html#problem_269962` | 整批样本一起反传 | 把样本排成列，一次矩阵乘法累加外积，沿样本轴求偏置误差和。批量大小只除一次。 | `/#nielsen-ch2-minibatch-step` |

<a id="chapter-3"></a>

## 第 3 章

| 离线位置 | 练习目标 | 第一步 | 实验路由 |
| --- | --- | --- | --- |
| `chap3.html#exercise_35813` | 求 sigmoid 的导数 | 对 1/(1+exp(−z)) 求导。整理到表达式中只剩输出值及其与 1 的差。 | `/#nielsen-ch3-cross-entropy-softmax` |
| `chap3.html#exercises_824189` | 分清目标与预测概率 | 先取目标为 1、预测接近 0。再让目标取小数，把代价当作预测的函数寻找最小值。 | `/#nielsen-ch3-cross-entropy-softmax` |
| `chap3.html#problems_382219` | 比较输出层梯度 | 保持输入和目标相同，分别推导平方损失配 sigmoid 输出和线性输出时的权重梯度。圈出饱和导致的因子。 | `/#nielsen-ch3-cross-entropy-softmax` |
| `chap3.html#problem_712707` | 分清特征尺度与饱和 | 让一个输入特征接近零，比较偏置梯度和权重梯度。解释改换损失可以消去哪一项。 | `/#nielsen-ch3-cross-entropy-softmax` |
| `chap3.html#exercise_332838` | 检查归一化 | 取三个零分数。分别计算三个独立 sigmoid 的总和，以及对同一组分数做 softmax 的总和。 | `/#nielsen-ch3-cross-entropy-softmax` |
| `chap3.html#exercises_193619` | 追踪 softmax 中的竞争 | 只提高一个分数，其他分数固定。所有输出共用的分母都变了。求雅可比矩阵对角与非对角项的符号。 | `/#nielsen-ch3-cross-entropy-softmax` |
| `chap3.html#problem_905066` | 从概率恢复相差常数的分数 | 对两个正的类别概率取对数后相减。找出消掉的项，以及无法从概率恢复的信息。 | `/#nielsen-ch3-cross-entropy-softmax` |
| `chap3.html#problems_805405` | 让类别分布变尖并推导更新 | 对目标类的负对数概率求导。然后一起放大所有分数。取极限时单独讨论最大值并列的情况。 | `/#nielsen-ch3-cross-entropy-softmax` |
| `chap3.html#exercise_195778` | 选择保持标签的变换 | 画一个 6 并旋转它。说明在哪些情况下训练程序沿用的原标签已经失效。 | `/#nielsen-ch3-dropout-augmentation` |
| `chap3.html#problem_455958` | 设计数据规模实验 | 逐次扩大嵌套训练集，固定验证集。报告不同种子的波动。有限条观测还不足以确定渐近极限。 | `/#nielsen-ch3-dropout-augmentation` |
| `chap3.html#exercise_319349` | 追踪加权和的方差 | 先固定输入，累加独立项的方差，计入偏置的贡献，最后一步才开平方。 | `/#nielsen-ch3-weight-init` |
| `chap3.html#problem_735589` | 比较初始化与权重衰减 | 初始化改变起始分布，衰减在每次更新时缩放现有权重。先关闭数据梯度，追踪多步后的方差。 | `/#nielsen-ch3-weight-init` |
| `chap3.html#problems_201277` | 实现稳定的损失及惩罚更新 | 试写按符号计算的 L1 更新，检查零点附近。交叉熵先从代数上化简输出误差，再代入饱和输出。 | `/#nielsen-ch3-overfitting-l1-l2` |
| `chap3.html#problem_831601` | 根据验证数据决定早停 | 保存最佳检查点，统计距上次改善经过几轮。用一段先平台、后回升的曲线检验，区分最佳轮与停止轮。 | `/#nielsen-ch3-hyperparams-splits` |
| `chap3.html#exercise_336628` | 建立学习率调度规则 | 把每次验证平台期、调低学习率和最终停止的决定逐行记录，明确何时清零耐心计数。 | `/#nielsen-ch3-hyperparams-splits` |
| `chap3.html#exercise_281746` | 为超参数选择目标 | 找出学习率影响训练轨迹的位置，以及惩罚项进入损失的位置。决定用哪份数据评判选择。 | `/#nielsen-ch3-hyperparams-splits` |
| `chap3.html#exercise_603875` | 检验非常规动量系数 | 让新梯度为零，追踪旧速度连续五步。分别观察符号和绝对值。 | `/#nielsen-ch3-momentum-neurons-stories` |
| `chap3.html#problem_713937` | 为 SGD 加上速度状态 | 每个参数配一个速度。验证动量为零时退化成 SGD，并检验每批清零速度会丢掉什么。 | `/#nielsen-ch3-momentum-neurons-stories` |
| `chap3.html#exercise_589023` | 联系 tanh 与 sigmoid | 把 tanh 展成指数形式，代入一半的输入。先在零点与一个非零点检查，再整理恒等式。 | `/#nielsen-ch3-momentum-neurons-stories` |

<a id="chapter-4"></a>

## 第 4 章

| 离线位置 | 练习目标 | 第一步 | 实验路由 |
| --- | --- | --- | --- |
| `chap4.html#problem_863961` | 探究单隐藏层的存在性 | 当前矩形用第二个隐藏层实现条带相交。先找出这项依赖，再考虑另一类二维构造基元。 | `/#nielsen-towers` |
| `chap4.html#problems_963556` | 比较 ReLU 与线性构件 | 用平移后的 ReLU 拼出带折点的折线。再复合多个仿射映射，检查没有非线性激活时能否产生折点。 | `/#nielsen-bumps` |

<a id="chapter-5"></a>

## 第 5 章

| 离线位置 | 练习目标 | 第一步 | 实验路由 |
| --- | --- | --- | --- |
| `chap5.html#exercise_255808` | 检验局部斜率论证 | 每层记录权重乘激活导数。导数可能很大只给出上界，真正的乘积取决于前向传播实际到达的输入。 | `/#nielsen-ch5-vanishing-exploding` |
| `chap5.html#problems_778071` | 寻找能传递信号的窄区间 | sigmoid 斜率峰值为四分之一。检查加权斜率在哪里可能超过一，再用局部线性展开在有界区间上逼近恒等映射。 | `/#nielsen-ch5-vanishing-exploding` |

<a id="chapter-6"></a>

## 第 6 章

| 离线位置 | 练习目标 | 第一步 | 实验路由 |
| --- | --- | --- | --- |
| `chap6.html#problem_366128` | 累加共享滤波器的梯度 | 先对一个窗口求导，再把共用同一权重的所有位置的贡献相加。最大池化的误差沿胜出位置回传。 | `/#nielsen-train-convnet` |
| `chap6.html#exercise_683491` | 去掉全连接隐藏层 | 追踪去层前后进入 softmax 的形状。固定训练预算，用多个种子比较留出集准确率。 | `/#nielsen-vision-evaluation` |
| `chap6.html#problem_834310` | 控制条件比较激活函数 | 切换 sigmoid 和 tanh，记录数据与优化器设置。既看初始激活分布，也看最终验证误差。 | `/#nielsen-train-convnet` |
| `chap6.html#problem_437600` | 把输入平移过池化边界 | 把笔画平移一个像素，追踪特征图与池化格。另做一个靠边例子，检查补边或裁剪的影响。 | `/#nielsen-convolution` |
| `chap6.html#problems_269956` | 设计可复现的卷积训练 | 分别检验早停、任意划分评估、调度、增强以及存取模型后结果一致。改变 ReLU 初始化时记录训练与验证曲线、各层激活和梯度尺度。 | `/#nielsen-train-convnet` |

<a id="chapter-7"></a>

## 附录

`sai.html` 以开放问题收束。打开 `/#nielsen-simple-rules`，构造两个能解释现有数据的规则，写下能区分它们的下一次观测，再说明这一观测仍不能证明什么。
