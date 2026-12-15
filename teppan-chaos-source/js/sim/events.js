// Event names emitted by the sim (consumed by render, audio, UI and the network layer).
export const EV = {
  // cooking
  place: 'place', chop: 'chop', flip: 'flip', stir: 'stir', crack: 'crack', done: 'done', perfect: 'perfect',
  burn: 'burn', plateAdd: 'plateAdd', plateReady: 'plateReady', trash: 'trash', move: 'move', needs: 'needs',
  // serving
  serve: 'serve', serveWrong: 'serveWrong', serveBurnt: 'serveBurnt', eatStart: 'eatStart', pay: 'pay',
  // customers
  arrive: 'arrive', order: 'order', walkout: 'walkout', stormOff: 'stormOff', sleep: 'sleep', wake: 'wake', leave: 'leave',
  // trolling
  throw: 'throw', hit: 'hit', miss: 'miss', catch: 'catch', catchMiss: 'catchMiss', smack: 'smack', squirt: 'squirt',
  volcano: 'volcano', spinServe: 'spinServe', spinArm: 'spinArm', react: 'react', combo: 'combo', prank: 'prank',
  // day / meters
  feverStart: 'feverStart', feverEnd: 'feverEnd', rush: 'rush', lastCall: 'lastCall', open: 'open', closed: 'closed',
  shutdown: 'shutdown', dayEnd: 'dayEnd', repChange: 'repChange', claim: 'claim',
  // errors
  denied: 'denied',
};
