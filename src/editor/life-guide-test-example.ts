import coffeeFraming from '../assets/life-guide/coffee-framing.jpg?inline'
import type { LifeGuideAttrs } from './life-guide'

const originalPhoto = 'https://raw.githubusercontent.com/scikit-image/scikit-image/v0.23.2/skimage/data/coffee.png'
const photoCredit = 'https://scikit-image.org/docs/0.23.x/api/skimage.data.html#skimage.data.coffee'

export function createTestExample(): LifeGuideAttrs<'our_tests'> {
  return {
    kind: 'our_tests',
    title: 'Will the whole saucer fit in a square thumbnail?',
    intro: 'We tried two frames on the same coffee photo before choosing a thumbnail for a recipe card.',
    sources: [{
      publisher: 'Rachel Michetti / scikit-image',
      title: 'Coffee cup at Pikolo Espresso Bar',
      reference: photoCredit,
      supports: 'The original photograph, its dimensions and its CC0 credit. The framing comparison uses this photograph.',
    }],
    data: {
      baseline: 'Keep the full 600 × 400 pixel photograph. The entire saucer is visible.',
      variable: 'Compare the full frame with a square crop centered on the same photograph.',
      conditions: 'For the square, keep columns 100 through 499 and all 400 rows, counting from zero. Display both views at half size.',
      repetitions: 'One original photograph and one crop. Repeating these coordinates produces the same pixels.',
      result: 'The square keeps the cup and spoon but cuts off the left edge of the saucer. Use the full frame if the whole place setting matters.',
      limits: 'This observation applies to this photograph and this crop. Moving the crop or adding margins would change the framing.',
      records: [{ label: 'Inspect the original 600 × 400 PNG', url: originalPhoto }],
      photos: [{ src: coffeeFraming, alt: 'Full frame on the left and square crop on the right. The cut edge of the red saucer touches the left border of the square.' }],
      verified: true,
    },
  }
}
