// Bank origin = center of the lobby. All public entrances face south.
export const banks = [
  [108, 44, 'Aurora Bank', 'Ocean Avenue'],
  [-192, -148, 'Union Trust', 'Civic Center'],
  [-576, -404, 'Crown Bank', 'West End'],
  [-832, 108, 'Meridian', 'Airport East'],
  [-448, 748, 'Atlas Bank', 'South Park'],
  [64, 492, 'Sol Credit', 'Palm Point'],
  [832, -148, 'Tide Bank', 'East Keys'],
].map(([x, z, name, district], id) => ({ id, x, z, name, district }))
const stores = [
  ['cafe', 'Daybreak'],
  ['garage', 'Redline'],
  ['fashion', 'Studio 9'],
  ['market', 'Fresh Stop'],
  ['arcade', 'Orbit Arcade'],
  ['jewels', 'Opaline'],
]
export const shops = banks.flatMap((b) =>
  stores.map(([type, name], i) => {
    const [x, z] =
      b.id === 0
        ? [i < 3 ? 84 : 20, [44, -20, 108][i % 3]]
        : [b.x + [-24, 24, -43, 43, -22, 22][i], b.z + (i < 4 ? 3 : -33)]
    return { id: b.id * 6 + i, branch: b.id, x, z, name, type }
  }),
)
export const bankFor = (job) => banks[job.branch] ?? banks[0]
export function getaway(b, north) {
  if (!b.id) return { x: 128, z: north ? -384 : 384 }
  return { x: b.x + 64, z: b.z + 20 + (north ? -384 : 256) }
}

// One block per shopping street. Landmarks occupy the north end, leaving a
// continuous pedestrian path behind the shopfronts and beside the boulevard.
export const shoppingStreets = [
  [-192, 64, 'Opera Lane', 'theatre'],
  [-64, 192, 'Harbor Square', 'library'],
  [-576, -192, 'Broadway', 'garage'],
  [-960, -448, 'Westgate', 'hospital'],
  [-1600, -1088, 'Iron Basin', 'factory'],
  [-448, 1344, 'Southgate', 'hospital'],
  [960, -832, 'North Quay', 'hotel'],
  [960, 960, 'Sapphire Key', 'theatre'],
  [320, -960, 'Orchid Heights', 'hotel'],
  [-192, -1344, 'North Beach', 'library'],
  [-1600, 320, 'Shipyard', 'factory'],
  [-1344, 1216, 'Canyon Point', 'garage'],
  [192, 960, 'Horizon Park', 'theatre'],
  [-704, 576, 'Garden Walk', 'library'],
  [-1088, -960, 'Junction', 'garage'],
].map(([x, z, name, landmark]) => ({ x, z, name, landmark }))

const newBrands = [
  ['dealer', 'Corsa Motors'],
  ['arms', 'Iron Point'],
  ['diner', 'Sunny Side'],
  ['pharmacy', 'Everwell'],
]
function addShop([type, name], district, x, z) {
  shops.push({ id: shops.length, branch: null, type, name, district, x, z })
}
newBrands.forEach((brand, i) => addShop(brand, 'Canal Row', i % 2 ? -20 : -44, i < 2 ? 108 : 44))
shoppingStreets.forEach(({ x, z, name }, index) => {
  const brands = [...newBrands, stores[index % 5], stores[(index + 2) % 5]]
  for (let i = 0; i < 6; i++) addShop(brands[(i + index) % 6], name, x - 45 + 18 * i, z + 46)
})
