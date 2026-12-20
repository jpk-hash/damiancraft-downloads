// WORLDGLITCH 2.0 — Stage 4c match data shared by the client and the server (pure data, no three.js).
// Race tracks are closed Catmull-Rom loops through these control points. Every control point is a checkpoint gate;
// the first one is the start/finish line. The loops were found by scanning the real terrain: no water, no slopes a
// car cannot climb, and at least 4 m of clearance from fixed obstacles (harvestable trees and rocks on the line are
// cleared for the race).
export const TRACKS = {
  glowcap: { name: 'Glowcap Loop', laps: 3, col: '#7dff9b', desc: 'Forest and swamp, 715 m a lap, rolling hills.', pts: [[-25, 140], [-21, 203], [-98, 226], [-172, 225], [-209, 181], [-287, 140], [-260, 71], [-167, 66], [-102, 64], [-58, 97]] },
  amber: { name: 'Amber Sprint', laps: 5, col: '#ffd23f', desc: 'Fast forest and plains loop, 440 m a lap.', pts: [[-62, -10], [-77, 22], [-107, 55], [-162, 54], [-178, 14], [-215, -10], [-187, -39], [-153, -52], [-116, -55], [-61, -51]] },
  dunes: { name: 'Glass Dunes Dash', laps: 5, col: '#ff8a3a', desc: 'Tight loop over the dunes edge, 400 m a lap.', pts: [[190, 140], [182, 169], [136, 179], [85, 195], [59, 164], [42, 140], [52, 113], [87, 88], [141, 92], [165, 118]] },
};
export const TRACK_IDS = Object.keys(TRACKS);
export const raceCheckpoints = (id) => TRACKS[id].pts.length * TRACKS[id].laps; // checkpoints to pass, the last is the finish line

// race glitches: short, race-safe reality glitches (the world's glitch clock is paused while a race runs)
export const RACE_GLITCHES = {
  turbo: { name: 'Turbo Surge', col: '#ffd23f', desc: 'Every engine runs 45% faster.' },
  mirror: { name: 'Mirror Steering', col: '#ff4fd8', desc: 'Left is right. Right is left.' },
  lowgrav: { name: 'Low Gravity', col: '#9dfcff', desc: 'Every bump is a ramp.' },
  fog: { name: 'Static Fog', col: '#c9b6ff', desc: 'Reality fogs over. Follow the gate lights.' },
  meteors: { name: 'Meteor Lane', col: '#ff6a2a', desc: 'Meteors are falling on the track ahead.' },
};
export const RACE_GLITCH_IDS = Object.keys(RACE_GLITCHES);
export const RACE_GLITCH_DUR = 12;

export const MATCH_KINDS = ['titan', 'royale', 'race'];
export const TITAN_MP = ['cinderwyrm', 'frostmatriarch', 'boghydra', 'prismsentinel', 'nullarchitect']; // single-player adds the Rift Colossus as a finale
export const COUNTDOWN = 10; // seconds between a multiplayer match being called and it starting

// Battle Royale storm: [seconds before shrinking, seconds the shrink takes, radius after, damage per second outside]
export const ZONE_R0 = 240;
export const ZONE_PHASES = [[50, 40, 170, 1.5], [40, 35, 110, 3], [35, 30, 65, 5], [30, 25, 30, 8], [25, 25, 8, 12], [30, 20, 0, 18]];
export const ROYALE_GLITCH = [70, 55, 45, 35, 28, 25, 25]; // seconds between reality glitches, by storm phase
export const CRATES = 60;
