// @vitest-environment jsdom
import { DOMSerializer } from '@tiptap/pm/model'
import { mount } from '@vue/test-utils'
import { h, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import StoryBlockSettings from './components/StoryBlockSettings.vue'
import StoryIconPicker from './components/StoryIconPicker.vue'
import { createStoryBlockExample } from './editor/story-block-examples'
import { storyContent } from './editor/story-block-markup'
import { storyIcons } from './editor/story-icons'

function setup(value = '') {
  const icon = ref(value)
  const wrapper = mount({ setup: () => () => h(StoryIconPicker, {
    icon: icon.value,
    onUpdate: name => { icon.value = name },
  }) })
  return { wrapper, input: wrapper.get<HTMLInputElement>('input[name="icon"]'), icon }
}

function renderGlyph(icon: string) {
  const [cards] = storyContent({
    kind: 'story_highlights', items: [{ icon, tone: 'coral', label: 'Label', title: '', description: '' }],
  })
  return (DOMSerializer.renderSpec(document, cards!).dom as Element).querySelector('.story-glyph')
}

describe('highlight icon picker', () => {
  it('previews and selects the same nine named icons as the article renderer', async () => {
    const { wrapper, input, icon } = setup()
    expect(wrapper.findAll('button svg')).toHaveLength(9)
    for (const name of Object.keys(storyIcons)) {
      const button = wrapper.get('button[aria-label="选择图标 ' + name + '"]')
      expect(button.attributes('title')).toBe(name)
      await button.trigger('mouseenter')
      expect(wrapper.get('code').text()).toBe(name)
      await button.trigger('mouseleave')
      expect(wrapper.get('code').text()).toBe('')
      await button.trigger('focus')
      expect(wrapper.get('code').text()).toBe(name)
      await button.trigger('click')
      expect(icon.value).toBe(name)
      expect(input.element.value).toBe(name)
      expect(wrapper.findAll('[aria-pressed="true"]')).toHaveLength(1)
      expect(button.attributes('aria-pressed')).toBe('true')
      expect(renderGlyph(name)!.querySelector('svg')!.innerHTML).toBe(button.get('svg').element.innerHTML)
      await button.trigger('blur')
      expect(wrapper.get('code').text()).toBe('')
    }
  })

  it('preserves manual text safely, updates selection and clears the icon', async () => {
    const { wrapper, input, icon } = setup('flame')
    expect(wrapper.get('[aria-pressed="true"]').attributes('title')).toBe('flame')
    for (const text of ['🔥', '★', 'constructor', '<img src=x onerror=alert(1)>']) {
      await input.setValue(' ' + text + ' ')
      expect(icon.value).toBe(text)
      expect(wrapper.find('[aria-pressed="true"]').exists()).toBe(false)
      expect(renderGlyph(icon.value)!.textContent).toBe(text)
    }
    await input.setValue('heart')
    expect(wrapper.get('[aria-pressed="true"]').attributes('title')).toBe('heart')
    await wrapper.get('button[aria-label="清空图标"]').trigger('click')
    expect(input.element.value).toBe('')
    expect(renderGlyph(icon.value)).toBeNull()
  })

  it('updates only the chosen highlight in the inspector and respects the disabled fieldset', async () => {
    const story = createStoryBlockExample('story_highlights')
    const wrapper = mount(StoryBlockSettings, { props: { story } })
    const pick = () => wrapper.findAll('button[aria-label="选择图标 eye"]')[1]!.trigger('click')
    await pick()
    const items = story.items.map((item, i) => i === 1 ? { ...item, icon: 'eye' } : item)
    expect(wrapper.emitted('patch')).toEqual([[{ items }]])
    await wrapper.setProps({ readonly: true })
    await pick()
    expect(wrapper.emitted('patch')).toHaveLength(1)
  })
})
