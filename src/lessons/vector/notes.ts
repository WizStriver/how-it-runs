import type { Phase } from './scene'

const chinese: Record<Phase, { title: string; body: string; extra: string }> = {
  encode: {
    title: '为什么先要向量化？',
    body: '数据库需要一种能计算的表示。这里给每个风味词分配两个数，查询和资料库都用同一张词表，分别对两个维度求均值。两个向量因此可以放进同一个空间。',
    extra:
      '教学词表让每个数字都能追溯。以常见的句向量模型为例，分词器先把文本转为 token ID，模型查出初始词向量，再用 Transformer 结合上下文更新表示。池化把多个 token 的表示合成定长向量，有些模型还会归一化。各维含义由训练学习，通常没有可直接命名的坐标轴。',
  },
  distance: {
    title: '怎样衡量两个点有多近？',
    body: '从查询点到资料点，先分别求两个坐标的差，再把差平方、相加、开根号。图上的直线就是这段欧氏距离，数值越小，排名越靠前。',
    extra:
      '这里的图直接使用参与计算的二维坐标，横纵单位长度相同。实际系统也可以使用余弦相似度或点积，具体选择要与向量模型匹配。',
  },
  exact: {
    title: '为什么要与每条资料比较？',
    body: '精确扫描依次读取文档向量，每算出一个距离，就把它与暂存的前三名比较。新的候选足够近时插入并移除末位。处理完最后一条，才得到这组数据的真实前三名。',
    extra:
      '入库时已经保存了每条资料的向量。查询只需要编码一次。同样的向量维数下，逐条扫描做的距离计算次数随资料数线性增加。',
  },
  graph: {
    title: '图索引为什么可能漏掉近邻？',
    body: '索引提前把资料点连成图。查询从入口开始，沿连边发现节点，并优先展开更靠近查询的候选。搜索预算决定最多给多少个不同的资料点计算距离。',
    extra:
      '虚线是课件预先给定的无向边，亮起的实线是这次发现新节点实际经过的边。入口固定，查询点没有索引边。本实验演示单层图上的有界搜索；完整 HNSW 还包含多层结构、建图及终止策略。',
  },
  compare: {
    title: '少算几次，代价是什么？',
    body: '精确检索给出对照答案。把图检索返回的三个 ID 与它求交集，再除以 3，就是 Recall@3。增加预算可以探索更多资料，也会增加距离计算次数。',
    extra:
      '用相同输入与相同距离函数重跑才能公平比较。这里统计计算次数，每一次都有对应记录；生产延迟还受维度、数据规模、内存与并发等因素影响。',
  },
}

const english: typeof chinese = {
  encode: {
    title: 'Why encode the text first?',
    body: 'To compare a query with records, both need coordinates in the same space. Here each flavor word has two numbers. The encoder averages each dimension using the same vocabulary for queries and records.',
    extra:
      'In this lesson you can trace each number back to a word. A typical sentence encoder starts with token IDs and learned embeddings. A Transformer combines context across tokens, then a pooling step produces a fixed-length vector. Some models also normalize it. Learned dimensions generally have no simple names.',
  },
  distance: {
    title: 'How far apart are two points?',
    body: 'Take the difference in each coordinate, square both differences, add them, and take the square root. The straight line between the points shows this Euclidean distance. Shorter distances rank first.',
    extra:
      'Both axes use the same unit scale and the plotted coordinates are the ones used in the calculation. A retrieval system may also use cosine similarity or a dot product, depending on its encoder.',
  },
  exact: {
    title: 'Why compare every record?',
    body: 'An exact scan reads one vector at a time and compares its distance with the current top three. If it ranks high enough, it enters the list and displaces the last record. The final comparison establishes the true top three.',
    extra:
      'The records were encoded when they entered the collection. Only the query needs encoding at search time. At a fixed dimension, the number of distance calculations in a full scan grows linearly with the collection size.',
  },
  graph: {
    title: 'How can a graph miss a close neighbor?',
    body: 'An index connects records in advance. Starting at an entry point, the search discovers neighbors along edges and expands the closest candidates first. The budget limits how many distinct records can be scored.',
    extra:
      'Dashed lines are predefined undirected edges. Solid lines mark edges used to discover records in this run. The query has no index edges. This lesson uses a single layer and a fixed entry point. HNSW also includes multiple layers, graph construction and stopping rules.',
  },
  compare: {
    title: 'What do fewer comparisons cost?',
    body: 'Use the exact top three as a reference. Count how many of those IDs the graph returned and divide by three to get recall@3. A larger budget explores more records at the cost of more distance calculations.',
    extra:
      'Use the same input and distance function for both runs. Each comparison here corresponds to one record. Measuring production latency would also require accounting for dimensions, collection size, memory and concurrency.',
  },
}
export const notes = { en: english, 'zh-CN': chinese }
