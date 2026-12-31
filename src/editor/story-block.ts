import Ajv from 'ajv'
import { storyBlockSchema, storyToneSchema, storyTones } from '../protocol/story-block-schema'
import { newIdentity } from './identity'
import type { ProseMirrorJSON } from './types'

export { storyTones }
export const storyBlockLabels = {
  story_highlights: '剧情亮点',
  story_analysis: '剧情解读',
  story_perspectives: '人物视角',
  story_timeline: '剧情时间线',
  story_choice: '读者选择',
} as const

export type StoryBlockKind = keyof typeof storyBlockLabels
export type StoryTone = keyof typeof storyTones | `#${string}`
export interface StoryChoiceEvent {
  questionId: string
  optionId: string
}

type StoryBlockFields = {
  story_highlights: { items: { icon: string; label: string; tone: StoryTone; title: string; description: string }[] }
  story_analysis: { title?: string; paragraphs: string[] }
  story_perspectives: { title?: string; items: { label: string; tone: StoryTone; description: string }[] }
  story_timeline: { title?: string; items: { title: string; description: string }[] }
  story_choice: { title?: string; id: string; question?: string; options: { id: string; label: string }[] }
}

export type StoryBlockAttrs<K extends StoryBlockKind = StoryBlockKind> = {
  [T in K]: { kind: T } & StoryBlockFields[T]
}[K]

export function createStoryQuestionId() {
  return newIdentity('story')
}

export function createStoryOptionId() {
  return newIdentity('option')
}

const emptyFields: { [K in StoryBlockKind]: () => StoryBlockFields[K] } = {
  story_highlights: () => ({ items: [{ icon: '', label: '', tone: 'coral', title: '', description: '' }] }),
  story_analysis: () => ({ title: '', paragraphs: [''] }),
  story_perspectives: () => ({ title: '', items: [{ label: '', tone: 'sky', description: '' }] }),
  story_timeline: () => ({ title: '', items: [{ title: '', description: '' }] }),
  story_choice: () => ({
    title: '',
    id: createStoryQuestionId(),
    question: '',
    options: Array.from({ length: 2 }, () => ({ id: createStoryOptionId(), label: '' })),
  }),
}

export function createStoryBlockAttrs<K extends StoryBlockKind>(kind: K): StoryBlockAttrs<K> {
  return { kind, ...emptyFields[kind]() } as StoryBlockAttrs<K>
}

/** Drop unrelated Tiptap defaults and detach nested data from the editor state. */
export function storyBlockAttrs(attrs: Record<string, unknown> = {}): StoryBlockAttrs {
  const { kind, title, items, paragraphs, id, question, options } = attrs
  const heading = kind !== 'story_highlights' && title != null ? { title } : {}
  const fields = kind === 'story_choice'
    ? { id, ...(question != null && { question }), options }
    : kind === 'story_analysis' ? { paragraphs } : { items }
  return JSON.parse(JSON.stringify({ kind, ...heading, ...fields }))
}

const ajv = new Ajv({ strict: false })
export const isStoryTone: (value: unknown) => value is StoryTone = ajv.compile<StoryTone>(storyToneSchema)
const validateNode = ajv.compile<{ type: 'storyBlock'; attrs: StoryBlockAttrs }>(storyBlockSchema)

/** Used by HTML and drag/drop import before a node belongs to a document. */
export function validStoryBlockNode(node: unknown): node is { type: 'storyBlock'; attrs: StoryBlockAttrs } {
  return validateNode(node) && storyIdentityErrors(node).length === 0
}

/** Question IDs scope the events of a whole article. Option IDs are local to a question. */
export function storyIdentityErrors(document: ProseMirrorJSON): string[] {
  const errors: string[] = []
  const questions = new Set<string>()
  function visit(node: ProseMirrorJSON, path: string) {
    if (node.type === 'storyBlock' && node.attrs?.kind === 'story_choice') {
      const { id, options } = node.attrs as StoryBlockAttrs<'story_choice'>
      if (questions.has(id)) errors.push(`${path}/attrs/id 读者选择问题 ID 重复：${id}`)
      questions.add(id)
      const ids = new Set<string>()
      options.forEach((option, index) => {
        if (ids.has(option.id)) errors.push(`${path}/attrs/options/${index}/id 读者选择选项 ID 重复：${option.id}`)
        ids.add(option.id)
      })
    }
    node.content?.forEach((child, index) => visit(child, `${path}/content/${index}`))
  }
  visit(document, '')
  return errors
}
