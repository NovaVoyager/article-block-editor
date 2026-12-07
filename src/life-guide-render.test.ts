// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { getSchema, type Editor } from '@tiptap/core'
import { DOMParser, DOMSerializer } from '@tiptap/pm/model'
import { NodeSelection } from '@tiptap/pm/state'
import { nextTick } from 'vue'
import ArticleEditor from './ArticleEditor.vue'
import { createProtocolExtensions } from './editor/extensions'
import { createLifeGuideAttrs, type LifeGuideAttrs } from './editor/life-guide'
import { toProtocolJSON } from './editor/protocol'
import type { ArticleEditorExpose } from './editor/public-types'

const self = createLifeGuideAttrs('try_it_yourself')
self.data = { question: '看到了什么？', options: [{ label: 'A', condition: '条件 A', nextStep: '动作 A', stop: '停止 A' }], uncertain: '先查阅说明' }
const visual = createLifeGuideAttrs('visual_guide')
visual.data = { image: { src: '/guide.jpg', alt: '标记位置', type: 'diagram', credit: '制图人' }, points: [
  { x: 0, y: 0, label: '左上', detail: '起始', limit: '仅适用此型号' },
  { x: 100, y: 100, label: '右下', detail: '终点', limit: '' },
] }
const comparison = createLifeGuideAttrs('method_comparison')
comparison.data = { dimensions: ['时间', '条件'], methods: [
  { name: 'A', values: ['短', '室内'] }, { name: 'B', values: ['长', '室外'] },
], recommendation: '先检查环境' }
const report = createLifeGuideAttrs('our_tests')
report.data = { baseline: '样本 A', variable: '样本 B', conditions: '同一环境', repetitions: '3', result: '编辑记录',
  limits: '仅限样本', records: [{ label: '原始记录', url: '/log.pdf' }], photos: [{ alt: '样本照片', src: '/sample.jpg' }], verified: true }
const checklist = createLifeGuideAttrs('interactive_checklist')
checklist.data = { groups: [{ title: '准备', items: [{ label: '检查标签', criterion: '标签清晰', exception: '缺失时查说明' }] }], stop: '看不清就停' }
const tips = createLifeGuideAttrs('practical_tips')
tips.data = { tips: [{ action: '查看指南', when: '初次使用', limit: '先核对型号', steps: '找到附录', alternative: '查看官网' }] }
tips.sources.push({ publisher: '出版社', title: '手册', reference: '第 3 章', supports: '操作步骤' })
const allGuides = [self, visual, comparison, report, checklist, tips]

function docWith(guides: LifeGuideAttrs[]) {
  return { type: 'doc', content: guides.map(attrs => ({ type: 'lifeGuide', attrs })) }
}
const wrappers: ReturnType<typeof mount>[] = []
beforeEach(() => {
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList
  Range.prototype.getBoundingClientRect = () => new DOMRect()
})
afterEach(() => {
  wrappers.splice(0).forEach(wrapper => wrapper.unmount())
  document.body.replaceChildren()
})
async function setup(guides: LifeGuideAttrs[], readonly: boolean) {
  const wrapper = mount(ArticleEditor, {
    props: { modelValue: docWith(guides), readonly },
    attachTo: document.body, global: { stubs: { DragHandle: true } },
  })
  wrappers.push(wrapper)
  await new Promise(resolve => setTimeout(resolve, 30))
  return { wrapper, api: wrapper.vm as unknown as ArticleEditorExpose,
    editor: (wrapper.get('.article-editor').element as HTMLElement & { editor: Editor }).editor }
}

describe('life guide reader', () => {
  it('supports all six interactions and keeps each card’s reading state outside the article', async () => {
    const { wrapper, api } = await setup([...allGuides, checklist], true)
    const initial = api.getJSON()
    const card = (kind: string) => wrapper.get(`.life-guide[data-guide-kind="${kind}"]`)
    for (const guide of allGuides) expect(card(guide.kind).get('h3').text()).toMatch(/^[a-z]/i)
    const selfCard = card(self.kind)
    await selfCard.get('[data-guide-action="observe"]').trigger('click')
    const condition = selfCard.get('[data-guide-step="condition-0"]')
    expect(condition.isVisible()).toBe(true)
    await condition.get('[data-guide-action="confirm"]').trigger('click')
    const result = selfCard.get('[data-guide-step="result-0"]')
    expect(result.isVisible()).toBe(true)
    expect(result.text()).toContain('停止 A')
    await result.get('[data-guide-action="restart"]').trigger('click')
    await selfCard.get('[data-guide-step="choice"] [data-guide-action="uncertain"]').trigger('click')
    expect(selfCard.get('[data-guide-step="uncertain"]').isVisible()).toBe(true)

    const visualCard = card(visual.kind)
    await visualCard.get('.guide-pin[data-index="1"]').trigger('click')
    expect(visualCard.get('[data-guide-point="1"]').isVisible()).toBe(true)
    expect(visualCard.get('[data-guide-point="0"]').isVisible()).toBe(false)
    expect(visualCard.get('.guide-options [data-index="1"]').attributes('aria-pressed')).toBe('true')
    const comparisonCard = card(comparison.kind)
    await comparisonCard.get('select').setValue('1')
    expect(comparisonCard.findAll('[data-guide-row="0"]').every(row => !row.isVisible())).toBe(true)
    const dimension = comparisonCard.get('[data-guide-row="1"]')
    expect(dimension.isVisible()).toBe(true)
    expect(dimension.findAll('td').map(cell => cell.text())).toEqual(['A室内', 'B室外'])

    const tests = card(report.kind)
    expect(tests.text()).toContain('仅限样本')
    ;(tests.get('summary').element as HTMLElement).click()
    expect(tests.get('details').element.open).toBe(true)
    expect(tests.get('a').attributes('href')).toBe('/log.pdf')
    expect(tests.get('img').attributes('alt')).toBe('样本照片')

    const checkCards = wrapper.findAll('.life-guide[data-guide-kind="interactive_checklist"]')
    await checkCards[0]!.get('input').setValue(true)
    expect(checkCards[0]!.get('[role="status"]').text()).toBe('Checked 1 / 1')
    expect(checkCards[1]!.get('[role="status"]').text()).toBe('Checked 0 / 1')
    await checkCards[0]!.get('button').trigger('click')
    expect((checkCards[0]!.get('input').element as HTMLInputElement).checked).toBe(false)
    const tipCard = card(tips.kind)
    expect(tipCard.text()).toContain('先核对型号')
    ;(tipCard.get('summary').element as HTMLElement).click()
    expect(tipCard.get('details').element.open).toBe(true)
    expect(tipCard.text()).toContain('第 3 章')
    expect(tipCard.find('a').exists()).toBe(false)
    expect(api.getJSON()).toEqual(initial)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })

  it('uses per-card labels for buttons, disclosures, accessible names and live progress', async () => {
    const { wrapper, api } = await setup([
      { ...self, labels: { confirmButton: '确认', optionFallback: '现象 {index}', restartButton: '  ' },
        data: { ...self.data, options: [{ ...self.data.options[0]!, label: '' }] } },
      { ...visual, labels: { pointLabel: '{label} · {index}', diagram: '草图' } },
      { ...comparison, labels: { allDimensions: '所有维度' } },
      { ...report, labels: { method: '测试过程' } },
      { ...checklist, labels: { progress: '共 {total} 项，已确认 {checked} 项', reset: '重新开始' } },
      { ...tips, title: '指南', labels: { componentName: '手记', details: '查看做法', sources: '<b>引用</b>' } },
    ], true)
    const card = (kind: string) => wrapper.get(`.life-guide[data-guide-kind="${kind}"]`)
    const selfCard = card(self.kind)
    expect(selfCard.get('[data-guide-action="observe"]').text()).toBe('现象 1')
    expect(selfCard.get('[data-guide-action="confirm"]').text()).toBe('确认')
    expect(selfCard.get('[data-guide-action="restart"]').text()).toMatch(/^[a-z]/i)
    expect(card(visual.kind).get('.guide-pin').attributes('aria-label')).toBe('左上 · 1')
    expect(card(visual.kind).get('figcaption').text()).toBe('草图 · 制图人')
    expect(card(comparison.kind).get('option').text()).toBe('所有维度')
    expect(card(report.kind).get('summary').text()).toBe('测试过程')
    const checkCard = card(checklist.kind)
    const progress = checkCard.get('[role="status"]')
    expect(progress.text()).toBe('共 1 项，已确认 0 项')
    await checkCard.get('input').setValue(true)
    expect(progress.text()).toBe('共 1 项，已确认 1 项')
    const reset = checkCard.get('[data-guide-action="reset-checks"]')
    expect(reset.text()).toBe('重新开始')
    await reset.trigger('click')
    expect(progress.text()).toBe('共 1 项，已确认 0 项')
    const tipCard = card(tips.kind)
    expect(tipCard.get('small').text()).toBe('手记')
    expect(tipCard.get('h3').text()).toBe('指南')
    expect(tipCard.findAll('summary').map(summary => summary.text())).toEqual(['查看做法', '<b>引用</b>'])
    expect(tipCard.find('summary b').exists()).toBe(false)
    const output = api.getJSON().content?.find(node => node.attrs?.kind === tips.kind)
    expect(output?.attrs?.labels).toEqual({ componentName: '手记', details: '查看做法', sources: '<b>引用</b>' })
  })

  it('hides incomplete reports in preview and readonly, then restores selection and editability', async () => {
    const draft = createLifeGuideAttrs('our_tests')
    draft.data.result = '草稿结果'
    const { wrapper, editor, api } = await setup([draft, checklist], false)
    const initial = api.getJSON()
    const testCard = () => wrapper.get('.life-guide[data-guide-kind="our_tests"]')
    const preview = () => wrapper.findAll('button').find(button => ['预览', '退出预览'].includes(button.text()))!
    expect(testCard().text()).toContain('实测草稿')
    await preview().trigger('click')
    expect(testCard().isVisible()).toBe(false)
    expect(editor.getHTML()).not.toContain('草稿结果')
    await wrapper.get('[data-guide-check]').setValue(true)
    await preview().trigger('click')
    expect(testCard().isVisible()).toBe(true)
    await wrapper.setProps({ readonly: true })
    expect(testCard().isVisible()).toBe(false)
    expect((wrapper.get('[data-guide-check]').element as HTMLInputElement).checked).toBe(false)
    await wrapper.setProps({ readonly: false })
    editor.commands.setNodeSelection(0)
    await nextTick()
    expect(editor.state.selection).toBeInstanceOf(NodeSelection)
    expect(testCard().classes()).toContain('ProseMirror-selectednode')
    expect(api.getJSON()).toEqual(initial)
  })

  it('round-trips structured attributes in editor HTML and discards invalid clipboard payloads', () => {
    const schema = getSchema(createProtocolExtensions())
    const draft = createLifeGuideAttrs('our_tests')
    draft.title = '<img src=x onerror=alert(1)>'
    const article = docWith([...allGuides, { ...draft, labels: { componentName: 'Test notes' } }])
    const el = document.createElement('div')
    el.append(DOMSerializer.fromSchema(schema).serializeFragment(schema.nodeFromJSON(article).content))
    expect(el.querySelector('[onerror]')).toBeNull()
    const lifeGuides = el.querySelectorAll<HTMLElement>('section[data-life-guide]')
    expect(JSON.parse(lifeGuides[0]!.dataset.lifeGuide!)).not.toHaveProperty('labels')
    expect(lifeGuides[lifeGuides.length - 1]!.querySelector('small')?.textContent).toBe('Test notes')
    expect(toProtocolJSON(DOMParser.fromSchema(schema).parse(el).toJSON()).content).toEqual(article.content)
    const invalid = el.querySelector('section[data-life-guide]')!
    invalid.setAttribute('data-life-guide', JSON.stringify({ kind: 'unknown' }))
    expect(DOMParser.fromSchema(schema).parse(el).toJSON().content.filter((n: { type: string }) => n.type === 'lifeGuide')).toHaveLength(allGuides.length)
  })
})
