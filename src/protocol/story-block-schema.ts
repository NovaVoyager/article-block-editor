import type { StoryBlockAttrs, StoryBlockKind } from '../editor/story-block'

export const storyTones = {
  coral: { name: '珊瑚红', color: '#b33822', background: '#fff0eb' },
  violet: { name: '紫罗兰', color: '#704195', background: '#f5effa' },
  blue: { name: '雾蓝', color: '#335d82', background: '#edf3f8' },
  sky: { name: '浅蓝', color: '#12648c', background: '#eaf6fc' },
  amber: { name: '暖橙', color: '#925012', background: '#fff3e3' },
  teal: { name: '青绿', color: '#176953', background: '#eaf5ee' },
} as const

const text = { type: 'string' }
const id = { type: 'string', pattern: '\\S' }
export const storyToneSchema = {
  type: 'string',
  anyOf: [
    { enum: Object.keys(storyTones) },
    { pattern: '^#[0-9a-fA-F]{6}$', maxLength: 7 },
  ],
}

function object(properties: Record<string, object>, required = Object.keys(properties)) {
  return { type: 'object', additionalProperties: false, properties, required }
}

function list(items: object, minItems = 1) {
  return { type: 'array', minItems, items }
}

const fields = {
  story_highlights: { items: list(object({ icon: text, label: text, tone: storyToneSchema, title: text, description: text })) },
  story_analysis: { title: text, paragraphs: list(text) },
  story_perspectives: { title: text, items: list(object({ label: text, tone: storyToneSchema, description: text })) },
  story_timeline: { title: text, items: list(object({ title: text, description: text })) },
  story_choice: { title: text, id, question: text, options: list(object({ id, label: text }), 2) },
} satisfies { [K in StoryBlockKind]: Record<Exclude<keyof StoryBlockAttrs<K>, 'kind'>, object> }

export const storyBlockSchema = {
  $id: 'urn:article-content-protocol:story-block:v1',
  ...object({
    type: { const: 'storyBlock' },
    attrs: {
      oneOf: Object.entries(fields).map(([kind, properties]) => object(
        { kind: { const: kind }, ...properties },
        ['kind', ...Object.keys(properties).filter(key => key !== 'title' && key !== 'question')],
      )),
    },
  }),
}
