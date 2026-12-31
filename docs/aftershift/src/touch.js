import { clamp } from './world.js';

export function attachTouchControls({ canvas, stick, onLook, canHandle, onActivate }) {
  const knob = stick.querySelector('span');
  let movementId = null;
  let lookId = null;
  let origin = { x: 0, y: 0 };
  let look = { x: 0, y: 0 };
  const movement = { forward: 0, strafe: 0, sprint: false };
  const touchPointer = e => e.pointerType === 'touch' || e.pointerType === 'pen';

  function releaseMovement() {
    movementId = null;
    movement.forward = 0;
    movement.strafe = 0;
    movement.sprint = false;
    knob.style.transform = '';
  }

  stick.addEventListener('pointerdown', event => {
    if (movementId !== null || !canHandle()) return;
    event.preventDefault();
    onActivate();
    movementId = event.pointerId;
    const bounds = stick.getBoundingClientRect();
    origin = { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
    stick.setPointerCapture(movementId);
  });
  stick.addEventListener('pointermove', event => {
    if (event.pointerId !== movementId) return;
    let dx = event.clientX - origin.x;
    let dy = event.clientY - origin.y;
    const limit = stick.clientWidth * .36;
    const length = Math.hypot(dx, dy);
    const scale = length > limit ? limit / length : 1;
    dx *= scale;
    dy *= scale;
    movement.forward = Math.abs(dy) > 3 ? clamp(-dy / limit, -1, 1) : 0;
    movement.strafe = Math.abs(dx) > 3 ? clamp(dx / limit, -1, 1) : 0;
    movement.sprint = movement.forward > .88;
    knob.style.transform = `translate(${dx}px,${dy}px)`;
  });

  canvas.addEventListener('pointerdown', event => {
    if (!touchPointer(event) || lookId !== null || !canHandle()) return;
    event.preventDefault();
    onActivate();
    lookId = event.pointerId;
    look = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(lookId);
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== lookId) return;
    onLook(event.clientX - look.x, event.clientY - look.y);
    look = { x: event.clientX, y: event.clientY };
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stick.addEventListener(type, event => { if (event.pointerId === movementId) releaseMovement(); });
    canvas.addEventListener(type, event => { if (event.pointerId === lookId) lookId = null; });
  }

  return {
    movement,
    reset() {
      releaseMovement();
      lookId = null;
    },
  };
}
