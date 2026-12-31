# Article Studio / article-block-editor

基于 Tiptap 3 / ProseMirror 的 Vue 3 富文本编辑器，提供模块库、拖放画布、属性面板和 JSON 导入导出。文章使用 Article Content Protocol v1 及其扩展，可嵌入资源问题、应用与游戏卡片、六种生活指南交互模块和[五种剧情组件](#剧情组件)。

## 属性面板中的多条配置

剧情组件、生活指南和资源问题的选项绑定均支持逐项折叠。每组默认展开第一项，点击条目名称或箭头即可展开或收起，也可以同时打开多项对照编辑。收起时仍能看到序号和内容摘要。支持增删排序的列表会自动展开新增项，收起后仍可移动或删除条目。

折叠只改变当前属性面板的显示，不会写入文章 JSON，也不影响预览或读者看到的内容。

## 资源问题模块

左侧“扩展”新增资源问题：通过 `resource-question-picker` 作用域插槽接入宿主选择组件，选中后保存问题、描述和带外部 ID 的选项快照，不在渲染时请求资源接口。右侧可搜索正文/标题并为各选项绑定稳定锚点，支持定位高亮、清除绑定、目标失效提示、隐藏后续内容开关及解锁标识。

顶部“资源问题示例”可体验完整编辑流程。编辑器始终显示全文，独立渲染器由其他项目实现。

新配置的选项绑定使用外部选项 ID 作为段落 `anchorId`（如 `AUV6gOa9`），同时保留 `targetAnchorId`。旧文章不会自动迁移，可在右侧点击“使用选项 ID 作为锚点”转换；冲突时保留原绑定并提示。HTML 仍输出 `data-anchor-id`，跨框架渲染器需在当前文章容器内匹配。

资源问题支持可选的标题上方图片 `attrs.image`：资源选择器可返回 `image: { src, alt?, title?, width?, height? }`，右侧也可通过现有 `uploadImage` 回调单独上传替换、填写地址或移除。图片等比例适应容器，不裁切。重新选择资源会同步其图片（未提供则清空）；旧文档无需增加字段。下载协议及下方接入/渲染文档已同步说明。

- [资源选择组件接入说明](docs/resource-question-integration.md)
- [独立渲染器实现说明：revealKey、段落跳转与验收清单](docs/resource-question-rendering.md)（可直接交给渲染器开发者或 AI）

“下载协议”现已包含资源问题节点和正文/标题锚点；也可通过 `getCurrentProtocol()` 获取。除结构 Schema 外，还需检查文档内的身份唯一性，具体规则已写入下载文件的 `resourceQuestionRules`。本次新增公开 API：`editorRef.value?.scrollToAnchor(anchorId): boolean`，以及错误来源 `resourceQuestion`。

## 文章按钮语言

选中「文章按钮」，在右侧 **操作设置 → 语言** 输入语言标识，例如 `en` 或 `zh-CN`。文字、按钮和超链接三种样式都支持可选的字符串字段 `attrs.language`。清空后导出时省略该字段，旧文章可直接加载。

```json
{
  "type": "articleButton",
  "attrs": { "id": "learn-more", "text": "Learn more", "style": "button", "language": "en" }
}
```

渲染时，`language` 对应 HTML 的 `lang` 属性。按钮显示的文字由 `attrs.text` 提供。

## 应用和游戏卡片

从“扩展”插入“应用卡片”或“游戏卡片”，点击卡片中的选择按钮。两者共用 `appGameCard` 节点。接入方通过 `app-game-picker` 插槽按 `kind`（`app` 或 `game`）查询自己的数据源，选择后调用 `select`。编辑器会把所选条目保存到文章 JSON，预览时直接读取快照。

```vue
<ArticleEditor v-model="article">
  <template #app-game-picker="{ kind, current, select, cancel }">
    <CatalogPicker :kind="kind" :selected-id="current?.id" @confirm="select" @cancel="cancel" />
  </template>
</ArticleEditor>
```

`CatalogPicker` 是接入方的组件。其 `confirm` 事件传入导出的 `AppGameData`，例如：

```ts
{ id: 42, name: '星图', icon: '/icons/sky.png', category: '教育',
  rating: 4.8, version: '2.1', developer: '星图工作室', banner: '/sky-wide.jpg,/sky-night.jpg' }
```

在编辑模式下，把本地图片拖到画布中的应用或游戏卡片上，即可替换该卡片的横向展示图。也可以选中卡片，在右侧「横向展示图」上传区拖入图片、点击选择文件，或填写「自定义图片地址」。拖入多个文件时取第一个。上传复用宿主的 `uploadImage` 回调，成功后的图片地址保存在 `attrs.displayImage`。清空该地址即恢复 `item.banner` 中第一个非空地址。重新选择同一条目保留覆盖值，更换条目则使用新条目的首图。

### 自定义评分、版本和开发者标签

选中应用或游戏卡片，在右侧「属性设置 → 字段标签」中可以分别填写「评分标签」「版本标签」「开发者标签」。输入框的占位文字显示该项继承的文案。清空某一项后，这一项恢复继承。

每项优先使用当前卡片填写的标签，其次使用宿主传入的 `:app-game-card-labels`，最后使用下表中的英文默认值。例如，当前卡片只填写「开发者标签」为「工作室」时，文章 JSON 中会保存 `attrs.labels = { "developer": "工作室" }`。更换条目会保留这张卡片的标签，评分、版本号和开发者名称仍从所选条目的 `item` 读取。

| 配置键 | 默认文案 | 对应数据 |
| --- | --- | --- |
| `rating` | Rating | `item.rating` |
| `version` | Version | `item.version` |
| `developer` | Developer | `item.developer` |

下面的示例由宿主传入当前语言。`locale` 从 `zh` 切换为 `en` 时，继承编辑器文案的标签会立即更新。编辑、预览、只读和 HTML 导出均按相同的优先顺序显示标签。

```vue
<script setup lang="ts">
import { ArticleEditor, type AppGameCardLabels, type ProseMirrorJSON } from '@nova_voyager/article-block-editor'

defineProps<{ article: ProseMirrorJSON; locale: 'zh' | 'en' }>()
const labels = {
  zh: { rating: '评分', version: '版本', developer: '开发者' },
  en: {},
} satisfies Record<'zh' | 'en', AppGameCardLabels>
</script>

<template>
  <ArticleEditor :model-value="article" readonly :app-game-card-labels="labels[locale]" />
</template>
```

### 卡片详情跳转

将 `resolveAppGameLink(item, kind)` 传给 `ArticleEditor`。在预览和只读模式下，回调同步返回的地址用于「查看应用」或「查看游戏」链接，返回空值时隐藏入口。第二个参数 `kind` 为 `'app'` 或 `'game'`，可用来选择对应的详情页路由。

第一个参数 `item` 是选择条目时保存的 `AppGameData` 快照。应用和游戏共用以下字段。

| 字段 | 类型 | 必填 | 含义与示例 |
| --- | --- | --- | --- |
| `id` | `string` 或 `number` | 是 | 条目 ID，支持含非空白字符的字符串或整数，例如 `42` |
| `name` | `string` | 是 | 应用或游戏名称，例如 `"星图"`，至少包含一个非空白字符 |
| `icon` | `string` | 否 | 图标地址，例如 `"/icons/sky.png"` |
| `category` | `string` | 否 | 分类名称，例如 `"教育"` |
| `rating` | `number` 或 `string` | 否 | 评分，例如 `4.8` 或 `"4.8"` |
| `version` | `string` | 否 | 版本号，例如 `"2.1"` |
| `developer` | `string` | 否 | 开发者名称，例如 `"星图工作室"` |
| `banner` | `string` | 否 | 数据源中的原始横图地址，多张用英文逗号分隔，例如 `"/sky-wide.jpg,/sky-night.jpg"` |

下面的回调会将 ID 为 `42` 的应用链接到 `/apps/42`，同一 ID 的游戏链接到 `/games/42`。

```vue
<script setup lang="ts">
import { ArticleEditor, type AppGameLinkResolver, type ProseMirrorJSON } from '@nova_voyager/article-block-editor'

defineProps<{ article: ProseMirrorJSON }>()
const resolveAppGameLink: AppGameLinkResolver = (item, kind) =>
  `/${kind === 'app' ? 'apps' : 'games'}/${encodeURIComponent(String(item.id))}`
</script>

<template>
  <ArticleEditor :model-value="article" readonly :resolve-app-game-link="resolveAppGameLink" />
</template>
```

链接默认在当前页打开。需要交给业务路由时，监听 `@app-game-click`，在回调中调用 `event.preventDefault()`，再调用 `router.push(href)`。事件同时提供 `item` 和 `kind`。独立渲染器可以从 `appGameCard.attrs` 取出这两个字段，复用同一个链接生成函数。

### 自定义卡片样式

**使用独立渲染器时**，在文章 JSON 中遇到 `type: "appGameCard"` 节点，就可以用业务侧的组件渲染卡片，自行决定布局和样式。应用和游戏共用这个节点，可以将 `attrs.kind` 绑定到自定义卡片根元素的 `data-kind` 属性，再分别设置边框颜色。

```css
.catalog-card[data-kind="app"] { border-left: 4px solid #2563eb; }
.catalog-card[data-kind="game"] { border-left: 4px solid #7c3aed; }
```

这里的 `.catalog-card` 是业务组件自己的类名。卡片内容取自 `attrs.item`。展示图优先使用 `attrs.displayImage`，留空时将 `attrs.item?.banner` 按逗号拆分，取去除首尾空白后的第一个非空地址。三个字段标签按「当前卡片 → 业务端传入的文案 → 英文默认值」逐项取值，见[自定义评分、版本和开发者标签](#自定义评分版本和开发者标签)。

**使用 `<ArticleEditor readonly>` 时**，可以直接覆盖内置卡片的 CSS。下面的 Vue 示例用外层容器限定范围，通过 `:deep()` 调整当前页面的卡片圆角和图标尺寸。

```vue
<script setup lang="ts">
import { ArticleEditor, type ProseMirrorJSON } from '@nova_voyager/article-block-editor'
import '@nova_voyager/article-block-editor/style.css'

defineProps<{ article: ProseMirrorJSON }>()
</script>

<template>
  <div class="article-page">
    <ArticleEditor :model-value="article" readonly />
  </div>
</template>

<style scoped>
.article-page :deep(.app-game-card) {
  border-radius: 20px;
}

.article-page :deep(.app-game-icon) {
  width: 48px;
  height: 48px;
}
</style>
```

同样可以用 `.app-game-banner` 调整横向展示图，用 `.app-game-details` 调整评分、版本和开发者区域，用 `.app-game-link` 调整配置了跳转地址后的详情链接。

## 生活指南交互模块

在左侧 **内容模块 → 生活指南** 点击模块或拖到画布。选中模块后，在右侧属性面板填写标题、导语和该类型的内容。每个模块可单独添加证据来源，记录机构、资料名称、链接或附件引用，以及它支持的判断。点击工具栏的 **预览** 可体验读者交互。

要查看填好内容的卡片，点击模块名称旁的 **示例**，再点 **预览**。每次插入的示例都可以独立编辑。演示页顶部的 **加载示例** 会一次载入六种生活指南示例，**JSON 字符串渲染 → 填入示例** 可查看同一份文章数据。

| 编辑器入口 | `attrs.kind` / `used_components` 标识 | 编辑内容和读者交互 |
| --- | --- | --- |
| 引导自查 | `try_it_yourself` | 配置问题、观察选项、适用条件、下一步、停止条件和不确定时的提示。读者选择现象后核对条件，可以返回重选。 |
| 标注图解 | `visual_guide` | 填写图片地址，或通过宿主的 `uploadImage` 上传。选择照片或示意图，填写替代文本和署名授权。点图添加标注，位置用 0–100 的百分比保存。读者可从图上或文字列表选择同一标注。 |
| 方法对照 | `method_comparison` | 添加比较维度、方法、逐项说明和选择建议。读者切换维度后可以对照各方法在同一条件下的表现。 |
| 编辑部实测 | `our_tests` | 填写基线、变量、测试条件、重复次数或不适用原因、实际结果和局限，附原始记录与实拍图。读者可展开查看测试过程和证据。 |
| 交互核对清单 | `interactive_checklist` | 按组录入核对项、完成判据、例外和停止条件。读者可以勾选、取消或重置，页面显示已核对项数，停止条件始终可见。 |
| 实用技巧 | `practical_tips` | 填写具体动作、适用条件、限制、步骤和备选做法。读者先看到动作和限制，再按需展开细节。 |

### 配置读者看到的文案

六种模块的类型名称、按钮、提示和字段标签默认显示英文。选中画布上的模块，在右侧属性面板展开 **显示文案**。每个输入框都会提示对应的英文默认值。可以单独修改某一项，清空后恢复英文。设置只作用于当前模块，随文章一起保存，并在预览和只读页面生效。

以引导自查为例，「门边台面」这类选项文字填在 **观察选项 → 观察到的现象**，属于文章内容。结果前面的标签（如 `Next step`）和「返回重选」按钮的文字则在 **显示文案** 里设置。标题、问题、选项和步骤按作者录入的语言展示。

程序生成文章时，把需要覆盖的文案写入该节点的 `attrs.labels`。历史文章缺少该字段时也使用英文默认值。

```ts
import { createLifeGuideAttrs, getLifeGuideLabelDefaults } from '@nova_voyager/article-block-editor'

const selfCheck = createLifeGuideAttrs('try_it_yourself')
selfCheck.labels = { nextStep: '下一步', restartButton: '返回重选' }

const checklist = createLifeGuideAttrs('interactive_checklist')
checklist.labels = { progress: '已核对 {checked} / {total} 项', reset: '重新核对' }

// 查询某种模块支持的全部文案键和英文默认值
const tipLabels = getLifeGuideLabelDefaults('practical_tips')
```

清单进度中的 `{checked}` 和 `{total}` 分别代表已勾选项数和总数。观察选项的缺省名称支持 `{index}`，图解标注的辅助阅读文本支持 `{index}` 和 `{label}`。占位符可按目标语言调整顺序。

### 从文章 JSON 渲染

六种模块共用 `lifeGuide` 块节点。每个节点的 `attrs` 含 `kind`、`title`、`intro`、`sources` 和该类型专属的 `data`。只读页面可以直接使用 `ArticleEditor`；勾选、重选、展开等阅读操作只影响当前实例。自行实现渲染器时，按 `attrs.kind` 分派组件，按根字段 `used_components` 判断当前文章需要加载哪些组件。

程序生成文章时，可用 `createLifeGuideAttrs(kind)` 创建该类型的初始字段。`LifeGuideData['visual_guide']` 等公开类型给出每种模块的完整数据结构，工具栏的「下载协议」包含对应的 JSON Schema。比如正文依次插入引导自查、标注图解、引导自查，导出的清单就是 `["try_it_yourself", "visual_guide"]`。

```vue
<script setup lang="ts">
import { ArticleEditor, createLifeGuideAttrs, type ProseMirrorJSON } from '@nova_voyager/article-block-editor'
import '@nova_voyager/article-block-editor/style.css'

const guide = createLifeGuideAttrs('interactive_checklist')
guide.title = '整理前的准备'
guide.data.groups = [{
  title: '开始前',
  items: [{ label: '清点物品', criterion: '每件物品都已列入清单', exception: '' }],
}]

const article: ProseMirrorJSON = {
  type: 'doc',
  used_components: ['interactive_checklist'],
  content: [{ type: 'lifeGuide', attrs: guide }],
}
</script>

<template>
  <ArticleEditor :model-value="article" readonly
    :show-library="false" :show-inspector="false" :show-toolbar="false" />
</template>
```

### 保存实测草稿和校验发布

编辑器的「保存」允许保存尚未完成的实测方案。预览和只读页面会隐藏缺少必填材料或未经编辑核实的实测模块。在业务端的发布处理函数中调用 `validateLifeGuidePublication(article)`，通过后再提交发布。此函数检查文章结构及各实测模块的材料完整性；记录与照片的真实性需要编辑核实并在属性面板确认。

```ts
import { validateLifeGuidePublication, type ProseMirrorJSON } from '@nova_voyager/article-block-editor'

async function publish(article: ProseMirrorJSON) {
  const { valid, errors } = validateLifeGuidePublication(article)
  if (!valid) throw new Error(errors.join('\n'))
  await publishArticle(article) // 业务端自己的发布接口
}
```

## 剧情组件

在左侧 **内容模块 → 剧情组件** 点击名称或拖到画布可插入空白组件。点击名称旁的 **示例** 可插入已填好内容的组件。五个示例讲述同一个蓝裙子故事，演示页顶部的 **加载示例** 可一次查看全部内容。也可以打开 **JSON 字符串渲染 → 填入示例** 查看对应的文章 JSON。

选中组件后，在右侧属性面板编辑内容、增删条目或调整顺序。五种组件共用 `type: "storyBlock"`，以 `attrs.kind` 区分。文章根字段 `used_components` 按首次出现顺序收集下表的英文标识并去重。

剧情解读、人物视角、剧情时间线和读者选择均可在 **模块标题** 中填写 `attrs.title`。标题为空或旧文章没有此字段时，组件直接显示内容。剧情亮点仅保留每张卡片的标题。时间线的节点标题和读者选择的题干均可独立编辑。

| 编辑器入口 | `attrs.kind` / `used_components` | 除 `kind` 外的属性 | 渲染效果 |
| --- | --- | --- | --- |
| 剧情亮点 | `story_highlights` | `items: [{ icon, label, tone, title, description }]` | 每行最多三张，同行卡片等分可用宽度，末行不足三张时自动铺满，窄屏单列显示 |
| 剧情解读 | `story_analysis` | `title?: string`、`paragraphs: string[]` | 按数组顺序逐段显示正文 |
| 人物视角 | `story_perspectives` | `title?: string`、`items: [{ label, tone, description }]` | 每行最多两个视角，分别显示人物标签和观点 |
| 剧情时间线 | `story_timeline` | `title?: string`、`items: [{ title, description }]` | 按数组顺序自动编号，显示节点标题和说明 |
| 读者选择 | `story_choice` | `title?: string`、`id`、`question?: string`、`options: [{ id, label }]` | 标题下方显示可选题干和选项，预览和只读模式支持单选与改选 |

**图标和配色**

编辑、预览和只读模式均沿用生活指南的浅色背景、正文颜色和边框。时间线编号和单选高亮跟随编辑器主题色。自定义颜色较浅时，卡片保留原色作为点缀，同时加深标签文字以便阅读。

在 **剧情亮点 → 属性设置** 展开一条亮点。将鼠标悬停在图标上，或用 Tab 键聚焦图标，即可查看英文名。点击图标会自动填入 `icon` 并更新画布。也可以直接输入图标名、表情或符号。点击 **清空** 或留空可隐藏图标。

| 图标 | 名称 | 图标 | 名称 | 图标 | 名称 |
| --- | --- | --- | --- | --- | --- |
| 火焰 | `flame` | 交叉箭头 | `shuffle` | 圆圈问号 | `circle-help` |
| 爱心 | `heart` | 星星 | `star` | 星光 | `sparkles` |
| 闪电 | `zap` | 书签 | `bookmark` | 眼睛 | `eye` |

剧情亮点和人物视角的每个条目都能单独设置 `tone`。可选预设 `coral`、`violet`、`blue`、`sky`、`amber`、`teal`，也可以用取色器或输入六位色值。自定义色保存为 `#RRGGBB`，如 `#42CCAA`。两种卡片在窄画布上自动改为单列。

### 在只读页面接收读者选择

```vue
<script setup lang="ts">
import {
  ArticleEditor, createStoryBlockAttrs, getUsedComponents,
  type ProseMirrorJSON, type StoryChoiceEvent,
} from '@nova_voyager/article-block-editor'
import '@nova_voyager/article-block-editor/style.css'

const choice = createStoryBlockAttrs('story_choice')
choice.id = 'lily-invitation'
choice.title = 'A seat for June?'
choice.question = 'If you were Lily, would you invite June to sit with Dad?'
choice.options = [
  { id: 'invite', label: 'Yes, I’d wave her over.' },
  { id: 'talk-first', label: 'Only after we talk about the dress.' },
  { id: 'wait', label: 'No, I’d ask her to wait outside.' },
]
const article: ProseMirrorJSON = {
  type: 'doc',
  content: [{ type: 'storyBlock', attrs: choice }],
}
article.used_components = getUsedComponents(article) // ['story_choice']

function handleChoice({ questionId, optionId }: StoryChoiceEvent) {
  console.log(questionId, optionId) // 选择第二项时输出 lily-invitation 和 talk-first
}
</script>

<template>
  <ArticleEditor :model-value="article" readonly :show-toolbar="false"
    :show-library="false" :show-inspector="false" @story-choice="handleChoice" />
</template>
```

`createStoryBlockAttrs(kind)` 可创建任意一种剧情组件的空白属性。每个列表至少保留一项，读者选择至少保留两个选项。题目 `id` 在整篇文章的读者选择中唯一，选项 `id` 在同一题内唯一。编辑器自动生成 ID，移动题目或排序选项会保留 ID，复制题目会生成新的题目 ID。

预览或只读时，首次选择和改选都会触发 `@story-choice`。读者的选择仅保留在当前视图中，不写入文章 JSON，也不会触发内容 `change`。如需保存答案，请在回调中结合文章和读者标识交给业务端处理。演示页会在顶部显示最近选择的题目 ID 和选项 ID。

## 本地开发 / 测试入口

需要 Node.js 22.12+：

```bash
npm ci
npm run dev
```

打开终端输出的本地地址（默认 http://localhost:5173）。演示页支持加载示例、清空、只读切换、两个实例、卸载/重新挂载。只有演示页通过 save 事件将草稿写入 localStorage；组件包不自动存储、不请求保存接口。

顶部新增“JSON 字符串渲染”入口：展开后粘贴文档 JSON，点击“渲染到下方”即可加载到主编辑器；支持普通 JSON 文本及带转义引号的 JSON 字符串。也可“填入当前文档”或“填入示例”后修改。格式、协议或结构校验失败会显示错误并保留原文档；渲染不会自动保存，也不会修改第二个实例。勾选顶部“只读”查看只读效果，再次点击入口可收起输入区。该入口仅属于 demo，不进入 npm 组件包。

组件顶部“下载协议”按钮可下载 `article-content-protocol-latest.json`，包含当前安装版本的完整协议定义（节点、属性、标记、渲染说明）及与编辑器实际校验共用的 `documentSchema`，已合并文字颜色、高亮、正文字号和双图排版扩展；原始 v1 文件不变。该按钮也可在只读、预览及文档校验失败时使用，不包含当前文章、不联网、不保存草稿。下游可读取文件的 `documentSchema` 进行校验；“最新”指当前组件版本内置的协议，不自动从远程更新。原“JSON → 下载”仍只下载当前文章。隐藏工具栏（`showToolbar=false`）时此按钮一并隐藏。

演示页已接入本地图片处理回调，可以点击“上传图片”、在图片属性中上传替换，或将本地图片文件拖入正文。演示仅转为 Data URL 预览，不发送至服务器，单张限 2 MB；多张大图可能超出 localStorage 草稿容量。正式项目请接入自己的上传接口，返回持久图片地址。

左侧“基础内容”“扩展”“生活指南”“剧情组件”四个分组默认展开，可独立折叠。正文、标题 H1–H6、有序/无序列表及分割线统一在中间工具栏操作。

表格初始为 3 行 3 列，但行列数不固定。点击任意单元格，右侧同时显示“表格结构”和单元格内的正文属性；可在当前行下方添加行、当前列右侧添加列，或删除选中的行列（至少保留一行一列）。选中整张表格时操作末行/末列；面板实时显示行列数，结构调整支持撤销重做并保存至现有 JSON 协议。

```bash
npm test                # 协议 + 组件接口测试
npm run build           # npm 库产物及 TypeScript 声明 → dist/
npm run build:demo      # 测试页面 → demo-dist/，不覆盖库产物
npm run preview         # 预览已构建的测试页面
npm run test:package    # tgz 在独立 Vue 项目安装、类型检查和构建
```

`test:package` 会验证公开入口、类型、CSS 隔离、包文件清单和无浏览器环境的导入，并打印独立测试项目路径。需要 npm 网络访问或完整缓存；测试项目保留在系统临时目录供查看，tgz 在 `.package-smoke/`，均不会发布。

## 其他项目引入

发布后安装：

```bash
npm install @nova_voyager/article-block-editor
```

尚未发布时，在本仓库执行 `npm pack`（自动构建），然后在业务项目中用 `npm install` 安装命令输出的 `.tgz` 文件路径。无需复制源码或配置 `@/` 别名。

宿主需要 Vue 3.5+（<4）。包为 ESM，面向 Vite 等支持 ESM 的 Vue 3 工程，不提供 Vue 2、React 或直接 `require()` 接口。必须引入样式：

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ArticleEditor, createEmptyDocument } from '@nova_voyager/article-block-editor'
import type { ArticleEditorExpose, ArticleEditorError, ProseMirrorJSON } from '@nova_voyager/article-block-editor'
import '@nova_voyager/article-block-editor/style.css'

const content = ref<ProseMirrorJSON>(createEmptyDocument())
const editorRef = ref<ArticleEditorExpose | null>(null)
// 接口返回后赋值 content.value，即可加载文章。
function save(document: ProseMirrorJSON) {
  // 在这里调用自己的保存接口；成功/失败提示由宿主负责。
  console.log('待保存的 JSON', document)
}
function onError(error: ArticleEditorError) {
  console.error(error.source, error.errors)
}
</script>

<template>
  <ArticleEditor
    ref="editorRef"
    v-model="content"
    :height="780"
    :readonly="false"
    @save="save"
    @error="onError"
  />
</template>
```

也支持默认导入 `import ArticleEditor from '@nova_voyager/article-block-editor'`。多个实例分别绑定各自的 JSON，不共享文档或存储键。

## 组件接口

| Prop | 类型 | 默认值 / 说明 |
| --- | --- | --- |
| `modelValue` / `v-model` | `ProseMirrorJSON` | 不传时从空段落开始，支持非受控用法 |
| `readonly` | `boolean` | `false`；禁止用户编辑、导入和保存，宿主仍可加载数据 |
| `height` | `number \| string` | `780`；数字为 px，或 CSS 高度字符串；百分比需要父容器有明确高度；最小 400px |
| `showToolbar` | `boolean` | `true` |
| `showLibrary` | `boolean` | `true` |
| `showInspector` | `boolean` | `true` |
| `appGameCardLabels` | `AppGameCardLabels` | 自定义 `rating`、`version`、`developer` 的显示标签，默认分别为 `Rating`、`Version`、`Developer` |
| `resolveAppGameLink` | `AppGameLinkResolver` | 根据 `(item, kind)` 生成卡片详情链接 |
| `uploadImage` | `ImageUploadHandler` | 未配置；宿主提供图片上传方法，未配置时上传按钮禁用，URL 输入仍可使用 |
| `maxImageSize` | `number` | `10485760`（10 MB）；单张图片大小上限，单位为字节，必须为正数 |

| 事件 | 参数 | 说明 |
| --- | --- | --- |
| `update:modelValue` | `ProseMirrorJSON` | 编辑或 ref 方法改变内容时返回独立快照，供 v-model 使用 |
| `change` | `ProseMirrorJSON` | 同上；父组件回传或通过 modelValue 加载文档不循环触发 |
| `save` | `ProseMirrorJSON` | 用户点击保存、无待上传图片且校验通过，不代表后端保存成功 |
| `app-game-click` | `AppGameCardClick` | 点击详情链接时触发，含 `item`、`kind`、`href` 和原生 `event` |
| `story-choice` | `StoryChoiceEvent` | 读者在预览或只读模式下选择或改选时触发，含 `questionId`、`optionId` 两个字符串 |
| `ready` | `ArticleEditorExpose` | 初始化完成，可以调用 ref 方法 |
| `validation` | `{ valid, errors }` | 当前文档协议校验结果 |
| `error` | `{ source, message, errors, fileName? }` | 校验/导入/上传/协议下载失败；source 为 modelValue、setContent、json、save、upload 或 protocol；上传错误包含 fileName |

ref / ready API：

```ts
editorRef.value?.getJSON()             // 独立 JSON 快照
editorRef.value?.setContent(document)  // true 成功；非法数据返回 false，保留旧文档
editorRef.value?.clear()               // 清空为一个空段落，返回 boolean
editorRef.value?.focus()
editorRef.value?.validate()            // { valid: boolean, errors: string[] }
```

在 `ready` 后调用。父组件设置不同的 modelValue、setContent、清空或导入 JSON 会重置撤销历史，防止撤销回上一篇文章；内容一致的 v-model 回传不重置历史或选区。用户编辑返回的内容可能暂时不通过协议（例如正在填写图片地址），宿主应处理 validation；组件仅允许通过校验的文档触发 save。

SSR 工程可以导入本包，但编辑视图在客户端挂载后创建；服务端正文展示需要单独的协议渲染器。

## 图片上传接入

正文图片的显示宽度不超过所在容器；同时设置 `width` / `height` 时，按这两个尺寸的比例同步缩放，单图、双图并排和只读预览均适用。图片完整显示而不裁切，JSON 中的原始尺寸保持不变；未设置尺寸时使用图片本身的比例。

组件处理文件选择、外部本地文件拖放、插入/替换、校验和上传状态；宿主处理上传请求、业务鉴权和服务器存储，不内置上传服务。以下入口共用宿主传入的 `uploadImage` 回调。

- 画布顶部“上传图片”：支持多选，插入到当前顶层内容块之后。
- 应用卡片和游戏卡片的「上传展示图」会将上传结果的 `src` 保存到 `attrs.displayImage`。
- 图片属性面板“上传并替换图片”：成功后替换选中图片；失败保留原图。保留原对齐方式，新结果未提供宽高时清除旧尺寸，避免沿用旧图比例。
- 从资源管理器将图片拖到应用或游戏卡片上会替换该卡片的展示图，拖到其他正文位置会在对应的顶层块边界插入图片。支持拖入本地文件。

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ArticleEditor, createEmptyDocument } from '@nova_voyager/article-block-editor'
import type { ImageUploadHandler } from '@nova_voyager/article-block-editor'
import '@nova_voyager/article-block-editor/style.css'

const content = ref(createEmptyDocument())
const uploadImage: ImageUploadHandler = async (file, { signal }) => {
  const form = new FormData()
  form.append('file', file)
  // 示例接口，请替换为自己的地址，并按业务要求附加鉴权。
  const response = await fetch('/api/images', { method: 'POST', body: form, signal })
  if (!response.ok) throw new Error('图片上传失败，请重试')
  const result = await response.json()
  // 示例约定接口返回 { url: string }；也可直接返回 URL 字符串。
  return { src: result.url, alt: file.name }
}
</script>

<template>
  <ArticleEditor
    v-model="content"
    :upload-image="uploadImage"
    :max-image-size="10 * 1024 * 1024"
  />
</template>
```

公开类型：

```ts
interface ImageUploadResult {
  src: string
  alt?: string
  title?: string
  width?: number
  height?: number
}
interface ImageUploadContext { signal: AbortSignal }
type ImageUploadHandler = (file: File, context: ImageUploadContext) => Promise<string | ImageUploadResult>
```

返回 HTTP(S) 或相对图片地址，不接受临时 `blob:` 地址；为本地演示允许上述图片格式的 base64 Data URL。支持 PNG、JPEG、WebP、GIF、AVIF、BMP；文件类型、空文件、大小在调用上传回调前校验，返回值需通过既有图片协议校验。前端检查不能代替服务端对真实文件格式、大小及安全性的校验。

同批多图按文件顺序上传、插入，单图失败不阻止后续图片。上传时底部显示待完成数量，保存按钮暂时禁用；正文仍可编辑，插入位置随编辑更新。JSON 只在成功后写入 `image.attrs`，不含 File、上传状态或临时占位节点，普通单图兼容原 v1 图片协议；插入/替换支持撤销重做，替换保留原图的排版设置。切换文章、清空、进入只读/预览或卸载会取消待处理任务；原目标被删除时也会取消。建议将 `signal` 传给请求；即使回调忽略取消信号，过期结果也不会写入新文档。

## 一行两张图片

先连续插入或上传两张图片，选中前一张，在右侧点击“与下一张图片并排”，即可一次设置两张图；也可以分别将“图片排版”设为“一行两张”。若下一模块不是图片，快捷按钮禁用，避免跨越正文或表格单元格配对。

连续的双列图片按文档顺序每行显示两张，超过两张自动换行；正文、单图等块会打断并排。奇数张时最后一张仍占半行。每张图片仍为独立节点，地址、上传替换、替代文本、标题、对齐及尺寸分别编辑，不合成图片；同时填写宽高时，在半行宽度内按指定比例缩放。切回“独占一行”只影响当前图片，不会删除另一张；如需两张都恢复单图，分别切换即可。

```json
{
  "type": "doc",
  "content": [
    { "type": "image", "attrs": { "src": "/left.jpg", "imageLayout": "two-column" } },
    { "type": "image", "attrs": { "src": "/right.jpg", "imageLayout": "two-column" } }
  ]
}
```

图片排版通过独立的 `image-layout-v1.schema.json` 扩展校验，省略 `imageLayout` 即原有独占一行布局。导出 HTML 使用 `data-image-layout="two-column"`；独立下游渲染器需要支持该字段：图片外层容器占半行、保留间距、每两张换行，而不是仅修改图片像素宽度。组件自己的编辑和预览视图已支持。

## 样式与嵌入

样式限定在 `.article-studio` 下，不修改宿主 body、#app、按钮或全局字体，不请求 Google Fonts。布局按组件容器宽度响应，弹层定位在组件内部。容器小于 900px 隐藏右侧属性面板，小于 640px 隐藏左侧模块库；默认最小宽度 320px。宿主可通过 class 和 CSS 变量调整颜色：

```css
.my-editor.article-studio { --accent: #2563eb; --accent-dark: #1d4ed8; }
```

Vue 是 peer dependency，不打进包；Tiptap/ProseMirror 等运行时依赖由 npm 安装。Tiptap 固定为验证过的 3.31.3，升级时应一起升级并执行全部测试。

## 读取文章使用的业务组件

文章 JSON 根节点的 `used_components` 列出当前文章实际使用的业务组件。数组按组件在正文中首次出现的顺序排列，包括嵌套块中的组件。同一种组件出现多次只记录一次。没有使用业务组件时，文章 JSON 仍包含 `"used_components": []`，包括空文章和仅有普通段落、图片或表格的文章。

| 标识 | 业务组件 | 对应协议节点 |
| --- | --- | --- |
| `articleButton` | 文章按钮 | `articleButton` |
| `resourceQuestion` | 资源问题 | `resourceQuestion` |
| `app` | 应用卡片 | `appGameCard`，`attrs.kind` 为 `app` |
| `game` | 游戏卡片 | `appGameCard`，`attrs.kind` 为 `game` |
| `try_it_yourself`、`visual_guide`、`method_comparison`、`our_tests`、`interactive_checklist`、`practical_tips` | 生活指南六种交互 | `lifeGuide`，每种交互采用自身的 `attrs.kind` |
| `story_highlights`、`story_analysis`、`story_perspectives`、`story_timeline`、`story_choice` | [五种剧情组件](#剧情组件) | `storyBlock`，每种组件采用自身的 `attrs.kind` |

例如，下面的文章有三张卡片，渲染端可以从 `used_components` 直接判断要加载哪两类组件。

```json
{
  "type": "doc",
  "used_components": ["app", "game"],
  "content": [
    { "type": "appGameCard", "attrs": { "kind": "app" } },
    { "type": "appGameCard", "attrs": { "kind": "app" } },
    { "type": "appGameCard", "attrs": { "kind": "game" } }
  ]
}
```

`getJSON()`、`v-model` 的更新事件、`change`、`save` 和文章 JSON 导出都会根据正文生成清单。编辑、删除或撤销组件后，下一份快照会反映最新内容。下载协议定义或调用 `getCurrentProtocol()` 时，可以在 `businessComponents` 中查到全部标识及对应的节点类型。

带有旧字段 `usedComponents` 或省略清单的文章都可以直接加载。再次导出时，编辑器会根据正文生成 `used_components`。独立渲染器读取历史数据时，可以用 `getUsedComponents(article)` 补算清单。业务端直接改写 `content` 后也可以调用它重新统计。

```ts
import { getUsedComponents } from '@nova_voyager/article-block-editor'

const used = article.used_components ?? getUsedComponents(article)
const hasGameCard = used.includes('game')
```

## 协议兼容

原始 `src/protocol/article-content-protocol-v1.json` 保持不变：根节点不添加 schemaVersion，普通块不添加通用 id，按钮 attrs.id 仍是业务 ID。导出清理 Tiptap 内部属性，tableHeader 转换为 tableCell。

文本颜色使用 `{"type":"textStyle","attrs":{"color":"#dc2626"}}`，高亮使用 `{"type":"highlight","attrs":{"color":"#fef08a"}}`，保存于文本节点 marks。颜色统一为六位十六进制，由独立的 text-formatting-v1.schema.json 扩展校验。

正文段落支持在右侧“正文设置”通过下拉菜单选择常用字号（8–96 px），作用于整段（包括列表、引用或表格内的段落）。选择“默认字号”或点击“恢复默认字号”后继承原有样式。已有文档的非预设字号也会显示为选项，不会被自动替换。JSON 保存为 `paragraph.attrs.fontSize`，仍支持 8–96 的整数，例如 `{"type":"paragraph","attrs":{"fontSize":24},"content":[{"type":"text","text":"正文"}]}`，通过独立的 `paragraph-font-size-v1.schema.json` 扩展校验。未设置时不输出该字段，标题字号仍由 H1–H6 控制。

旧 v1 文档无需迁移。含新样式的文档需要下游同时支持相应扩展；原 v1 校验器不接受两个颜色 mark、`paragraph.attrs.fontSize` 或 `image.attrs.imageLayout`。包公开：

```ts
import { toProtocolJSON, validateProtocolDocument, validateProtocolV1Document } from '@nova_voyager/article-block-editor'
```

`validateProtocolDocument` 接受当前协议及省略 `used_components` 的旧文章。`validateProtocolV1Document` 严格检查原始 v1。对接只接受原始 v1 的系统时，需先移除根字段 `used_components`，再校验正文是否仅使用 v1 支持的节点与属性。`toProtocolJSON` 用于规范化编辑器输出，不代替输入校验。

## npm 发布

[npm 发布与更新流程](./publish.md)

## 目录

```text
src/index.ts             公开包入口
src/ArticleEditor.vue    可复用组件（不依赖演示页）
src/editor/              协议、扩展与公共类型
src/components/          内部 UI 和 NodeView
src/style.css            组件命名空间样式
src/App.vue              测试入口与宿主存储示例
src/playground.css       仅用于测试页的全局样式
tests/consumer/          真实安装包的独立工程样例
scripts/test-package.mjs 打包与独立消费验证
dist/                   npm 发布产物
demo-dist/              测试页构建产物
```

配置参考：[Vite Library Mode](https://vite.dev/guide/build.html#library-mode)、[npm package.json](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/)、[Vue 组件 v-model](https://vuejs.org/guide/components/v-model.html)。
