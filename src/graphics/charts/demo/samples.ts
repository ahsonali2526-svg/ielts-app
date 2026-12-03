/**
 * Sample specs for the charts gallery. All places and figures are invented for the demo (they are checked against
 * the real content schema in samples.test.ts, so they double as examples for content writers).
 */
import type { ChartSpec, MapSpec } from '@/content/schema';

export const lineSingle: ChartSpec = {
  kind: 'line',
  title: 'Visitors to Harbour Museum, 2014 to 2024',
  xLabel: 'Year',
  yLabel: 'Visitors',
  unit: 'thousands',
  categories: ['2014', '2015', '2016', '2017', '2018', '2019', '2020', '2021', '2022', '2023', '2024'],
  series: [{ name: 'Visitors', values: [182, 196, 214, 239, 251, 268, 97, 143, 221, 259, 284] }],
};

export const lineFive: ChartSpec = {
  kind: 'line',
  title: 'Electricity generation by source in Norland, 1990 to 2020',
  xLabel: 'Year',
  yLabel: 'Share of electricity',
  unit: '%',
  categories: ['1990', '1995', '2000', '2005', '2010', '2015', '2020'],
  series: [
    { name: 'Coal', values: [52, 48, 41, 35, 28, 19, 9] },
    { name: 'Natural gas', values: [14, 19, 26, 31, 33, 30, 27] },
    { name: 'Nuclear', values: [21, 22, 22, 20, 19, 18, 17] },
    { name: 'Hydro', values: [11, 9, 8, 8, 8, 8, 8] },
    { name: 'Wind and solar', values: [2, 2, 3, 6, 12, 25, 39] },
  ],
};

export const barGrouped: ChartSpec = {
  kind: 'bar',
  title: 'Average weekly hours of leisure by activity and age group',
  xLabel: 'Activity',
  yLabel: 'Hours per week',
  unit: 'hours',
  categories: ['Watching TV', 'Socialising', 'Sport and exercise', 'Reading', 'Video games'],
  series: [
    { name: '16 to 24', values: [11, 9, 5, 2, 8] },
    { name: '25 to 44', values: [13, 6, 4, 3, 4] },
    { name: '45 to 64', values: [17, 5, 3, 5, 1] },
    { name: '65 and over', values: [24, 6, 2, 8, 0.5] },
  ],
};

export const barSingle: ChartSpec = {
  kind: 'bar',
  title: 'Students enrolled on evening courses at Calder College, 2024',
  yLabel: 'Students',
  categories: ['Languages', 'Computing', 'Art and design', 'Cookery', 'Music', 'Business'],
  series: [{ name: 'Students', values: [1412, 1188, 951, 696, 543, 1260] }],
};

/** Values either side of zero: bars grow down from one baseline and the labels stay clear of the names. */
export const barChange: ChartSpec = {
  kind: 'bar',
  title: 'Net migration into four regions of Norland, 2010 and 2020',
  xLabel: 'Region',
  yLabel: 'Net migration',
  unit: 'thousand people',
  categories: ['North', 'East', 'South', 'West'],
  series: [
    { name: '2010', values: [-12, 8, 21, -6] },
    { name: '2020', values: [-4, 15, 18, 3] },
  ],
};

export const barStacked: ChartSpec = {
  kind: 'bar',
  title: 'How household waste was treated in four towns, 2022',
  xLabel: 'Town',
  yLabel: 'Waste per person',
  unit: 'kg',
  stacked: true,
  categories: ['Ashby', 'Brenton', 'Calder', 'Dunmore'],
  series: [
    { name: 'Recycled', values: [182, 141, 96, 210] },
    { name: 'Composted', values: [64, 38, 22, 85] },
    { name: 'Incinerated', values: [71, 120, 88, 40] },
    { name: 'Landfill', values: [93, 131, 204, 55] },
  ],
};

export const barHorizontal: ChartSpec = {
  kind: 'bar',
  title: 'How people travelled to work in Riverton, 2005 and 2025',
  xLabel: 'Mode of travel',
  yLabel: 'Share of workers',
  unit: '%',
  horizontal: true,
  categories: ['Car (driver or passenger)', 'Bus or coach', 'Train or tram', 'Bicycle', 'On foot', 'Worked from home'],
  series: [
    { name: '2005', values: [58, 14, 9, 4, 11, 4] },
    { name: '2025', values: [41, 11, 12, 9, 10, 17] },
  ],
};

export const pieOne: ChartSpec = {
  kind: 'pie',
  title: "Where a typical household's monthly budget went, 2023",
  unit: '%',
  pies: [
    {
      title: 'Monthly spending',
      slices: [
        { label: 'Housing', value: 31 },
        { label: 'Food and drink', value: 18 },
        { label: 'Transport', value: 14 },
        { label: 'Leisure', value: 11 },
        { label: 'Utilities', value: 9 },
        { label: 'Clothing', value: 5 },
        { label: 'Other', value: 12 },
      ],
    },
  ],
};

export const pieTwo: ChartSpec = {
  kind: 'pie',
  title: 'Main fuel used to heat homes in Norland, 2000 and 2020',
  unit: '%',
  pies: [
    {
      title: '2000',
      slices: [
        { label: 'Natural gas', value: 54 },
        { label: 'Oil', value: 22 },
        { label: 'Electricity', value: 12 },
        { label: 'Coal', value: 9 },
        { label: 'Wood', value: 3 },
      ],
    },
    {
      title: '2020',
      slices: [
        { label: 'Natural gas', value: 47 },
        { label: 'Oil', value: 8 },
        { label: 'Electricity', value: 33 },
        { label: 'Coal', value: 1 },
        { label: 'Wood', value: 11 },
      ],
    },
  ],
};

export const pieThree: ChartSpec = {
  kind: 'pie',
  title: 'Main reason for going online, by age group',
  unit: '%',
  pies: [
    { title: '16 to 24', slices: [{ label: 'Social media', value: 38 }, { label: 'Streaming', value: 31 }, { label: 'Shopping', value: 12 }, { label: 'News', value: 6 }, { label: 'Email', value: 13 }] },
    { title: '25 to 54', slices: [{ label: 'Social media', value: 22 }, { label: 'Streaming', value: 24 }, { label: 'Shopping', value: 21 }, { label: 'News', value: 15 }, { label: 'Email', value: 18 }] },
    { title: '55 and over', slices: [{ label: 'Social media', value: 11 }, { label: 'Streaming', value: 14 }, { label: 'Shopping', value: 19 }, { label: 'News', value: 27 }, { label: 'Email', value: 29 }] },
  ],
};

export const table: ChartSpec = {
  kind: 'table',
  title: 'Metro systems in five cities',
  columns: ['City', 'Opened', 'Route length (km)', 'Stations', 'Passengers per year (millions)', 'Change since 2015'],
  rows: [
    ['Aldport', 1904, 402, 268, 1215, '+4%'],
    ['Brenmouth', 1927, 219, 147, 1480, '+11%'],
    ['Castel', 1968, 126.5, 61, 745, '+23%'],
    ['Dorvale', 1987, 28.5, 22, 96, '-2%'],
    ['Eastwick', 2011, 11, 8, 41, '+64%'],
  ],
};

export const processLinear: ChartSpec = {
  kind: 'process',
  title: 'How glass bottles are recycled',
  layout: 'linear',
  steps: [
    { label: 'Collection', detail: 'Used bottles are left at collection points.', icon: 'bin' },
    { label: 'Transport', detail: 'Lorries take the glass to a recycling plant.', icon: 'truck' },
    { label: 'Sorting', detail: 'The glass is sorted by colour: clear, green and brown.', icon: 'sort' },
    { label: 'Crushing', detail: 'It is washed and crushed into small pieces.', icon: 'grind' },
    { label: 'Melting', detail: 'A furnace melts the pieces at about 1,500°C.', icon: 'fire' },
    { label: 'Moulding', detail: 'Molten glass is blown into bottle moulds.', icon: 'bottle' },
    { label: 'Delivery', detail: 'New bottles are filled and sent to shops.', icon: 'shop' },
  ],
};

export const processCycle: ChartSpec = {
  kind: 'process',
  title: 'The water cycle',
  layout: 'cycle',
  steps: [
    { label: 'Evaporation', detail: 'The sun heats seas and lakes, and water rises as vapour.', icon: 'sun' },
    { label: 'Condensation', detail: 'The vapour cools high in the air and forms clouds.', icon: 'cloud' },
    { label: 'Precipitation', detail: 'Water falls as rain, or as snow on high ground.', icon: 'rain' },
    { label: 'Run-off', detail: 'Rainwater flows over land into streams and rivers.', icon: 'water' },
    { label: 'Infiltration', detail: 'Some water soaks down through soil and rock.', icon: 'filter' },
    { label: 'Return to the sea', detail: 'Rivers and groundwater carry it back to the sea.', icon: 'fish' },
  ],
};

const townThen: MapSpec = {
  height: 70,
  compass: true,
  features: [
    { kind: 'river', points: [[0, 13], [28, 16], [62, 9], [100, 13]], width: 5, label: 'River Stoke' },
    { kind: 'area', fill: 'forest', x: 5, y: 46, w: 21, h: 19, label: 'Woodland' },
    { kind: 'area', fill: 'garden', x: 32, y: 46, w: 15, h: 11, label: 'Village green' },
    { kind: 'area', fill: 'farmland', x: 58, y: 46, w: 37, h: 19, label: 'Farmland' },
    { kind: 'area', fill: 'residential', x: 80, y: 24, w: 15, h: 11, label: 'Housing' },
    { kind: 'road', points: [[0, 40], [100, 40]], label: 'High Street' },
    { kind: 'road', points: [[30, 0], [30, 40]], label: 'Bridge Road' },
    { kind: 'road', points: [[52, 40], [52, 70]], label: 'Mill Lane' },
    { kind: 'building', x: 8, y: 27, w: 13, h: 8, label: 'Post office' },
    { kind: 'building', x: 36, y: 28, w: 13, h: 7, label: 'Shops' },
    { kind: 'building', x: 58, y: 25, w: 16, h: 10, label: 'Primary school' },
    { kind: 'point', icon: 'bridge', x: 30, y: 15.5 },
  ],
};

const townNow: MapSpec = {
  height: 70,
  compass: true,
  features: [
    { kind: 'river', points: [[0, 13], [28, 16], [62, 9], [100, 13]], width: 5, label: 'River Stoke' },
    { kind: 'area', fill: 'forest', x: 5, y: 56, w: 21, h: 10, label: 'Woodland' },
    { kind: 'area', fill: 'park', x: 32, y: 46, w: 15, h: 19, label: 'Park' },
    { kind: 'area', fill: 'residential', x: 55.5, y: 46, w: 13.5, h: 19, label: 'Housing estate' },
    { kind: 'area', fill: 'residential', x: 80, y: 24, w: 15, h: 11, label: 'Housing' },
    { kind: 'area', fill: 'car-park', x: 76, y: 56, w: 19.5, h: 9, label: 'Car park' },
    { kind: 'road', points: [[0, 40], [100, 40]], label: 'High Street' },
    { kind: 'road', points: [[30, 0], [30, 40]], label: 'Bridge Road' },
    { kind: 'road', points: [[52, 40], [52, 70]], label: 'Mill Lane' },
    { kind: 'road', points: [[72, 40], [72, 70]], label: 'New Road' },
    { kind: 'building', x: 8, y: 27, w: 13, h: 8, label: 'Café' },
    { kind: 'building', x: 34, y: 28, w: 16, h: 7, label: 'Shops' },
    { kind: 'building', x: 58, y: 23, w: 18, h: 12, label: 'School' },
    { kind: 'building', x: 6, y: 45, w: 19, h: 8, label: 'Sports centre' },
    { kind: 'building', x: 75.5, y: 44.5, w: 20.5, h: 8.5, label: 'Supermarket' },
    { kind: 'point', icon: 'bridge', x: 30, y: 15.5 },
    { kind: 'point', icon: 'playground', x: 39.5, y: 59, label: 'Playground' },
  ],
};

export const mapsPair: ChartSpec = {
  kind: 'maps',
  title: 'The village of Stokeford in 1995 and today',
  maps: [
    { caption: 'Stokeford in 1995', spec: townThen },
    { caption: 'Stokeford today', spec: townNow },
  ],
};

/** A listening-style map with answer positions A-H. */
export const parkMap: MapSpec = {
  height: 72,
  compass: true,
  features: [
    { kind: 'area', fill: 'water', shape: 'ellipse', x: 56, y: 20, w: 26, h: 18, label: 'Boating lake' },
    { kind: 'river', points: [[0, 30], [22, 34], [40, 26], [58, 30]], width: 3, label: 'Mill Stream' },
    { kind: 'area', fill: 'garden', x: 6, y: 44, w: 16, h: 12, letter: 'C' },
    { kind: 'area', fill: 'field', x: 60, y: 50, w: 22, h: 10, letter: 'F' },
    { kind: 'area', fill: 'car-park', x: 86, y: 51, w: 10, h: 9, label: 'Car park' },
    { kind: 'railway', points: [[0, 6], [100, 6]], label: 'Railway' },
    { kind: 'road', points: [[0, 66], [100, 66]], label: 'Park Road' },
    { kind: 'path', points: [[50, 64], [50, 46], [28, 46], [28, 22]], label: 'Lime Walk' },
    { kind: 'path', points: [[50, 46], [72, 46], [88, 36]] },
    { kind: 'building', x: 8, y: 12, w: 14, h: 10, letter: 'A' },
    { kind: 'building', x: 32, y: 11, w: 13, h: 9, letter: 'B' },
    { kind: 'building', x: 84, y: 22, w: 10, h: 8, letter: 'E' },
    { kind: 'building', x: 31, y: 48.5, w: 12, h: 8, letter: 'H' },
    { kind: 'point', icon: 'bridge', x: 28, y: 31.5, letter: 'D' },
    { kind: 'point', icon: 'tower', x: 91, y: 43, letter: 'G' },
    { kind: 'point', icon: 'toilets', x: 51, y: 15, label: 'Toilets' },
    { kind: 'point', icon: 'fountain', x: 50, y: 37, label: 'Fountain' },
    { kind: 'point', icon: 'tree', x: 66, y: 12 },
    { kind: 'point', icon: 'tree', x: 73, y: 10.5 },
    { kind: 'point', icon: 'gate', x: 50, y: 62, label: 'Main gate' },
    { kind: 'you-are-here', x: 58, y: 62 },
  ],
};

export const parkAnswers: Record<string, string> = {
  A: 'Tennis courts',
  B: 'Café',
  C: 'Rose garden',
  D: 'Footbridge',
  E: 'Boat hire',
  F: 'Picnic area',
  G: 'Bird hide',
  H: 'Information centre',
};

/** Every exam sample, for schema tests and smoke rendering. */
export const ALL_SAMPLES: ChartSpec[] = [lineSingle, lineFive, barGrouped, barSingle, barChange, barStacked, barHorizontal, pieOne, pieTwo, pieThree, table, processLinear, processCycle, mapsPair];
