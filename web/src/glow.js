function between(min, max) {
  return min + Math.random() * (max - min);
}

const SPOTS = [
  { n: 2, size: [260, 480], x: [74, 96], y: [6, 24] },
  { n: 3, size: [200, 380], x: [2, 20], y: [48, 76] },
  { n: 4, size: [160, 300], x: [70, 98], y: [68, 96] },
];

export function scatterGlows() {
  const root = document.documentElement;
  for (const spot of SPOTS) {
    root.style.setProperty(`--glow-${spot.n}-size`, `${Math.round(between(...spot.size))}px`);
    root.style.setProperty(`--glow-${spot.n}-x`, `${between(...spot.x).toFixed(1)}%`);
    root.style.setProperty(`--glow-${spot.n}-y`, `${between(...spot.y).toFixed(1)}%`);
  }
}
