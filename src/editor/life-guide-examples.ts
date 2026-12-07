import entryShelf from './entry-shelf-diagram.png?inline'
import type { LifeGuideAttrs, LifeGuideKind } from './life-guide'
import { createTestExample } from './life-guide-test-example'

const examples: { [K in LifeGuideKind]: () => LifeGuideAttrs<K> } = {
  try_it_yourself: () => ({
    kind: 'try_it_yourself',
    title: 'Where do your keys land?',
    intro: 'Picture the last time you came home with your hands full.',
    sources: [],
    data: {
      question: 'Where did you put your keys after opening the door?',
      options: [
        {
          label: 'On the entry shelf',
          condition: 'You can reach the shelf from inside and the door opens fully beside it.',
          nextStep: 'Place a small dish where you usually set your keys. Try picking them up on your next trip out.',
          stop: 'Move the dish if it catches the door or sits close enough to the edge to tip.',
        },
        {
          label: 'Back in my bag',
          condition: 'You usually take the same bag and can reach a pocket without emptying it.',
          nextStep: 'Give the keys one pocket of their own. Try finding them by touch before you leave.',
          stop: 'Pick another pocket if the keys snag the lining or prevent the zipper from closing.',
        },
        {
          label: 'Somewhere different each time',
          condition: 'You enter through more than one door or change bags between trips.',
          nextStep: 'Note the landing spot on your next two arrivals. Look for one place you pass on both routes.',
          stop: 'If the routes never meet, try one pocket on the item that travels with you.',
        },
      ],
      uncertain: 'On your next arrival, pause just after you let go of the keys. Come back and choose the spot you saw.',
    },
  }),
  visual_guide: () => ({
    kind: 'visual_guide',
    title: 'Find three places on an entry shelf',
    intro: 'Select a numbered point to see which items belong there.',
    sources: [{
      publisher: 'Article Studio', title: 'Entry shelf illustration', reference: 'Illustration in this card',
      supports: 'The three numbered positions identify the tray, letter holder and pouch in the drawing.',
    }],
    data: {
      image: {
        src: entryShelf, type: 'diagram', credit: 'Original illustration for this example',
        alt: 'An entry shelf with a shallow key tray on the left, standing envelopes in the middle and a green zip pouch on the right.',
      },
      points: [
        { x: 21, y: 48, label: 'Key tray', detail: 'Give loose keys a visible landing spot before putting down the rest of your things.', limit: 'Leave enough room to lift the key ring with one hand.' },
        { x: 51, y: 49, label: 'Letter holder', detail: 'Stand incoming envelopes upright in the middle slot until you open them.', limit: 'Move wider envelopes elsewhere if they curl against the sides.' },
        { x: 79, y: 47, label: 'Zip pouch', detail: 'Keep small pieces that leave together in the pouch, then take the whole pouch with you.', limit: 'Close the zipper without pressing down on its contents.' },
      ],
    },
  }),
  method_comparison: () => ({
    kind: 'method_comparison',
    title: 'An open tray or a zip pouch?',
    intro: 'Compare two ways to keep track of keys and other small items.',
    sources: [],
    data: {
      dimensions: ['At the door', 'Away from home', 'Space needed'],
      methods: [
        { name: 'Open tray', values: ['Drop your keys in and see them at a glance.', 'The tray stays on the shelf when you leave.', 'Allow a flat patch of shelf large enough for its base.'] },
        { name: 'Zip pouch', values: ['Open the zipper before putting anything inside.', 'Lift the whole pouch into another bag.', 'Leave room in your bag for the filled pouch.'] },
      ],
      recommendation: 'Try the tray if your keys stay beside one door. Try the pouch if several small items move between bags together.',
    },
  }),
  our_tests: createTestExample,
  interactive_checklist: () => ({
    kind: 'interactive_checklist',
    title: 'Check your key drop before using it',
    intro: 'Walk through one arrival and one departure, checking each part that works for you.',
    sources: [],
    data: {
      groups: [
        { title: 'Coming home', items: [
          { label: 'Open the door fully', criterion: 'The door passes the shelf and tray with room to spare.', exception: 'Check the bag handles too if a bag hangs nearby.' },
          { label: 'Set down the keys', criterion: 'Your keys rest completely inside the dish.', exception: 'A large key ring may need a wider dish.' },
        ] },
        { title: 'Heading out', items: [
          { label: 'Pick up the key ring', criterion: 'You can lift it without shifting the mail or pouch.', exception: 'Try the hand you usually have free when leaving.' },
          { label: 'Return the other items', criterion: 'There is still a clear spot for the keys when you get back.', exception: 'Move oversized deliveries to a separate place.' },
        ] },
      ],
      stop: 'If the arrangement blocks the doorway, clear the opening before continuing.',
    },
  }),
  practical_tips: () => ({
    kind: 'practical_tips',
    title: 'Keep the entry shelf easy to reset',
    intro: 'Choose one small change to try on your next trip through the door.',
    sources: [],
    data: {
      tips: [
        {
          action: 'Leave a hand-width of shelf clear beside the tray.',
          when: 'You often arrive carrying something as well as your keys.',
          limit: 'Use only the part of the shelf that stays clear when the door opens.',
          steps: 'Set your everyday bag down as usual. Move the tray until your free hand can reach it, then clear the space between the two.',
          alternative: 'On a narrow shelf, leave the tray on its own and put the bag on a separate surface.',
        },
        {
          action: 'Pair incoming mail with one regular task.',
          when: 'Unopened envelopes collect on the shelf between arrivals.',
          limit: 'Keep time-sensitive mail in view until you have dealt with it.',
          steps: 'After you hang up your bag, take the envelopes to the place where you open them. Return the empty holder to the shelf.',
          alternative: 'If you open mail elsewhere, carry it there in a folder on your next trip.',
        },
      ],
    },
  }),
}

/** Each insertion receives its own editable copy, including nested options, points and groups. */
export function createLifeGuideExample<K extends LifeGuideKind>(kind: K): LifeGuideAttrs<K> {
  return examples[kind]()
}
