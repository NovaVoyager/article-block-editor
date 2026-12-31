import { Node } from '@tiptap/core'
import { DOMSerializer, type DOMOutputSpec } from '@tiptap/pm/model'
import { watchEffect } from 'vue'
import { newIdentity } from './identity'
import { createStoryBlockAttrs, storyBlockAttrs, validStoryBlockNode, type StoryChoiceEvent } from './story-block'
import { storyContent } from './story-block-markup'

export interface StoryBlockOptions {
  isReadonly?: () => boolean
  onChoice?: (event: StoryChoiceEvent) => void
}

const defaults = {
  ...createStoryBlockAttrs('story_highlights'),
  title: null,
  paragraphs: null,
  id: null,
  question: null,
  options: null,
}

export const ProtocolStoryBlock = Node.create<StoryBlockOptions>({
  name: 'storyBlock',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,
  addOptions: () => ({}),
  addAttributes: () => Object.fromEntries(Object.entries(defaults).map(([key, value]) =>
    [key, { default: value, rendered: false, parseHTML: () => null }])),
  parseHTML() {
    return [{ tag: 'section[data-story-block]', getAttrs: element => {
      try {
        const attrs = JSON.parse(element.getAttribute('data-story-block') || '')
        return validStoryBlockNode({ type: 'storyBlock', attrs }) ? attrs : false
      } catch { return false }
    } }]
  },
  renderHTML({ node }): DOMOutputSpec {
    const attrs = storyBlockAttrs(node.attrs)
    return ['section', { class: 'story-block', 'data-story-kind': attrs.kind, 'data-story-block': JSON.stringify(attrs) },
      ...storyContent(attrs)]
  },
  addNodeView() {
    return ({ node, editor, view }) => {
      const attrs = storyBlockAttrs(node.attrs)
      const doc = view.dom.ownerDocument
      const dom = doc.createElement('section')
      dom.className = 'story-block'
      dom.dataset.storyKind = attrs.kind
      dom.contentEditable = 'false'
      let reading = false
      const stop = watchEffect(() => {
        reading = this.options.isReadonly?.() ?? !editor.isEditable
        // A document can appear in more than one renderer. Keep native radio groups local to this view.
        const group = reading && attrs.kind === 'story_choice' ? newIdentity('story-choice') : undefined
        dom.replaceChildren(...storyContent(attrs, group).map(spec => DOMSerializer.renderSpec(doc, spec).dom))
      })
      dom.onchange = event => {
        const input = event.target
        if (reading && attrs.kind === 'story_choice' && input instanceof HTMLInputElement && input.checked) {
          this.options.onChoice?.({ questionId: attrs.id, optionId: input.value })
        }
      }
      return {
        dom,
        stopEvent: () => reading,
        ignoreMutation: mutation => mutation.type !== 'selection' || reading,
        destroy: stop,
      }
    }
  },
})
