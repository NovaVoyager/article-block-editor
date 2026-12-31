import type { ProseMirrorJSON } from '../editor/types'
import { lifeGuideLabels, type LifeGuideKind } from '../editor/life-guide'
import { storyBlockLabels, type StoryBlockKind } from '../editor/story-block'

const guideKinds = Object.keys(lifeGuideLabels) as LifeGuideKind[]
const storyKinds = Object.keys(storyBlockLabels) as StoryBlockKind[]

export const businessComponents = [
  { id: 'articleButton', nodeType: 'articleButton' },
  { id: 'resourceQuestion', nodeType: 'resourceQuestion' },
  { id: 'app', nodeType: 'appGameCard', kind: 'app' },
  { id: 'game', nodeType: 'appGameCard', kind: 'game' },
  ...guideKinds.map(kind => ({ id: kind, nodeType: 'lifeGuide', kind }) as const),
  ...storyKinds.map(kind => ({ id: kind, nodeType: 'storyBlock', kind }) as const),
] as const

export type BusinessComponentId = typeof businessComponents[number]['id']

/** Collect business component types in first-appearance order, including nested blocks. */
export function getUsedComponents(document: ProseMirrorJSON): BusinessComponentId[] {
  const used = new Set<BusinessComponentId>()
  function visit(node: ProseMirrorJSON) {
    if (node.type === 'text') return
    const component = businessComponents.find(definition => definition.nodeType === node.type
      && (!('kind' in definition) || definition.kind === node.attrs?.kind))
    if (component) used.add(component.id)
    node.content?.forEach(visit)
  }
  visit(document)
  return [...used]
}
