import type { LifeGuideData, LifeGuideKind } from '../editor/life-guide'
import { getLifeGuideLabelDefaults } from '../editor/life-guide-copy'

// All authoring fields have a defined shape. Empty strings and lists can be saved as drafts.
const text = { type: 'string' }
const percentage = { type: 'number', minimum: 0, maximum: 100 }
function object(properties: Record<string, object>, required: string[] = Object.keys(properties)) {
  return { type: 'object', additionalProperties: false, properties, required }
}
function list(items: object) {
  return { type: 'array', items }
}

const data = {
  try_it_yourself: {
    question: text, uncertain: text,
    options: list(object({ label: text, condition: text, nextStep: text, stop: text })),
  },
  visual_guide: {
    image: object({ src: text, alt: text, type: { enum: ['photo', 'diagram'] }, credit: text }),
    points: list(object({ x: percentage, y: percentage, label: text, detail: text, limit: text })),
  },
  method_comparison: {
    dimensions: list(text), methods: list(object({ name: text, values: list(text) })), recommendation: text,
  },
  our_tests: {
    baseline: text, variable: text, conditions: text, repetitions: text, result: text, limits: text,
    records: list(object({ label: text, url: text })), photos: list(object({ alt: text, src: text })), verified: { type: 'boolean' },
  },
  interactive_checklist: {
    groups: list(object({ title: text, items: list(object({ label: text, criterion: text, exception: text })) })), stop: text,
  },
  practical_tips: {
    tips: list(object({ action: text, when: text, limit: text, steps: text, alternative: text })),
  },
} satisfies { [K in LifeGuideKind]: Record<keyof LifeGuideData[K], object> }

const sources = list(object({ publisher: text, title: text, reference: text, supports: text }))
export const lifeGuideSchema = {
  $id: 'urn:article-content-protocol:life-guide:v1',
  ...object({
    type: { const: 'lifeGuide' },
    attrs: {
      oneOf: (Object.keys(data) as LifeGuideKind[]).map(kind => object({
        kind: { const: kind }, title: text, intro: text, sources, data: object(data[kind]),
        labels: object(Object.fromEntries(Object.entries(getLifeGuideLabelDefaults(kind)).map(([key, value]) =>
          [key, { type: 'string', default: value }])), []),
      }, ['kind', 'title', 'intro', 'sources', 'data'])),
    },
  }),
}
