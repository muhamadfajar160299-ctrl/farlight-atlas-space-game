// config.js — every tuning number for The Farlight Atlas lives here.
// Nothing in this file knows about the canvas or the DOM: it is pure data
// so a balance change never touches game logic.

// World dimensions in world units. The camera follows the ship inside it.
export const WORLD_WIDTH = 6400;
export const WORLD_HEIGHT = 4200;

// Canvas size in CSS pixels. The game scales to fit the browser window.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;

// Mission clock: one sol of survey time, in seconds.
export const MISSION_SECONDS = 360;

// The survey skiff Wren.
export const SHIP = {
  maxFuel: 100,
  startFuel: 100,
  // Acceleration while a thrust key is held, world units per second squared.
  thrust: 260,
  // Gentle drag so the ship keeps a visible drift instead of stopping dead.
  drag: 0.35,
  maxSpeed: 420,
  // Fuel burned per second of full thrust.
  thrustFuelPerSecond: 5.5,
  // Fuel burned by one hard brake.
  brakeFuel: 1.5,
  radius: 14,
};

// The long-range scan.
export const SCAN = {
  fuelCost: 3,
  cooldownSeconds: 2.5,
  // How far a scan ping reaches, in world units.
  radius: 950,
  // How long the expanding ring stays visible, in seconds.
  ringSeconds: 1.4,
};

// Surveying a site: hold inside its orbit ring this long to chart it.
export const SURVEY_SECONDS = 2.2;

// The Maw drinks fuel from any ship that comes too close.
export const MAW = {
  drainRadius: 520,
  drainPerSecond: 4,
};

// Home base refuels a docked ship.
export const GATE = {
  refuelRadius: 170,
  refuelPerSecond: 22,
};

// Fuel caches found by scanning.
export const CACHE_FUEL = 40;

// Salvage paid for a first survey, by site kind.
export const SALVAGE = {
  planet: 40,
  moon: 35,
  station: 60,
  beacon: 70,
  anomaly: 80,
  haven: 100,
};
