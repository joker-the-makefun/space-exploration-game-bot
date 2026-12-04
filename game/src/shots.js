// Deterministic states for screenshots, driven by ?shot=start|play|end&seed=1:
// each one sets the game up at a moment worth showing and freezes the
// simulation there, so a screenshot is the same scene every time it is taken.
import { MISSION } from './config.js';
import { bodyPosition } from './system.js';
import { addLog, missionScore } from './survey.js';

function surveyPlanet(game, index, elapsed, resourcesLeft) {
  const planet = game.system.planets[index];
  planet.surveyed = true;
  game.survey.discoveries += 1;
  game.survey.scanned += 1;
  planet.resources.forEach((resource, resourceIndex) => {
    resource.left = resourcesLeft[resourceIndex] ?? resource.amount;
  });
  addLog(game.survey, elapsed, `${planet.name}: ${planet.flavor}`);
  addLog(game.survey, elapsed, `${planet.name} yields ${planet.resources.map((r) => `${r.label} ${r.amount}u`).join(', ')}.`);
}

function surveySite(game, index, elapsed) {
  const site = game.system.sites[index];
  site.surveyed = true;
  game.survey.discoveries += 1;
  game.survey.scanned += 1;
  addLog(game.survey, elapsed, `${site.name}: ${site.flavor}`);
}

/** Put the game in a screenshot state and freeze the simulation there. */
export function applyShot(game, shot) {
  game.frozen = true;
  if (shot === 'start') {
    game.screen = 'title';
    game.camera.x = game.system.star.x - 640;
    game.camera.y = game.system.star.y - 360;
    game.ship.x = game.system.home.x + 70;
    game.ship.y = game.system.home.y + 40;
    return;
  }
  if (shot === 'play') {
    game.screen = 'playing';
    const bracken = bodyPosition(game.system, game.system.planets[1]);
    game.ship.x = bracken.x - 190;
    game.ship.y = bracken.y + 120;
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.ship.angle = Math.atan2(bracken.y - game.ship.y, bracken.x - game.ship.x);
    game.ship.thrusting = true;
    game.ship.fuel = 62;
    game.elapsed = 168;
    game.timeLeft = MISSION.duration - 168;
    game.survey.credits = 48;
    game.survey.cargo = { helium: 9, ferrite: 6, ice: 4, xeno: 1 };
    surveyPlanet(game, 0, 42, [6, 12]);
    surveyPlanet(game, 1, 121, [8, 14]);
    surveyPlanet(game, 3, 158, [10, 11]);
    addLog(game.survey, 166, 'Harvested 6u from Bracken.');
    game.camera.x = game.ship.x - 640;
    game.camera.y = game.ship.y - 360;
    game.trail = [];
    for (let index = 0; index < 24; index += 1) {
      game.trail.push({ x: game.ship.x - 90 - index * 9, y: game.ship.y + 58 + index * 3 });
    }
    return;
  }
  if (shot === 'end') {
    game.screen = 'over';
    game.elapsed = 431;
    game.timeLeft = MISSION.duration - 431;
    game.survey.credits = 214;
    game.survey.cargo = { helium: 4, ferrite: 3, ice: 2, xeno: 1 };
    game.system.planets.forEach((planet, index) => surveyPlanet(game, index, 60 + index * 40, [0, 0]));
    game.system.sites.forEach((site, index) => surveySite(game, index, 300 + index * 30));
    addLog(game.survey, 425, 'Docked at Lantern Station: sold 31u cargo for 96 cr. Fuel refilled.');
    game.ship.x = game.system.home.x + 70;
    game.ship.y = game.system.home.y + 40;
    game.ship.fuel = 100;
    game.camera.x = game.ship.x - 640;
    game.camera.y = game.ship.y - 360;
    game.result = {
      title: 'MISSION COMPLETE',
      subtitle: 'All nine sites surveyed — the Kestrel came home with a full hold.',
      complete: true,
      score: missionScore(game.survey, true),
    };
  }
}
