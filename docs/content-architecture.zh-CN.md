# 知识内容架构

[English](content-architecture.md) · **简体中文** · [贡献教程](../CONTRIBUTING.zh-CN.md)

## 新内容放在哪里

| 想添加的内容 | 作者修改的位置 | 网站自动得到什么 |
| --- | --- | --- |
| 现有课程里的一个追问 | 课程的 `defineLessonQuestions` 定义 | 图谱依赖、适用帧、深链定位和回程验算 |
| 可被多门课复用的实验 | 在主题模块定义 `ConceptNode`，从内容包的 `nodes` 导出 | 稳定的知识点链接，各课程可按 ID 载入同一实验 |
| 新学科或新课程 | 建立 `src/content/<主题>/pack.ts`；有目录条目时增加 `lessons.ts` | 自动发现、课程排序、归属索引和生产分包 |
| 特殊交互或来源 | 在节点上声明可选的 `view.figure`、`view.controls`、`view.scene`、`sources` | 通用阅读器按需呈现自定义视图 |

`lessons.ts` 导出数值型 `order` 和名为 `lessons` 的 `RegisteredLesson[]`。课程视图通过 `lazy(() => import(...))` 加载。相同顺序的包按目录名排序。只提供知识点的包可以省去课程清单。移动知识点时，保留 ID 和公开路由即可保留链接。已有学习记录还依赖预设编号和帧号，调整课程内容时应保留其含义。[向量内容包](../src/content/vector/pack.ts) · [课程清单](../src/content/vector/lessons.ts) · [知识点模型](../src/knowledge/model.ts)

双语开场题写在内容包的 [firstLook.ts](../src/content/vector/firstLook.ts)。按课程 ID 导出 `lessonLooks`，按知识点 ID 导出 `firstLooks`，没有对应内容的集合可以省略。课程在实验控件之前渲染 `<FirstGuess item={lessonLooks[lesson.id]} />`。知识点通过 `nodes = withFirstLooks(rawNodes, firstLooks)` 接入，独立访问和沿依赖追问都能看到同一道题。论文入口直接复用第一个主题的题目。

每道 [FirstLook](../src/knowledge/firstLook.ts) 包含双语题干 `prompt`、两个双语选项 `choices`、从零开始的正确选项下标 `correct` 和双语原因 `why`。[覆盖测试](../src/knowledge/firstLook.test.ts) 自动发现每个包，核对题目和实际加载结果。验算所需的线索如果在中间一帧，可以用 `reviewFrame(choice)` 指向这一帧。自定义动画用 `view.steps` 提供自己的步骤名称。

所有一级主题都可以展开和收起，只有一篇实验的主题也一样。打开目录时会自动展开当前实验所在的主题。没有设置 `series` 的实验使用双语 `topic` 作为目录标题。多篇实验归入同一主题时，共用 `series.id` 和双语名称。系列内需要再分组时，填写含稳定 ID 与双语名称的 `section`。书籍目录可以设置 `series.collapsibleSections` 让读者按章展开。目录自动统计篇数，组内沿用注册顺序。[Nielsen 课程清单](../src/content/nielsen/lessons.ts)

## 把课程接到另一个学科

假设线性查找已检查三个元素中的一个或两个。分数实验 `share` 位于另一个主题，扫描课程可以直接复用它。

```ts
// src/content/search/questions.ts
import { defineLessonQuestions } from '../../knowledge/lesson-questions'

export const scanQuestions = defineLessonQuestions<{ compared: number }>([{
  id: 'share',
  ask: ['What fraction of the three items have we checked?', '三个元素已经检查了几分之几？'],
  when: ({ compared }) => compared > 0,
  resolve: ({ compared }) => ({
    check: {
      question: ['How much of this list have we checked?', '这次扫描已经检查了几分之几？'],
      answers: [['1/3', '1/3'], ['2/3', '2/3'], ['3/3', '3/3']],
      correct: compared - 1,
      reason: [`Checked ${compared} of 3 items.`, `已检查 3 个元素中的 ${compared} 个。`],
    },
  }),
}])
```

```ts
// src/content/search/pack.ts
import type { PackMetadata } from '../../knowledge/content'
import { scanQuestions } from './questions'

export const nodes = []
export default {
  group: ['Algorithms', '算法'],
  questions: { 'linear-search': scanQuestions.edges },
} satisfies PackMetadata
```

课程把 `scanQuestions.at({ compared: step.index + 1 })` 传给 `KnowledgeLinks`。从图谱进入时，调用 `scanQuestions.locate(id, steps.length, i => ({ compared: i + 1 }))`，返回非负值就跳到对应帧。图谱上的提问和回到原题时的验算由同一处定义产生。验收时走到第二次比较，返回后答案应为 2/3。[生产课程接入示例](../src/lessons/vector/Workbench.tsx)

## 怎样表达两个知识点的关系

- **前置依赖**表示继续推导需要先回答一个问题。课程声明适用帧和回程验算。知识点在 `needs` 中指向下一级实验，指定起始预设，并以 `apply` 把结果用回父节点的输入。前置链必须有尽头。构建会检查成环、失效目标。
- **课程章节**表示内容归属。在 `topics[lessonId]` 中列出章节 ID 和双语名称，读者可从课程进入相应章节。
- **相关知识**表示对比、演进、类比或延伸。在 `related` 中填写带命名空间的起点、终点、关系类型及双语理由。这类关系可以成环，也可反向发现。向量主题用一条声明把检索嵌入训练和 Bahdanau 对齐训练连在一起，读者可从两端比较训练信号。[在线对照](https://wizstriver.github.io/how-it-runs/#knowledge-map/concept/vec-embed-learn)

课程和知识点各有独立的 ID 空间，图谱用 `lesson/<id>`、`concept/<id>` 区分。ID 使用小写字母、数字和连字符。多个父节点可以共用一个基础实验，各自提出具体问题。每个实验都应能从课程或前置链抵达，横向类比用于扩展阅读。

## 如何构建和发布

编译器扫描 `src/content/*`，统一校验引用，在 `src/knowledge/generated/` 生成可重建的索引。首页读取课程清单，图谱链接读取当前节点及相邻关系所在的分片，实验阅读器按 ID 查归属并按主题加载。并发请求同一包会共享加载结果，失败后可重试。开发服务在源文件变化后重建索引，`npm test` 和 `npm run build` 会先生成索引。只想检查内容可运行 `npm run content:index`。[索引编译器](../scripts/generate-content.ts) · [图谱规则](../src/knowledge/graph.ts)

GitHub Actions 验证并构建每次变更。主分支通过浏览器测试后，会将同一份静态产物发布到 GitHub Pages。编译器按稳定哈希组织地图分片。每片最多容纳 32 个中心节点，完整哈希碰撞时允许例外。读者打开一个节点只需获取所在分片，其中已经包含前置、反向引用和横向关联。首次主动搜索才会在 Web Worker 里载入全站双语索引，界面每次取回一页匹配结果，排名覆盖所有主题。继续扩容时应实测首次搜索下载量，以及入边特别多的基础概念能否在手机上快速打开；若出现瓶颈，可以细分搜索索引或把大节点的邻居列表分页保存，课程 ID 和已编写的追问仍可沿用。[发布流程](../.github/workflows/ci.yml)
