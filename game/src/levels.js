// The eight vaults of the campaign. Each one is bigger, darker, and better
// guarded than the last; par is the time a clean run should beat.

export const LEVELS = [
  { name: 'The Drowned Steps', cols: 13, rows: 9,  sentries: 0, gems: 6,  key: false, lantern: 4.6, par: 45,  seed: 1101 },
  { name: 'Salt and Cinder',   cols: 15, rows: 10, sentries: 1, gems: 8,  key: true,  lantern: 4.4, par: 65,  seed: 2202 },
  { name: 'The Cartographer',  cols: 17, rows: 11, sentries: 1, gems: 10, key: true,  lantern: 4.2, par: 85,  seed: 3303 },
  { name: 'Gloam Market',      cols: 19, rows: 12, sentries: 2, gems: 12, key: true,  lantern: 4.0, par: 105, seed: 4404 },
  { name: 'The Listening Deep',cols: 21, rows: 13, sentries: 2, gems: 14, key: true,  lantern: 3.8, par: 125, seed: 5505 },
  { name: 'Widow’s Arcade',    cols: 23, rows: 14, sentries: 3, gems: 16, key: true,  lantern: 3.6, par: 150, seed: 6606 },
  { name: 'The Sunken Choir',  cols: 25, rows: 15, sentries: 4, gems: 18, key: true,  lantern: 3.4, par: 175, seed: 7707 },
  { name: 'Heart of the Vault',cols: 27, rows: 16, sentries: 5, gems: 22, key: true,  lantern: 3.2, par: 210, seed: 8808 },
];

export const SCORE = { gem: 100, key: 250, torch: 40, heart: 150, parSecond: 10, level: 500 };
