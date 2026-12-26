const themes = [
  { name: 'Residence', floor: 0x504035, wall: 0x78846f, furniture: ['sofa', 'bed', 'kitchen', 'table'], stock: [[0, 'pantry'], [1, 'kitchen cupboard'], [3, 'bathroom cabinet']] },
  { name: 'Walk-up Flat', floor: 0x4d493f, wall: 0x9c8570, furniture: ['bed', 'shelves', 'sofa', 'desk'], stock: [[1, 'kitchen cupboard'], [0, 'food cupboard'], [4, 'radio cabinet']] },
  { name: 'Repair Shop', floor: 0x424846, wall: 0x687d79, furniture: ['workbench', 'locker', 'shelves', 'workbench'], stock: [[2, 'tool chest'], [4, 'electrical cabinet'], [2, 'parts drawer']] },
  { name: 'Clinic', floor: 0x505957, wall: 0x7c9891, furniture: ['exam', 'locker', 'desk', 'exam'], stock: [[3, 'medicine cabinet'], [1, 'water station'], [3, 'first-aid drawer']] },
  { name: 'Administration', floor: 0x43454b, wall: 0x82909a, furniture: ['desk', 'shelves', 'desk', 'locker'], stock: [[4, 'equipment drawer'], [2, 'maintenance locker'], [1, 'water station']] },
  { name: 'Corner Diner', floor: 0x574640, wall: 0x9d7e6a, furniture: ['booth', 'kitchen', 'table', 'booth'], stock: [[0, 'pantry'], [1, 'drink cooler'], [0, 'dry goods shelf']] },
  { name: 'Laundry', floor: 0x444b4a, wall: 0x859096, furniture: ['washer', 'washer', 'table', 'shelves'], stock: [[2, 'utility closet'], [4, 'service cabinet'], [1, 'break room cooler']] },
  { name: 'Archive', floor: 0x4e4436, wall: 0x8e8376, furniture: ['shelves', 'desk', 'shelves', 'table'], stock: [[4, 'radio cabinet'], [2, 'supply drawer'], [0, 'staff provisions']] },
];

const footprints = {
  sofa: [2.42, 1.05, 1.17], booth: [2.42, 1.05, 1.17], bed: [1.45, 2.22, .80], exam: [1.45, 2.22, .80],
  desk: [2.10, .88, .98], table: [2.10, .88, .98], workbench: [2.10, .88, .98],
  shelves: [2.0, .61, 1.92], kitchen: [2.06, .85, 1.02], washer: [2.06, .85, 1.02], locker: [1.90, .71, 2.03],
};

export function planHouse(building, y) {
  const { x, z, w, d, id } = building;
  const seed = [...id].reduce((hash, ch) => Math.imul(hash ^ ch.charCodeAt(0), 16777619), 2166136261);
  const pick = (shift, size) => (seed >>> shift) % size;
  const theme = themes[pick(0, themes.length)];
  const front = pick(5, 2) ? 1 : -1;
  const doorX = (pick(8, 3) - 1) * Math.min(4, Math.floor(w / 4));
  const doorWidth = 2.8;
  const height = 3.82;
  const mirror = pick(12, 2) ? 1 : -1;
  const stockSide = pick(14, 2) ? 1 : -1;
  const spare = pick(16, 7) === 0;
  const stockSlots = [pick(18, 3), (pick(18, 3) + 1) % 3];
  const number = 100 + (Math.floor((z + 216) / 36) + 1) * 20 + Math.floor((x + 216) / 36);
  return {
    building, y, front, doorX, doorWidth, height, number, theme,
    tint: pick(20, 9), accent: pick(22, 7), carpet: pick(26, 3), mirror,
    door: { x: x + doorX, z: z + front * d / 2, y },
    partition: pick(27, 4) !== 0 ? { x: mirror * (w / 2 - 1.59), z: front * .63, w: 3.18, d: .18 } : null,
    furniture: theme.furniture.map((kind, i) => {
      const [width, depth, height] = footprints[kind];
      return {
        kind, x: mirror * (i % 2 ? 1 : -1) * (w / 2 - 1.63 - pick(3 + i * 4, 3) * .30),
        z: front * (i > 1 ? 1 : -1) * (d / 2 - 2.15 - pick(2 + i * 5, 3) * .38),
        back: (i > 1 ? 1 : -1) * front, w: width, d: depth, h: height,
      };
    }),
    stock: stockSlots.slice(0, spare ? 1 : 2).map((i, j) => ({
      id: `house:${id}:${j}`, house: id,
      x: x + stockSide * (j ? -1 : 1) * (w / 2 - 1.15),
      z: z - front * (j ? .7 : 1.5), index: theme.stock[i][0], source: theme.stock[i][1],
    })),
  };
}

export function exteriorWalls(building, front, doorX, doorway, h) {
  const { x, z, w, d } = building;
  const left = w / 2 + doorX - doorway / 2;
  const right = w / 2 - doorX - doorway / 2;
  const thickness = .35;
  return [
    { x: x - w / 2, z, w: thickness, d, h },
    { x: x + w / 2, z, w: thickness, d, h },
    { x, z: z - front * d / 2, w, d: thickness, h },
    { x: x - w / 2 + left / 2, z: z + front * d / 2, w: left, d: thickness, h },
    { x: x + w / 2 - right / 2, z: z + front * d / 2, w: right, d: thickness, h },
  ];
}
