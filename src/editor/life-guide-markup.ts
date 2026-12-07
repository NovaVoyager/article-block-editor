import type { DOMOutputSpec } from '@tiptap/pm/model'
import {
  lifeGuideTestIssues, safeLifeGuideUrl,
  type LifeGuideAttrs, type LifeGuideSource,
} from './life-guide'
import { formatLifeGuideLabel, resolveLifeGuideLabels } from './life-guide-copy'

export type GuideDisplay = 'edit' | 'read' | 'html'
type Parts = DOMOutputSpec[]

function line(text: string): Parts {
  return text ? [['p', {}, text]] : []
}
function detail(label: string, text: string): Parts {
  return text ? [['div', { class: 'guide-detail' }, ['strong', {}, label], ['span', {}, text]]] : []
}
function disclosure(title: string, body: Parts, mode: GuideDisplay): DOMOutputSpec {
  return mode === 'edit' ? ['div', {}, ['strong', {}, title], ...body] : ['details', {}, ['summary', {}, title], ...body]
}
function action(label: string, name: string, index?: number): DOMOutputSpec {
  return ['button', { type: 'button', 'data-guide-action': name, 'data-index': index }, label]
}
function sourcesMarkup(sources: LifeGuideSource[], mode: GuideDisplay, heading: string): Parts {
  if (!sources.length) return []
  const items: Parts = sources.map(source => {
    const name = [source.publisher, source.title].filter(Boolean).join(' · ')
    // A reference may be a free-form chapter name or attachment identifier.
    const href = /^(https?:\/\/|\/|\.\.?\/)/i.test(source.reference) && safeLifeGuideUrl(source.reference)
    const reference: Parts = !source.reference ? [] : href && mode !== 'edit'
      ? [['a', { href }, source.reference]] : [['span', {}, source.reference]]
    return ['li', {}, ['strong', {}, name], ...reference, ...line(source.supports)]
  })
  return [disclosure(heading, [['ul', { class: 'guide-sources' }, ...items]], mode)]
}

function selfCheck(attrs: LifeGuideAttrs<'try_it_yourself'>, mode: GuideDisplay): Parts {
  const data = attrs.data
  const labels = resolveLifeGuideLabels(attrs.kind, attrs.labels)
  const options = data.options.map((option, index) => ({
    ...option, label: option.label || formatLifeGuideLabel(labels.optionFallback, { index: index + 1 }),
  }))
  if (mode !== 'read') {
    return [...line(data.question), ...options.map((opt): DOMOutputSpec => ['div', { class: 'guide-entry' },
      ['strong', {}, opt.label], ...detail(labels.condition, opt.condition), ...detail(labels.nextStep, opt.nextStep), ...detail(labels.stop, opt.stop),
    ]), ...detail(labels.uncertainHeading, data.uncertain)]
  }
  return [
    ['div', { 'data-guide-step': 'choice' }, ...line(data.question),
      ['div', { class: 'guide-options' }, ...options.map((opt, i) => action(opt.label, 'observe', i)), action(labels.uncertainButton, 'uncertain')]],
    ...options.flatMap((opt, index): Parts => [
      ['div', { 'data-guide-step': `condition-${index}`, hidden: '' }, ['strong', {}, opt.label],
        ...detail(labels.condition, opt.condition), ...detail(labels.stop, opt.stop),
        ['div', { class: 'guide-options' }, action(labels.confirmButton, 'confirm', index), action(labels.declineButton, 'uncertain'), action(labels.restartButton, 'restart')]],
      ['div', { 'data-guide-step': `result-${index}`, hidden: '' }, ['strong', {}, opt.label],
        ...detail(labels.nextStep, opt.nextStep), ...detail(labels.stop, opt.stop), action(labels.restartButton, 'restart')],
    ]),
    ['div', { 'data-guide-step': 'uncertain', hidden: '' }, ...line(data.uncertain || labels.uncertainFallback), action(labels.restartButton, 'restart')],
  ]
}

function visualGuide(attrs: LifeGuideAttrs<'visual_guide'>, mode: GuideDisplay): Parts {
  const { image, points } = attrs.data
  const labels = resolveLifeGuideLabels(attrs.kind, attrs.labels)
  const src = safeLifeGuideUrl(image.src, true)
  const live = mode === 'read'
  const figure: Parts = src ? [['figure', { class: 'guide-figure' },
    ['div', { class: 'guide-map' }, ['img', { src, alt: image.alt, draggable: 'false' }],
      ...points.map((p, i): DOMOutputSpec => [live ? 'button' : 'span', {
        class: 'guide-pin', style: `left:${p.x}%;top:${p.y}%`,
        ...(live && { type: 'button', 'data-guide-action': 'point', 'data-index': i, 'aria-label': formatLifeGuideLabel(labels.pointLabel, { index: i + 1, label: p.label }), 'aria-pressed': String(i === 0) }),
      }, String(i + 1)])],
    ['figcaption', {}, [image.type === 'diagram' ? labels.diagram : labels.photo, image.credit].filter(Boolean).join(' · ')],
  ]] : []
  const list: Parts = live && points.length ? [['div', { class: 'guide-options', role: 'group', 'aria-label': labels.pointGroup },
    ...points.map((p, i): DOMOutputSpec => ['button', {
      type: 'button', 'data-guide-action': 'point', 'data-index': i, 'aria-pressed': String(i === 0),
    }, `${i + 1}. ${p.label}`])]] : []
  return [...figure, ...list, ...points.map((p, i): DOMOutputSpec => ['div', {
    class: 'guide-entry', 'data-guide-point': i, ...(live && i !== 0 && { hidden: '' }),
  }, ['strong', {}, `${i + 1}. ${p.label}`], ...line(p.detail), ...detail(labels.limit, p.limit)])]
}

function comparison(attrs: LifeGuideAttrs<'method_comparison'>, mode: GuideDisplay): Parts {
  const { methods, dimensions, recommendation } = attrs.data
  const labels = resolveLifeGuideLabels(attrs.kind, attrs.labels)
  const select: Parts = mode === 'read' && dimensions.length ? [
    ['label', { class: 'guide-dimension' }, labels.dimension, ['select', { 'data-guide-dimension': '' },
      ['option', { value: '' }, labels.allDimensions],
      ...dimensions.map((d, i): DOMOutputSpec => ['option', { value: String(i) }, d]),
    ]],
  ] : []
  if (!methods.length) return detail(labels.recommendation, recommendation)
  const heading: DOMOutputSpec = ['tr', {}, ['th', { scope: 'col' }, labels.dimension],
    ...methods.map((method): DOMOutputSpec => ['th', { scope: 'col' }, method.name])]
  const rows: Parts = dimensions.map((dimension, i) => ['tr', { 'data-guide-row': i },
    ['th', { scope: 'row' }, dimension], ...methods.map((method): DOMOutputSpec => ['td', {},
      ['span', { class: 'guide-mobile-method', 'aria-hidden': 'true' }, method.name],
      ['span', {}, method.values[i] || labels.emptyValue]])])
  return [...select, ['div', { class: 'guide-comparison-wrap' }, ['table', { class: 'guide-comparison' },
    ['thead', {}, heading], ['tbody', {}, ...rows]]], ...detail(labels.recommendation, recommendation)]
}

function testReport(attrs: LifeGuideAttrs<'our_tests'>, mode: GuideDisplay): Parts {
  const data = attrs.data
  const labels = resolveLifeGuideLabels(attrs.kind, attrs.labels)
  const issues = lifeGuideTestIssues(data)
  if (issues.length) return [['p', { class: 'guide-draft' }, '实测草稿'], ['ul', {}, ...issues.map((issue): DOMOutputSpec => ['li', {}, issue])]]
  const records: Parts = data.records.map(r => {
    const href = safeLifeGuideUrl(r.url)
    return ['li', {}, href && mode !== 'edit' ? ['a', { href }, r.label || href] : r.label || r.url]
  })
  return [...detail(labels.result, data.result), ...detail(labels.limits, data.limits),
    disclosure(labels.method, [...detail(labels.baseline, data.baseline), ...detail(labels.variable, data.variable),
      ...detail(labels.conditions, data.conditions), ...detail(labels.repetitions, data.repetitions)], mode),
    disclosure(labels.evidence, [['ul', {}, ...records], ...data.photos.flatMap((photo): Parts => {
      const src = safeLifeGuideUrl(photo.src, true)
      return src ? [['figure', { class: 'guide-figure' }, ['img', { src, alt: photo.alt, draggable: 'false' }], ['figcaption', {}, photo.alt]]] : []
    })], mode),
  ]
}

function checklist(attrs: LifeGuideAttrs<'interactive_checklist'>, mode: GuideDisplay): Parts {
  const { groups, stop } = attrs.data
  const labels = resolveLifeGuideLabels(attrs.kind, attrs.labels)
  const total = groups.reduce((sum, group) => sum + group.items.length, 0)
  return [...detail(labels.stop, stop), ...groups.map((group): DOMOutputSpec => ['div', { class: 'guide-entry' }, ['strong', {}, group.title],
    ['ul', { class: 'guide-checks' }, ...group.items.map((item): DOMOutputSpec => ['li', {},
      mode === 'edit' ? ['strong', {}, item.label] : ['label', {}, ['input', { type: 'checkbox', 'data-guide-check': '' }], item.label],
      ...detail(labels.criterion, item.criterion), ...detail(labels.exception, item.exception)])]]),
    ...(mode === 'read' && total ? [['div', { class: 'guide-options' },
      ['span', { 'data-guide-progress': labels.progress, role: 'status' }, formatLifeGuideLabel(labels.progress, { checked: 0, total })], action(labels.reset, 'reset-checks')]] as Parts : [])]
}

function tips(attrs: LifeGuideAttrs<'practical_tips'>, mode: GuideDisplay): Parts {
  const { tips } = attrs.data
  const labels = resolveLifeGuideLabels(attrs.kind, attrs.labels)
  return tips.map(tip => {
    const steps = [...detail(labels.steps, tip.steps), ...detail(labels.alternative, tip.alternative)]
    return ['div', { class: 'guide-entry' }, ['strong', {}, tip.action], ...detail(labels.when, tip.when),
      ...detail(labels.limit, tip.limit), ...(steps.length ? [disclosure(labels.details, steps, mode)] : [])]
  })
}

export function guideContent(attrs: LifeGuideAttrs, mode: GuideDisplay): Parts {
  const labels = resolveLifeGuideLabels(attrs.kind, attrs.labels)
  let body: Parts
  switch (attrs.kind) {
    case 'try_it_yourself': body = selfCheck(attrs, mode); break
    case 'visual_guide': body = visualGuide(attrs, mode); break
    case 'method_comparison': body = comparison(attrs, mode); break
    case 'our_tests': body = testReport(attrs, mode); break
    case 'interactive_checklist': body = checklist(attrs, mode); break
    case 'practical_tips': body = tips(attrs, mode); break
  }
  return [
    ['header', {}, ...(attrs.title ? [['small', {}, labels.componentName]] as Parts : []),
      ['h3', {}, attrs.title || labels.componentName]],
    ...line(attrs.intro), ...body, ...sourcesMarkup(attrs.sources, mode, labels.sources),
  ]
}
