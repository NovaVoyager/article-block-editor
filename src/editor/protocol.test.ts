import { describe, expect, it } from 'vitest'
import { getSchema } from '@tiptap/core'
import { EditorState } from '@tiptap/pm/state'
import { history, undo, redo } from '@tiptap/pm/history'
import { createProtocolExtensions } from './extensions'
import { editorModules, initialDocument } from './modules'
import { getUsedComponents } from '../protocol/business-components'
import { createLifeGuideAttrs, type LifeGuideKind } from './life-guide'
import { formatLifeGuideLabel, getLifeGuideLabelDefaults, resolveLifeGuideLabels } from './life-guide-copy'
import { toProtocolJSON, validateLifeGuidePublication, validateProtocolDocument, validateProtocolV1Document } from './protocol'
import { normalizeColor } from './text-formatting'
import { normalizeFontSize } from './font-size'
import type { ProseMirrorJSON } from './types'

describe('Article Content Protocol v1 adapter', () => {
  it('exports the six exact life guide IDs in reading order with detached authored content', () => {
    const kinds: LifeGuideKind[] = ['try_it_yourself', 'visual_guide', 'method_comparison', 'our_tests', 'interactive_checklist', 'practical_tips']
    const nodes = kinds.map(kind => ({ type: 'lifeGuide', attrs: createLifeGuideAttrs(kind) }))
    const value = { type: 'doc', content: [{ type: 'blockquote', content: nodes }, ...nodes] }
    expect(validateProtocolDocument(value)).toEqual({ valid: true, errors: [] })
    const saved = toProtocolJSON(value)
    expect(saved.used_components).toEqual(kinds)
    expect(saved.content).toEqual(value.content)
    nodes[0]!.attrs.sources.push({ publisher: 'new', title: '', reference: '', supports: '' })
    expect(saved.content![0]!.content![0]!.attrs!.sources).toEqual([])
    expect(validateProtocolV1Document(value).valid).toBe(false)
  })

  it('validates authored fields for the selected life guide kind and omits reader state', () => {
    const attrs = createLifeGuideAttrs('visual_guide')
    const doc = (overrides: object) => ({ type: 'doc', content: [{ type: 'lifeGuide', attrs: { ...attrs, ...overrides } }] })
    expect(validateProtocolDocument(doc({ kind: 'unsupported' })).valid).toBe(false)
    expect(validateProtocolDocument(doc({ data: createLifeGuideAttrs('try_it_yourself').data })).valid).toBe(false)
    expect(validateProtocolDocument(doc({ selected: 1 })).valid).toBe(false)
    expect(toProtocolJSON(doc({ selected: 1 })).content![0]!.attrs).toEqual(attrs)
    const point = { label: 'point', detail: 'observe', limit: '', x: 15, y: 30 }
    attrs.data.points.push(point)
    expect(validateProtocolDocument(doc({})).valid).toBe(true)
    point.y = 101
    expect(validateProtocolDocument(doc({})).valid).toBe(false)
  })

  it('keeps life guide display labels optional, sparse and specific to the kind', () => {
    const attrs = createLifeGuideAttrs('practical_tips')
    const doc = (extra: object) => ({ type: 'doc', content: [{ type: 'lifeGuide', attrs: { ...attrs, ...extra } }] })
    expect(validateProtocolDocument(doc({})).valid).toBe(true)
    const custom = { labels: { details: '  操作说明  ', steps: '   ' } }
    expect(validateProtocolDocument(doc(custom)).valid).toBe(true)
    expect(toProtocolJSON(doc(custom)).content![0]!.attrs).toEqual({ ...attrs, labels: { details: '操作说明' } })
    expect(toProtocolJSON(doc({ labels: { steps: ' ' } })).content![0]!.attrs).toEqual(attrs)
    for (const labels of [null, [], { details: 42 }, { progress: 'foreign key' }, { unknown: '' }]) {
      expect(validateProtocolDocument(doc({ labels })).valid).toBe(false)
    }
    const labels = resolveLifeGuideLabels(attrs.kind, custom.labels)
    expect(labels).toMatchObject({ details: '操作说明', steps: 'Steps', componentName: 'Practical Tips' })
    expect(getLifeGuideLabelDefaults(attrs.kind).details).toBe('Steps and alternatives')
  })

  it('formats dynamic labels in the order chosen by the author and preserves literal text', () => {
    expect(formatLifeGuideLabel('共 {total} 项，已核对 {checked} 项', { checked: 0, total: 3 })).toBe('共 3 项，已核对 0 项')
    expect(formatLifeGuideLabel('{label} · {index} {other}', { label: '$& {index}', index: 2 })).toBe('$& {index} · 2 {other}')
  })

  it('saves an incomplete test as a draft and checks its evidence separately for publication', () => {
    const attrs = createLifeGuideAttrs('our_tests')
    const doc = { type: 'doc', content: [{ type: 'blockquote', content: [{ type: 'lifeGuide', attrs }] }] }
    expect(validateProtocolDocument(doc).valid).toBe(true)
    expect(validateLifeGuidePublication(doc).errors[0]).toContain('/content/0/content/0')
    Object.assign(attrs.data, {
      baseline: '原布局', variable: '布局', conditions: '同批衣物', repetitions: '2', result: '观察记录',
      limits: '仅本次布局', records: [{ label: '逐次记录', url: '/record.csv' }], photos: [{ alt: '实拍', src: '/photo.jpg' }], verified: true,
    })
    expect(validateLifeGuidePublication(doc).valid).toBe(true)
    attrs.data.records[0]!.url = 'javascript:void(0)'
    expect(validateLifeGuidePublication(doc).valid).toBe(false)
    attrs.data.records[0]!.url = '/records'
    attrs.data.photos[0]!.src = 'data:image/svg+xml,sample'
    expect(validateLifeGuidePublication(doc).valid).toBe(false)
  })

  it('keeps the starter document strictly valid', () => {
    const document = toProtocolJSON(initialDocument)
    expect(validateProtocolDocument(document)).toEqual({ valid: true, errors: [] })
    expect(document.used_components).toEqual(['articleButton'])
    expect(validateProtocolV1Document(document).valid).toBe(false)
    expect(validateProtocolV1Document(initialDocument).valid).toBe(true)
  })

  it('collects only business components in document order, including nested and repeated cards', () => {
    const make = (id: string) => editorModules.find(module => module.type === id)!.create()
    const input: ProseMirrorJSON = { type: 'doc', content: [
      { type: 'blockquote', content: [make('game'), make('articleButton')] },
      make('image'), make('resourceQuestion'), make('app'), make('game'), make('articleButton'),
    ] }
    expect(validateProtocolDocument(input).valid).toBe(true)
    const expected = ['game', 'articleButton', 'resourceQuestion', 'app']
    expect(getUsedComponents(input)).toEqual(expected)
    expect(toProtocolJSON({ ...input, used_components: [] }).used_components).toEqual(expected)
    expect(input.used_components).toBeUndefined()
    expect(toProtocolJSON(make('app')).used_components).toBeUndefined()
  })

  it('removes Tiptap defaults and protocol-external attributes', () => {
    const tiptapDocument: ProseMirrorJSON = {
      type: 'doc',
      attrs: { schemaVersion: 1 },
      content: [
        {
          type: 'paragraph',
          attrs: { textAlign: null, id: 'internal-only' },
          content: [{ type: 'text', text: '正文' }],
        },
        {
          type: 'image',
          attrs: {
            src: '/cover.jpg',
            alt: '',
            title: null,
            width: '640',
            height: null,
            imageAlign: 'center',
            draggable: true,
          },
        },
      ],
    }

    const protocolDocument = toProtocolJSON(tiptapDocument)
    expect(protocolDocument).toEqual({
      type: 'doc', used_components: [],
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: '正文' }] },
        {
          type: 'image',
          attrs: { src: '/cover.jpg', alt: '', width: 640, imageAlign: 'center' },
        },
      ],
    })
    expect(validateProtocolDocument(protocolDocument).valid).toBe(true)
  })

  it('normalizes table headers into v1 table cells', () => {
    const document: ProseMirrorJSON = {
      type: 'doc',
      content: [
        {
          type: 'table',
          content: [
            {
              type: 'tableRow',
              content: [
                {
                  type: 'tableHeader',
                  attrs: { colspan: 1 },
                  content: [
                    {
                      type: 'paragraph',
                      content: [{ type: 'text', text: '标题' }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    }

    const protocolDocument = toProtocolJSON(document)
    expect(protocolDocument.content?.[0].content?.[0].content?.[0].type).toBe('tableCell')
    expect(validateProtocolDocument(protocolDocument).valid).toBe(true)
  })

  it('accepts optional article button language strings only in the extended protocol', () => {
    const button = (language: unknown) => ({ type: 'doc', content: [
      { type: 'articleButton', attrs: { style: 'link', text: 'Details', language } },
    ] })
    expect(validateProtocolDocument(button('zh-Hant')).valid).toBe(true)
    expect(validateProtocolV1Document(button('zh-Hant')).valid).toBe(false)
    expect(validateProtocolDocument(button(42)).valid).toBe(false)
    expect(toProtocolJSON(button('zh-Hant')).content).toEqual(button('zh-Hant').content)
  })

  it('rejects a non-link article button without a business id', () => {
    const document: ProseMirrorJSON = {
      type: 'doc',
      content: [
        {
          type: 'articleButton',
          attrs: { text: '提交', style: 'button' },
        },
      ],
    }

    expect(validateProtocolDocument(document).valid).toBe(false)
  })

  it('preserves the custom-link field contract', () => {
    const document = toProtocolJSON({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: '打开资源',
              marks: [
                {
                  type: 'link',
                  attrs: {
                    type: 'custom',
                    id: 'resource-42',
                    title: '资源详情',
                    href: 'must-be-removed',
                    target: '_self',
                  },
                },
              ],
            },
          ],
        },
      ],
    })

    expect(document.content?.[0].content?.[0].marks?.[0].attrs).toEqual({
      type: 'custom',
      id: 'resource-42',
      title: '资源详情',
      target: '_self',
    })
    expect(validateProtocolDocument(document).valid).toBe(true)
  })
})

describe('Text formatting persistence', () => {
  const schema = getSchema(createProtocolExtensions())
  const coloredDocument: ProseMirrorJSON = {
    type: 'doc',
    content: [{
      type: 'paragraph',
      content: [{
        type: 'text',
        text: '彩色重点',
        marks: [
          { type: 'textStyle', attrs: { color: '#dc2626' } },
          { type: 'highlight', attrs: { color: '#fef08a' } },
          { type: 'bold' },
          { type: 'link', attrs: { type: 'href', href: '#detail', target: '_self' } },
        ],
      }],
    }],
  }

  it('retains colors alongside bold and links through editor JSON save/reload', () => {
    const node = schema.nodeFromJSON(coloredDocument)
    node.check()
    const saved = toProtocolJSON(node.toJSON())
    const loaded = schema.nodeFromJSON(JSON.parse(JSON.stringify(saved)))
    loaded.check()
    expect(toProtocolJSON(loaded.toJSON())).toEqual(saved)
    expect(saved.content?.[0].content?.[0].marks).toEqual(expect.arrayContaining(coloredDocument.content![0]!.content![0]!.marks!))
    expect(validateProtocolDocument(saved).valid).toBe(true)
    expect(validateProtocolV1Document({ type: 'doc', content: saved.content }).valid).toBe(false)
  })

  it('undoes and redoes color changes without losing the text', () => {
    let state = EditorState.create({
      schema,
      doc: schema.nodeFromJSON({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '正文' }] }] }),
      plugins: [history()],
    })
    state = state.apply(state.tr.addMark(1, 3, schema.marks.textStyle!.create({ color: '#dc2626' })).addMark(1, 3, schema.marks.highlight!.create({ color: '#fef08a' })))
    const saved = toProtocolJSON(state.doc.toJSON())
    expect(undo(state, (transaction) => { state = state.apply(transaction) })).toBe(true)
    expect(state.doc.textContent).toBe('正文')
    expect(state.doc.firstChild!.firstChild!.marks).toHaveLength(0)
    expect(redo(state, (transaction) => { state = state.apply(transaction) })).toBe(true)
    expect(toProtocolJSON(state.doc.toJSON())).toEqual(saved)
    state = state.apply(state.tr.removeMark(1, 3, schema.marks.highlight))
    expect(state.doc.firstChild!.firstChild!.marks.map((mark) => mark.type.name)).toEqual(['textStyle'])
  })

  it.each(['red; background: url(x)', '', '#12', 'rgb(300, 0, 0)'])('rejects invalid color %s on import', (color) => {
    const document = structuredClone(coloredDocument)
    document.content![0]!.content![0]!.marks![0]!.attrs!.color = color
    expect(validateProtocolDocument(document).valid).toBe(false)
  })

  it('normalizes browser CSS colors without losing them on export', () => {
    expect(normalizeColor('rgb(220, 38, 38)')).toBe('#dc2626')
    expect(normalizeColor('#ABC')).toBe('#aabbcc')
    const document = structuredClone(coloredDocument)
    document.content![0]!.content![0]!.marks![0]!.attrs!.color = 'rgb(220, 38, 38)'
    expect(toProtocolJSON(document)).toEqual({ ...coloredDocument, used_components: [] })
  })
})

describe('Paragraph font size extension', () => {
  const schema = getSchema(createProtocolExtensions())
  const paragraph: ProseMirrorJSON = {
    type: 'paragraph',
    attrs: { textAlign: 'center', fontSize: 24 },
    content: [{ type: 'text', text: '自定义字号', marks: [{ type: 'bold' }, { type: 'textStyle', attrs: { color: '#dc2626' } }] }],
  }

  it('persists paragraph size alongside alignment and inline formatting', () => {
    const value = { type: 'doc', content: [paragraph] }
    const node = schema.nodeFromJSON(value)
    node.check()
    const saved = toProtocolJSON(node.toJSON())
    expect(saved.content?.[0]?.attrs).toEqual(paragraph.attrs)
    expect(validateProtocolDocument(saved).valid).toBe(true)
    expect(validateProtocolV1Document({ type: 'doc', content: saved.content }).valid).toBe(false)
    expect(toProtocolJSON(schema.nodeFromJSON(JSON.parse(JSON.stringify(saved))).toJSON())).toEqual(saved)
  })

  it('supports nested paragraphs without adding fontSize to their parent nodes', () => {
    const value: ProseMirrorJSON = { type: 'doc', content: [
      { type: 'blockquote', content: [paragraph] },
      { type: 'bulletList', content: [{ type: 'listItem', content: [paragraph] }] },
      { type: 'table', content: [{ type: 'tableRow', content: [{ type: 'tableCell', content: [paragraph] }] }] },
    ] }
    expect(validateProtocolDocument(value).valid).toBe(true)
    const node = schema.nodeFromJSON(value)
    node.check()
    expect(toProtocolJSON(node.toJSON()).content?.[2]?.content?.[0]?.content?.[0]?.content?.[0]?.attrs?.fontSize).toBe(24)
    expect(validateProtocolDocument({ type: 'doc', content: [{ type: 'heading', attrs: { level: 1, fontSize: 24 } }] }).valid).toBe(false)
    expect(validateProtocolDocument({ type: 'doc', content: [{ ...paragraph, attrs: { fontSize: 24, custom: true } }] }).valid).toBe(false)
  })

  it.each([7, 97, 0, -12, 12.5, '24', '24px', null])('rejects invalid fontSize %s', (fontSize) => {
    expect(normalizeFontSize(fontSize)).toBeNull()
    expect(validateProtocolDocument({ type: 'doc', content: [{ ...paragraph, attrs: { fontSize } }] }).valid).toBe(false)
  })

  it('accepts boundaries and omits the unset attribute to retain strict legacy compatibility', () => {
    expect(normalizeFontSize(8)).toBe(8)
    expect(normalizeFontSize(96)).toBe(96)
    const value = toProtocolJSON(schema.nodeFromJSON({ type: 'doc', content: [{ type: 'paragraph' }] }).toJSON())
    expect(value.content?.[0]?.attrs?.fontSize).toBeUndefined()
    expect(validateProtocolV1Document({ type: 'doc', content: value.content }).valid).toBe(true)
  })
})
