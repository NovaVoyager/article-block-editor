import { businessComponents } from './business-components'
import protocolDefinition from './article-content-protocol-v1.json'
import textFormattingSchema from './text-formatting-v1.schema.json'
import fontSizeSchema from './paragraph-font-size-v1.schema.json'
import imageLayoutSchema from './image-layout-v1.schema.json'
import resourceQuestionSchema from './resource-question-v1.schema.json'
import resourceQuestionImageSchema from './resource-question-image-v1.schema.json'

import appGameCardSchema from './app-game-card-v1.schema.json'
import { lifeGuideSchema } from './life-guide-schema'
import { storyBlockSchema, storyTones } from './story-block-schema'

const anchorSchema = { type: 'string', minLength: 1, pattern: '\\S', description: 'Stable paragraph/heading anchor, unique within the article. New resource option bindings use the external option ID; existing anchors remain valid.' }
const anchorAttribute = { name: 'anchorId', type: 'string', required: false, description: anchorSchema.description }
const buttonLanguageSchema = { type: 'string', description: 'Language of the article button text, for example en or zh-CN.' }

const componentListSchema = {
  type: 'array', uniqueItems: true, readOnly: true,
  items: { type: 'string', enum: businessComponents.map(component => component.id) },
}

export const baseDocumentSchema = protocolDefinition.documentSchema

// The validator and downloadable protocol share this exact schema.
export const currentDocumentSchema = {
  ...baseDocumentSchema,
  $id: 'urn:article-content-protocol:v1:with-formatting-extensions',
  title: 'Article Content Protocol v1 + Extensions',
  properties: {
    ...baseDocumentSchema.properties,
    usedComponents: { ...componentListSchema, deprecated: true, description: 'Legacy input alias for used_components.' },
    used_components: {
      ...componentListSchema,
      description: 'Derived from content in depth-first, first-appearance order. Each business component ID occurs once. Exports include an empty array when none are used. Older documents may omit this field.',
    },
    content: { type: 'array', items: { oneOf: [
      { $ref: '#/definitions/blockNode' }, { $ref: '#/definitions/resourceQuestion' },
    ] } },
  },
  definitions: {
    ...baseDocumentSchema.definitions,
    blockNode: { oneOf: [
      ...baseDocumentSchema.definitions.blockNode.oneOf,
      { $ref: '#/definitions/appGameCard' },
      { $ref: '#/definitions/lifeGuide' },
      { $ref: '#/definitions/storyBlock' },
    ] },
    appGameCard: appGameCardSchema,
    lifeGuide: lifeGuideSchema,
    storyBlock: storyBlockSchema,
    resourceQuestion: resourceQuestionSchema,
    resourceQuestionImage: resourceQuestionImageSchema,
    articleButton: {
      ...baseDocumentSchema.definitions.articleButton,
      properties: {
        ...baseDocumentSchema.definitions.articleButton.properties,
        attrs: {
          ...baseDocumentSchema.definitions.articleButton.properties.attrs,
          properties: {
            ...baseDocumentSchema.definitions.articleButton.properties.attrs.properties,
            language: buttonLanguageSchema,
          },
        },
      },
    },
    heading: {
      ...baseDocumentSchema.definitions.heading,
      properties: {
        ...baseDocumentSchema.definitions.heading.properties,
        attrs: {
          ...baseDocumentSchema.definitions.heading.properties.attrs,
          properties: { ...baseDocumentSchema.definitions.heading.properties.attrs.properties, anchorId: anchorSchema },
        },
      },
    },
    image: {
      ...baseDocumentSchema.definitions.image,
      properties: {
        ...baseDocumentSchema.definitions.image.properties,
        attrs: {
          ...baseDocumentSchema.definitions.image.properties.attrs,
          properties: {
            ...baseDocumentSchema.definitions.image.properties.attrs.properties,
            imageLayout: imageLayoutSchema,
          },
        },
      },
    },
    paragraph: {
      ...baseDocumentSchema.definitions.paragraph,
      properties: {
        ...baseDocumentSchema.definitions.paragraph.properties,
        attrs: {
          ...baseDocumentSchema.definitions.paragraph.properties.attrs,
          properties: {
            ...baseDocumentSchema.definitions.paragraph.properties.attrs.properties,
            fontSize: fontSizeSchema,
            anchorId: anchorSchema,
          },
        },
      },
    },
    mark: {
      oneOf: [...baseDocumentSchema.definitions.mark.oneOf, textFormattingSchema],
    },
  },
}

const currentProtocol = {
  ...protocolDefinition,
  id: 'article-content-v1-with-extensions',
  name: currentDocumentSchema.title,
  baseProtocol: { id: protocolDefinition.id, version: protocolDefinition.version },
  businessComponents,
  extensions: [
    { id: 'used-components', version: 1 },
    { id: 'text-formatting', version: 1, schemaId: textFormattingSchema.$id },
    { id: 'paragraph-font-size', version: 1, schemaId: fontSizeSchema.$id },
    { id: 'image-layout', version: 1, schemaId: imageLayoutSchema.$id },
    { id: 'resource-question', version: 1, schemaId: resourceQuestionSchema.$id },
    { id: 'paragraph-anchor', version: 1 },
    { id: 'article-button-language', version: 1 },
    { id: 'app-game-card', version: 1, schemaId: appGameCardSchema.$id },
    { id: 'life-guide', version: 1, schemaId: lifeGuideSchema.$id },
    { id: 'story-block', version: 1, schemaId: storyBlockSchema.$id },
  ],
  nodes: [...protocolDefinition.nodes.map(node => {
    if (node.type === 'articleButton') return {
      ...node,
      attributes: [...node.attributes, { name: 'language', ...buttonLanguageSchema, required: false }],
      render: { ...node.render, attributeBindings: { ...node.render.attributeBindings, language: 'lang' } },
    }
    if (node.type === 'heading') return {
      ...node, attributes: [...node.attributes, anchorAttribute],
      render: { ...node.render, attributeBindings: { ...node.render.attributeBindings, anchorId: 'data-anchor-id' } },
    }
    if (node.type === 'paragraph') return {
      ...node,
      attributes: [...node.attributes, anchorAttribute, {
        name: 'fontSize', type: fontSizeSchema.type, required: false,
        description: fontSizeSchema.description,
        minimum: fontSizeSchema.minimum, maximum: fontSizeSchema.maximum,
      }],
      render: {
        ...node.render,
        styleBindings: { ...node.render.styleBindings, fontSize: 'font-size' },
        styleUnits: { fontSize: 'px' },
        attributeBindings: { ...node.render.attributeBindings, anchorId: 'data-anchor-id' },
      },
    }
    if (node.type === 'image') return {
      ...node,
      attributes: [...node.attributes, {
        name: 'imageLayout', type: imageLayoutSchema.type, required: false,
        description: imageLayoutSchema.description, allowedValues: imageLayoutSchema.enum,
      }],
      render: {
        ...node.render,
        attributeBindings: { ...node.render.attributeBindings, imageLayout: 'data-image-layout' },
        layoutNotes: [
          'Constrain display width to the container. When width and height are supplied, scale height proportionally; do not crop the image. Preserve the original dimensions in JSON.',
          'Adjacent sibling images with imageLayout=two-column occupy half a row each, with a gap. Every two images wrap; intervening non-image blocks start a new row. Omit imageLayout for a full-row container.',
          'imageAlign controls horizontal alignment inside the image layout container; omission means center.',
        ],
      },
    }
    return node
  }), {
    type: 'resourceQuestion', description: 'Top-level resource question snapshot. Rendering never fetches resource data.',
    attributes: Object.entries(resourceQuestionSchema.properties.attrs.properties).map(([name, schema]) => ({
      name, type: 'type' in schema ? schema.type : 'object',
      required: resourceQuestionSchema.properties.attrs.required.includes(name),
      description: `See documentSchema.definitions.resourceQuestion.properties.attrs.properties.${name}`,
    })),
    render: { mode: 'component', element: 'resource-question' },
  }, {
    type: 'appGameCard', description: 'App or game catalog snapshot. Render using the saved item.',
    attributes: [
      { name: 'kind', type: 'string', required: true, allowedValues: ['app', 'game'] },
      { name: 'item', type: 'object', required: false, description: 'Selected catalog item. Omitted until a selection is made.' },
      { name: 'labels', type: 'object', required: false, description: appGameCardSchema.properties.attrs.properties.labels.description },
      { name: 'displayImage', type: 'string', required: false, description: appGameCardSchema.properties.attrs.properties.displayImage.description },
    ],
    render: {
      mode: 'component', element: 'app-game-card',
      action: 'Below the item details, render a link when the host resolves a URL from attrs.item and attrs.kind. Resolve at render time. An absent item or URL omits the link.',
    },
  }, {
    type: 'lifeGuide', description: 'Reader-interactive life guide. Its kind is the business component ID.',
    attributes: [
      { name: 'kind', type: 'string', required: true, allowedValues: businessComponents.filter(c => c.nodeType === 'lifeGuide').map(c => c.id) },
      { name: 'title', type: 'string', required: true },
      { name: 'intro', type: 'string', required: true },
      { name: 'sources', type: 'array', required: true, description: 'Editorial references with publisher, title, reference and supports.' },
      { name: 'data', type: 'object', required: true, description: 'Kind-specific author content. See documentSchema.definitions.lifeGuide.' },
      { name: 'labels', type: 'object', required: false, description: 'Per-instance text overrides. Allowed keys and their English defaults are listed for each kind in the document schema.' },
    ],
    render: { mode: 'component', element: 'life-guide' },
  }, {
    type: 'storyBlock', description: 'Story section. Its kind is the business component ID.',
    attributes: [
      { name: 'kind', type: 'string', required: true, allowedValues: businessComponents.filter(c => c.nodeType === 'storyBlock').map(c => c.id) },
      { name: 'title', type: 'string', required: false, description: 'Optional section heading for analysis, perspectives, timeline and reader choices. Highlights only have per-card titles.' },
      { name: 'items', type: 'array', required: false, description: 'Required for highlights, perspectives and timeline. See documentSchema.definitions.storyBlock for the item fields.' },
      { name: 'paragraphs', type: 'array', required: false, description: 'Required for analysis. Each entry is one paragraph of plain text.' },
      { name: 'id', type: 'string', required: false, description: 'Required for reader choices. Stable question identifier.' },
      { name: 'question', type: 'string', required: false, description: 'Optional prompt for reader choices only.' },
      { name: 'options', type: 'array', required: false, description: 'Required for reader choices. At least two entries with an id and label.' },
    ],
    render: { mode: 'component', element: 'story-block' },
  }],
  storyBlockRules: {
    title: 'Show a nonblank section title before the content, independently of item titles and the reader question. Leave the heading out when missing or blank.',
    layouts: {
      story_highlights: 'Show cards with an author-entered icon, label, title and description.',
      story_analysis: 'Display the paragraphs in order.',
      story_perspectives: 'Show cards with a label and description for each perspective.',
      story_timeline: 'Number items in order and display their titles and descriptions.',
      story_choice: 'Show the optional question followed by a single-select group. Report {questionId, optionId} on selection. Never save reader state to the article.',
    },
    text: 'Treat all author content as plain text. For icons, omit empty values and none. Recognized icon names may use local glyphs. Never interpret author input as markup.',
    tone: 'Highlights and perspectives accept a preset name or a six-digit hexadecimal color (#RRGGBB).',
    presets: storyTones,
    identity: 'Check story_choice question IDs across the entire article, including nested blocks. Each must be unique. Option IDs must be unique within each question. Enforce these checks in addition to JSON Schema.',
  },
  lifeGuideRules: {
    labels: 'Use each nonblank labels override, otherwise use its English schema default. Format optionFallback with {index}, pointLabel with {index} and {label}, and progress with {checked} and {total}.',
    interactions: {
      try_it_yourself: 'Select an observation, confirm its condition and show the corresponding next step and stop condition. Provide an uncertain outcome and a way to start over.',
      visual_guide: 'Link numbered hotspots to their text entries. Provide a keyboard-accessible list and retain image credit, alternative text and the photo/diagram distinction.',
      method_comparison: 'Compare all methods for the selected dimension, including on narrow screens. Keep the conditional recommendation visible.',
      our_tests: 'Show verified results and limits first. Offer separate disclosures for the method and original records/photos.',
      interactive_checklist: 'Show grouped tasks, completion criteria and exceptions. Track local progress and keep stop conditions visible regardless of completion.',
      practical_tips: 'Show the action, applicable conditions and limits before the optional details and alternative.',
    },
    state: 'Persist only authored content. Answers, active points, comparison selection, checked tasks and disclosures belong to this reading session.',
    positions: 'Visual guide hotspot x and y are percentages (0–100) of the displayed image. Comparison method values follow the order of dimensions.',
    publication: 'Drafts are structurally valid. Before publishing our_tests, require baseline, controlled variable, conditions, repetitions or an explanation, actual result, limitations, original record URLs, real photos and editorial verification. Incomplete or unverified tests must not display results to readers.',
    links: 'Only navigate to HTTP(S) or relative URLs. Raster base64 data URLs are also supported for images. Treat all other content as plain text.',
  },
  resourceQuestionRules: {
    data: 'Save the selected resourceId, title, description and options as a snapshot. Option IDs are stable strings supplied by the resource. Do not fetch on render.',
    image: 'Optional attrs.image={src,alt?,title?,width?,height?} is a snapshot from the resource or a separate upload. Render it above the title, fit width to the container and preserve aspect ratio without cropping. Omit when absent; older documents need no image. Selecting a resource replaces the image (omission clears it); uploading only replaces image, not question/bindings/gate settings.',
    identity: 'Question id, revealKey and paragraph/heading anchorId must each be unique within the document; option id must be unique within its question. Enforce these semantic checks in addition to JSON Schema.',
    draft: 'resourceId="" with empty title, description and options is an unconfigured placeholder. Render a neutral placeholder; never unlock automatically.',
    placement: 'resourceQuestion is allowed only as a direct child of doc.',
    binding: 'New editor bindings set paragraph/heading anchorId and option.targetAnchorId to option.id. Existing documents are not automatically migrated; explicitly rebind/convert to use the option ID. Renaming a target with different-option references or relocating a key referenced by another question is rejected without changing data. Unshared option anchors may move to a new target atomically. Same-ID references to a renamed legacy target are updated together. Clearing a binding keeps its anchor; copies receive fresh anchors. Always preserve targetAnchorId for legacy compatibility.',
    navigation: 'Match the selected option.targetAnchorId to a paragraph or heading in this article instance. Missing/unbound targets do not navigate. After business-controlled reveal, wait for layout before scrolling.',
    visibility: 'Scan top-level nodes in order. Include a resourceQuestion, then stop if hideFollowing=true and its revealKey is absent from the host-supplied revealed keys. Recompute from the original document when keys change. Clicking an option does not automatically unlock.',
    security: 'Visibility is presentation only, not authorization. Hidden article data remains in the JSON; sensitive data must be protected on the server.',
  },
  marks: [
    ...protocolDefinition.marks,
    ...textFormattingSchema.properties.type.enum.map(type => ({
      type,
      description: type === 'textStyle' ? 'Text foreground color.' : 'Text background highlight color.',
      attributes: [{
        name: 'color', type: 'string', required: true,
        description: 'A six-digit hexadecimal CSS color, including the leading #.',
        pattern: textFormattingSchema.properties.attrs.properties.color.pattern,
      }],
      render: {
        mode: 'element', element: type === 'textStyle' ? 'span' : 'mark',
        styleBindings: { color: type === 'textStyle' ? 'color' : 'background-color' },
      },
    })),
  ],
  documentSchema: currentDocumentSchema,
}

/** A detached protocol definition, never the editor's current article. */
export function getCurrentProtocol() {
  return JSON.parse(JSON.stringify(currentProtocol)) as typeof currentProtocol
}
