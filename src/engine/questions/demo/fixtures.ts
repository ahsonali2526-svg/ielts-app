/**
 * Inline content for the one question type the bank does not use yet (diagram labelling), written to the content
 * schema so it behaves exactly like a real file. Original text.
 */
import type { ReadingSet } from '@/content';

export const DIAGRAM_SET: ReadingSet = {
  kind: 'reading',
  id: 'demo-solar-still',
  module: 'academic',
  test: 99,
  part: 1,
  title: 'Water from Dry Ground',
  blurb: 'How a simple solar still draws drinking water out of damp soil.',
  topic: 'science',
  difficulty: 1,
  texts: [
    {
      title: 'Water from Dry Ground',
      paragraphs: [
        {
          label: 'A',
          text: 'A solar still is one of the oldest survival devices, and one of the simplest. It needs no fuel and no moving parts: only sunshine, a sheet of plastic and a hole in the ground. Walkers, sailors and desert researchers have all relied on it when no other water was available.',
        },
        {
          label: 'B',
          text: 'The builder first digs a pit about a metre wide. Green plants or damp soil are packed around the bottom of the pit, because these supply the moisture that the still will collect. A wide-mouthed container is then placed in the centre, where it will catch the drops of fresh water.',
        },
        {
          label: 'C',
          text: 'Next, a sheet of clear plastic is stretched across the top of the pit and its edges are held down with earth so that no warm air can escape. A single pebble is set in the middle of the sheet. Its weight pulls the plastic into a shallow cone, with the lowest point directly above the container.',
        },
        {
          label: 'D',
          text: 'As the sun heats the air inside, water evaporates from the soil and the plants. The vapour rises until it meets the cooler underside of the plastic, where it condenses into droplets. These run down the slope of the sheet and fall into the container. A drinking tube, laid in the container before the sheet is sealed, lets the user drink without opening the still and losing the warm, damp air.',
        },
      ],
    },
  ],
  groups: [
    {
      id: 'g1',
      type: 'diagram-labelling',
      instructions: 'Label the diagram below. Choose ONE WORD ONLY from the passage for each answer.',
      wordLimit: 'ONE WORD ONLY',
      body: {
        kind: 'text',
        title: 'Cross-section of a solar still',
        text: '# Above ground\nClear plastic sheet: edges held down with [[1]]\nSmall weight: a single [[2]] makes the sheet into a cone\n# Inside the pit\nUnderside of the sheet: vapour [[3]] into droplets\nCentre of the pit: a [[4]] catches the fresh water\nBottom of the pit: damp soil or green [[5]]\nFrom the container: a [[6]] for drinking',
      },
      items: [
        { n: 1, answer: ['earth'], explanation: "Paragraph C says the sheet's 'edges are held down with earth', so no warm air can escape.", evidence: 'its edges are held down with earth' },
        { n: 2, answer: ['pebble'], explanation: "Paragraph C: 'A single pebble is set in the middle of the sheet', and its weight makes the cone.", evidence: 'A single pebble is set in the middle of the sheet' },
        { n: 3, answer: ['condenses'], explanation: "Paragraph D: the vapour meets the cool plastic 'where it condenses into droplets'.", evidence: 'where it condenses into droplets' },
        { n: 4, answer: ['container'], explanation: "Paragraph B: 'A wide-mouthed container is then placed in the centre', where it catches the drops.", evidence: 'A wide-mouthed container is then placed in the centre' },
        { n: 5, answer: ['plants'], explanation: "Paragraph B: 'Green plants or damp soil are packed around the bottom of the pit'.", evidence: 'Green plants or damp soil are packed around the bottom of the pit' },
        { n: 6, answer: ['tube'], explanation: "Paragraph D: 'A drinking tube, laid in the container' lets the user drink without opening the still.", evidence: 'A drinking tube, laid in the container before the sheet is sealed' },
      ],
    },
    {
      id: 'g2',
      type: 'short-answer',
      instructions: 'Answer the questions below. Choose NO MORE THAN TWO WORDS from the passage for each answer.',
      wordLimit: 'NO MORE THAN TWO WORDS',
      items: [
        { n: 7, prompt: 'What, apart from sunshine and plastic, does a solar still need?', answer: ['a hole', 'hole'], explanation: "Paragraph A lists 'only sunshine, a sheet of plastic and a hole in the ground'. 'A hole' fits the two-word limit.", evidence: 'only sunshine, a sheet of plastic and a hole in the ground' },
        { n: 8, prompt: 'Which part of the sheet is directly above the container?', answer: ['lowest point', 'the lowest point'], explanation: "Paragraph C ends: 'with the lowest point directly above the container'.", evidence: 'with the lowest point directly above the container' },
      ],
    },
  ],
};
