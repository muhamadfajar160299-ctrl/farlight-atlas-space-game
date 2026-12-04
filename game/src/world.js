// world.js — the Veridia Reach: every place worth reaching, placed by hand
// so the map reads as a designed route, not a scatter. Sites form three
// rings around Meridian Gate: cheap inner hops, a mid ring that pays for
// the trip out, and a far ring where the real atlas lives. Two places start
// hidden and are revealed only by discoveries, so a find changes the route.

// A site: { id, name, kind, x, y, radius, color, ring, data, flavor,
//   effect, hidden }. kind is planet | moon | station | beacon | anomaly
//   | haven | cache. effect names the discovery hook in scan.js, if any.
function site(id, name, kind, x, y, radius, color, ring, data, flavor, effect) {
  return {
    id, name, kind, x, y, radius, color, ring, data, flavor,
    effect: effect || null, hidden: false, found: false,
  };
}

export function buildWorld() {
  const sites = [
    // Inner ring — a short hop from Meridian Gate, cheap lessons.
    site("cinderfall", "Cinderfall", "planet", 1180, 900, 74, "#e2593a", 1, 12,
      "A lava world still cooling. Rivers of glass run under black crust."),
    site("tideglass", "Tideglass", "moon", 760, 1560, 52, "#4fb3d9", 1, 12,
      "An ocean moon under a skin of ice. Something glows beneath it."),
    site("rusthollow", "Rusthollow", "station", 1650, 1620, 46, "#c9a35a", 1, 15,
      "A derelict ring station, cold for a century. Its tanks still hold fuel.",
      "revealCache"),
    // Mid ring — the trip starts paying for itself.
    site("verdant-kite", "Verdant Kite", "planet", 2900, 760, 88, "#58b368", 2, 14,
      "A jungle world breathing in green. Spore clouds drift for miles."),
    site("choir-of-ice", "Choir of Ice", "planet", 3300, 1900, 96, "#9fd8ef", 2, 16,
      "A ringed ice giant. Its rings hum when the sun hits them right."),
    site("the-pale", "The Pale", "planet", 2500, 2650, 70, "#cfc8b8", 2, 15,
      "A dead world of pale ruins. The stones are carved, not weathered.",
      "revealWhisper"),
    // Far ring — expensive to reach, worth the fuel.
    site("farlight-beacon", "Farlight Beacon", "beacon", 4900, 900, 40, "#ffd166", 3, 20,
      "An ancient beacon, still broadcasting a landing hymn in no known code.",
      "revealHaven"),
    site("the-maw", "The Maw", "anomaly", 5200, 2400, 110, "#8b5cf6", 3, 25,
      "A black hole, patient and hungry. It drinks light — and fuel."),
    // Haven's Echo starts hidden: only the beacon's hymn gives its course.
    site("havens-echo", "Haven's Echo", "haven", 5800, 3300, 92, "#6ee7b7", 3, 30,
      "An earthlike world, untouched. The atlas ends here — or begins.",
      "atlasPrize"),
  ];

  const haven = sites.find((s) => s.id === "havens-echo");
  haven.hidden = true;

  // Hidden fuel caches, found only by scanning. Their positions are fixed
  // so a scan answer is always meaningful, never a shrug.
  const caches = [
    site("cache-alpha", "Fuel Cache Alpha", "cache", 2150, 1250, 26, "#f59e0b", 1, 0,
      "A buried fuel drum, stamped with a pre-Collapse mark."),
    site("cache-beta", "Fuel Cache Beta", "cache", 4100, 1500, 26, "#f59e0b", 2, 0,
      "A fuel drum half-sunk in dust, still sealed."),
    site("cache-gamma", "Fuel Cache Gamma", "cache", 5450, 1500, 26, "#f59e0b", 3, 0,
      "A fuel drum wedged in a crater rim, waiting for a thief."),
  ];
  for (const cache of caches) cache.hidden = true;

  // The Whisper starts hidden: only the Pale's ruins point at it.
  const whisper = site("the-whisper", "The Whisper", "anomaly", 3950, 2900, 34,
    "#c084fc", 2, 15, "A signal with no source, repeating your own call sign.");
  whisper.hidden = true;

  const home = {
    id: "meridian-gate",
    name: "Meridian Gate",
    kind: "station",
    x: 420,
    y: 620,
    radius: 60,
    color: "#7dd3fc",
    ring: 0,
    data: 0,
    flavor: "Home base. Dock here and the tanks fill themselves.",
    effect: null,
    hidden: false,
    found: true,
  };

  const all = [home, ...sites, ...caches, whisper];
  const totalData = sites.reduce((sum, s) => sum + s.data, 0) + whisper.data;
  return { sites: all, totalData };
}

// Sites the player can see right now (found or revealed, not hidden).
export function visibleSites(world) {
  return world.sites.filter((s) => !s.hidden);
}

// Sites still uncharted, for the survey counter.
export function unchartedSites(world) {
  return world.sites.filter((s) => s.kind !== "cache" && s.id !== "meridian-gate" && !s.found);
}
