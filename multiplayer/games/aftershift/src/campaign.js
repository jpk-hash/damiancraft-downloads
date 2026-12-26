import { GATE, HOUSES, RELAYS, distance, terrainHeight } from './world.js';

function site(id, name, label, x, z, model, text, extra = {}) {
  return { id, name, label, x, z, y: terrainHeight({ x, z }), model, text, ...extra };
}

function roomSite(id, name, label, plot, model, text, extra) {
  const { building, door } = HOUSES.find(house => house.building.id === plot);
  return site(id, name, label, building.x, building.z, model, text, { door, ...extra });
}

export const EXPEDITIONS = [
  {
    id: 'ash', title: 'Power out in Ash Row', sites: [
      roomSite('breaker', 'Ash Row laundry', 'Recover the ceramic breaker', '-6:-5', 'cabinet',
        'The landlord wanted payment in exact change. I think a working electrical grid is an acceptable substitute. Take that breaker to the substation.'),
      site('substation', 'Ash Row substation', 'Install the breaker', -180, -124, 'generator',
        'The substation is up. If you can see any lights on Ash Row, those are ours. If the lights move, they are not.'),
    ],
  },
  {
    id: 'flood', title: 'Drain the emergency circuit', sites: [
      site('intake', 'South Estates intake', 'Open the intake bypass', -180, 157, 'valve',
        'Intake open. The outlet is east along the flood channel. Set it to bypass so the surge takes the old canal. Whoever wrote “just a little water” on these plans owes us a new city.'),
      site('outlet', 'Floodway outlet', 'Equalize the outlet valve', 144, 166, 'valve',
        'The water is off the emergency cable. We can use it to carry a signal now. The streets will still flood when the city shifts.', {
      challenge: {
        title: 'Balance the Floodway valve', clue: 'The intake is open. The old canal can take the surge without pushing it into the cable trench.',
        options: [['seal', 'Seal the outlet'], ['bypass', 'Divert to the old canal'], ['cable', 'Drain into the cable trench']],
        answer: 'bypass', failure: 'The pressure gauge spikes. Find a route away from the cable trench.',
      },
    }),
    ],
  },
  {
    id: 'freight', title: 'The missing transmitter', sites: [
      roomSite('manifest', 'Hillcrest dispatch office', 'Search the freight manifest', '5:-5', 'cabinet',
        'Found the transmitter on the ledger. Its seal is 437. One missing crate, one forged signature, and a note that just says “Do not give it a name.”'),
      site('freight', 'Hillcrest freight cage', 'Recover the spare transmitter', 185, -115, 'freight',
        'Good. Take the spare. The invoice says it has a field warranty. Please do not try to collect on that.', {
      challenge: {
        title: 'Open the freight cage', clue: 'From the dispatch manifest. Pump parts 347 · Broadcast equipment 437 · Lanterns 473.',
        options: [['347', '347'], ['437', '437'], ['473', '473']],
        answer: '437', failure: 'The cage stays locked. Match the seal to the broadcast equipment.',
      },
    }),
    ],
  },
];

export const FREQUENCY = [
  site('carrier', 'North ridge receiver', 'Lock the carrier frequency', -36, -188, 'antenna',
    'Carrier locked on channel two. The second receiver is down in East Freight. Listen closely. We only need two tones. The third one is listening back.'),
  site('echo', 'East Freight receiver', 'Isolate the echo frequency', 180, 125, 'antenna',
    'Clean signal. Now take it to the perimeter mast and keep the transmitter on the air. Once it starts broadcasting, something will come to shut it off.', {
      challenge: {
        title: 'Tune the East Freight receiver', clue: 'North ridge locked onto channel two. Match its carrier and avoid the echo.',
        options: [['one', 'Channel 1 · static'], ['two', 'Channel 2 · two steady tones'], ['three', 'Channel 3 · three rising tones']],
        answer: 'two', failure: 'An echo comes back. Match the steady signal from North Ridge.',
      },
    }),
];

export const TRANSMITTER = site('broadcast', 'Perimeter broadcast mast', 'Start the perimeter broadcast',
  108, -130, 'antenna', 'You have a live mic. Get behind cover before the first wave reaches the mast.');
export const SIGNAL_TIME = 55;

export const SIDE_CACHES = [
  site('maintenance', 'West service cache', 'Open maintenance cache', -180, -151, 'cache',
    'Emergency requisition note. If this locker is empty, please file a report with the nearest functioning municipality.', { reward: { scrap: 8, cells: 2 } }),
  site('triage', 'South ambulance cache', 'Search the triage case', -144, 124, 'cache',
    'Triage rule one. Put your own bandage on first. If there is a second rule, someone stole the page.', { reward: { med: 3, water: 2 } }),
  site('rations', 'Hillcrest crew locker', 'Open crew provisions', 144, -180, 'cache',
    'The kitchen called these mystery rations even before the city went dark.', { reward: { food: 4, water: 2 } }),
];

export const EXPEDITION_SITES = EXPEDITIONS.flatMap(mission => mission.sites);
export const CAMPAIGN_SITES = [...EXPEDITION_SITES, ...FREQUENCY, TRANSMITTER, ...SIDE_CACHES];
export const CAMPAIGN_SITE = new Map(CAMPAIGN_SITES.map(point => [point.id, point]));
export const BROADCAST_APPROACHES = [
  { x: 108, z: -152 }, { x: 108, z: -108 }, { x: 92, z: -144 }, { x: 124, z: -144 },
];

export function activeMissions(world) {
  if (!world.campaign || world.evacuated || world.relays.length < RELAYS.length) return [];
  const done = world.missions.done;
  const work = EXPEDITIONS.flatMap(expedition => expedition.sites.find(point => !done.includes(point.id)) ?? []);
  if (work.length) return work;
  const tune = FREQUENCY.find(point => !done.includes(point.id));
  if (tune) return [tune];
  return world.missions.signal >= SIGNAL_TIME ? [] : [TRANSMITTER];
}

export function fieldCaches(world) {
  if (!world.campaign || !world.relays.length) return [];
  return SIDE_CACHES.filter(cache => !world.missions.done.includes(cache.id));
}

export function missionTarget(site, player) {
  if (!site.door || distance(player, site) < 5) return site;
  return { ...site, x: site.door.x, z: site.door.z };
}

export function campaignBrief(world, player) {
  if (!world.campaign || world.relays.length < RELAYS.length || world.evacuated) return null;
  const { done, transmitting, signal } = world.missions;
  const active = activeMissions(world);
  const route = active.map(site => missionTarget(site, player)).sort((a, b) => distance(player, a) - distance(player, b))[0];
  if (EXPEDITION_SITES.some(point => !done.includes(point.id))) {
    return {
      title: 'Restore the emergency grid',
      text: `${EXPEDITIONS.filter(mission => mission.sites.every(point => done.includes(point.id))).length}/3 expeditions complete. Choose a marked site or check the journal.`,
      route,
    };
  }
  if (active[0]?.model === 'antenna' && active[0] !== TRANSMITTER) {
    return { title: 'Find the ghost frequency', text: `Tune the receivers. ${FREQUENCY.filter(point => done.includes(point.id)).length}/2 online.`, route };
  }
  if (signal >= SIGNAL_TIME) {
    return { title: 'Reach extraction', text: 'The signal is through. Get to the checkpoint.', route: { ...GATE, name: 'Extraction gate' } };
  }
  return {
    title: transmitting ? 'Hold the broadcast' : 'Prepare the last broadcast',
    text: transmitting
      ? `Stay within 18 m of the mast. ${Math.ceil(SIGNAL_TIME - signal)} s left.`
      : 'Start the mast, then stay close and survive. Barricades can buy you time.',
    route,
  };
}
