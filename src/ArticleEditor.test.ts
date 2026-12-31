// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ArticleEditor from './ArticleEditor.vue'
import type { ArticleEditorExpose, ArticleEditorProps } from './editor/public-types'
import type { ProseMirrorJSON } from './editor/types'
import { createEmptyDocument } from './editor/document'
import { getSchema, type Editor } from '@tiptap/core'
import { DOMParser, DOMSerializer } from '@tiptap/pm/model'
import { createProtocolExtensions } from './editor/extensions'
import { validateProtocolV1Document } from './editor/protocol'

const documentWith = (text: string): ProseMirrorJSON => ({
  type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
})
const wrappers: ReturnType<typeof mount>[] = []
beforeEach(() => {
  // jsdom has no layout engine; ProseMirror queries ranges when restoring focus.
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList
  Range.prototype.getBoundingClientRect = () => new DOMRect()
})
const settle = async () => { await new Promise((resolve) => setTimeout(resolve, 30)); await nextTick() }
async function create(props: ArticleEditorProps = {}) {
  const wrapper = mount(ArticleEditor, { props, attachTo: document.body, global: { stubs: { DragHandle: true } } })
  wrappers.push(wrapper)
  await settle()
  return { wrapper, api: wrapper.vm as unknown as ArticleEditorExpose }
}
afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('ArticleEditor public component contract', () => {
  it('starts empty, exposes a ready API, and never reads or writes host storage', async () => {
    const get = vi.spyOn(Storage.prototype, 'getItem')
    const set = vi.spyOn(Storage.prototype, 'setItem')
    const { wrapper, api } = await create()
    expect(api.getJSON()).toEqual(expect.objectContaining({ type: 'doc' }))
    expect(wrapper.find('.article-editor').text()).toBe('')
    expect(wrapper.emitted('ready')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    await wrapper.find('button.action-button.primary').trigger('click')
    expect(wrapper.emitted('save')?.[0]?.[0]).toEqual(api.getJSON())
    expect(get).not.toHaveBeenCalled()
    expect(set).not.toHaveBeenCalled()
  })

  it('loads parent JSON, reacts to asynchronous replacements, and rejects invalid data without losing content', async () => {
    const input = documentWith('初始内容')
    const before = JSON.stringify(input)
    const { wrapper, api } = await create({ modelValue: input })
    expect(wrapper.find('.article-editor').text()).toBe('初始内容')
    expect(JSON.stringify(input)).toBe(before)
    await wrapper.setProps({ modelValue: documentWith('接口返回的新文档') })
    expect(wrapper.find('.article-editor').text()).toBe('接口返回的新文档')
    const current = api.getJSON()
    await wrapper.setProps({ modelValue: { type: 'unknown' } })
    expect(api.getJSON()).toEqual(current)
    expect(wrapper.emitted('error')?.at(-1)?.[0]).toMatchObject({ source: 'modelValue' })
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(api.validate().valid).toBe(true)
  })

  it('emits edits, accepts v-model echoes without resetting undo, and clears history on a different article', async () => {
    const { wrapper, api } = await create({ modelValue: documentWith('文章 A') })
    const insert = wrapper.findAll('.module-card').find(button => button.find('strong').text() === '引用')!
    await insert.trigger('click')
    await settle()
    const change = wrapper.emitted('update:modelValue')?.at(-1)?.[0] as ProseMirrorJSON
    expect(JSON.stringify(change)).toContain('输入引用内容')
    expect(wrapper.emitted('change')?.at(-1)?.[0]).toEqual(change)
    await wrapper.setProps({ modelValue: JSON.parse(JSON.stringify(change)) })
    expect(wrapper.find('button[title="撤销"]').attributes('disabled')).toBeUndefined()
    await wrapper.find('button[title="撤销"]').trigger('click')
    await settle()
    expect(wrapper.find('.article-editor').text()).toBe('文章 A')
    await insert.trigger('click')
    await wrapper.setProps({ modelValue: documentWith('文章 B') })
    expect(api.getJSON().content?.[0]?.content?.[0]?.text).toBe('文章 B')
    expect(wrapper.find('button[title="撤销"]').attributes('disabled')).toBeDefined()
  })

  it('rebuilds the component list on import, edit, undo, redo and save', async () => {
    const { wrapper, api } = await create({ modelValue: {
      type: 'doc', usedComponents: ['resourceQuestion'], content: [{ type: 'appGameCard', attrs: { kind: 'app' } }],
    } })
    expect(api.getJSON().used_components).toEqual(['app'])
    await wrapper.findAll('.module-card').find(button => button.find('strong').text() === '游戏卡片')!.trigger('click')
    await settle()
    const edited = api.getJSON()
    expect(edited).not.toHaveProperty('usedComponents')
    // The initial selection is the only node, so inserting the game replaces the app.
    expect(edited.used_components).toEqual(['game'])
    expect(wrapper.emitted('update:modelValue')?.at(-1)?.[0]).toEqual(edited)
    expect(wrapper.emitted('change')?.at(-1)?.[0]).toEqual(edited)
    await wrapper.find('button[title="撤销"]').trigger('click')
    expect(api.getJSON().used_components).toEqual(['app'])
    await wrapper.find('button[title="重做"]').trigger('click')
    expect(api.getJSON().used_components).toEqual(edited.used_components)
    await wrapper.find('button.action-button.primary').trigger('click')
    expect(wrapper.emitted('save')?.at(-1)?.[0]).toEqual(edited)
    api.clear()
    expect(api.getJSON().used_components).toEqual([])
  })

  it('returns detached snapshots and supports imperative content replacement and clearing', async () => {
    const { wrapper, api } = await create()
    expect(api.setContent(documentWith('通过 ref 写入'))).toBe(true)
    const copy = api.getJSON()
    copy.content = []
    expect(api.getJSON().content?.length).toBeGreaterThan(0)
    expect(wrapper.emitted('change')).toHaveLength(1)
    expect(api.setContent({ type: 'bad' })).toBe(false)
    expect(wrapper.emitted('error')?.at(-1)?.[0]).toMatchObject({ source: 'setContent' })
    expect(api.clear()).toBe(true)
    expect(api.getJSON()).toMatchObject(createEmptyDocument())
  })

  it('enforces readonly in the canvas, save button and JSON drawer, then can become editable', async () => {
    const { wrapper, api } = await create({ modelValue: documentWith('只读文章'), readonly: true })
    expect(wrapper.find('.article-editor').attributes('contenteditable')).toBe('false')
    expect(wrapper.find('button.action-button.primary').attributes('disabled')).toBeDefined()
    await wrapper.findAll('.action-button').find((button) => button.text().includes('JSON'))!.trigger('click')
    expect(wrapper.find('textarea').attributes('readonly')).toBeDefined()
    expect(wrapper.find('.drawer-footer .primary').attributes('disabled')).toBeDefined()
    expect(api.setContent(documentWith('宿主仍可加载只读内容'))).toBe(true)
    await wrapper.setProps({ readonly: false })
    expect(wrapper.find('.article-editor').attributes('contenteditable')).toBe('true')
    expect(wrapper.find('textarea').attributes('readonly')).toBeUndefined()
  })

  it('keeps two editors independent and destroys an unmounted editor', async () => {
    const first = await create({ modelValue: documentWith('第一实例') })
    const second = await create({ modelValue: documentWith('第二实例') })
    first.api.setContent(documentWith('仅改变第一实例'))
    expect(second.wrapper.find('.article-editor').text()).toBe('第二实例')
    first.wrapper.unmount()
    wrappers.splice(wrappers.indexOf(first.wrapper), 1)
    expect(second.api.setContent(documentWith('仍可编辑'))).toBe(true)
    expect(second.api.validate().valid).toBe(true)
    expect(document.querySelectorAll('.article-editor')).toHaveLength(1)
  })

  it('supports embedding height and optional panels', async () => {
    const { wrapper } = await create({ height: 520, showLibrary: false, showInspector: false, showToolbar: false })
    expect(wrapper.attributes('style')).toContain('height: 520px')
    expect(wrapper.find('.library-panel').exists()).toBe(false)
    expect(wrapper.find('.inspector-panel').exists()).toBe(false)
    expect(wrapper.find('.topbar').exists()).toBe(false)
  })

  it('groups basic modules separately from the extension article button', async () => {
    const { wrapper } = await create()
    expect(wrapper.findAll('.module-group-toggle').map(toggle => toggle.text())).toEqual(['基础内容', '扩展', '生活指南', '剧情组件'])
    expect(wrapper.findAll('[data-module-group="basic"] .module-card strong').map(label => label.text())).toEqual(['图片', '引用', '代码块', '表格'])
    expect(wrapper.findAll('[data-module-group="extension"] .module-card strong').map(label => label.text())).toEqual(['文章按钮', '资源问题', '应用卡片', '游戏卡片'])
    expect(wrapper.findAll('[data-module-group="lifeGuide"] .module-card strong').map(label => label.text())).toEqual(['引导自查', '标注图解', '方法对照', '编辑部实测', '交互核对清单', '实用技巧'])
    expect(wrapper.findAll('[data-module-group="story"] .module-card strong').map(label => label.text())).toEqual(['剧情亮点', '剧情解读', '人物视角', '剧情时间线', '读者选择'])
    expect(wrapper.findAll('.module-card')).toHaveLength(19)
    expect(wrapper.findAll('select[aria-label="块类型"] option').map(option => option.text())).toEqual(['正文', '标题 1', '标题 2', '标题 3', '标题 4', '标题 5', '标题 6'])
    for (const title of ['有序列表', '无序列表', '分割线']) {
      expect(wrapper.find(`.format-bar button[title="${title}"]`).exists()).toBe(true)
    }
  })

  it('inserts and edits story examples, saves their kinds and reports choices only in preview', async () => {
    const { wrapper, api } = await create()
    const kinds = ['story_highlights', 'story_analysis', 'story_perspectives', 'story_timeline', 'story_choice']
    const samples = wrapper.findAll('[data-module-group="story"] .module-example')
    expect(samples).toHaveLength(kinds.length)
    for (const [index, button] of samples.entries()) {
      await button.trigger('click')
      expect(wrapper.get('.selected-summary code').text()).toBe(kinds[index])
      expect(wrapper.get('.story-settings').isVisible()).toBe(true)
      const title = wrapper.find<HTMLInputElement>('.story-settings input[name="title"]')
      expect(title.exists()).toBe(index !== 0)
      if (index !== 0) {
        expect(title.element.value.trim()).not.toBe('')
        await title.setValue('Part ' + index)
      }
    }
    expect(wrapper.findAll('.article-editor .story-block').map(block => block.text())).toEqual([
      expect.stringContaining('The donation box'), expect.stringContaining('June has spent years'),
      expect.stringContaining('For Lily'), expect.stringContaining('The stitches'), expect.stringContaining('If you were Lily'),
    ])
    await wrapper.get('.story-settings textarea[name="question"]').setValue('What would you do?')
    await wrapper.get('.story-answer').trigger('click')
    expect(wrapper.emitted('storyChoice')).toBeUndefined()
    await wrapper.get('button.action-button.primary').trigger('click')
    const saved = wrapper.emitted('save')!.at(-1)![0] as ProseMirrorJSON
    const blocks = saved.content!.filter(node => node.type === 'storyBlock')
    expect(blocks[0]?.attrs).not.toHaveProperty('title')
    expect(blocks.slice(1).map(node => node.attrs?.title)).toEqual(['Part 1', 'Part 2', 'Part 3', 'Part 4'])
    expect(blocks.at(-1)?.attrs?.question).toBe('What would you do?')
    expect(saved.used_components).toEqual(kinds)
    const changes = wrapper.emitted('change')?.length
    await wrapper.findAll('.top-actions .action-button').find(button => button.text() === '预览')!.trigger('click')
    expect(wrapper.findAll('.story-title').map(title => title.text())).toEqual(['Part 1', 'Part 2', 'Part 3', 'Part 4'])
    await wrapper.get('.story-answer input[value="talk-first"]').setValue(true)
    expect(wrapper.emitted('storyChoice')).toEqual([[{ questionId: blocks.at(-1)?.attrs?.id, optionId: 'talk-first' }]])
    expect(wrapper.emitted('change')).toHaveLength(changes!)
    expect(api.getJSON()).toEqual(saved)
    const reader = await create({ readonly: true, modelValue: saved })
    expect(reader.api.getJSON()).toEqual(saved)
    expect(reader.wrapper.findAll('.story-title').map(title => title.text())).toEqual(['Part 1', 'Part 2', 'Part 3', 'Part 4'])
    expect(reader.wrapper.find('.story-answer input:checked').exists()).toBe(false)
  })

  it('keeps collapsible rows local to the inspector and applies a picked icon to the correct highlight', async () => {
    const { wrapper, api } = await create()
    await wrapper.get('[aria-label="插入剧情亮点示例"]').trigger('click')
    const before = api.getJSON()
    const changes = wrapper.emitted('change')!.length
    const rows = () => wrapper.findAll('.story-settings .guide-list-item')
    const toggle = (index: number) => rows()[index]!.get('.inspector-item-toggle').trigger('click')
    const visible = () => rows().map(row => row.get('.inspector-item-content').isVisible())
    expect(visible()).toEqual([true, false, false])
    expect(rows().map(row => row.get('.inspector-item-preview').text())).toEqual(['The donation box', 'Inside the seam', 'One empty seat'])
    await toggle(1)
    expect(visible()).toEqual([true, true, false])
    await toggle(0)
    expect(visible()).toEqual([false, true, false])
    expect(wrapper.emitted('change')).toHaveLength(changes)
    expect(api.getJSON()).toEqual(before)

    await rows()[1]!.get('[aria-label="选择图标 heart"]').trigger('click')
    expect(rows()[1]!.get<HTMLInputElement>('input[name="icon"]').element.value).toBe('heart')
    expect(wrapper.findAll('.story-glyph')[1]!.find('svg.lucide-heart').exists()).toBe(true)
    const highlights = () => api.getJSON().content!.find(node => node.type === 'storyBlock')!.attrs!.items
    expect(highlights()).toMatchObject([{ icon: 'flame' }, { icon: 'heart' }, { icon: 'circle-help' }])
    await wrapper.get('[aria-label="上移亮点 2"]').trigger('click')
    expect(visible()).toEqual([true, false, false])
    expect(rows()[0]!.get('.inspector-item-preview').text()).toBe('Inside the seam')
    await wrapper.get('[aria-label="删除亮点 1"]').trigger('click')
    expect(visible()).toEqual([false, false])
    await wrapper.get('.story-settings .guide-add').trigger('click')
    expect(visible()).toEqual([false, false, true])
    expect(highlights()).toMatchObject([{ icon: 'flame' }, { icon: 'circle-help' }, { icon: '' }])
    expect(api.validate().valid).toBe(true)
  })

  it('accepts story library drops, preserves the edited icon and color and rejects malformed drops', async () => {
    const { wrapper, api } = await create()
    const editor = (wrapper.get('.article-editor').element as HTMLElement & { editor: Editor }).editor
    vi.spyOn(editor.view, 'posAtCoords').mockReturnValue(null)
    const transfer = { setData: vi.fn() }
    await wrapper.get('[data-module-group="story"] .module-card').trigger('dragstart', { dataTransfer: transfer })
    const [mime, payload] = transfer.setData.mock.calls[0]!
    expect(mime).toBe('application/x-article-node')
    const drop = (text: string) => wrapper.get('.device-canvas').trigger('drop', {
      dataTransfer: { types: [mime], files: [], getData: () => text },
    })
    await drop(payload)
    await wrapper.get('.story-settings input[name="icon"]').setValue('✨')
    await wrapper.get('.story-settings input[name="hex"]').setValue('42CCAA')
    const edited = api.getJSON()
    expect(edited.content!.find(node => node.type === 'storyBlock')?.attrs).toMatchObject({
      kind: 'story_highlights', items: [{ icon: '✨', tone: '#42CCAA' }],
    })
    expect(wrapper.get('.story-block').text()).toContain('✨')
    await drop(JSON.stringify({ type: 'storyBlock', attrs: { kind: 'story_choice', options: [] } }))
    expect(api.getJSON()).toEqual(edited)
    await wrapper.get('button[title="撤销"]').trigger('click')
    expect(api.getJSON().content!.find(node => node.type === 'storyBlock')?.attrs?.items).toMatchObject([{ icon: '✨', tone: 'coral' }])
  })

  it('gives copied questions fresh IDs, keeps them on move and deduplicates the business component', async () => {
    const { wrapper, api } = await create()
    await wrapper.get('[aria-label="插入读者选择示例"]').trigger('click')
    const questions = () => api.getJSON().content!.filter(node => node.attrs?.kind === 'story_choice').map(node => node.attrs!)
    const original = questions()[0]!
    await wrapper.get('.node-actions [title="复制"]').trigger('click')
    const copy = questions()[1]!
    expect(copy.id).not.toBe(original.id)
    expect(copy.options).toEqual(original.options)
    await wrapper.get('.node-actions [title="上移"]').trigger('click')
    expect(questions()).toEqual([copy, original])
    await wrapper.get('[aria-label="插入读者选择示例"]').trigger('click')
    expect(new Set(questions().map(question => question.id)).size).toBe(3)
    expect(api.getJSON().used_components).toEqual(['story_choice'])
    expect(api.validate().valid).toBe(true)
  })

  it('inserts the six guides as separate editable blocks and exports the original English IDs once', async () => {
    const { wrapper, api } = await create()
    const ids = ['try_it_yourself', 'visual_guide', 'method_comparison', 'our_tests', 'interactive_checklist', 'practical_tips']
    const buttons = wrapper.findAll('[data-module-group="lifeGuide"] .module-card')
    for (const [index, button] of buttons.entries()) {
      await button.trigger('click')
      expect(wrapper.get('.selected-summary code').text()).toBe(ids[index])
    }
    await buttons[0]!.trigger('click')
    await wrapper.get('.guide-settings input[type="text"]').setValue('观察衣物标签')
    expect(api.getJSON().used_components).toEqual(ids)
    const blocks = api.getJSON().content!.filter(node => node.type === 'lifeGuide')
    expect(blocks.map(node => node.attrs?.kind)).toEqual([...ids, ids[0]])
    expect(blocks[0]?.attrs?.title).toBe('')
    expect(blocks[6]?.attrs?.title).toBe('观察衣物标签')
    await wrapper.find('button.action-button.primary').trigger('click')
    expect(wrapper.emitted('save')?.at(-1)?.[0]).toEqual(api.getJSON())
    const reader = await create({ modelValue: api.getJSON(), readonly: true })
    expect(reader.api.getJSON()).toEqual(api.getJSON())
    expect(reader.wrapper.get('.article-editor').text()).toContain('观察衣物标签')
  })

  it('inserts independent populated examples from the library and renders all six interactions', async () => {
    const { wrapper, api } = await create()
    const samples = wrapper.findAll('[data-module-group="lifeGuide"] .module-example')
    expect(samples).toHaveLength(6)
    for (const button of samples) await button.trigger('click')
    const firstTitle = api.getJSON().content!.find(node => node.type === 'lifeGuide')!.attrs?.title
    await samples[0]!.trigger('click')
    await wrapper.get('.guide-settings input[type="text"]').setValue('Another example')
    const saved = api.getJSON()
    const guides = saved.content!.filter(node => node.type === 'lifeGuide')
    expect(guides[0]?.attrs?.title).toBe(firstTitle)
    expect(guides.at(-1)?.attrs?.title).toBe('Another example')
    const { wrapper: reader } = await create({ modelValue: saved, readonly: true })
    const card = (kind: string) => reader.get(`.article-editor .life-guide[data-guide-kind="${kind}"]`)
    expect(card('try_it_yourself').findAll('[data-guide-action="observe"]').length).toBeGreaterThan(1)
    expect(card('visual_guide').findAll('button.guide-pin').length).toBeGreaterThan(1)
    expect(card('method_comparison').findAll('tbody tr').length).toBeGreaterThan(1)
    expect(card('our_tests').isVisible()).toBe(true)
    expect(card('our_tests').find('details img').exists()).toBe(true)
    expect(card('interactive_checklist').findAll('input[type="checkbox"]').length).toBeGreaterThan(1)
    expect(card('practical_tips').find('details summary').text()).toBe('Steps and alternatives')
    expect(saved.used_components).toEqual(['try_it_yourself', 'visual_guide', 'method_comparison', 'our_tests', 'interactive_checklist', 'practical_tips'])
  })

  it('applies reader wording per guide through the inspector, save and readonly rendering', async () => {
    const { wrapper, api } = await create()
    const insert = wrapper.get('[data-module-group="lifeGuide"] .module-card')
    await insert.trigger('click')
    await insert.trigger('click')
    await wrapper.get('.guide-copy-settings summary').trigger('click')
    const input = wrapper.get('.guide-copy-settings input[name="uncertainButton"]')
    const fallback = input.attributes('placeholder')
    expect(fallback).toMatch(/[A-Za-z]/)
    await input.setValue('我的情况不在这里')
    const guides = () => api.getJSON().content!.filter(node => node.type === 'lifeGuide')
    expect(guides()[0]?.attrs).not.toHaveProperty('labels')
    expect(guides()[1]?.attrs?.labels).toEqual({ uncertainButton: '我的情况不在这里' })
    await wrapper.get('button.action-button.primary').trigger('click')
    const saved = wrapper.emitted('save')!.at(-1)![0] as ProseMirrorJSON
    const reader = await create({ modelValue: saved, readonly: true })
    const buttons = reader.wrapper.findAll('[data-guide-step="choice"] [data-guide-action="uncertain"]')
    expect(buttons.map(button => button.text())).toEqual([fallback, '我的情况不在这里'])
    expect(reader.api.getJSON()).toEqual(saved)
    await input.setValue('')
    expect(guides()[1]?.attrs).not.toHaveProperty('labels')
    await wrapper.get('button[title="撤销"]').trigger('click')
    expect(guides()[1]?.attrs?.labels).toEqual({ uncertainButton: '我的情况不在这里' })
  })

  it('preserves other visual guide edits during upload and cancels an upload superseded by a manual image', async () => {
    let finish!: (src: string) => void
    let signal!: AbortSignal
    const { wrapper, api } = await create({
      uploadImage: (_file, context) => {
        signal = context.signal
        return new Promise<string>(resolve => { finish = resolve })
      },
    })
    await wrapper.findAll('[data-module-group="lifeGuide"] .module-card')[1]!.trigger('click')
    const picker = wrapper.get('input[aria-label="上传图解图片文件"]')
    Object.defineProperty(picker.element, 'files', { value: [new File(['photo'], 'guide.png', { type: 'image/png' })] })
    await picker.trigger('change')
    const field = (label: string) => wrapper.findAll('.guide-settings label').find(item => item.text() === label)!.get('input')
    await field('图片替代文本').setValue('可见标签的位置')
    finish('/first.png')
    await settle()
    const image = () => api.getJSON().content!.find(node => node.type === 'lifeGuide')?.attrs?.data
    expect(image()).toMatchObject({ image: { src: '/first.png', alt: '可见标签的位置' } })
    await picker.trigger('change')
    await field('图解图片地址').setValue('/manual.png')
    expect(signal.aborted).toBe(true)
    finish('/late.png')
    await settle()
    expect(image()).toMatchObject({ image: { src: '/manual.png' } })
  })

  it('collapses each group independently without changing content or other instances', async () => {
    const first = await create({ modelValue: documentWith('保留文章') })
    const second = await create()
    const toggle = first.wrapper.find('.module-group-toggle')
    const grid = first.wrapper.find('.module-grid')
    const extension = first.wrapper.find('[data-module-group="extension"]')
    const extensionToggle = extension.find('.module-group-toggle')
    const extensionGrid = extension.find('.module-grid')
    const before = first.api.getJSON()
    const grids = first.wrapper.findAll('.module-grid')
    expect(new Set(grids.map(item => item.attributes('id'))).size).toBe(4)
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(toggle.attributes('aria-controls')).toBe(grid.attributes('id'))
    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(grid.isVisible()).toBe(false)
    expect(extensionGrid.isVisible()).toBe(true)
    expect(extensionToggle.attributes('aria-controls')).toBe(extensionGrid.attributes('id'))
    await extensionToggle.trigger('click')
    expect(extensionToggle.attributes('aria-expanded')).toBe('false')
    expect(extensionGrid.isVisible()).toBe(false)
    expect(second.wrapper.find('[data-module-group="extension"] .module-grid').isVisible()).toBe(true)
    expect(second.wrapper.find('.module-grid').isVisible()).toBe(true)
    expect(first.api.getJSON()).toEqual(before)
    expect(first.wrapper.emitted('change')).toBeUndefined()
    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(grid.isVisible()).toBe(true)
    expect(extensionGrid.isVisible()).toBe(false)
    await extensionToggle.trigger('click')
    expect(extensionGrid.isVisible()).toBe(true)
    await first.wrapper.findAll('.module-card').find(button => button.find('strong').text() === '引用')!.trigger('click')
    expect(JSON.stringify(first.api.getJSON())).toContain('输入引用内容')
  })

  it('creates and copies actions and resource questions without crypto.randomUUID', async () => {
    const webCrypto = globalThis.crypto
    vi.stubGlobal('crypto', { getRandomValues: webCrypto.getRandomValues.bind(webCrypto) })
    const { wrapper, api } = await create({ modelValue: { type: 'doc', content: [
      { type: 'articleButton', attrs: { style: 'link', text: 'Details', href: '/details' } },
    ] } })
    const editor = (wrapper.get('.article-editor').element as HTMLElement & { editor: Editor }).editor
    editor.commands.setNodeSelection(0)
    await nextTick()
    await wrapper.get('.inspector-panel select').setValue('button')
    editor.commands.setNodeSelection(0)
    await nextTick()
    const copy = () => wrapper.get('.node-actions [title="复制"]').trigger('click')
    await copy()
    const actions = api.getJSON().content!.filter(node => node.type === 'articleButton')
    expect(actions).toHaveLength(2)
    expect(actions[0]!.attrs?.id).toMatch(/^action-[a-f0-9]{8}$/)
    expect(actions[1]!.attrs?.id).not.toBe(actions[0]!.attrs?.id)

    await wrapper.findAll('.module-card').find(button => button.get('strong').text() === '资源问题')!.trigger('click')
    await copy()
    const questions = api.getJSON().content!.filter(node => node.type === 'resourceQuestion')
    expect(questions).toHaveLength(2)
    expect(questions[0]!.attrs?.id).not.toBe(questions[1]!.attrs?.id)
    for (const { attrs } of questions) expect(attrs?.revealKey).toBe(attrs?.id)
    expect(api.validate().valid).toBe(true)
  })

  it('sets and clears an optional article button language in the inspector', async () => {
    const attrs = { id: 'details', style: 'button', text: '了解更多' }
    const { wrapper, api } = await create({ modelValue: { type: 'doc', content: [{ type: 'articleButton', attrs }] } })
    const editor = (wrapper.get('.article-editor').element as HTMLElement & { editor: Editor }).editor
    editor.commands.setNodeSelection(0)
    await nextTick()
    const language = () => wrapper.findAll('.inspector-panel label').find(label => label.text() === '语言')!.get('input')
    expect(wrapper.get('.article-action').attributes('lang')).toBeUndefined()
    await language().setValue('zh-CN')
    expect(api.getJSON().content?.[0]?.attrs).toEqual({ ...attrs, language: 'zh-CN' })
    expect(wrapper.get('.article-action').attributes('lang')).toBe('zh-CN')
    await wrapper.get('button.action-button.primary').trigger('click')
    const saved = wrapper.emitted('save')![0]![0] as ProseMirrorJSON
    const reader = await create({ modelValue: saved, readonly: true })
    expect(reader.wrapper.get('.article-action').attributes('lang')).toBe('zh-CN')
    expect(reader.api.getJSON().used_components).toEqual(['articleButton'])
    editor.commands.setNodeSelection(0)
    await nextTick()
    await language().setValue('')
    expect(api.getJSON().content?.[0]?.attrs).toEqual(attrs)
    expect(wrapper.get('.article-action').attributes('lang')).toBeUndefined()
  })

  it.each(['text', 'button', 'link'])('round-trips language and action attributes in %s button HTML', style => {
    const schema = getSchema(createProtocolExtensions())
    const attrs = { id: 'details', style, title: 'Details', text: 'Learn more', language: 'en-GB',
      ...(style === 'link' && { href: '/details' }) }
    const node = schema.nodeFromJSON({ type: 'articleButton', attrs })
    const container = document.createElement('div')
    container.append(DOMSerializer.fromSchema(schema).serializeNode(node))
    expect(container.firstElementChild?.getAttribute('lang')).toBe('en-GB')
    expect(DOMParser.fromSchema(schema).parse(container).firstChild?.eq(node)).toBe(true)
  })

  it('preserves article button insertion, dragging and undo from the extension group', async () => {
    const { wrapper, api } = await create({ modelValue: documentWith('保留正文') })
    const before = api.getJSON()
    const button = wrapper.find('[data-module-group="extension"] .module-card')
    const dataTransfer = { effectAllowed: '', setData: vi.fn() }
    await button.trigger('dragstart', { dataTransfer })
    expect(dataTransfer.effectAllowed).toBe('copy')
    expect(dataTransfer.setData).toHaveBeenCalledOnce()
    const [mime, payload] = dataTransfer.setData.mock.calls[0]!
    expect(mime).toBe('application/x-article-node')
    expect(JSON.parse(payload)).toMatchObject({ type: 'articleButton', attrs: { text: '了解更多', style: 'button' } })
    expect(validateProtocolV1Document({ type: 'doc', content: [JSON.parse(payload)] }).valid).toBe(true)
    expect(api.getJSON()).toEqual(before)
    await button.trigger('click')
    await settle()
    expect(api.getJSON().content?.filter(node => node.type === 'articleButton')).toHaveLength(1)
    expect(validateProtocolV1Document({ type: 'doc', content: api.getJSON().content }).valid).toBe(true)
    expect(api.getJSON().used_components).toEqual(['articleButton'])
    expect(JSON.stringify(api.getJSON())).not.toContain('"group"')
    expect(wrapper.find('.article-button-node').text()).toContain('了解更多')
    await wrapper.find('button[title="撤销"]').trigger('click')
    await settle()
    expect(api.getJSON()).toEqual(before)
  })

  it('inserts a protocol-compatible divider from the toolbar with undo and redo', async () => {
    const { wrapper, api } = await create({ modelValue: documentWith('分割线后的内容') })
    const before = api.getJSON()
    const button = wrapper.find('.format-bar button[title="分割线"]')
    expect(button.attributes('disabled')).toBeUndefined()
    await button.trigger('click')
    await settle()
    expect(api.getJSON().content?.filter(node => node.type === 'horizontalRule')).toEqual([{ type: 'horizontalRule' }])
    expect(wrapper.find('.article-editor').text()).toBe('分割线后的内容')
    expect(validateProtocolV1Document({ type: 'doc', content: api.getJSON().content }).valid).toBe(true)
    expect(wrapper.emitted('update:modelValue')?.at(-1)?.[0]).toEqual(api.getJSON())
    await wrapper.find('button[title="撤销"]').trigger('click')
    await settle()
    expect(api.getJSON()).toEqual(before)
    await wrapper.find('button[title="重做"]').trigger('click')
    await settle()
    expect(wrapper.findAll('.article-editor hr')).toHaveLength(1)
    await wrapper.find('button.action-button.primary').trigger('click')
    expect(wrapper.emitted('save')?.at(-1)?.[0]).toEqual(api.getJSON())
  })

  it('disables divider insertion in readonly and preview modes but keeps the library collapsible', async () => {
    const { wrapper, api } = await create({ readonly: true, modelValue: documentWith('只读正文') })
    const before = api.getJSON()
    const divider = wrapper.find('.format-bar button[title="分割线"]')
    expect(divider.attributes('disabled')).toBeDefined()
    await divider.trigger('click')
    expect(api.getJSON()).toEqual(before)
    await wrapper.find('.module-group-toggle').trigger('click')
    expect(wrapper.find('.module-grid').isVisible()).toBe(false)
    await wrapper.setProps({ readonly: false })
    expect(divider.attributes('disabled')).toBeUndefined()
    await wrapper.findAll('.top-actions .action-button').find(button => button.text() === '预览')!.trigger('click')
    expect(divider.attributes('disabled')).toBeDefined()
    await divider.trigger('click')
    expect(api.getJSON()).toEqual(before)
  })

  it('preserves protocol colors through component import and export', async () => {
    const value = documentWith('彩色内容')
    value.content![0]!.content![0]!.marks = [
      { type: 'textStyle', attrs: { color: '#dc2626' } },
      { type: 'highlight', attrs: { color: '#fef08a' } },
    ]
    const { wrapper, api } = await create({ modelValue: value })
    expect(api.getJSON().content?.[0]?.content?.[0]?.marks).toEqual(value.content![0]!.content![0]!.marks)
    expect(wrapper.find('mark').attributes('data-color')).toBe('#fef08a')
  })

  it('edits paragraph font size, supports undo/redo, persists on save, and can restore the default', async () => {
    const { wrapper, api } = await create({ modelValue: documentWith('整段正文') })
    const select = wrapper.find('select[aria-label="正文字体大小"]')
    expect(select.exists()).toBe(true)
    expect(wrapper.find('input[aria-label="正文字体大小"]').exists()).toBe(false)
    await select.setValue('24')
    expect(wrapper.find('.article-editor p').attributes('style')).toContain('font-size: 24px')
    expect(api.getJSON().content?.[0]?.attrs?.fontSize).toBe(24)
    expect(wrapper.emitted('update:modelValue')?.at(-1)?.[0]).toEqual(api.getJSON())
    await wrapper.find('button[title="撤销"]').trigger('click')
    await settle()
    expect(api.getJSON().content?.[0]?.attrs?.fontSize).toBeUndefined()
    await wrapper.find('button[title="重做"]').trigger('click')
    await settle()
    expect(api.getJSON().content?.[0]?.attrs?.fontSize).toBe(24)
    await wrapper.find('button.action-button.primary').trigger('click')
    const saved = wrapper.emitted('save')?.at(-1)?.[0] as ProseMirrorJSON
    const loaded = await create({ modelValue: JSON.parse(JSON.stringify(saved)) })
    expect(loaded.wrapper.find('.article-editor p').attributes('style')).toContain('font-size: 24px')
    await wrapper.find('.font-size-reset').trigger('click')
    expect(api.getJSON().content?.[0]?.attrs?.fontSize).toBeUndefined()
    expect(wrapper.find('.article-editor p').attributes('style') ?? '').not.toContain('font-size')
    expect(validateProtocolV1Document({ type: 'doc', content: api.getJSON().content }).valid).toBe(true)
  })

  it('offers preset sizes, retains an existing non-preset size, and supports the default option', async () => {
    const value = documentWith('保留正文')
    value.content![0]!.attrs = { fontSize: 21 }
    const { wrapper, api } = await create({ modelValue: value })
    const select = wrapper.find('select[aria-label="正文字体大小"]')
    const options = select.findAll('option').map((option) => option.attributes('value'))
    expect(options).toEqual(expect.arrayContaining(['', '8', '16', '21', '24', '96']))
    expect(options).not.toContain('999')
    expect((select.element as HTMLSelectElement).value).toBe('21')
    expect(api.getJSON().content?.[0]?.attrs?.fontSize).toBe(21)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    await select.setValue('20')
    expect(api.getJSON().content?.[0]?.attrs?.fontSize).toBe(20)
    await select.setValue('')
    expect(api.getJSON().content?.[0]?.attrs?.fontSize).toBeUndefined()
    expect((select.element as HTMLSelectElement).value).toBe('')
    expect(wrapper.find('.article-editor').text()).toBe('保留正文')
  })

  it('parses and serializes paragraph px sizes without applying them to headings or accepting CSS expressions', () => {
    const schema = getSchema(createProtocolExtensions())
    const element = document.createElement('div')
    element.innerHTML = '<p style="font-size: 28px; text-align: center">段落</p><h2 style="font-size: 28px">标题</h2><p style="font-size: 200px">无效字号</p><p style="font-size: 2em">相对字号</p>'
    const node = DOMParser.fromSchema(schema).parse(element)
    expect(node.child(0).attrs.fontSize).toBe(28)
    expect(node.child(0).attrs.textAlign).toBe('center')
    expect(node.child(1).attrs.fontSize).toBeUndefined()
    expect(node.child(2).attrs.fontSize).toBeNull()
    expect(node.child(3).attrs.fontSize).toBeNull()
    const serialized = DOMSerializer.fromSchema(schema).serializeNode(node.child(0)) as HTMLElement
    expect(serialized.style.fontSize).toBe('28px')
    expect(serialized.style.textAlign).toBe('center')
  })
})
