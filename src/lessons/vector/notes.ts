import type { Phase } from './scene'

const chinese: Record<Phase, { title: string; body: string; extra: string }> = {
  encode: {
    title: '为什么先要向量化？',
    body: '店里先给风味词打分。柑橘是 [9, 2]，花香是 [7, 1]。一杯两种风味各占一半，果香就是 (9 + 7) ÷ 2 = 8，烘焙就是 (2 + 1) ÷ 2 = 1.5。把 [8, 1.5] 存下来，下次就能直接在图上找它。',
    extra:
      '教学词表让每个数字都能追溯。以常见的句向量模型为例，分词器先把文本转为 token ID，模型查出初始词向量，再用 Transformer 结合上下文更新表示。池化把多个 token 的表示合成定长向量，有些模型还会归一化。各维含义由训练学习，通常没有可直接命名的坐标轴。',
  },
  distance: {
    title: '怎样衡量两个点有多近？',
    body: '想象两点向右差 3 格，向上差 4 格。沿格子绕着走要 7 格，拿直尺量只有 5 格。直尺量的就是欧氏距离。用勾股定理算也是一样，√(3² + 4²) = 5。',
    extra:
      '这里的图直接使用参与计算的二维坐标，横纵单位长度相同。实际系统也可以使用余弦相似度或点积，具体选择要与向量模型匹配。',
  },
  exact: {
    title: '为什么要与每条资料比较？',
    body: '你手里只有三个名额。每量一杯，就问它能不能挤掉现在的第三名。量完十二杯，没上榜的都不可能更近。这就是精确扫描。',
    extra:
      '入库时已经保存了每条资料的向量。查询只需要编码一次。同样的向量维数下，逐条扫描做的距离计算次数随资料数线性增加。',
  },
  graph: {
    title: '图索引为什么可能漏掉近邻？',
    body: '店员给每杯咖啡画了几条通往别杯的线，这张路线图叫图索引。沿线找，每次先从等候名单里最靠近你口味的那杯往外走。只量八杯就停，剩下四杯里可能藏着更近的。',
    extra:
      '虚线是课件预先给定的无向边，亮起的实线是这次发现新节点实际经过的边。入口固定，查询点没有索引边。本实验演示单层图上的有界搜索；完整 HNSW 还包含多层结构、建图及终止策略。',
  },
  compare: {
    title: '少算几次，代价是什么？',
    body: '左手拿齐十二杯算出的前三，右手拿抄近路找到的三杯。两张单上都有的，每杯算一分。比如对上两杯，就是 2 ÷ 3 ≈ 67%。这个比例叫前三名召回率（Recall@3）。',
    extra:
      '用相同输入与相同距离函数重跑才能公平比较。这里统计计算次数，每一次都有对应记录；生产延迟还受维度、数据规模、内存与并发等因素影响。',
  },
}

const english: typeof chinese = {
  encode: {
    title: 'Why encode the text first?',
    body: 'The café gives citrus [9, 2] and floral [7, 1]. A cup with equal parts of each gets (9 + 7) ÷ 2 = 8 for fruit and (2 + 1) ÷ 2 = 1.5 for roast. Save [8, 1.5] once and you can find this cup on the map whenever you like.',
    extra:
      'In this lesson you can trace each number back to a word. A typical sentence encoder starts with token IDs and learned embeddings. A Transformer combines context across tokens, then a pooling step produces a fixed-length vector. Some models also normalize it. Learned dimensions generally have no simple names.',
  },
  distance: {
    title: 'How far apart are two points?',
    body: 'Imagine moving 3 squares right and 4 up. Walking along the grid takes 7 steps. A ruler laid straight across reads just 5. That straight line is the Euclidean distance. The Pythagorean theorem gives the same result, √(3² + 4²) = 5.',
    extra:
      'Both axes use the same unit scale and the plotted coordinates are the ones used in the calculation. A retrieval system may also use cosine similarity or a dot product, depending on its encoder.',
  },
  exact: {
    title: 'Why compare every record?',
    body: 'You have three spots on a list. As each new cup arrives, can it beat third place? After checking all twelve, you know that none of the cups you left out were closer. This is an exact scan.',
    extra:
      'The records were encoded when they entered the collection. Only the query needs encoding at search time. At a fixed dimension, the number of distance calculations in a full scan grows linearly with the collection size.',
  },
  graph: {
    title: 'How can a graph miss a close neighbor?',
    body: 'The café draws links from each cup to a few others. This route map is a graph index. Follow the links from the closest cup still on the waiting list. Stop after eight checks and a better cup could be hiding among the other four.',
    extra:
      'Dashed lines are predefined undirected edges. Solid lines mark edges used to discover records in this run. The query has no index edges. This lesson uses a single layer and a fixed entry point. HNSW also includes multiple layers, graph construction and stopping rules.',
  },
  compare: {
    title: 'What do fewer comparisons cost?',
    body: 'Hold the full scan’s three winners in one hand and the shortcut’s three picks in the other. Count each cup on both lists once. Two matches would give 2 ÷ 3 ≈ 67%. This fraction is called recall@3.',
    extra:
      'Use the same input and distance function for both runs. Each comparison here corresponds to one record. Measuring production latency would also require accounting for dimensions, collection size, memory and concurrency.',
  },
}
export const notes = { en: english, 'zh-CN': chinese }
