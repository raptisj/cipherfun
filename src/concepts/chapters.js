import { journeys } from './journeys.js';
import { shops, streets } from './streets.js';

export const chapters = [
  [
    1,
    'Birthday Quay',
    '★',
    0xffb7a3,
    0x59988a,
    'Help Alice plan Bob’s party. Tap Map to explore.',
    'Blow out candles',
    'Happy birthday, Bob! You made it happen.',
    'Fountain Walk',
    'Lantern Lane',
  ],
  [
    9,
    'Secret Harbor',
    '⚓',
    0x91e2ff,
    0x449a9a,
    'Get the secret maps safely aboard the ferry.',
    'Set sail',
    'Maps delivered!',
    'Anchor Alley',
    'Mariner Way',
  ],
  [
    17,
    'Treasure District',
    '◆',
    0xffd98b,
    0xb48758,
    'Secure the ferry’s treasures for the museum.',
    'Open museum',
    'Jewels on display!',
    'Opal Row',
    'Ruby Lane',
  ],
  [
    25,
    'Detective Quarter',
    '◎',
    0xc6b4ff,
    0x69769c,
    'Untangle the museum files and protect the archive.',
    'Close case',
    'Case closed!',
    'Ink Street',
    'Clue Lane',
  ],
  [
    33,
    'Castle Heights',
    '♛',
    0xffc7d7,
    0x8881b9,
    'Get the royal ball ready for its guests.',
    'Start the ball',
    'Let’s dance!',
    'Royal Row',
    'Crown Court',
  ],
  [
    41,
    'Digital Downtown',
    '✦',
    0x87eddb,
    0x39747e,
    'Help the merchants open a safe online market.',
    'Open market',
    'Market open!',
    'Pixel Plaza',
    'Neon Row',
  ],
  [
    49,
    'Central Station',
    '↔',
    0xffc996,
    0x987162,
    'Restore the train line to the research island.',
    'Depart',
    'All aboard!',
    'Track Street',
    'Signal Hill',
  ],
  [
    57,
    'Innovation Island',
    '⚙',
    0x8beada,
    0x378577,
    'Secure the island labs for the next expedition.',
    'Start research',
    'Labs online!',
    'Coral Way',
    'Orchid Lane',
  ],
  [
    64,
    'Observatory Hill',
    '☾',
    0x999de9,
    0x4d527e,
    'Prepare the star charts for the city’s first rocket.',
    'Light the sky',
    'Course plotted!',
    'Lunar Walk',
    'Orbit Lane',
  ],
  [
    70,
    'Future City',
    '▲',
    0xe8a3ff,
    0x68559b,
    'Get the rocket ready for its journey to the stars.',
    'Launch rocket',
    'Liftoff!',
    'Nova Street',
    'Comet Row',
  ],
].map(([start, name, icon, sky, ground, goal, action, win, middle, north], id) => ({
  id,
  start,
  name,
  icon,
  sky,
  ground,
  goal,
  action,
  win,
  streets: streets.map((s, i) => ({ ...s, name: [name, middle, north][i] })),
}));

export function chapterFor(num) {
  return chapters.findLast((c) => c.start <= num);
}
export function numbers(chapter) {
  const end = chapters[chapter.id + 1]?.start ?? 76;
  return Array.from({ length: end - chapter.start }, (_, i) => chapter.start + i);
}
export const newStops = chapters.slice(1).flatMap((c) =>
  numbers(c).map((num, i) => {
    const { name, goal } = journeys[num];
    const pos = shops[c.id % 2 ? [2, 1, 0, 4, 3, 7, 6, 5][i] : i];
    return {
      ...pos,
      num,
      name,
      task: goal,
      icon: c.icon,
      color: [0x348b98, 0xb55a70, 0x6566b6, 0xc96a40, 0x428c61, 0x4674bb, 0xac5693, 0x398783][(i + c.id) % 8],
    };
  }),
);
