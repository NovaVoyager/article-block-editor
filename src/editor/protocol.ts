import Ajv, { type ErrorObject } from 'ajv'
import { getUsedComponents } from '../protocol/business-components'
import { lifeGuideTestIssues, type LifeGuideAttrs } from './life-guide'
import { normalizeLifeGuideLabels } from './life-guide-copy'
import { storyBlockAttrs, storyIdentityErrors } from './story-block'
import { baseDocumentSchema, currentDocumentSchema } from '../protocol/current-protocol'
import { normalizeColor } from './text-formatting'
import { normalizeFontSize } from './font-size'
import { normalizeImageLayout } from './image-layout'
import type { ProseMirrorJSON, ValidationResult } from './types'
import { resourceIdentityErrors, type ResourceQuestionOption } from './resource-question'

import { appGameAttrs, type AppGameCardAttrs } from './app-game-card'

const ajv = new Ajv({ allErrors: true, strict: false })
const validateV1 = ajv.compile(baseDocumentSchema)
const validate = ajv.compile(currentDocumentSchema)

const textAlignments = new Set(['left', 'center', 'right', 'justify'])
const imageAlignments = new Set(['left', 'center', 'right'])

export function toProtocolJSON(document: ProseMirrorJSON): ProseMirrorJSON {
  const node = sanitizeNode(document)
  if (node.type === 'doc') node.used_components = getUsedComponents(node)
  return node
}

export function validateProtocolDocument(document: ProseMirrorJSON): ValidationResult {
  const valid = validate(document)
  const errors = valid
    ? [...resourceIdentityErrors(document), ...storyIdentityErrors(document)]
    : (validate.errors ?? []).map(formatError)
  return {
    valid: errors.length === 0,
    errors,
  }
}

export function validateProtocolV1Document(document: ProseMirrorJSON): ValidationResult {
  const valid = validateV1(document)
  return { valid: Boolean(valid), errors: valid ? [] : (validateV1.errors ?? []).map(formatError) }
}

/** Validate a publication payload while still allowing incomplete tests to be saved as drafts. */
export function validateLifeGuidePublication(document: ProseMirrorJSON): ValidationResult {
  const result = validateProtocolDocument(document)
  if (!result.valid) return result
  const errors: string[] = []
  function visit(node: ProseMirrorJSON, path: string) {
    if (node.type === 'lifeGuide' && node.attrs?.kind === 'our_tests') {
      const attrs = node.attrs as LifeGuideAttrs<'our_tests'>
      for (const issue of lifeGuideTestIssues(attrs.data)) errors.push(`${path} ${issue}`)
    }
    node.content?.forEach((child, i) => visit(child, `${path}/content/${i}`))
  }
  visit(document, '')
  return { valid: errors.length === 0, errors }
}

function sanitizeNode(node: ProseMirrorJSON): ProseMirrorJSON {
  if (node.type === 'text') {
    const text: ProseMirrorJSON = { type: 'text', text: node.text ?? '' }
    const marks = (node.marks ?? []).map(sanitizeMark).filter(Boolean)
    if (marks.length) text.marks = marks as NonNullable<ProseMirrorJSON['marks']>
    return text
  }

  const content = (node.content ?? []).map(sanitizeNode)

  switch (node.type) {
    case 'doc':
      return { type: 'doc', content }
    case 'paragraph': {
      const fontSize = normalizeFontSize(node.attrs?.fontSize)
      const attrs = { ...pickTextAlign(node.attrs), ...pickAnchor(node.attrs), ...(fontSize !== null && { fontSize }) }
      return compactContent({ type: 'paragraph', ...(Object.keys(attrs).length && { attrs }) }, content)
    }
    case 'heading': {
      const level = clampInteger(node.attrs?.level, 1, 6, 2)
      const attrs = { level, ...pickTextAlign(node.attrs), ...pickAnchor(node.attrs) }
      return compactContent({ type: 'heading', attrs }, content)
    }
    case 'blockquote':
    case 'bulletList':
    case 'listItem':
    case 'table':
    case 'tableRow':
    case 'tableCell':
      return { type: node.type, content }
    case 'tableHeader':
      return { type: 'tableCell', content }
    case 'orderedList':
      return {
        type: 'orderedList',
        attrs: { start: clampInteger(node.attrs?.start, 1, Number.MAX_SAFE_INTEGER, 1) },
        content,
      }
    case 'codeBlock': {
      const language = stringValue(node.attrs?.language)
      return compactContent(
        { type: 'codeBlock', attrs: language ? { language: language.toLowerCase() } : {} },
        content,
      )
    }
    case 'horizontalRule':
      return { type: 'horizontalRule' }
    case 'image':
      return { type: 'image', attrs: sanitizeImageAttrs(node.attrs) }
    case 'articleButton':
      return { type: 'articleButton', attrs: sanitizeButtonAttrs(node.attrs) }
    case 'appGameCard':
      return { type: 'appGameCard', attrs: appGameAttrs(node.attrs as unknown as AppGameCardAttrs) }
    case 'storyBlock':
      return { type: 'storyBlock', attrs: storyBlockAttrs(node.attrs) }
    case 'lifeGuide': {
      const { kind, title, intro, sources, data, labels: overrides } = (node.attrs ?? {}) as Partial<LifeGuideAttrs>
      const labels = kind && normalizeLifeGuideLabels(kind, overrides)
      // Keep snapshots detached even if a host edits nested evidence or ordered lists in place.
      return { type: 'lifeGuide', attrs: JSON.parse(JSON.stringify({ kind, title, intro, sources, data, labels })) }
    }
    case 'resourceQuestion': {
      const attrs = node.attrs ?? {}
      return { type: 'resourceQuestion', attrs: {
        id: attrs.id, resourceId: attrs.resourceId, title: attrs.title, description: attrs.description,
        ...(attrs.image != null && { image: { ...attrs.image as Record<string, unknown> } }),
        options: ((attrs.options ?? []) as ResourceQuestionOption[]).map(option => ({
          id: option.id, label: option.label, ...(option.targetAnchorId && { targetAnchorId: option.targetAnchorId }),
        })),
        hideFollowing: attrs.hideFollowing, revealKey: attrs.revealKey,
      } }
    }
    default:
      return compactContent({ type: node.type }, content)
  }
}

function sanitizeMark(mark: { type: string; attrs?: Record<string, unknown> }) {
  if (mark.type === 'textStyle' || mark.type === 'highlight') {
    const color = normalizeColor(mark.attrs?.color)
    return color ? { type: mark.type, attrs: { color } } : null
  }
  if (['bold', 'italic', 'strike', 'underline', 'code'].includes(mark.type)) {
    return { type: mark.type }
  }
  if (mark.type !== 'link') return null

  const attrs = mark.attrs ?? {}
  const type = attrs.type === 'custom' ? 'custom' : 'href'
  const target = attrs.target === '_self' ? '_self' : '_blank'

  if (type === 'custom') {
    return {
      type: 'link',
      attrs: {
        type,
        id: stringValue(attrs.id),
        title: stringValue(attrs.title),
        target,
      },
    }
  }

  return {
    type: 'link',
    attrs: { type, href: stringValue(attrs.href), target },
  }
}

function sanitizeImageAttrs(attrs: Record<string, unknown> = {}) {
  const result: Record<string, unknown> = { src: stringValue(attrs.src) }
  addOptionalString(result, 'alt', attrs.alt, true)
  addOptionalString(result, 'title', attrs.title, true)
  addOptionalInteger(result, 'width', attrs.width, 1, 10000)
  addOptionalInteger(result, 'height', attrs.height, 1, 10000)
  if (imageAlignments.has(String(attrs.imageAlign))) result.imageAlign = attrs.imageAlign
  const imageLayout = normalizeImageLayout(attrs.imageLayout)
  if (imageLayout) result.imageLayout = imageLayout
  return result
}

function sanitizeButtonAttrs(attrs: Record<string, unknown> = {}) {
  const style = ['text', 'button', 'link'].includes(String(attrs.style))
    ? String(attrs.style)
    : 'button'
  const result: Record<string, unknown> = {
    text: stringValue(attrs.text),
    style,
  }
  addOptionalString(result, 'title', attrs.title)
  addOptionalString(result, 'id', attrs.id)
  addOptionalString(result, 'language', attrs.language)
  if (style === 'link') addOptionalString(result, 'href', attrs.href)
  return result
}

function pickTextAlign(attrs: Record<string, unknown> = {}) {
  const textAlign = String(attrs.textAlign ?? '')
  return textAlignments.has(textAlign) ? { textAlign } : undefined
}

function pickAnchor(attrs: Record<string, unknown> = {}) {
  return typeof attrs.anchorId === 'string' && attrs.anchorId.trim() ? { anchorId: attrs.anchorId } : {}
}

function compactContent(node: ProseMirrorJSON, content: ProseMirrorJSON[]) {
  return content.length ? { ...node, content } : node
}

function addOptionalString(
  target: Record<string, unknown>,
  key: string,
  value: unknown,
  allowEmpty = false,
) {
  if (typeof value === 'string' && (allowEmpty || value.length > 0)) target[key] = value
}

function addOptionalInteger(
  target: Record<string, unknown>,
  key: string,
  value: unknown,
  minimum: number,
  maximum: number,
) {
  const parsed = typeof value === 'string' && value !== '' ? Number(value) : value
  if (typeof parsed === 'number' && Number.isInteger(parsed) && parsed >= minimum && parsed <= maximum) {
    target[key] = parsed
  }
}

function clampInteger(value: unknown, minimum: number, maximum: number, fallback: number) {
  const parsed = Number(value)
  if (!Number.isInteger(parsed)) return fallback
  return Math.min(maximum, Math.max(minimum, parsed))
}

function stringValue(value: unknown) {
  return typeof value === 'string' ? value : ''
}

function formatError(error: ErrorObject) {
  const path = error.instancePath || '/'
  if (error.keyword === 'additionalProperties') {
    return `${path} 不允许字段 “${String(error.params.additionalProperty)}”`
  }
  return `${path} ${error.message ?? '不符合协议'}`
}
