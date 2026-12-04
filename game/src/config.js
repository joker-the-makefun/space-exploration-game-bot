// Every tuning number, colour and name in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, and the world the
// ship flies in is larger than one screen, so the camera follows the ship.
export const FIELD = { width: 1280, height: 720 };

export const WORLD = { width: 4200, height: 2600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  thrust: 260,
  maxSpeed: 430,
  drag: 0.12,
  fuelMax: 100,
  thrustBurn: 2.0,
  scanCost: 1,
  scanRange: 170,
  harvestRange: 150,
  harvestRate: 6,
  dockRange: 90,
  radius: 14,
};

export const MISSION = {
  duration: 480,
  sitesToSurvey: 9,
  startFuel: 100,
  startCredits: 0,
};

/** Credits paid per unit of cargo when it is sold at the home station. */
export const CARGO_VALUE = { helium: 6, ferrite: 4, ice: 3, xeno: 25 };

export const CARGO_LABEL = {
  helium: 'Helium-3',
  ferrite: 'Ferrite',
  ice: 'Water ice',
  xeno: 'Xenocrystal',
};

export const PALETTE = {
  spaceTop: '#04060f',
  spaceBottom: '#0a1030',
  starCore: '#fff3c4',
  starGlow: '#ffb347',
  home: '#7fe7ff',
  ship: '#e8f4ff',
  shipTrim: '#ffb454',
  flame: '#ff9a3c',
  flameCore: '#ffe9a8',
  trail: 'rgba(127, 231, 255, 0.35)',
  panel: 'rgba(8, 14, 34, 0.82)',
  panelEdge: '#2b3f66',
  text: '#eef3ff',
  muted: '#93a3c4',
  dim: '#5d6d8f',
  fuel: '#59d98c',
  fuelLow: '#ff5d5d',
  clock: '#ffd166',
  credit: '#ffd166',
  danger: '#ff5d5d',
  ok: '#59d98c',
  button: '#16233f',
  buttonEdge: '#3d5a8f',
  buttonHot: '#24406e',
  scanRing: '#7fe7ff',
  waypoint: '#ffd166',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const FONT_MONO = '"Cascadia Mono", "SF Mono", Consolas, monospace';

/** Names for this system. All original: no existing game's places or ships. */
export const SYSTEM_NAME = 'Auralis';
export const SHIP_NAME = 'Kestrel';
export const HOME_NAME = 'Lantern Station';
