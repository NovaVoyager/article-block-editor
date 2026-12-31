// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { h, shallowRef } from 'vue'
import { describe, expect, it } from 'vitest'
import StoryBlockSettings from './components/StoryBlockSettings.vue'
import { createStoryBlockAttrs, storyTones, type StoryBlockAttrs } from './editor/story-block'

function settings<T extends StoryBlockAttrs>(story: T) {
  const current = shallowRef(story)
  const wrapper = mount({ setup: () => () => h(StoryBlockSettings, {
    story: current.value,
    onPatch: change => { current.value = { ...current.value, ...change } },
  }) })
  const field = (name: string) => wrapper.findAll('label').find(label => label.get('span').text() === name)!.get('input, textarea')
  const action = (name: string) => wrapper.get('button[aria-label="' + name + '"]')
  const add = () => wrapper.get('.guide-add').trigger('click')
  return { wrapper, current, action, add, field }
}

describe('story block inspector', () => {
  it('tracks identical paragraphs separately and updates their summaries on edit', async () => {
    const { wrapper, current, action } = settings({
      ...createStoryBlockAttrs('story_analysis'), paragraphs: ['Same', 'Same'],
    })
    const toggles = () => wrapper.findAll('.inspector-item-toggle')
    const states = () => toggles().map(item => item.attributes('aria-expanded'))
    expect(states()).toEqual(['true', 'false'])
    expect(toggles().map(item => item.attributes('aria-controls'))).toEqual(
      wrapper.findAll('.inspector-item-content').map(content => content.attributes('id')),
    )
    await action('下移段落 1').trigger('click')
    expect(states()).toEqual(['false', 'true'])
    await wrapper.findAll('textarea')[1]!.setValue('Updated')
    expect(toggles()[1]!.text()).toContain('Updated')
    await toggles()[1]!.trigger('click')
    expect(states()).toEqual(['false', 'false'])
    expect(current.value.paragraphs).toEqual(['Same', 'Updated'])
  })

  it.each(['story_analysis', 'story_perspectives', 'story_timeline', 'story_choice'] as const)(
    'adds and clears a module title without changing existing %s content', async kind => {
      const story = createStoryBlockAttrs(kind)
      delete story.title
      const { wrapper, current } = settings(story)
      const title = wrapper.get<HTMLInputElement>('input[name="title"]')
      expect(title.element.value).toBe('')
      await title.setValue('A second look')
      expect(current.value).toEqual({ ...story, title: 'A second look' })
      await title.setValue('')
      expect(current.value).toEqual({ ...story, title: '' })
      expect(story).not.toHaveProperty('title')
    },
  )

  it('edits highlight text and free-form icons without mutating the source', async () => {
    const original = createStoryBlockAttrs('story_highlights')
    const { wrapper, current, field, add, action } = settings(original)
    expect(wrapper.find('input[name="title"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('模块标题')
    await field('标签文字').setValue('Trending')
    await field('亮点标题').setValue('Lost')
    await field('亮点摘要').setValue('An unexpected twist')
    for (const icon of ['🔥', '★', 'flame', ' ']) {
      await field('图标').setValue(icon)
      expect(current.value.items[0]!.icon).toBe(icon.trim())
    }
    expect(original).toEqual(createStoryBlockAttrs('story_highlights'))
    expect(current.value.items[0]).toMatchObject({ label: 'Trending', title: 'Lost', description: 'An unexpected twist' })
    expect(action('删除亮点 1').attributes('disabled')).toBeDefined()
    await add()
    expect(current.value.items[1]).toEqual(original.items[0])
  })

  it.each(['story_highlights', 'story_perspectives'] as const)('stores either a preset or a valid hex tone for %s', async kind => {
    const { wrapper, current, add } = settings(createStoryBlockAttrs(kind))
    await add()
    const untouched = current.value.items[1]
    const select = wrapper.get<HTMLSelectElement>('select[name="tone"]')
    const picker = wrapper.get<HTMLInputElement>('input[type="color"]')
    const hex = wrapper.get<HTMLInputElement>('input[name="hex"]')
    expect(Array.from(select.element.options, entry => entry.value)).toEqual([...Object.keys(storyTones), 'custom'])
    await select.setValue('amber')
    expect(current.value.items[0]!.tone).toBe('amber')
    expect(picker.element.value).toBe(storyTones.amber.color)
    await select.setValue('custom')
    expect(current.value.items[0]!.tone).toBe(storyTones.amber.color.toUpperCase())
    await picker.setValue('#5bd6bc')
    expect(hex.element.value).toBe('#5BD6BC')
    await hex.setValue('123abc')
    expect(current.value.items[0]!.tone).toBe('#123ABC')
    expect(hex.element.value).toBe('#123ABC')
    expect(picker.element.value).toBe('#123abc')
    expect(select.element.value).toBe('custom')
    await hex.setValue('#xyz')
    expect(hex.attributes('aria-invalid')).toBe('true')
    expect(current.value.items[0]!.tone).toBe('#123ABC')
    await hex.trigger('blur')
    expect(hex.element.value).toBe('#123ABC')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    await select.setValue('teal')
    expect(current.value.items[0]!.tone).toBe('teal')
    expect(current.value.items[1]).toEqual(untouched)
  })

  it('previews a safe preset for an invalid color without changing the incoming data', () => {
    const story = createStoryBlockAttrs('story_highlights')
    story.items[0]!.tone = '#bad'
    const { wrapper, current } = settings(story)
    expect(wrapper.get<HTMLSelectElement>('select[name="tone"]').element.value).toBe('violet')
    expect(wrapper.get<HTMLInputElement>('input[type="color"]').element.value).toBe(storyTones.violet.color)
    expect(current.value).toBe(story)
  })

  it('edits the perspective, timeline and paragraph lists, keeping at least one item', async () => {
    const perspectives = settings(createStoryBlockAttrs('story_perspectives'))
    await perspectives.field('人物标签').setValue('For June')
    await perspectives.field('人物观点').setValue('She waits.')
    expect(perspectives.current.value.items[0]).toMatchObject({ label: 'For June', description: 'She waits.' })
    expect(perspectives.action('删除视角 1').attributes('disabled')).toBeDefined()
    const timeline = settings({ ...createStoryBlockAttrs('story_timeline'), title: 'Timeline' })
    expect(timeline.wrapper.get<HTMLInputElement>('input[name="title"]').element.value).toBe('Timeline')
    await timeline.field('节点标题').setValue('Opening')
    await timeline.field('节点说明').setValue('A dress')
    await timeline.add()
    await timeline.action('下移节点 1').trigger('click')
    expect(timeline.current.value.title).toBe('Timeline')
    expect(timeline.current.value.items[1]).toEqual({ title: 'Opening', description: 'A dress' })
    await timeline.action('删除节点 1').trigger('click')
    expect(timeline.action('删除节点 1').attributes('disabled')).toBeDefined()
    const analysis = settings(createStoryBlockAttrs('story_analysis'))
    await analysis.field('正文').setValue('Line one\nLine two')
    await analysis.add()
    await analysis.action('上移段落 2').trigger('click')
    expect(analysis.current.value.paragraphs).toEqual(['', 'Line one\nLine two'])
    await analysis.action('删除段落 1').trigger('click')
    expect(analysis.action('删除段落 1').attributes('disabled')).toBeDefined()
  })

  it('keeps question and option IDs read-only and stable across edits and reordering', async () => {
    const choice = createStoryBlockAttrs('story_choice')
    delete choice.question
    const { wrapper, current, action, add, field } = settings(choice)
    expect(wrapper.findAll('input, textarea')).toHaveLength(4)
    expect(wrapper.text()).toContain(choice.id)
    expect(action('删除选项 1').attributes('disabled')).toBeDefined()
    await field('模块标题').setValue('Your choice')
    await field('题干（可选）').setValue('Would you?')
    await field('选项文字').setValue('Yes')
    await add()
    const options = current.value.options
    expect(new Set(options.map(option => option.id)).size).toBe(3)
    await action('下移选项 1').trigger('click')
    expect(current.value.options[1]).toEqual({ id: choice.options[0]!.id, label: 'Yes' })
    expect(wrapper.findAll('.guide-list-item')[1]!.text()).toContain(choice.options[0]!.id)
    await action('删除选项 3').trigger('click')
    expect(action('删除选项 1').attributes('disabled')).toBeDefined()
    expect(current.value).toMatchObject({ id: choice.id, title: 'Your choice', question: 'Would you?' })
  })

  it('prevents updates in a read-only editor', async () => {
    const wrapper = mount(StoryBlockSettings, { props: { story: createStoryBlockAttrs('story_choice'), readonly: true } })
    expect(wrapper.get('fieldset').attributes('disabled')).toBeDefined()
    await wrapper.get('input[name="title"]').setValue('No edit')
    await wrapper.get('textarea[name="question"]').setValue('No edit')
    await wrapper.get('.guide-add').trigger('click')
    expect(wrapper.emitted('patch')).toBeUndefined()
  })
})
