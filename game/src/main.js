// Starfall Survey: the wiring. The loop runs the simulation in fixed steps and
// paints every frame; the rules live in system.js, ship.js and survey.js, the
// drawing in render.js. Screens: title, playing, over. ?seed=N fixes the map,
// ?shot=start|play|end freezes a moment for screenshots.
import { FIELD, MISSION, SHIP, STEP, WORLD } from './config.js';
import { createSystem, updateSystem, bodyPosition, allBodies } from './system.js';
import { createShip, stepShip, setAutopilot, setAutopilotBody, clearAutopilot } from './ship.js';
import { createSurvey, scanBody, harvestBody, dock, canDock, bodyInReach, addLog, missionScore } from './survey.js';
import { createInput, thrustFromKeys, pressedOnce, takeClick } from './input.js';
import { createAudio } from './audio.js';
import { draw, layoutButtons } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam !== 0 ? Math.floor(seedParam) : (Date.now() % 2147483647);
const shot = params.get('shot');

const input = createInput(canvas);
const audio = createAudio();
let game = null;

function resize() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
  canvas.style.left = `${Math.floor((window.innerWidth - FIELD.width * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((window.innerHeight - FIELD.height * scale) / 2)}px`;
}
window.addEventListener('resize', resize);
resize();

function newGame() {
  const system = createSystem(seed);
  const ship = createShip(system.home);
  const survey = createSurvey();
  return {
    system,
    ship,
    survey,
    screen: 'title',
    elapsed: 0,
    timeLeft: MISSION.duration,
    time: 0,
    camera: { x: system.star.x - FIELD.width / 2, y: system.star.y - FIELD.height / 2 },
    trail: [],
    toast: null,
    result: null,
    input,
    reach: null,
    canDock: false,
    frozen: false,
    lowFuelWarned: false,
    harvestHeld: false,
  };
}

function showToast(text, seconds) {
  game.toast = { text, until: game.time + seconds };
}

function updateCamera(dt) {
  let targetX;
  let targetY;
  if (game.screen === 'title') {
    targetX = game.system.star.x - FIELD.width / 2;
    targetY = game.system.star.y - FIELD.height / 2;
  } else {
    targetX = game.ship.x - FIELD.width / 2;
    targetY = game.ship.y - FIELD.height / 2;
  }
  const rate = Math.min(1, dt * 3);
  game.camera.x += (targetX - game.camera.x) * rate;
  game.camera.y += (targetY - game.camera.y) * rate;
  game.camera.x = Math.max(0, Math.min(WORLD.width - FIELD.width, game.camera.x));
  game.camera.y = Math.max(0, Math.min(WORLD.height - FIELD.height, game.camera.y));
}

function endMission(kind) {
  const complete = kind === 'complete';
  const titles = {
    complete: 'MISSION COMPLETE',
    time: 'TIME UP',
    fuel: 'OUT OF FUEL',
  };
  const subtitles = {
    complete: 'All nine sites surveyed — the Kestrel came home with a full hold.',
    time: 'The mission clock ran out with the survey unfinished.',
    fuel: 'The tanks ran dry far from Lantern Station. The Kestrel drifts, waiting.',
  };
  game.screen = 'over';
  game.result = {
    title: titles[kind],
    subtitle: subtitles[kind],
    complete,
    score: missionScore(game.survey, complete),
  };
  audio.setThrust(false);
  if (complete) audio.chime();
  else audio.alarm();
  statusLine.textContent = `${titles[kind]}. Score ${game.result.score.total}.`;
}

function tryDock() {
  const line = dock(game.system, game.ship, game.survey, game.elapsed);
  if (line === null) {
    showToast('Too far from Lantern Station to dock.', 2.5);
    return;
  }
  audio.clunk();
  showToast(line, 3);
  if (game.survey.discoveries >= MISSION.sitesToSurvey) endMission('complete');
}

function tryScan() {
  const line = scanBody(game.system, game.ship, game.survey, game.elapsed);
  if (line === null) {
    showToast('Nothing in scan range — fly closer to a planet or a signal site.', 2.5);
    return;
  }
  game.ship.fuel = Math.max(0, game.ship.fuel - SHIP.scanCost);
  if (line.startsWith('Discovery!')) {
    audio.chime();
    statusLine.textContent = line;
  } else {
    audio.ping();
  }
  showToast(line, 3.5);
}

function worldPointFromScreen(screenX, screenY) {
  return { x: screenX + game.camera.x, y: screenY + game.camera.y };
}

function handleClick(click) {
  audio.ensure();
  if (game.screen === 'title') {
    game.screen = 'playing';
    addLog(game.survey, 0, 'Launched from Lantern Station. Survey all nine sites, then dock home.');
    showToast('Survey all 9 sites, then dock at Lantern Station.', 4);
    return;
  }
  if (game.screen !== 'playing') return;
  for (const button of layoutButtons()) {
    if (click.x >= button.x && click.x <= button.x + button.width && click.y >= button.y && click.y <= button.y + button.height) {
      if (button.id === 'scan') tryScan();
      if (button.id === 'dock') tryDock();
      if (button.id === 'harvest') game.harvestHeld = true;
      return;
    }
  }
  const world = worldPointFromScreen(click.x, click.y);
  const homeDistance = Math.hypot(world.x - game.system.home.x, world.y - game.system.home.y);
  if (homeDistance < game.system.home.radius + 40) {
    setAutopilot(game.ship, game.system.home.x, game.system.home.y, SHIP.dockRange - 10);
    showToast('Autopilot: Lantern Station.', 2);
    return;
  }
  for (const body of allBodies(game.system)) {
    const pos = bodyPosition(game.system, body);
    if (Math.hypot(world.x - pos.x, world.y - pos.y) < body.radius + 30) {
      setAutopilotBody(game.ship, game.system, body, body.radius + 70);
      showToast(`Autopilot: ${body.name}.`, 2);
      return;
    }
  }
  setAutopilot(game.ship, world.x, world.y, 60);
}

function step() {
  if (game.screen !== 'playing' || input.paused || game.frozen) return;
  game.elapsed += STEP;
  game.timeLeft = Math.max(0, MISSION.duration - game.elapsed);
  updateSystem(game.system, STEP);
  const thrust = thrustFromKeys(input);
  if (thrust !== null) clearAutopilot(game.ship);
  const burning = stepShip(game.ship, thrust, STEP);
  if (burning) {
    game.ship.fuel = Math.max(0, game.ship.fuel - SHIP.thrustBurn * STEP);
    game.trail.push({ x: game.ship.x, y: game.ship.y });
    if (game.trail.length > 42) game.trail.shift();
  } else if (game.trail.length > 0) {
    game.trail.shift();
  }
  audio.setThrust(burning);
  if (game.ship.fuel < 20 && !game.lowFuelWarned) {
    game.lowFuelWarned = true;
    audio.alarm();
    showToast('Fuel low — head for Lantern Station.', 3);
  }
  if (game.ship.fuel >= 25) game.lowFuelWarned = false;
  game.reach = bodyInReach(game.system, game.ship, SHIP.scanRange);
  game.canDock = canDock(game.system, game.ship);
  const harvesting = input.keys.has('Space') || game.harvestHeld;
  if (harvesting && game.reach !== null && game.reach.body.surveyed) {
    harvestBody(game.system, game.ship, game.survey, game.elapsed, STEP);
  }
  if (pressedOnce(input, 'KeyE')) tryScan();
  if (pressedOnce(input, 'KeyH')) tryDock();
  if (game.timeLeft <= 0) {
    endMission('time');
    return;
  }
  if (game.ship.fuel <= 0 && Math.hypot(game.ship.vx, game.ship.vy) < 15 && !game.canDock) {
    endMission('fuel');
  }
}

function frame(now) {
  game.time += 1 / 60;
  const click = takeClick(input);
  if (click !== null) handleClick(click);
  if (game.screen === 'title' && pressedOnce(input, 'Enter')) {
    audio.ensure();
    game.screen = 'playing';
    addLog(game.survey, 0, 'Launched from Lantern Station. Survey all nine sites, then dock home.');
    showToast('Survey all 9 sites, then dock at Lantern Station.', 4);
  }
  if (game.screen === 'over' && pressedOnce(input, 'KeyR')) {
    game = newGame();
  }
  if (game.screen === 'playing') {
    const mouse = input.mouse;
    game.harvestHeld = input.mouse.down && layoutButtons().some((button) => button.id === 'harvest'
      && mouse.x >= button.x && mouse.x <= button.x + button.width
      && mouse.y >= button.y && mouse.y <= button.y + button.height);
  }
  let accumulator = frame.accumulator + 1 / 60;
  frame.accumulator = 0;
  let guard = 0;
  while (accumulator >= STEP && guard < 5) {
    step();
    accumulator -= STEP;
    guard += 1;
  }
  frame.accumulator = accumulator;
  updateCamera(1 / 60);
  draw(ctx, game);
  requestAnimationFrame(frame);
}
frame.accumulator = 0;

game = newGame();
if (shot !== null && ['start', 'play', 'end'].includes(shot)) applyShot(game, shot);
statusLine.textContent = 'Starfall Survey: a survey of the Auralis system. Press Enter to launch.';
requestAnimationFrame(frame);
