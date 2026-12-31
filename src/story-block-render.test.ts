// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { getSchema, type Editor } from '@tiptap/core'
import { DOMParser, DOMSerializer } from '@tiptap/pm/model'
import ArticleEditor from './ArticleEditor.vue'
import { createProtocolExtensions } from './editor/extensions'
import { toProtocolJSON } from './editor/protocol'
import type { ArticleEditorExpose } from './editor/public-types'
import { storyTones, type StoryBlockAttrs } from './editor/story-block'

const choice: StoryBlockAttrs<'story_choice'> = {
  kind: 'story_choice', id: 'invitation', title: 'A seat for June?', question: 'Would you invite June?',
  options: [{ id: 'wave', label: 'Yes' }, { id: 'talk', label: 'After we talk' }],
}
const story: StoryBlockAttrs[] = [
  { kind: 'story_highlights', items: [
    { icon: 'flame', label: 'Trending', tone: 'coral', title: 'The box', description: 'An old dress.' },
    { icon: '🧵', label: 'Thread', tone: '#000000', title: 'The seam', description: 'New stitches.' },
    { icon: ' ', label: 'Suspense', tone: '#888888', title: 'The seat', description: 'Still empty.' },
  ] },
  { kind: 'story_analysis', title: 'Why did she wait?', paragraphs: ['The dress.', 'The doorway.'] },
  { kind: 'story_perspectives', title: 'Two perspectives', items: [
    { label: 'For Lily', tone: 'sky', description: 'A link to Mom.' },
    { label: 'For June', tone: 'amber', description: 'Room to grow.' },
  ] },
  { kind: 'story_timeline', title: 'Three years later', items: [
    { title: 'The donation', description: 'The box.' }, { title: 'The sleeve', description: 'A clue.' },
  ] },
  choice,
]

function article(blocks: StoryBlockAttrs[]) {
  return { type: 'doc', content: blocks.map(attrs => ({ type: 'storyBlock', attrs })) }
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
async function setup(blocks: StoryBlockAttrs[], readonly = true) {
  const wrapper = mount(ArticleEditor, {
    props: { modelValue: article(blocks), readonly },
    attachTo: document.body, global: { stubs: { DragHandle: true } },
  })
  wrappers.push(wrapper)
  await new Promise(resolve => setTimeout(resolve, 30))
  return {
    wrapper, api: wrapper.vm as unknown as ArticleEditorExpose,
    editor: (wrapper.get('.article-editor').element as HTMLElement & { editor: Editor }).editor,
  }
}

describe('story block rendering', () => {
  it('renders four module headings separately from tile titles, timeline steps and the question', async () => {
    const { wrapper } = await setup(story)
    const cards = wrapper.findAll('.story-block')
    expect(cards.map(card => card.attributes('data-story-kind'))).toEqual(story.map(block => block.kind))
    const tiles = cards[0]!.findAll('.story-tile')
    expect(tiles[0]!.find('.story-glyph svg').exists()).toBe(true)
    expect(tiles[0]!.attributes('style')).toContain(storyTones.coral.color)
    expect(tiles[0]!.attributes('style')).toContain(storyTones.coral.background)
    expect(tiles[1]!.get('.story-glyph').text()).toBe('🧵')
    expect(tiles[1]!.classes()).not.toContain('story-light-tone')
    expect(tiles[2]!.classes()).toContain('story-light-tone')
    expect(tiles[2]!.attributes('style')).toContain('#888888')
    expect(tiles[2]!.find('.story-glyph').exists()).toBe(false)
    expect(cards[1]!.findAll('p').map(p => p.text())).toEqual(['The dress.', 'The doorway.'])
    expect(cards[2]!.findAll('.story-label').map(label => label.text())).toEqual(['For Lily', 'For June'])
    expect(cards[3]!.findAll('.story-number').map(mark => mark.text())).toEqual(['1', '2'])
    expect(cards[4]!.get('.story-question').text()).toBe(choice.question)
    expect(cards[0]!.find('.story-title').exists()).toBe(false)
    expect(cards[0]!.get('h3').text()).toBe('The box')
    expect(cards[3]!.findAll('h4').map(node => node.text())).toEqual(['The donation', 'The sleeve'])
    expect(wrapper.findAll('.story-block > h3.story-title').map(node => node.text())).toEqual([
      'Why did she wait?', 'Two perspectives', 'Three years later', choice.title,
    ])
  })

  it('preserves untitled documents and skips empty headings', async () => {
    const blocks: StoryBlockAttrs[] = [
      { kind: 'story_analysis', paragraphs: ['A dress.'] },
      { kind: 'story_timeline', title: '  ', items: [{ title: 'The box', description: 'A clue.' }] },
      { kind: 'story_choice', id: 'older', options: choice.options },
    ]
    const { wrapper, api } = await setup(blocks)
    expect(wrapper.find('.story-title').exists()).toBe(false)
    expect(wrapper.get('[role="radiogroup"]').attributes('aria-label')).toBe('Choose an option')
    expect(api.getJSON().content?.filter(node => node.type === 'storyBlock')).toEqual(article(blocks).content)
  })

  it('isolates native radio groups across questions and renderers and emits only changed answers', async () => {
    const { wrapper, api } = await setup([choice, { ...choice, id: 'second', question: undefined }])
    const other = await setup([choice])
    const initial = api.getJSON()
    const groups = wrapper.findAll('.story-block')
    expect(groups[1]!.find('.story-question').exists()).toBe(false)
    expect(groups[0]!.get('[role="radiogroup"]').attributes('aria-label')).toBe(choice.question)
    expect(groups[1]!.get('[role="radiogroup"]').attributes('aria-label')).toBe(choice.title)
    expect(wrapper.find('input:checked').exists()).toBe(false)
    await groups[0]!.get('label').trigger('click')
    await groups[0]!.get('label').trigger('click')
    await groups[1]!.get('label').trigger('click')
    await other.wrapper.get('.story-answer').trigger('click')
    await groups[0]!.findAll('label')[1]!.trigger('click')
    expect(wrapper.findAll('.story-block input:checked').map(input => input.attributes('value'))).toEqual(['talk', 'wave'])
    expect(other.wrapper.get('.story-block input:checked').attributes('value')).toBe('wave')
    expect(wrapper.emitted('storyChoice')).toEqual([
      [{ questionId: 'invitation', optionId: 'wave' }],
      [{ questionId: 'second', optionId: 'wave' }],
      [{ questionId: 'invitation', optionId: 'talk' }],
    ])
    expect(api.getJSON()).toEqual(initial)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })

  it('keeps editor cards selectable and creates fresh choice controls when entering preview', async () => {
    const { wrapper, editor, api } = await setup([choice], false)
    const initial = api.getJSON()
    const toggle = () => wrapper.findAll('button').find(button => ['预览', '退出预览'].includes(button.text()))!
    editor.commands.setNodeSelection(0)
    expect(wrapper.get('.story-block').classes()).toContain('ProseMirror-selectednode')
    expect(wrapper.find('.story-block input').exists()).toBe(false)
    await wrapper.get('.story-answer').trigger('click')
    expect(wrapper.emitted('storyChoice')).toBeUndefined()
    await toggle().trigger('click')
    await wrapper.get('.story-answer').trigger('click')
    expect(wrapper.emitted('storyChoice')).toEqual([[{ questionId: 'invitation', optionId: 'wave' }]])
    await toggle().trigger('click')
    expect(wrapper.find('.story-block input').exists()).toBe(false)
    await wrapper.setProps({ readonly: true })
    expect(wrapper.findAll('.story-block input')).toHaveLength(2)
    expect(wrapper.find('.story-block input:checked').exists()).toBe(false)
    expect(api.getJSON()).toEqual(initial)
  })

  it('round-trips five variants through static HTML, escapes text and rejects invalid clipboard attributes', () => {
    const schema = getSchema(createProtocolExtensions())
    const icon = '<img src=x onerror=alert(1)>'
    const data = article([...story, { kind: 'story_highlights', items: [
      { icon, label: '<b>Plain</b>', title: '<script>', description: 'A & B', tone: '#123456' },
    ] }])
    const root = document.createElement('div')
    root.append(DOMSerializer.fromSchema(schema).serializeFragment(schema.nodeFromJSON(data).content))
    expect(root.querySelector('img, script, b, input')).toBeNull()
    expect(root.querySelectorAll('section > h3.story-title')).toHaveLength(4)
    expect(root.lastElementChild!.querySelector('.story-glyph')!.textContent).toBe(icon)
    const parse = () => toProtocolJSON(DOMParser.fromSchema(schema).parse(root).toJSON()).content!
    expect(parse()).toEqual(data.content)
    const payload = root.lastElementChild!.getAttribute('data-story-block')!
    root.lastElementChild!.setAttribute('data-story-block', payload.replace('#123456', '#123456;background:red'))
    expect(parse().filter(block => block.type === 'storyBlock')).toEqual(article(story).content)
  })
})
