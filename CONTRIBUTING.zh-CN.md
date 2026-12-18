# 为「原理现场」贡献代码与内容

[English](CONTRIBUTING.md) · **简体中文** · [项目首页](README.zh-CN.md)

你可以从一处让人读不懂的动画说明、一组能暴露算法错误的输入，或一篇完整的新实验开始。议题和拉取请求均可使用简体中文或英文。

## 选择贡献方式

- **修正讲解或交互。** 写明实验 ID、输入、播放步骤，以及实际与预期结果。[反馈问题](https://github.com/WizStriver/how-it-runs/issues/new?template=bug.yml)
- **提出一篇新实验。** 给出学习问题、一组小输入，以及读者应当能预测的一个决策。例如，讲注意力机制时，可以让读者改变掩码，观察哪些 token 还能影响输出。[提议新实验](https://github.com/WizStriver/how-it-runs/issues/new?template=lesson.yml)
- **提交已有的小修复。** 可以直接发起拉取请求。先看已有议题，避免重复开发。[查看议题](https://github.com/WizStriver/how-it-runs/issues)

每篇课程和每个基础实验都要配一组中英文的 [ELI5 开场题](docs/lesson-design.zh-CN.md#eli5-是前提)。先给日常线索，再引出术语。在手机窄屏上分别选择两种答案，再[跳过开场题，逐帧验收实验](docs/lesson-design.zh-CN.md#跳过开场题再验收每一帧)。请在合并请求中附上一例独立复算或可查证的来源。

新增实验时，把每个陌生操作写成一个可追问的问题，登记依赖边，提供可运行的基础实验，并用原输入生成回程验算。在拉取请求中附上一组非默认输入的往返记录。[实验设计规范](docs/lesson-design.zh-CN.md#向下寻找依赖向上重建理解) · [课程覆盖索引](docs/knowledge-audit.zh-CN.md)

## 准备开发环境

先在 GitHub 上 Fork 仓库，把下方的 `YOUR-ACCOUNT` 替换为你的 Fork 所属账号。使用 Node.js 22.12 或更高版本及 npm。

```sh
git clone https://github.com/YOUR-ACCOUNT/how-it-runs.git
cd how-it-runs
git remote add upstream https://github.com/WizStriver/how-it-runs.git
git switch -c my-change
npm ci
npm run dev
```

打开 Vite 在终端显示的地址。应用在本地浏览器中运行，首次打开时使用英文，在页首可切换简体中文。两种语言共用同一个实验地址。

## 添加一篇实验

读者学完应该能预测什么？先挑一个小输入，再找出让答案变得可见的那次操作。设计指南用 20 个原作说明什么时候一个视图就够、怎样组合几种方式，以及怎样核对结果。[怎样设计一篇原理可视化实验](docs/lesson-design.zh-CN.md)

每篇实验负责自己的输入、算法、步骤和画面。对于按步骤推进的实验，共用播放器控制播放速度与当前步骤下标。涉及模拟时间时，由本课提供事件的时间戳。画面、文字和数字都读取同一步骤，读者后退时才能还原整个现场。

以三张牌为例。读者应当能解释，为什么找 `2` 只检查两张，找 `4` 却要检查全部三张。先写下两条预期路径，再按[ELI5 验收指南](docs/eli5-review.zh-CN.md)逐帧对照。

**1. 创建 `src/lessons/linear-search/Lesson.tsx`。** 每次只比较一张。划掉已排除的牌，标出当前牌，在 `data-step-cue` 中写出比较和下一步。让讲解和播放器共用一个 `data-experiment` 容器，手动步进时播放器就能找到讲解。换目标时先回到第一张。

```tsx
import { lessonLooks } from '../../content/search/firstLook'
import { scanQuestions } from '../../content/search/questions'
import { useLanguage } from '../../i18n/Language'
import { KnowledgeLinks } from '../../knowledge/KnowledgeLinks'
import { useLessonState } from '../../knowledge/useLessonState'
import { Playback, usePlayback } from '../../player/Playback'
import { FirstGuess } from '../../ui/FirstGuess'
import type { LessonInfo } from '../definition'

const cards = [7, 2, 9]

function traceSearch(target: number) {
  const steps = []
  for (const [index, value] of cards.entries()) {
    const found = value === target
    steps.push({ index, value, found })
    if (found) break
  }
  return steps
}

export default function Lesson({ lesson }: { lesson: LessonInfo }) {
  const { t } = useLanguage()
  const [target, setTarget] = useLessonState('target', 2)
  const steps = traceSearch(target)
  const player = usePlayback(steps.length)
  const { index, value, found } = steps[player.index]
  const contextAt = (i: number) => ({ target, compared: i + 1 })
  const action = found
    ? t('Match. Stop here.', '找到了，就停在这里。')
    : index + 1 === cards.length
      ? t('No cards left. The number is missing.', '已经看完，找不到这个数。')
      : t('No match. Try the next card.', '不相等，接着看下一张。')

  return (
    <main>
      <h1>{lesson.title}</h1>
      <FirstGuess item={lessonLooks[lesson.id]} />
      <section data-experiment>
        <label>
          {t('Find', '要找的数')}
          <select value={target} onChange={event => {
            setTarget(Number(event.target.value))
            player.seek(0)
          }}>
            {[2, 9, 4].map(n => <option key={n}>{n}</option>)}
          </select>
        </label>
        <p>{cards.map((n, i) => (
          <span key={i}>
            {i < index ? <s>{n}</s> : i === index ? <mark>{n}</mark> : n}{' '}
          </span>
        ))}</p>
        <p data-step-cue>
          {t(`Card ${index + 1} of ${cards.length}`, `共 ${cards.length} 张，正看第 ${index + 1} 张`)}
          {' · '}{value} {found ? '=' : '≠'} {target}. {action}
        </p>
        <Playback player={player} />
      </section>
      <KnowledgeLinks origin={lesson.id} questions={scanQuestions.at(contextAt(index))}
        locate={id => {
          const frame = scanQuestions.locate(id, steps.length, contextAt)
          if (frame >= 0) player.seek(frame)
        }} />
    </main>
  )
}
```

**2. 在 `src/content/search/firstLook.ts` 写开场题。** 两个选项都能查看原因。跳过这道题，实验本身仍要讲清楚为什么停。

```ts
import type { FirstLook } from '../../knowledge/firstLook'

export const lessonLooks: Record<string, FirstLook> = {
  'linear-search': {
    prompt: ['Find the first 2. You turn over 7, then 2. Do you need the last card?',
      '从左往右找第一张 2。依次翻出 7 和 2，还要翻最后一张吗？'],
    choices: [['Stop here', '停下来'], ['Turn it over', '继续翻']],
    correct: 0,
    why: ['The first card was 7. The second is already the first 2.',
      '第一张是 7，第二张已经是我们要找的第一张 2。'],
  },
}
```

**3. 在 `src/content/search/lessons.ts` 登记课程。** 目录按 `order` 排序，以稳定 ID 生成路由。[向量课清单](src/content/vector/lessons.ts)

```tsx
import { lazy } from 'react'
import type { RegisteredLesson } from '../../lessons/definition'

export const order = 60
export const lessons: RegisteredLesson[] = [{
  id: 'linear-search',
  copy: {
    en: {
      category: 'Algorithms', topic: 'Search',
      title: 'When does a linear search stop?',
      summary: 'Follow a comparison through a short array.',
    },
    'zh-CN': {
      category: '算法', topic: '搜索',
      title: '线性查找在什么时候停止？',
      summary: '在一个短数组中观察每次比较。',
    },
  },
  View: lazy(() => import('../../lessons/linear-search/Lesson')),
}]
```

**4. 把扫描课程接到分数实验。** 将[接入示例](docs/content-architecture.zh-CN.md#把课程接到另一个学科)的 `questions.ts` 和 `pack.ts` 放进 `src/content/search/`。从第二次比较起，读者可以追问已检查了几分之几。

打开 `/#linear-search`，跳过开场题，用下表手工核对。每次换目标只改这一个输入。

| 目标 | 依次看到的比较 | 为什么停 | 末帧追问并返回 |
| --- | --- | --- | --- |
| 2 | 7 ≠ 2，2 = 2 | 第二张就命中，不比较 9 | 2/3 |
| 9 | 7 ≠ 9，2 ≠ 9，9 = 9 | 最后一张命中 | 3/3 |
| 4 | 7 ≠ 4，2 ≠ 4，9 ≠ 4 | 已无下一张，未找到 | 3/3 |

找 `4` 时，从末帧退一步。第二张牌应重新高亮，讲解应恢复为「2 ≠ 4，接着看下一张」，此时追问的答案也应回到 2/3。切换语言，核对目标和位置保持不变。

扩展为正式实验时，可以把步骤生成提取为纯函数，用能独立验算的小例子测试。算法测试放在 `src/lessons/<topic>/` 目录下，文件名以 `*.test.ts` 结尾，`npm test` 会自动发现它们。向量检索实验分别提供了[步骤生成](src/lessons/vector/lessonData.ts)、[步骤类型](src/lessons/vector/scene.ts)、[画布](src/lessons/vector/Space.tsx)和[算法测试](src/lessons/vector/trace.test.ts)。

添加多篇系列时，为每篇分配独立、稳定的实验 ID，并登记同一个 `series` ID 和英中双语系列名。目录会按注册顺序把篇目分组。[Transformer 篇目表](src/lessons/transformer/outline.ts)演示了多条路由怎样复用同一个视图和数值模型。

扩展 Nielsen 课程时，在[课程目录](src/lessons/nielsen/catalog.ts)定义双语标题、简介和稳定路由，在相应的 `chN.ts` 中定义计算和分帧。每帧的图、公式与正文共用同一组计算结果。图形和可调参数的类型在[实验接口](src/lessons/nielsen/types.ts)中；第四章的[曲线构造](src/lessons/nielsen/ch4.ts)提供了一个可手算的例子。两份练习索引中的四列表格同时供页面读取，变更时保留离线位置与实验路由，并运行课程测试核对两种语言。[中文练习索引](docs/lessons/nielsen-practice.zh-CN.md)

## 验证改动

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

构建后可用 `npm run test:eli5` 单独复查逐帧交互。提交前还要运行上面的完整测试，并按[ELI5 验收指南](docs/eli5-review.zh-CN.md)检查每一步能否独立看懂。

构建会运行 TypeScript 类型检查，静态站点输出到 `dist/`。Playwright 会在 4196 端口启动构建产物的预览。修改代码后请重新构建，再运行浏览器测试。如果 Linux 开发机缺少浏览器系统依赖，可以使用 CI 的安装命令 `npx playwright install --with-deps chromium`。[浏览器测试](tests/workbench.spec.ts) · [CI 配置](.github/workflows/ci.yml)

修改实验后，在决定结果的那一步暂停、后退，再改变一项输入，核对图形和数值。停在同一步切换语言，检查标签、图表的无障碍描述和当前数值。用键盘和窄屏试用改过的控件。更新 README 截图时，请保持相同的暂停帧和窗口尺寸，分别截取英文和中文界面。采用教学简化时，请在画面附近说明简化了什么，并给出算法参考来源。

安装 Playwright Chromium 后，运行 `npm run screenshots:readme` 可更新两版 README 的配图。命令会构建网站，核对界面语言、标题和帧号，把每个收录的场景分别截成中英文两张图。只更新原论文研读的配图可运行 `npm run screenshots:readme -- transformer-paper`。提交 `docs/screenshots/en/` 和 `docs/screenshots/zh-CN/` 中的图片及对应 README 引用。

## 提交拉取请求

在自己的分支上按改动目的分次提交，推送到 Fork，再向 `WizStriver/how-it-runs:main` 发起拉取请求。说明读者能看到什么变化、运行了哪些检查，以及评审者如何复现。视觉变化可附前后截图或短录屏。公共文档的改动请同步英中两版。项目采用 [MIT 许可证](LICENSE)。

## 发布维护者改动

仓库所有者要求实施的改动默认直接发布。维护者在拉取请求通过检查后合并，等待 GitHub Pages 部署成功，再到线上验证受影响的交互。交付时提供已发布课程或页面的链接。
