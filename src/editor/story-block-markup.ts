import type { DOMOutputSpec } from '@tiptap/pm/model'
import { h, render } from 'vue'
import { isStoryTone, storyTones, type StoryBlockAttrs, type StoryTone } from './story-block'
import { storyIcons } from './story-icons'

function glyph(value: string): DOMOutputSpec[] {
  const name = value.trim()
  if (!name || name === 'none') return []
  const attrs = { class: 'story-glyph', 'aria-hidden': 'true' }
  if (!Object.hasOwn(storyIcons, name) || typeof document === 'undefined') return [['span', attrs, name]]

  // Only Lucide components from the allowlist can supply SVG. Other input is a text node.
  const holder = document.createElement('span')
  render(h(storyIcons[name as keyof typeof storyIcons], { size: 16, strokeWidth: 1.8 }), holder)
  const svg = holder.firstElementChild!
  render(null, holder)
  return [['span', attrs, svg]]
}

function channel(color: string, start: number) {
  const c = Number.parseInt(color.slice(start, start + 2), 16) / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function tileStyle(tone: StoryTone) {
  if (!isStoryTone(tone)) tone = 'violet'
  if (!tone.startsWith('#')) {
    const preset = storyTones[tone as keyof typeof storyTones]
    return { class: 'story-tile', style: `--story-tone:${preset.color};--story-tint:${preset.background}` }
  }

  // Keep a light custom accent in the tint and border, with darker text for readability on paper.
  const luminance = 0.2126 * channel(tone, 1) + 0.7152 * channel(tone, 3) + 0.0722 * channel(tone, 5)
  return { class: luminance > 0.14 ? 'story-tile story-light-tone' : 'story-tile', style: `--story-tone:${tone}` }
}

type StoryTile = StoryBlockAttrs<'story_highlights' | 'story_perspectives'>['items'][number]

function tile(item: StoryTile): DOMOutputSpec {
  const icon = 'icon' in item ? glyph(item.icon) : []
  const parts: DOMOutputSpec[] = []
  if (icon.length || item.label.trim()) parts.push(['div', { class: 'story-label' }, ...icon, ['span', item.label]])
  if ('title' in item && item.title.trim()) parts.push(['h3', item.title])
  if (item.description.trim()) parts.push(['p', item.description])
  return ['div', tileStyle(item.tone), ...parts]
}

export function storyContent(attrs: StoryBlockAttrs, group?: string): DOMOutputSpec[] {
  const title = attrs.kind === 'story_highlights' ? '' : attrs.title?.trim()
  const content: DOMOutputSpec[] = []
  if (title) content.push(['h3', { class: 'story-title' }, title])
  switch (attrs.kind) {
    case 'story_highlights':
    case 'story_perspectives':
      content.push(['div', { class: 'story-cards' }, ...attrs.items.map(tile)])
      break
    case 'story_analysis':
      for (const text of attrs.paragraphs) content.push(['p', text])
      break
    case 'story_timeline':
      content.push(['ol', { class: 'story-timeline' }, ...attrs.items.map((item, i): DOMOutputSpec =>
        ['li', { class: 'story-step' }, ['span', { class: 'story-number', 'aria-hidden': 'true' }, String(i + 1)],
          ['h4', item.title], ['p', item.description]])])
      break
    case 'story_choice': {
      const question = attrs.question?.trim()
      if (question) content.push(['strong', { class: 'story-question' }, question])
      const answers = attrs.options.map((option): DOMOutputSpec => {
        const radio: DOMOutputSpec[] = group ? [['input', { type: 'radio', name: group, value: option.id }]] : []
        return [group ? 'label' : 'div', { class: 'story-answer' }, ...radio,
          ['span', { class: 'story-mark', 'aria-hidden': 'true' }], ['span', option.label]]
      })
      const role = group ? { role: 'radiogroup', 'aria-label': question || title || 'Choose an option' } : {}
      content.push(['div', role, ...answers])
    }
  }
  return content
}
