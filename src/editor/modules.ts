import type { EditorModule, ProseMirrorJSON } from './types'
import { kindLabels, type AppGameKind } from './app-game-card'
import { createActionId } from './identity'
import { createResourceQuestion } from './resource-question'
import { createLifeGuideAttrs, lifeGuideLabels, type LifeGuideKind } from './life-guide'
import { createLifeGuideExample } from './life-guide-examples'
import { createStoryBlockAttrs, storyBlockLabels, type StoryBlockKind } from './story-block'
import { createStoryBlockExample } from './story-block-examples'

const defaultImage = 'https://placehold.co/1200x675/F1EEE7/3A3A36?text=Article+Image'

function appGameModule(kind: AppGameKind): EditorModule {
  const label = kindLabels[kind]
  return {
    type: kind, title: label + '卡片', description: '选择' + label + '与展示图',
    icon: kind, group: 'extension',
    create: () => ({ type: 'appGameCard', attrs: { kind } }),
  }
}

const guideDescriptions: Record<LifeGuideKind, string> = {
  try_it_yourself: '根据观察选择下一步',
  visual_guide: '点选图片标注查看说明',
  method_comparison: '按相同维度对照方法',
  our_tests: '记录测试条件、结果与证据',
  interactive_checklist: '按组核对并查看进度',
  practical_tips: '展开操作步骤与备选做法',
}

const storyDescriptions: Record<StoryBlockKind, string> = {
  story_highlights: '图标标签与剧情摘要',
  story_analysis: '分段解读人物与情节',
  story_perspectives: '并排呈现人物观点',
  story_timeline: '按顺序梳理关键情节',
  story_choice: '让读者选择剧情走向',
}

export const editorModules: EditorModule[] = [
  {
    type: 'image',
    title: '图片',
    description: '带尺寸与对齐设置',
    icon: 'image',
    group: 'basic',
    create: () => ({
      type: 'image',
      attrs: { src: defaultImage, alt: '文章图片', imageAlign: 'center' },
    }),
  },
  {
    type: 'articleButton',
    title: '文章按钮',
    description: '文本、按钮或链接动作',
    icon: 'button',
    group: 'extension',
    create: () => ({
      type: 'articleButton',
      attrs: {
        id: createActionId(),
        text: '了解更多',
        style: 'button',
        title: '文章操作',
      },
    }),
  },
  {
    type: 'blockquote',
    title: '引用',
    description: '包含一个或多个块',
    icon: 'quote',
    group: 'basic',
    create: () => ({
      type: 'blockquote',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: '输入引用内容…' }],
        },
      ],
    }),
  },
  {
    type: 'resourceQuestion', title: '资源问题', description: '问题快照、选项与段落跳转',
    icon: 'question', group: 'extension', create: createResourceQuestion,
  },
  appGameModule('app'),
  appGameModule('game'),
  {
    type: 'codeBlock',
    title: '代码块',
    description: '支持语言标识',
    icon: 'code',
    group: 'basic',
    create: () => ({
      type: 'codeBlock',
      attrs: { language: 'typescript' },
      content: [{ type: 'text', text: "const hello = 'world'" }],
    }),
  },
  {
    type: 'table',
    title: '表格',
    description: '基础语义表格',
    icon: 'table',
    group: 'basic',
    create: () => tableDocument(),
  },
  ...(Object.keys(lifeGuideLabels) as LifeGuideKind[]).map((kind): EditorModule => ({
    type: kind, title: lifeGuideLabels[kind], description: guideDescriptions[kind],
    icon: kind, group: 'lifeGuide', create: () => ({ type: 'lifeGuide', attrs: createLifeGuideAttrs(kind) }),
    createExample: () => ({ type: 'lifeGuide', attrs: createLifeGuideExample(kind) }),
  })),
  ...(Object.keys(storyBlockLabels) as StoryBlockKind[]).map((kind): EditorModule => ({
    type: kind, title: storyBlockLabels[kind], description: storyDescriptions[kind],
    icon: kind, group: 'story', create: () => ({ type: 'storyBlock', attrs: createStoryBlockAttrs(kind) }),
    createExample: () => ({ type: 'storyBlock', attrs: createStoryBlockExample(kind) }),
  })),
]

function tableDocument(): ProseMirrorJSON {
  return {
    type: 'table',
    content: Array.from({ length: 3 }, (_, row) => ({
      type: 'tableRow',
      content: Array.from({ length: 3 }, (_, column) => ({
        type: 'tableCell',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: `R${row + 1}C${column + 1}` }],
          },
        ],
      })),
    })),
  }
}

export const initialDocument: ProseMirrorJSON = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 1, textAlign: 'left' },
      content: [{ type: 'text', text: '把复杂内容，编辑得简单一点' }],
    },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Article Studio ' , marks: [{ type: 'bold' }] },
        { type: 'text', text: '是一款面向结构化文章的块编辑器。选择任意内容块，即可在右侧调整它的协议属性。' },
      ],
    },
    {
      type: 'image',
      attrs: {
        src: defaultImage,
        alt: '文章封面示例',
        title: 'Article Studio',
        width: 1200,
        height: 675,
        imageAlign: 'center',
      },
    },
    {
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: '所见即所得，存储仍然结构化' }],
    },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: '正文保留在 ' },
        { type: 'text', text: 'content', marks: [{ type: 'code' }] },
        { type: 'text', text: '，配置保留在 ' },
        { type: 'text', text: 'attrs', marks: [{ type: 'code' }] },
        { type: 'text', text: '。导出的 JSON 始终经过 v1 协议校验。' },
      ],
    },
    {
      type: 'bulletList',
      content: ['点击左侧模块即可插入', '拖动模块到画布指定位置', '通过右侧面板更新属性'].map((text) => ({
        type: 'listItem',
        content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
      })),
    },
    {
      type: 'blockquote',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: '每一次属性变更都通过 ProseMirror transaction 提交，因此天然支持撤销与重做。' }],
        },
      ],
    },
    {
      type: 'articleButton',
      attrs: {
        id: 'action-demo',
        title: '开始体验',
        text: '开始创作',
        style: 'button',
      },
    },
  ],
}
