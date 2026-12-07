import type { LifeGuideKind } from './life-guide'

const common = { sources: 'Sources' }

const defaults = {
  try_it_yourself: {
    componentName: 'Try It Yourself', ...common, condition: 'When this applies', nextStep: 'Next step',
    stop: 'When to stop', uncertainHeading: 'If you are unsure', optionFallback: 'Observation {index}',
    uncertainButton: 'I’m not sure', confirmButton: 'This applies', declineButton: 'Does not apply / unsure',
    restartButton: 'Choose again', uncertainFallback: 'There is not enough information to tell. You can choose another observation.',
  },
  visual_guide: {
    componentName: 'Visual Guide', ...common, pointLabel: 'Point {index}: {label}', pointGroup: 'Choose a point on the image',
    diagram: 'Diagram', photo: 'Photo', limit: 'Limitations',
  },
  method_comparison: {
    componentName: 'Method Comparison', ...common, dimension: 'Comparison criteria', allDimensions: 'All criteria',
    recommendation: 'Recommendation', emptyValue: '—',
  },
  our_tests: {
    componentName: 'Our Tests', ...common, result: 'Results', limits: 'Scope and limitations', method: 'How we tested',
    baseline: 'Baseline', variable: 'Variable', conditions: 'Test conditions', repetitions: 'Repetitions', evidence: 'Original records and photos',
  },
  interactive_checklist: {
    componentName: 'Interactive Checklist', ...common, stop: 'When to stop', criterion: 'Completion criteria',
    exception: 'Exceptions', progress: 'Checked {checked} / {total}', reset: 'Reset',
  },
  practical_tips: {
    componentName: 'Practical Tips', ...common, when: 'When to use it', limit: 'Limitations', steps: 'Steps',
    alternative: 'Alternative', details: 'Steps and alternatives',
  },
} satisfies Record<LifeGuideKind, Record<string, string>>

type Defaults = typeof defaults
export type LifeGuideLabelKey<K extends LifeGuideKind = LifeGuideKind> = K extends LifeGuideKind ? keyof Defaults[K] : never
export type LifeGuideLabelOverrides<K extends LifeGuideKind = LifeGuideKind> = Partial<Record<LifeGuideLabelKey<K>, string>>

export function getLifeGuideLabelDefaults<K extends LifeGuideKind>(kind: K): Defaults[K] {
  return { ...defaults[kind] }
}

/** Store only nonblank strings supported by this kind. Unknown properties cannot become labels. */
export function normalizeLifeGuideLabels<K extends LifeGuideKind>(kind: K, overrides?: unknown): LifeGuideLabelOverrides<K> | undefined {
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides) || !defaults[kind]) return
  const labels: Record<string, string> = {}
  for (const [key, value] of Object.entries(overrides)) {
    if (Object.prototype.hasOwnProperty.call(defaults[kind], key) && typeof value === 'string' && value.trim()) {
      labels[key] = value.trim()
    }
  }
  return Object.keys(labels).length ? labels : undefined
}

export function resolveLifeGuideLabels<K extends LifeGuideKind>(kind: K, overrides?: unknown): Defaults[K] {
  return { ...defaults[kind], ...normalizeLifeGuideLabels(kind, overrides) }
}

type TemplateValues = Partial<Record<'index' | 'label' | 'checked' | 'total', string | number>>

export function formatLifeGuideLabel(template: string, values: TemplateValues): string {
  return template.replace(/\{(index|label|checked|total)\}/g, (token, name: keyof TemplateValues) =>
    String(values[name] ?? token))
}
