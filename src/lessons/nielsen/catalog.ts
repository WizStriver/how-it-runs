import type { Pair, Unit } from './types'

export const chapterNames: Pair[] = [
  [
    "Neurons and learning",
    "神经元与学习"
  ],
  [
    "Backpropagation",
    "反向传播"
  ],
  [
    "Learning in practice",
    "改进学习效果"
  ],
  [
    "Universal approximation",
    "通用逼近"
  ],
  [
    "Unstable gradients",
    "不稳定的梯度"
  ],
  [
    "Deep learning",
    "深度学习"
  ],
  [
    "Simple explanations",
    "简单的解释"
  ]
]
export const courseName = {en: 'Neural Networks and Deep Learning', 'zh-CN': '神经网络与深度学习'}
export const routeFor = (slug:string) => 'nielsen-'+slug

export const courseEntries: Pick<Unit,'slug'|'chapter'|'title'|'intro'>[] = [
  {
    "slug": "neurons",
    "chapter": 1,
    "title": [
      "When does a neuron switch on?",
      "一个神经元什么时候会亮？"
    ],
    "intro": [
      "Build a decision from two binary inputs. Compare an abrupt threshold with a response whose slope can guide learning.",
      "用两个开关做一个决定，再比较突然翻转的阈值和可以沿斜率学习的平滑输出。"
    ]
  },
  {
    "slug": "digits",
    "chapter": 1,
    "title": [
      "How can pixels vote for a digit?",
      "像素怎样变成一个数字判断？"
    ],
    "intro": [
      "Train a small network on three original glyphs, flip a pixel and follow its effect through the hidden layer.",
      "在三个原创小字形上训练一个网络，翻转一个像素，追踪变化怎样穿过隐藏层。"
    ]
  },
  {
    "slug": "descent",
    "chapter": 1,
    "title": [
      "How does a mini-batch choose an update?",
      "一个小批量怎样决定更新方向？"
    ],
    "intro": [
      "Fit a single parameter to four targets. Compare a full gradient with a cheap estimate and watch the next loss.",
      "用一个参数拟合四个目标。比较全量梯度与小批量估计，直接看下一步损失。"
    ]
  },
  {
    "slug": "ch2-matrix-forward",
    "chapter": 2,
    "title": [
      "Vectorized forward pass, cost assumptions & Hadamard product",
      "矩阵正传、代价两假设与 Hadamard 乘积"
    ],
    "intro": [
      "Pack layer inputs into matrices, examine the two rules a cost function needs for backpropagation, and isolate elementwise multiplication.",
      "把逐个神经元求和改写成矩阵乘法，弄清反向传播依赖的两条代价假设，并看清逐元素乘积 ⊙ 的作用。"
    ]
  },
  {
    "slug": "ch2-bp-equations",
    "chapter": 2,
    "title": [
      "The four fundamental equations (BP1–BP4)",
      "反向传播四大基本方程（BP1–BP4）"
    ],
    "intro": [
      "Compute δ at the output and hidden layers, turn δ into bias and weight gradients, and verify every derivative against finite differences.",
      "从输出误差 δ³ 出发推导隐藏层误差 δ² 与偏置、权重梯度，并用数值差分实时校验每一项偏导。"
    ]
  },
  {
    "slug": "ch2-minibatch-step",
    "chapter": 2,
    "title": [
      "Mini-batch backpropagation & one SGD step",
      "小批量反向传播算法与单步梯度更新"
    ],
    "intro": [
      "Run the full loop over a mini-batch, compare sample-by-sample updates with matrix batching, and watch five gradient steps reduce the cost.",
      "把多个样本的梯度累加平均，对比循环实现与矩阵批处理伪代码，并实际运行五步梯度下降观察代价变化。"
    ]
  },
  {
    "slug": "ch2-speed-big-picture",
    "chapter": 2,
    "title": [
      "Why backprop is fast & computational-graph big picture",
      "反向传播的效率来源与计算图全局视角"
    ],
    "intro": [
      "Measure why finite differences collapse at scale, then trace a single weight perturbation through every intermediate node in the graph.",
      "对比有限差分与反向传播的复杂度鸿沟，并沿着计算图追踪一次微扰 Δw 如何逐跳传到最终代价。"
    ]
  },
  {
    "slug": "ch3-cross-entropy-softmax",
    "chapter": 3,
    "title": [
      "Cross-entropy cost, neuron saturation & Softmax",
      "交叉熵代价、神经元饱和与 Softmax"
    ],
    "intro": [
      "Escape flat sigmoid plateaus where wrong predictions learn slowly, trace entropy surprise, and normalize multi-class outputs with Softmax.",
      "破解“错得越多学得越慢”的 Sigmoid 饱和困境，理解交叉熵的信息含义，并把多分类输出概率化。"
    ]
  },
  {
    "slug": "ch3-overfitting-l1-l2",
    "chapter": 3,
    "title": [
      "Overfitting, L2 weight decay & L1 sparsity",
      "过拟合、L2 权重衰减与 L1 稀疏惩罚"
    ],
    "intro": [
      "Fit a high-degree curve to 8 noisy points, watch validation error separate from training error, and contrast how L2 and L1 shrink parameters.",
      "用高次多项式拟合 8 个带噪训练点，直击训练/验证误差分叉，并对比 L2 按比例衰减与 L1 归零稀疏的不同机制。"
    ]
  },
  {
    "slug": "ch3-dropout-augmentation",
    "chapter": 3,
    "title": [
      "Dropout ensembles & dataset augmentation",
      "Dropout 随机失活与训练数据扩充"
    ],
    "intro": [
      "Turn off hidden units during training to average many sub-networks, verify test-time weight scaling by p, and measure how synthetic data beats overfitting.",
      "训练时随机屏蔽隐藏元以逼出冗余表征、测试时按保留概率 p 缩放权重，并量化扩充样本如何压缩泛化差距。"
    ]
  },
  {
    "slug": "ch3-weight-init",
    "chapter": 3,
    "title": [
      "Weight initialization: 1/√n_in prevents saturation",
      "权重初始化：用 1/√n_in 避开早期饱和停滞"
    ],
    "intro": [
      "Compare naive N(0, 1) initialization against 1/√n_in scaling as fan-in grows, count saturated tails (|z| > 4), and track the first 20 training epochs.",
      "当输入连接数 n_in 增大时，对比粗放的 N(0, 1) 与缩放后的 N(0, 1/√n_in) 在 |z|>4 饱和比例和前 20 轮学习速度上的差异。"
    ]
  },
  {
    "slug": "ch3-hyperparams-splits",
    "chapter": 3,
    "title": [
      "Tuning hyper-parameters: η, early stopping & splits",
      "超参数调优：学习率、早停与三集划分"
    ],
    "intro": [
      "Bracket a stable learning rate, enforce validation-only early stopping without peeking at the test set, and trade mini-batch noise against throughput.",
      "用数量级试探锁定学习率 η，严守“训练/验证/测试”三集隔离与早停原则，并权衡小批量大小 m 的噪声与并行速度。"
    ]
  },
  {
    "slug": "ch3-momentum-neurons-stories",
    "chapter": 3,
    "title": [
      "Momentum, Hessian curvature, activations & stories",
      "动量、Hessian 曲率、其他激活函数与经验反思"
    ],
    "intro": [
      "Speed across narrow ravines with momentum instead of inverting giant Hessians, compare sigmoid vs tanh vs ReLU derivatives, and separate heuristic stories from empirical tests.",
      "对比牛顿 Hessian、动量 SGD 与普通 SGD 在狭长山谷上的表现，检验激活函数家族，并反思神经网络中的“直觉故事”。"
    ]
  },
  {
    "slug": "bumps",
    "chapter": 4,
    "title": [
      "How can smooth neurons build a local bump?",
      "平滑神经元怎样拼出一块凸台？"
    ],
    "intro": [
      "Place two soft thresholds on a number line. Subtract one from the other to select a bounded interval.",
      "在数轴上放置两道平滑门槛，用它们的差选出一个有限区间。"
    ]
  },
  {
    "slug": "approximation",
    "chapter": 4,
    "title": [
      "How do small plateaus approximate a curve?",
      "一组小平台怎样逼近整条曲线？"
    ],
    "intro": [
      "Construct a network for a continuous target and compare both curves on a common grid.",
      "为一条连续目标曲线构造网络，在同一组采样点上比较两条曲线。"
    ]
  },
  {
    "slug": "towers",
    "chapter": 4,
    "title": [
      "How do intervals become a two-dimensional tile?",
      "一维区间怎样围成二维小块？"
    ],
    "intro": [
      "Combine a horizontal strip with a vertical one, then use the same idea to approximate a surface.",
      "把横向条带与纵向条带相交，再推到覆盖整个曲面。"
    ]
  },
  {
    "slug": "ch5-vanishing-exploding",
    "chapter": 5,
    "title": [
      "Vanishing & exploding gradients along a deep chain",
      "深层链式反传中的梯度消失与梯度爆炸"
    ],
    "intro": [
      "Multiply w · σ′(z_l) backward through L layers and watch how weights, bias saturation, and depth conspire to crush or blow up early-layer learning.",
      "沿着 L 层链式连乘 w · σ′(z_l)，亲手观察权重大小、偏置饱和与深度如何把浅层梯度压缩归零或指数放大。"
    ]
  },
  {
    "slug": "ch5-wide-matrix-products",
    "chapter": 5,
    "title": [
      "Wide networks: matrix products & unstable directions",
      "宽网络中的矩阵连乘与不稳定的方向放大"
    ],
    "intro": [
      "Extend the scalar chain to 2-neuron-wide layers, inspect the backward Jacobian matrix product, and watch orthogonal error directions diverge across depth.",
      "把标量连乘推广到每层多个神经元的宽网络，观察雅可比矩阵连乘，看不同正交方向上的误差如何分道扬镳。"
    ]
  },
  {
    "slug": "ch5-other-obstacles",
    "chapter": 5,
    "title": [
      "Other obstacles: activation saturation, init & momentum",
      "深度训练的其他障碍：激活饱和、初始化与动量配合"
    ],
    "intro": [
      "Explore the companion obstacles highlighted at the end of Chapter 5: sigmoid final-hidden-layer saturation (Glorot & Bengio 2010) and initialization × momentum sensitivity (Sutskever et al. 2013).",
      "结合第 5 章末引用的两项经典研究（Glorot & Bengio 2010 与 Sutskever 等 2013），动手测试激活函数、初始化尺度与动量调度如何耦合决定深网能否练动。"
    ]
  },
  {
    "slug": "convolution",
    "chapter": 6,
    "title": [
      "How does a filter find the same edge twice?",
      "同一个滤波器怎样在不同位置寻找边缘？"
    ],
    "intro": [
      "Slide a window over a small image, compute its response, then keep the strongest responses in each neighborhood.",
      "让窗口扫过一张小图，算出每处响应，再保留各邻域里最强的信号。"
    ]
  },
  {
    "slug": "train-convnet",
    "chapter": 6,
    "title": [
      "How does an image error reach a shared filter?",
      "分类误差怎样传回共享滤波器？"
    ],
    "intro": [
      "Trace a complete two-filter classifier through pooling, a dense readout and one real gradient update.",
      "让一张图经过两个滤波器、池化和分类层，再观察一次真实的梯度更新。"
    ]
  },
  {
    "slug": "vision-evaluation",
    "chapter": 6,
    "title": [
      "What does a better vision score establish?",
      "图像识别分数变高，能说明什么？"
    ],
    "intro": [
      "Rank six toy labels, combine predictions and learn to compare the historical image-recognition experiments on their own terms.",
      "给六个候选类别排序，合并预测，再用相同的评价口径阅读书中的历史图像识别实验。"
    ]
  },
  {
    "slug": "sequence-memory",
    "chapter": 6,
    "title": [
      "How can a network remember an earlier input?",
      "网络如何记住更早的输入？"
    ],
    "intro": [
      "Unroll a recurrent network through time, then compare a gated memory path with the same repeated inputs.",
      "把循环网络沿时间展开，然后在同一输入上对照一条带门控的记忆路径。"
    ]
  },
  {
    "slug": "generative-models",
    "chapter": 6,
    "title": [
      "How is generating an input different from labeling it?",
      "生成输入和给输入分类有什么不同？"
    ],
    "intro": [
      "Enumerate a tiny energy model. Follow the probability flow from visible to hidden and back again.",
      "枚举一个小型能量模型，沿着可见单元到隐藏单元、再返回的路径计算概率。"
    ]
  },
  {
    "slug": "feedback",
    "chapter": 6,
    "title": [
      "When does a better benchmark help real users?",
      "基准分数提高了，用户一定受益吗？"
    ],
    "intro": [
      "Revisit the book’s 2015 outlook by measuring a fictional intent-driven interface. Change who uses it and who sends feedback.",
      "回到原书 2015 年的展望。用一个虚构的意图识别界面，分别改变用户构成和反馈来源，检验产品究竟有没有改善。"
    ]
  },
  {
    "slug": "simple-rules",
    "chapter": 7,
    "title": [
      "Does a simple explanation have to be the true one?",
      "一个简单的解释，一定是真的吗？"
    ],
    "intro": [
      "Test two rules that initially fit exactly the same observations. Use their first disagreement to design a better experiment.",
      "检验两条起初同样符合观测的规则，找到它们最早发生分歧的地方，再设计一次更有辨别力的实验。"
    ]
  }
]
