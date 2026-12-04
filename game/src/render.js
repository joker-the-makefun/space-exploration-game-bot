// Every pixel the game shows: the star map, the ship, the HUD with its fuel,
// clock, cargo and discovery figures, the log of what was found, the minimap,
// and the title and mission-end screens. No game rules live here: draw takes
// the state as it is and paints it, so a screenshot is the game telling the
// truth about a moment of play.
import { CARGO_LABEL, FIELD, FONT, FONT_MONO, HOME_NAME, MISSION, PALETTE, SHIP, SHIP_NAME, SYSTEM_NAME } from './config.js';
import { bodyPosition } from './system.js';
import { cargoUnits, formatClock } from './survey.js';
import { hashSeed, mulberry32, range } from './random.js';

const BUTTONS = [
  { id: 'scan', label: 'SCAN  [E]', x: 556, y: 668, width: 118, height: 36 },
  { id: 'harvest', label: 'HARVEST  [hold Space]', x: 682, y: 668, width: 190, height: 36 },
  { id: 'dock', label: 'DOCK  [H]', x: 880, y: 668, width: 118, height: 36 },
];

export function layoutButtons() {
  return BUTTONS;
}

function mod(value, size) {
  return ((value % size) + size) % size;
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function panel(ctx, x, y, width, height) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, width, height, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

function drawBackground(ctx, game) {
  const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  gradient.addColorStop(0, PALETTE.spaceTop);
  gradient.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const star of game.system.stars) {
    const factor = 0.25 + star.layer * 0.3;
    const x = mod(star.x - game.camera.x * factor, FIELD.width + 40) - 20;
    const y = mod(star.y - game.camera.y * factor, FIELD.height + 40) - 20;
    const twinkle = 0.55 + 0.45 * Math.sin(game.time * 1.4 + star.twinkle);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = star.layer === 2 ? '#cfe0ff' : '#8fa5cc';
    ctx.beginPath();
    ctx.arc(x, y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBelt(ctx, game) {
  for (const rock of game.system.belt) {
    const x = rock.x - game.camera.x;
    const y = rock.y - game.camera.y;
    if (x < -10 || x > FIELD.width + 10 || y < -10 || y > FIELD.height + 10) continue;
    ctx.fillStyle = `rgba(160, 170, 190, ${rock.shade})`;
    ctx.beginPath();
    ctx.arc(x, y, rock.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStar(ctx, game) {
  const star = game.system.star;
  const x = star.x - game.camera.x;
  const y = star.y - game.camera.y;
  if (x < -220 || x > FIELD.width + 220 || y < -220 || y > FIELD.height + 220) return;
  const glow = ctx.createRadialGradient(x, y, star.radius * 0.4, x, y, star.radius * 2.6);
  glow.addColorStop(0, 'rgba(255, 179, 71, 0.55)');
  glow.addColorStop(0.5, 'rgba(255, 140, 60, 0.16)');
  glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, star.radius * 2.6, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(x - 18, y - 18, 8, x, y, star.radius);
  core.addColorStop(0, PALETTE.starCore);
  core.addColorStop(0.6, PALETTE.starGlow);
  core.addColorStop(1, '#ff7a2f');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, star.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(SYSTEM_NAME, x, y + star.radius + 24);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.fillText('G-class star', x, y + star.radius + 42);
}

function drawPlanet(ctx, game, planet) {
  const pos = bodyPosition(game.system, planet);
  const x = pos.x - game.camera.x;
  const y = pos.y - game.camera.y;
  if (x < -160 || x > FIELD.width + 160 || y < -160 || y > FIELD.height + 160) return;
  const glow = ctx.createRadialGradient(x, y, planet.radius * 0.7, x, y, planet.radius * 1.9);
  glow.addColorStop(0, planet.glow + '55');
  glow.addColorStop(1, planet.glow + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, planet.radius * 1.9, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(x - planet.radius * 0.35, y - planet.radius * 0.35, planet.radius * 0.1, x, y, planet.radius);
  body.addColorStop(0, planet.glow);
  body.addColorStop(0.55, planet.color);
  body.addColorStop(1, '#0a0d18');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
  ctx.fill();
  const random = mulberry32(hashSeed(planet.name));
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (let index = 0; index < 9; index += 1) {
    const angle = random() * Math.PI * 2;
    const distance = random() * planet.radius * 0.72;
    const crater = range(random, 3, planet.radius * 0.2);
    ctx.beginPath();
    ctx.arc(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, crater, 0, Math.PI * 2);
    ctx.fill();
  }
  if (planet.ring) {
    ctx.strokeStyle = 'rgba(220, 230, 255, 0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(x, y, planet.radius * 1.7, planet.radius * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (planet.surveyed) {
    ctx.strokeStyle = PALETTE.ok;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, planet.radius + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.ok;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('✓', x + planet.radius + 12, y - planet.radius - 4);
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(planet.name, x, y - planet.radius - 12);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `11px ${FONT}`;
  const yields = planet.surveyed
    ? planet.resources.map((r) => `${r.label} ${r.left}u`).join(' · ')
    : 'Unsurveyed — fly close and scan';
  ctx.fillText(yields, x, y + planet.radius + 22);
}

function drawSite(ctx, game, site) {
  const pos = bodyPosition(game.system, site);
  const x = pos.x - game.camera.x;
  const y = pos.y - game.camera.y;
  if (x < -120 || x > FIELD.width + 120 || y < -120 || y > FIELD.height + 120) return;
  const pulse = 0.6 + 0.4 * Math.sin(game.time * 2.2);
  ctx.strokeStyle = `rgba(255, 209, 102, ${0.35 + 0.35 * pulse})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, site.radius + 10 + pulse * 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-11, -11, 22, 22);
  ctx.fillStyle = '#0a0d18';
  ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();
  if (site.surveyed) {
    ctx.strokeStyle = PALETTE.ok;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, site.radius + 16, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(site.name, x, y - site.radius - 26);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `11px ${FONT}`;
  ctx.fillText(site.surveyed ? 'Surveyed ✓' : 'Signal site — fly close and scan', x, y + site.radius + 22);
}

function drawHome(ctx, game) {
  const home = game.system.home;
  const x = home.x - game.camera.x;
  const y = home.y - game.camera.y;
  if (x < -140 || x > FIELD.width + 140 || y < -140 || y > FIELD.height + 140) return;
  ctx.strokeStyle = 'rgba(127, 231, 255, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, home.radius + 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#12324a';
  ctx.beginPath();
  ctx.arc(x, y, home.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.home;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = PALETTE.home;
  ctx.beginPath();
  ctx.moveTo(x - home.radius - 16, y);
  ctx.lineTo(x + home.radius + 16, y);
  ctx.moveTo(x, y - home.radius - 16);
  ctx.lineTo(x, y + home.radius + 16);
  ctx.stroke();
  ctx.fillStyle = PALETTE.home;
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(HOME_NAME, x, y - home.radius - 30);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `11px ${FONT}`;
  ctx.fillText('Dock here to refuel and sell cargo', x, y + home.radius + 22);
}

function drawShip(ctx, game) {
  const ship = game.ship;
  const x = ship.x - game.camera.x;
  const y = ship.y - game.camera.y;
  for (const point of game.trail) {
    const tx = point.x - game.camera.x;
    const ty = point.y - game.camera.y;
    ctx.fillStyle = PALETTE.trail;
    ctx.beginPath();
    ctx.arc(tx, ty, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting) {
    const flicker = 16 + Math.sin(game.time * 40) * 5 + Math.random() * 4;
    const flame = ctx.createLinearGradient(0, 12, 0, 12 + flicker + 14);
    flame.addColorStop(0, PALETTE.flameCore);
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flicker + 12);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(7, 8);
  ctx.lineTo(16, 14);
  ctx.lineTo(8, 12);
  ctx.lineTo(0, 14);
  ctx.lineTo(-8, 12);
  ctx.lineTo(-16, 14);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.shipTrim;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(4, 2);
  ctx.lineTo(-4, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#12324a';
  ctx.beginPath();
  ctx.arc(0, -6, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(SHIP_NAME, x, y + 30);
  if (ship.autopilot !== null) {
    ctx.strokeStyle = PALETTE.waypoint;
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ship.autopilot.x - game.camera.x, ship.autopilot.y - game.camera.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const tx = ship.autopilot.x - game.camera.x;
    const ty = ship.autopilot.y - game.camera.y;
    ctx.strokeStyle = PALETTE.waypoint;
    ctx.beginPath();
    ctx.arc(tx, ty, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tx - 18, ty);
    ctx.lineTo(tx + 18, ty);
    ctx.moveTo(tx, ty - 18);
    ctx.lineTo(tx, ty + 18);
    ctx.stroke();
  }
}

function drawScanHint(ctx, game) {
  const target = game.reach;
  if (target === null || game.screen !== 'playing') return;
  const x = target.position.x - game.camera.x;
  const y = target.position.y - game.camera.y;
  const pulse = 0.5 + 0.5 * Math.sin(game.time * 5);
  ctx.strokeStyle = `rgba(127, 231, 255, ${0.5 + 0.4 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, target.body.radius + 16 + pulse * 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.scanRing;
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(target.body.surveyed ? 'E — SCAN AGAIN · hold Space to HARVEST' : 'Press E to SCAN', x, y - target.body.radius - 34);
}

function drawTopBar(ctx, game) {
  panel(ctx, 0, 0, FIELD.width, 56);
  const survey = game.survey;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 17px ${FONT}`;
  ctx.fillText('STARFALL SURVEY', 16, 24);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.fillText(`${SYSTEM_NAME} system · Skiff ${SHIP_NAME} · Survey ${survey.discoveries}/${MISSION.sitesToSurvey} sites, then dock home`, 16, 44);
  const fuelX = 470;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText('FUEL', fuelX, 24);
  const barX = fuelX + 44;
  const barWidth = 150;
  ctx.fillStyle = '#0d1526';
  roundRect(ctx, barX, 12, barWidth, 16, 4);
  ctx.fill();
  const fuelFraction = Math.max(0, game.ship.fuel / SHIP.fuelMax);
  ctx.fillStyle = fuelFraction < 0.25 ? PALETTE.fuelLow : PALETTE.fuel;
  if (fuelFraction > 0) {
    roundRect(ctx, barX, 12, barWidth * fuelFraction, 16, 4);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText(`${Math.round(game.ship.fuel)}%`, barX + barWidth + 8, 24);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.fillText('Cargo', fuelX, 46);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 12px ${FONT_MONO}`;
  const cargoText = Object.entries(survey.cargo).map(([kind, amount]) => `${CARGO_LABEL[kind].slice(0, 4)} ${Math.floor(amount)}`).join('  ');
  ctx.fillText(cargoText === '' ? '—' : cargoText, fuelX + 44, 46);
  const clockX = 830;
  ctx.fillStyle = game.timeLeft < 60 ? PALETTE.danger : PALETTE.clock;
  ctx.font = `700 20px ${FONT_MONO}`;
  ctx.fillText(`T-${formatClock(game.timeLeft)}`, clockX, 26);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.fillText('mission clock', clockX, 44);
  ctx.fillStyle = PALETTE.credit;
  ctx.font = `700 16px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`◈ ${survey.credits} cr`, FIELD.width - 16, 24);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.fillText(`surveyed ${survey.discoveries}/${MISSION.sitesToSurvey}`, FIELD.width - 16, 44);
  ctx.textAlign = 'left';
}

function drawLog(ctx, game) {
  const x = 984;
  const y = 68;
  const width = 280;
  const height = 400;
  panel(ctx, x, y, width, height);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText('DISCOVERY LOG', x + 14, y + 24);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `11px ${FONT}`;
  ctx.fillText(`${game.survey.log.length} entries`, x + width - 14 - ctx.measureText(`${game.survey.log.length} entries`).width, y + 24);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 34);
  ctx.lineTo(x + width - 14, y + 34);
  ctx.stroke();
  const entries = game.survey.log.slice(-9);
  ctx.font = `12px ${FONT_MONO}`;
  let lineY = y + 56;
  if (entries.length === 0) {
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('Nothing found yet.', x + 14, lineY);
    ctx.fillText('Fly to a planet or a', x + 14, lineY + 18);
    ctx.fillText('signal site and press E.', x + 14, lineY + 36);
  }
  for (const entry of entries) {
    ctx.fillStyle = PALETTE.clock;
    ctx.fillText(`T+${entry.time}`, x + 14, lineY);
    const lines = wrapText(ctx, entry.text, width - 28);
    ctx.fillStyle = PALETTE.text;
    for (const line of lines.slice(0, 2)) {
      lineY += 16;
      ctx.fillText(line, x + 14, lineY);
    }
    lineY += 12;
  }
}

function drawMinimap(ctx, game) {
  const x = 16;
  const y = 556;
  const width = 210;
  const height = 130;
  panel(ctx, x, y, width, height);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 11px ${FONT}`;
  ctx.fillText('STAR MAP', x + 10, y + 16);
  const scale = Math.min((width - 20) / 4200, (height - 30) / 2600);
  const toMap = (wx, wy) => ({ x: x + 10 + wx * scale, y: y + 22 + wy * scale });
  const star = toMap(game.system.star.x, game.system.star.y);
  ctx.fillStyle = PALETTE.starGlow;
  ctx.beginPath();
  ctx.arc(star.x, star.y, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of game.system.planets) {
    const pos = bodyPosition(game.system, planet);
    const point = toMap(pos.x, pos.y);
    ctx.fillStyle = planet.surveyed ? PALETTE.ok : planet.color;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const site of game.system.sites) {
    const pos = bodyPosition(game.system, site);
    const point = toMap(pos.x, pos.y);
    ctx.fillStyle = site.surveyed ? PALETTE.ok : '#ffd166';
    ctx.fillRect(point.x - 2.4, point.y - 2.4, 4.8, 4.8);
  }
  const home = toMap(game.system.home.x, game.system.home.y);
  ctx.strokeStyle = PALETTE.home;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(home.x - 3.4, home.y - 3.4, 6.8, 6.8);
  const ship = toMap(game.ship.x, game.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y - 5);
  ctx.lineTo(ship.x + 4, ship.y + 4);
  ctx.lineTo(ship.x - 4, ship.y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(238, 243, 255, 0.35)';
  ctx.strokeRect(x + 10 + game.camera.x * scale, y + 22 + game.camera.y * scale, FIELD.width * scale, FIELD.height * scale);
}

function drawButtons(ctx, game) {
  for (const button of BUTTONS) {
    const hot = game.screen === 'playing' && (
      (button.id === 'scan' && game.reach !== null) ||
      (button.id === 'harvest' && game.reach !== null && game.reach.body.surveyed) ||
      (button.id === 'dock' && game.canDock)
    );
    ctx.fillStyle = hot ? PALETTE.buttonHot : PALETTE.button;
    roundRect(ctx, button.x, button.y, button.width, button.height, 6);
    ctx.fill();
    ctx.strokeStyle = hot ? PALETTE.scanRing : PALETTE.buttonEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = hot ? '#ffffff' : PALETTE.text;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(button.label, button.x + button.width / 2, button.y + 23);
  }
  ctx.textAlign = 'left';
}

function drawHints(ctx) {
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('WASD / arrows — thrust    ·    Click a planet or a site to fly there    ·    E — scan    ·    Hold Space — harvest    ·    H — dock    ·    P — pause', FIELD.width / 2, 652);
  ctx.textAlign = 'left';
}

function drawToast(ctx, game) {
  if (game.toast === null || game.time > game.toast.until) return;
  ctx.font = `600 15px ${FONT}`;
  const width = ctx.measureText(game.toast.text).width + 36;
  panel(ctx, (FIELD.width - width) / 2, 66, width, 34);
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.fillText(game.toast.text, FIELD.width / 2, 88);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(2, 4, 12, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, 290, 118, 700, 480);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 44px ${FONT}`;
  ctx.fillText('STARFALL SURVEY', FIELD.width / 2, 186);
  ctx.fillStyle = PALETTE.starGlow;
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText(`A survey of the ${SYSTEM_NAME} system`, FIELD.width / 2, 216);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `15px ${FONT}`;
  const brief = [
    'You are the survey skiff Kestrel, alone in a new system with eight',
    'minutes of mission time and one tank of fuel. Fly to all nine worlds',
    'and signal sites, scan what you find, harvest what is worth carrying,',
    'and bring it home to Lantern Station before the clock runs out.',
  ];
  let lineY = 256;
  for (const line of brief) {
    ctx.fillText(line, FIELD.width / 2, lineY);
    lineY += 24;
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText('WASD / arrows — thrust      Click a planet or a site — autopilot there', FIELD.width / 2, 386);
  ctx.fillText('E — scan      Hold Space — harvest      H — dock and sell      P — pause', FIELD.width / 2, 412);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `13px ${FONT}`;
  ctx.fillText('Fuel is spent on thrust. A discovery changes the route: scan first, then harvest.', FIELD.width / 2, 448);
  const blink = 0.6 + 0.4 * Math.sin(game.time * 3);
  ctx.fillStyle = `rgba(255, 209, 102, ${blink})`;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText('Press Enter or click to launch', FIELD.width / 2, 520);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `12px ${FONT}`;
  ctx.fillText('An original game. No network, no files beyond this page.', FIELD.width / 2, 566);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, game) {
  ctx.fillStyle = 'rgba(2, 4, 12, 0.66)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, 330, 96, 620, 520);
  const result = game.result;
  ctx.textAlign = 'center';
  ctx.fillStyle = result.complete ? PALETTE.ok : PALETTE.text;
  ctx.font = `700 34px ${FONT}`;
  ctx.fillText(result.title, FIELD.width / 2, 158);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `15px ${FONT}`;
  ctx.fillText(result.subtitle, FIELD.width / 2, 188);
  const rows = [
    ['Discoveries', `${result.score.discoveryPoints} pts  (${game.survey.discoveries} of ${MISSION.sitesToSurvey} sites)`],
    ['Credits earned', `${result.score.credits} pts  (${game.survey.credits} cr banked)`],
    ['Cargo on board', `${result.score.cargoPoints} pts  (${cargoUnits(game.survey.cargo).toFixed(0)}u, ${result.score.cargoPoints} cr value)`],
    ['Returned home', `${result.score.timeBonus} pts`],
    ['TOTAL SCORE', `${result.score.total} pts`],
  ];
  let lineY = 240;
  for (const [label, value] of rows) {
    const last = label === 'TOTAL SCORE';
    ctx.font = last ? `700 17px ${FONT}` : `15px ${FONT}`;
    ctx.fillStyle = last ? PALETTE.clock : PALETTE.text;
    ctx.textAlign = 'left';
    ctx.fillText(label, 380, lineY);
    ctx.textAlign = 'right';
    ctx.fillText(value, 900, lineY);
    lineY += 34;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `13px ${FONT}`;
  ctx.fillText('Best finds from the log:', FIELD.width / 2, lineY + 8);
  lineY += 34;
  ctx.font = `11px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.text;
  for (const entry of game.survey.log.slice(-3)) {
    const lines = wrapText(ctx, `T+${entry.time}  ${entry.text}`, 560).slice(0, 2);
    for (const line of lines) {
      ctx.fillText(line, FIELD.width / 2, lineY);
      lineY += 17;
    }
    lineY += 3;
  }
  const blink = 0.6 + 0.4 * Math.sin(game.time * 3);
  ctx.fillStyle = `rgba(255, 209, 102, ${blink})`;
  ctx.font = `700 16px ${FONT}`;
  ctx.fillText('Press R to fly again', FIELD.width / 2, 566);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(2, 4, 12, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED — press P to continue', FIELD.width / 2, FIELD.height / 2);
  ctx.textAlign = 'left';
}

/** Paint one frame of the game as it stands. */
export function draw(ctx, game) {
  drawBackground(ctx, game);
  drawBelt(ctx, game);
  drawStar(ctx, game);
  for (const planet of game.system.planets) drawPlanet(ctx, game, planet);
  for (const site of game.system.sites) drawSite(ctx, game, site);
  drawHome(ctx, game);
  drawShip(ctx, game);
  drawScanHint(ctx, game);
  drawTopBar(ctx, game);
  drawLog(ctx, game);
  drawMinimap(ctx, game);
  drawButtons(ctx, game);
  drawHints(ctx);
  drawToast(ctx, game);
  if (game.screen === 'title') drawTitle(ctx, game);
  if (game.screen === 'over') drawEnd(ctx, game);
  if (game.input.paused && game.screen === 'playing') drawPaused(ctx);
}
