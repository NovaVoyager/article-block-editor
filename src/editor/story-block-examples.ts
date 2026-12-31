import { createStoryQuestionId, type StoryBlockAttrs, type StoryBlockKind } from './story-block'

const examples: { [K in StoryBlockKind]: () => StoryBlockAttrs<K> } = {
  story_highlights: () => ({
    kind: 'story_highlights',
    items: [
      { icon: 'flame', label: 'Trending', tone: 'coral', title: 'The donation box', description: 'Lily spots her mother’s dress among the giveaways.' },
      { icon: 'shuffle', label: 'Plot Twist', tone: 'violet', title: 'Inside the seam', description: 'A row of fresh stitches reveals what June did.' },
      { icon: 'circle-help', label: 'Suspense', tone: 'blue', title: 'One empty seat', description: 'June waits by the exit. Will Lily wave her over?' },
    ],
  }),
  story_analysis: () => ({
    kind: 'story_analysis',
    title: 'Why does June wait by the door?',
    paragraphs: [
      'June has spent years making tiny alterations to a dress she knows Lily will never give up. She could point to the stitches and demand an apology. Instead, she stops at the door.',
      'That pause gives Lily a choice. A wave from the stage would save June a seat without asking Lily to put her mother’s memory aside.',
    ],
  }),
  story_perspectives: () => ({
    kind: 'story_perspectives',
    title: 'What did the blue dress mean to them?',
    items: [
      { label: 'For Lily', tone: 'sky', description: 'The dress is a link to Mom. Giving it away feels like losing her twice.' },
      { label: 'For June', tone: 'amber', description: 'Each new stitch lets Lily carry a piece of her mother into another year.' },
    ],
  }),
  story_timeline: () => ({
    kind: 'story_timeline',
    title: 'How a torn sleeve changed Lily’s mind',
    items: [
      { title: 'The box', description: 'Lily sees the blue dress under a pile of clothes meant for donation.' },
      { title: 'The stitches', description: 'Hidden rows of thread show how June made room for Lily to grow.' },
      { title: 'The empty seat', description: 'June waits by the exit. Only Lily can invite her to sit with Dad.' },
    ],
  }),
  story_choice: () => ({
    kind: 'story_choice',
    id: createStoryQuestionId(),
    title: 'A seat for June?',
    question: 'If you were Lily, would you invite June to sit with Dad?',
    options: [
      { id: 'invite', label: 'Yes, I’d wave her over.' },
      { id: 'talk-first', label: 'Only after we talk about the dress.' },
      { id: 'wait', label: 'No, I’d ask her to wait outside.' },
    ],
  }),
}

export function createStoryBlockExample<K extends StoryBlockKind>(kind: K): StoryBlockAttrs<K> {
  return examples[kind]()
}
