import { Node } from '@tiptap/core'
import { DOMSerializer, type DOMOutputSpec } from '@tiptap/pm/model'
import { watchEffect } from 'vue'
import { createLifeGuideAttrs, lifeGuideTestIssues, validLifeGuideNode, type LifeGuideAttrs } from './life-guide'
import { guideContent } from './life-guide-markup'
import { formatLifeGuideLabel, normalizeLifeGuideLabels } from './life-guide-copy'

export interface LifeGuideOptions {
  isReadonly?: () => boolean
}

function unpublished(attrs: LifeGuideAttrs) {
  return attrs.kind === 'our_tests' && lifeGuideTestIssues(attrs.data).length > 0
}

function updateProgress(root: HTMLElement) {
  const checks = root.querySelectorAll<HTMLInputElement>('[data-guide-check]')
  const progress = root.querySelector<HTMLElement>('[data-guide-progress]')
  if (progress) {
    progress.textContent = formatLifeGuideLabel(progress.dataset.guideProgress!, {
      checked: Array.from(checks).filter(check => check.checked).length,
      total: checks.length,
    })
  }
}

function interact(root: HTMLElement, button: HTMLButtonElement) {
  const action = button.dataset.guideAction
  const index = button.dataset.index
  if (action === 'point') {
    for (const control of root.querySelectorAll<HTMLElement>('[data-guide-action="point"]')) {
      control.setAttribute('aria-pressed', String(index === control.dataset.index))
    }
    for (const panel of root.querySelectorAll<HTMLElement>('[data-guide-point]')) {
      panel.hidden = panel.dataset.guidePoint !== index
    }
    return
  }
  if (action === 'reset-checks') {
    for (const check of root.querySelectorAll<HTMLInputElement>('[data-guide-check]')) check.checked = false
    updateProgress(root)
    return
  }
  const steps: Record<string, string> = { observe: `condition-${index}`, confirm: `result-${index}`, uncertain: 'uncertain', restart: 'choice' }
  const next = steps[action ?? '']
  if (!next) return
  for (const panel of root.querySelectorAll<HTMLElement>('[data-guide-step]')) {
    panel.hidden = panel.dataset.guideStep !== next
    if (!panel.hidden) {
      // Move focus with the page of the self-check so keyboard readers hear the new context.
      panel.tabIndex = -1
      panel.focus()
    }
  }
}

const defaults = createLifeGuideAttrs('try_it_yourself')

export const ProtocolLifeGuide = Node.create<LifeGuideOptions>({
  name: 'lifeGuide',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,
  addOptions: () => ({}),
  addAttributes: () => Object.fromEntries(Object.entries({ ...defaults, labels: null }).map(([name, value]) =>
    [name, { default: value, rendered: false, parseHTML: () => null }])),
  parseHTML() {
    return [{ tag: 'section[data-life-guide]', getAttrs: element => {
      try {
        const attrs = JSON.parse(element.getAttribute('data-life-guide') || '')
        return validLifeGuideNode({ type: 'lifeGuide', attrs }) ? attrs : false
      } catch { return false }
    } }]
  },
  renderHTML({ node }): DOMOutputSpec {
    const attrs = node.attrs as LifeGuideAttrs
    const draft = unpublished(attrs)
    if (draft && this.options.isReadonly?.()) return ['section', { hidden: '' }]
    const snapshot = { ...attrs, labels: normalizeLifeGuideLabels(attrs.kind, attrs.labels) }
    return ['section', { class: 'life-guide', 'data-guide-kind': attrs.kind, 'data-life-guide': JSON.stringify(snapshot) },
      ...guideContent(attrs, draft ? 'edit' : 'html')]
  },
  addNodeView() {
    return ({ node, editor, view }) => {
      const attrs = node.attrs as LifeGuideAttrs
      const doc = view.dom.ownerDocument
      const dom = doc.createElement('section')
      dom.className = 'life-guide'
      dom.dataset.guideKind = attrs.kind
      dom.contentEditable = 'false'
      let reading = false
      const stop = watchEffect(() => {
        reading = this.options.isReadonly?.() ?? !editor.isEditable
        dom.hidden = reading && unpublished(attrs)
        const content = dom.hidden ? [] : guideContent(attrs, reading ? 'read' : 'edit')
        dom.replaceChildren(...content.map(spec => DOMSerializer.renderSpec(doc, spec).dom))
      })
      dom.onclick = event => {
        if (!reading || !(event.target instanceof Element)) return
        const action = event.target.closest<HTMLButtonElement>('button[data-guide-action]')
        if (action) interact(dom, action)
      }
      dom.onchange = event => {
        if (!reading || !(event.target instanceof HTMLElement)) return
        if (event.target.matches('[data-guide-check]')) updateProgress(dom)
        if (event.target instanceof HTMLSelectElement && event.target.hasAttribute('data-guide-dimension')) {
          const selected = event.target.value
          for (const row of dom.querySelectorAll<HTMLElement>('[data-guide-row]')) {
            row.hidden = selected !== '' && row.dataset.guideRow !== selected
          }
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
