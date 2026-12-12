// Lantern Deep tuning: level shapes, lantern behaviour, and the palette.
// Every number the game balances on lives here so the other modules stay
// about one job each.

export const LEVELS = [
  { cols: 15, rows: 11, runes: 3, oilFlasks: 3, braid: 0.10, name: "The Shallow Dark" },
  { cols: 19, rows: 13, runes: 3, oilFlasks: 4, braid: 0.08, name: "Drowned Halls" },
  { cols: 23, rows: 15, runes: 4, oilFlasks: 5, braid: 0.06, name: "The Lantern Deep" },
  { cols: 27, rows: 17, runes: 4, oilFlasks: 6, braid: 0.05, name: "Below the Map" },
];

export const PLAYER_SPEED = 4.6;        // cells per second
export const PLAYER_RADIUS = 0.30;      // in cells
export const LANTERN_FULL = 4.4;        // light radius in cells at full oil
export const LANTERN_EMPTY = 1.5;       // light radius when the oil is gone
export const OIL_SECONDS = 150;         // a full lantern burns this long
export const OIL_FLASK = 0.45;          // fraction of a tank per flask
export const REVEAL_RADIUS = 3.1;       // cells mapped around the player
export const SPRINT_MULTIPLIER = 1.55;  // hold Shift, burns oil faster
export const SPRINT_OIL_COST = 2.2;

export const PALETTE = {
  void: "#0a0d1a",
  floor: "#232a45",
  floorAlt: "#1e2540",
  floorSeen: "#171d33",
  wall: "#3d4a7a",
  wallTop: "#55659c",
  wallSeen: "#2a3358",
  lantern: "#ffb84d",
  lanternCore: "#ffe6b0",
  rune: "#4de8ff",
  gate: "#5dff9d",
  gateLocked: "#ff5d7a",
  oil: "#ffd24d",
  ink: "#eef1ff",
  dim: "#9aa6d6",
  panel: "rgba(13,17,34,0.88)",
  panelEdge: "#46548c",
};

export function levelFor(index) {
  // Past the authored levels the maze keeps growing a little each descent.
  if (index < LEVELS.length) return LEVELS[index];
  const extra = index - LEVELS.length + 1;
  const last = LEVELS[LEVELS.length - 1];
  return {
    cols: last.cols + extra * 2,
    rows: last.rows + extra * 2,
    runes: 4,
    oilFlasks: 6 + extra,
    braid: 0.04,
    name: "Deeper Still " + (extra + 1),
  };
}
