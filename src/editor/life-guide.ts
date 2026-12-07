import Ajv from 'ajv'
import { lifeGuideSchema } from '../protocol/life-guide-schema'
import type { LifeGuideLabelOverrides } from './life-guide-copy'

export const lifeGuideLabels = {
  try_it_yourself: '引导自查',
  visual_guide: '标注图解',
  method_comparison: '方法对照',
  our_tests: '编辑部实测',
  interactive_checklist: '交互核对清单',
  practical_tips: '实用技巧',
} as const

export type LifeGuideKind = keyof typeof lifeGuideLabels
export interface LifeGuideSource {
  publisher: string
  title: string
  reference: string
  supports: string
}

export interface LifeGuideData {
  try_it_yourself: {
    question: string
    options: { label: string; condition: string; nextStep: string; stop: string }[]
    uncertain: string
  }
  visual_guide: {
    image: { src: string; alt: string; type: 'photo' | 'diagram'; credit: string }
    points: { x: number; y: number; label: string; detail: string; limit: string }[]
  }
  method_comparison: {
    dimensions: string[]
    methods: { name: string; values: string[] }[]
    recommendation: string
  }
  our_tests: {
    baseline: string
    variable: string
    conditions: string
    repetitions: string
    result: string
    limits: string
    records: { label: string; url: string }[]
    photos: { alt: string; src: string }[]
    verified: boolean
  }
  interactive_checklist: {
    groups: { title: string; items: { label: string; criterion: string; exception: string }[] }[]
    stop: string
  }
  practical_tips: {
    tips: { action: string; when: string; limit: string; steps: string; alternative: string }[]
  }
}

export type LifeGuideAttrs<K extends LifeGuideKind = LifeGuideKind> = {
  [T in K]: {
    kind: T
    title: string
    intro: string
    sources: LifeGuideSource[]
    labels?: LifeGuideLabelOverrides<T>
    data: LifeGuideData[T]
  }
}[K]

const emptyData: { [K in LifeGuideKind]: () => LifeGuideData[K] } = {
  try_it_yourself: () => ({ question: '', options: [], uncertain: '' }),
  visual_guide: () => ({ image: { src: '', alt: '', type: 'diagram', credit: '' }, points: [] }),
  method_comparison: () => ({ dimensions: ['When to use it', 'Limitations', 'Effort'], methods: [], recommendation: '' }),
  our_tests: () => ({ baseline: '', variable: '', conditions: '', repetitions: '', result: '', limits: '', records: [], photos: [], verified: false }),
  interactive_checklist: () => ({ groups: [], stop: '' }),
  practical_tips: () => ({ tips: [] }),
}

export function createLifeGuideAttrs<K extends LifeGuideKind>(kind: K): LifeGuideAttrs<K> {
  return { kind, title: '', intro: '', sources: [], data: emptyData[kind]() } as LifeGuideAttrs<K>
}

export const validLifeGuideNode = new Ajv({ strict: false, strictNumbers: true })
  .compile<{ type: 'lifeGuide'; attrs: LifeGuideAttrs }>(lifeGuideSchema)

export function safeLifeGuideUrl(value: string, image = false): string | undefined {
  const url = value.trim()
  if (!url || /[\u0000-\u0020]/.test(url)) return
  if (image && /^data:image\/(png|jpeg|webp|gif|avif|bmp);base64,[a-z\d+/=]+$/i.test(url)) return url
  try {
    const protocol = new URL(url, 'https://example.invalid/').protocol
    if (protocol === 'http:' || protocol === 'https:') return url
  } catch { /* Incomplete draft URL. */ }
}

/** Completeness and editor attestation; only the author can verify that the records are genuine. */
export function lifeGuideTestIssues(data: LifeGuideData['our_tests']): string[] {
  const issues: string[] = []
  if (!data.baseline.trim() || !data.variable.trim() || !data.conditions.trim()) issues.push('请填写基线、对照变量和测试条件')
  if (!data.repetitions.trim()) issues.push('请填写重复次数或不适用的原因')
  if (!data.result.trim() || !data.limits.trim()) issues.push('请填写实际结果和适用局限')
  if (!data.records.length || data.records.some(record => !safeLifeGuideUrl(record.url))) issues.push('请提供有效的原始记录地址')
  if (!data.photos.length || data.photos.some(photo => !safeLifeGuideUrl(photo.src, true))) issues.push('请提供有效的实拍图片地址')
  if (!data.verified) issues.push('请确认已核实实测记录和照片')
  return issues
}
