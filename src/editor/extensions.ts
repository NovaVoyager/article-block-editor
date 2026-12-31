import { Mark, Node, mergeAttributes } from '@tiptap/core'
import CodeBlock from '@tiptap/extension-code-block'
import { Table, TableCell, TableRow } from '@tiptap/extension-table'
import TextAlign from '@tiptap/extension-text-align'
import Underline from '@tiptap/extension-underline'
import StarterKit from '@tiptap/starter-kit'
import { VueNodeViewRenderer } from '@tiptap/vue-3'
import ArticleButtonNodeView from '../components/nodeviews/ArticleButtonNodeView.vue'
import ImageNodeView from '../components/nodeviews/ImageNodeView.vue'
import { TextColor, TextHighlight } from './text-formatting'
import { ParagraphFontSize } from './font-size'
import { normalizeImageLayout } from './image-layout'
import { ParagraphAnchors } from './anchors'
import { ProtocolResourceQuestion, type ResourceQuestionHandlers } from './resource-question-extension'

import { ProtocolAppGameCard, type AppGameCardOptions } from './app-game-card-extension'
import { ProtocolLifeGuide, type LifeGuideOptions } from './life-guide-extension'
import { ProtocolStoryBlock, type StoryBlockOptions } from './story-block-extension'

const ProtocolDocument = Node.create({
  name: 'doc',
  topNode: true,
  content: '(block | resourceQuestion)*',
})

const ProtocolCodeBlock = CodeBlock.extend({
  addAttributes() {
    return {
      language: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-language'),
        renderHTML: (attributes) =>
          attributes.language ? { 'data-language': attributes.language } : {},
      },
    }
  },
})

const ProtocolImage = Node.create({
  name: 'image',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: '' },
      alt: { default: null },
      title: { default: null },
      width: { default: null },
      height: { default: null },
      imageAlign: { default: 'center' },
      imageLayout: {
        default: null,
        parseHTML: (element) => normalizeImageLayout(element.getAttribute('data-image-layout')),
        renderHTML: (attributes) => normalizeImageLayout(attributes.imageLayout)
          ? { 'data-image-layout': attributes.imageLayout }
          : {},
      },
    }
  },

  parseHTML() {
    return [{ tag: 'img[src]' }]
  },

  renderHTML({ HTMLAttributes }) {
    const { imageAlign, ...attributes } = HTMLAttributes
    return [
      'img',
      mergeAttributes(attributes, imageAlign ? { 'data-image-align': imageAlign } : {}),
    ]
  },

  addNodeView() {
    return VueNodeViewRenderer(ImageNodeView)
  },
})

const ProtocolArticleButton = Node.create({
  name: 'articleButton',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      id: { default: null, parseHTML: element => element.getAttribute('data-article-button-id') ?? element.getAttribute('id') },
      title: { default: null, parseHTML: element => element.getAttribute('title') },
      text: { default: '文章操作', parseHTML: element => element.getAttribute('text') || element.textContent || null },
      language: { default: null, parseHTML: element => element.getAttribute('lang') },
      style: { default: 'button', parseHTML: element => element.getAttribute('data-article-button-style') },
      href: { default: null, parseHTML: element => element.getAttribute('href') },
    }
  },

  parseHTML() {
    return [
      // A link-style button must be parsed as a block before the generic a[href] mark.
      { tag: '[data-article-button-style]', priority: 60 },
      { tag: 'button[data-article-button-id]' },
    ]
  },

  renderHTML({ node }) {
    const { id, title, text, style, href, language } = node.attrs
    const tag = style === 'link' ? 'a' : 'button'
    const attributes: Record<string, string> = {
      'data-article-button-style': style,
    }
    if (id) attributes['data-article-button-id'] = id
    if (title) attributes.title = title
    if (language) attributes.lang = language
    if (tag === 'a' && href) attributes.href = href
    return [tag, attributes, text]
  },

  addNodeView() {
    return VueNodeViewRenderer(ArticleButtonNodeView)
  },
})

const ProtocolLink = Mark.create({
  name: 'link',
  priority: 1000,
  keepOnSplit: false,
  inclusive: false,

  addAttributes() {
    return {
      type: { default: 'href' },
      href: { default: null },
      id: { default: null },
      title: { default: null },
      target: { default: '_blank' },
    }
  },

  parseHTML() {
    return [{ tag: 'a[href]' }, { tag: 'a[data-link-type="custom"]' }]
  },

  renderHTML({ HTMLAttributes }) {
    const type = HTMLAttributes.type === 'custom' ? 'custom' : 'href'
    const attributes: Record<string, string> = {
      'data-link-type': type,
      target: HTMLAttributes.target === '_self' ? '_self' : '_blank',
    }

    if (type === 'custom') {
      if (HTMLAttributes.id) attributes['data-link-id'] = HTMLAttributes.id
      if (HTMLAttributes.title) attributes.title = HTMLAttributes.title
    } else if (HTMLAttributes.href) {
      attributes.href = HTMLAttributes.href
      if (attributes.target === '_blank') attributes.rel = 'noopener noreferrer'
    }

    return ['a', attributes, 0]
  },
})

const ProtocolTable = Table.extend({ content: 'tableRow+' }).configure({
  resizable: true,
  allowTableNodeSelection: true,
})
const ProtocolTableRow = TableRow.extend({ content: 'tableCell+' })
const ProtocolTableCell = TableCell.extend({ content: 'block+' })

export function createProtocolExtensions(
  resourceQuestionHandlers: ResourceQuestionHandlers = {},
  appGameOptions: AppGameCardOptions = {},
  lifeGuideOptions: LifeGuideOptions = {},
  storyOptions: StoryBlockOptions = {},
) {
  return [
    StarterKit.configure({
      document: false,
      codeBlock: false,
      hardBreak: false,
      link: false,
      underline: false,
    }),
    ProtocolDocument,
    ProtocolCodeBlock,
    ProtocolImage,
    ProtocolArticleButton,
    ProtocolAppGameCard.configure(appGameOptions),
    ProtocolLifeGuide.configure(lifeGuideOptions),
    ProtocolStoryBlock.configure(storyOptions),
    ProtocolResourceQuestion.configure(resourceQuestionHandlers),
    ParagraphAnchors,
    ProtocolLink,
    Underline,
    TextColor,
    TextHighlight,
    ParagraphFontSize,
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    ProtocolTable,
    ProtocolTableRow,
    ProtocolTableCell,
  ]
}
