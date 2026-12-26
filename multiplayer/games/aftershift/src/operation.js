export const FIELD_RADIO = { x: 19.6, y: 0, z: 13.8 };
export const OPERATIVE_START = { x: 18.0, y: 0, z: 16.1, yaw: -.23 };

export const DISPATCH = {
  briefing: {
    label: 'Safehouse check-in', location: 'Northline Safehouse', speaker: 'Dispatcher Kade',
    text: 'This is Northline Dispatch. Bring the three district relays back on the same clock, then I can find out what is still wired to the gate. Take the roadster if you can. When the siren stops, get off the street.',
  },
  market: {
    label: 'The last broadcast', location: 'Old Market relay', speaker: 'Market operator',
    text: 'We switched the streetlights off one at a time. Something switched each one back on from the other end of the street. If you hear the PA, stay inside.',
  },
  works: {
    label: 'The second clock', location: 'Relay Works platform', speaker: 'Works technician',
    text: 'Our relay is reading tomorrow, but the flood gauge is reading last winter. The perimeter only sees a single city when all three recorders are on the same circuit.',
  },
  glass: {
    label: 'Exit window', location: 'Glass District relay', speaker: 'Dispatcher Kade',
    text: 'I left this recording before moving upstairs. The gate has power for two lights and nothing else. We will need to get a clean signal all the way out to the perimeter.',
  },
  grid: {
    label: 'The emergency grid', location: 'Northline Dispatch', speaker: 'Dispatcher Kade',
    text: 'All three relays answer, but the gate still has no carrier signal. Restore the Ash Row substation, drain the emergency cable and find the freight transmitter. The sites are on your map.',
  },
  extracted: {
    label: 'Outside the perimeter', location: 'Extraction gate', speaker: 'Dispatcher Kade',
    text: 'At least one of us made it across. Keep walking until you can no longer hear the city siren.',
  },
};

export function recoveredDispatch(state) {
  return [
    ...(state.briefed ? ['briefing'] : []),
    ...state.relays.filter(key => Object.hasOwn(DISPATCH, key)),
    ...(state.campaign && state.relays.length === 3 ? ['grid'] : []),
    ...(state.evacuated ? ['extracted'] : []),
  ];
}
