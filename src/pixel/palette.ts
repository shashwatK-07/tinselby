/** One shared palette. Every sprite and scene draws from these characters only. */
export const INK = {
  k: '#2a2733', // outline
  w: '#f7f8f4', W: '#c9d8e1', // snow
  n: '#34475c', N: '#263547', // night
  b: '#9db1c6', B: '#5a708a',
  g: '#244c3c', G: '#3f6e56', s: '#9eba9a', // pine
  r: '#b85c62', R: '#94434d', p: '#db9a94', P: '#f2d5cc', // berry
  y: '#eacb83', Y: '#c79a4b', l: '#f6e3b0', // butter
  o: '#d98a4e', O: '#b5683a', // fox, carrots, beaks
  q: '#b9794e', Q: '#935838', // gingerbread
  t: '#765747', T: '#4f3a32', c: '#cdb08f', C: '#a5826a', // bark
  e: '#f5ebd8', E: '#dcc9a6', // paper
  x: '#8c93a0', X: '#5d6472', // slate
} as const;

export type InkKey = keyof typeof INK;

/** Scarf colours a villager can wear. Sprites use 1 (light) and 2 (shadow). */
export const SCARVES = {
  cranberry: ['#b85c62', '#94434d'],
  evergreen: ['#3f6e56', '#244c3c'],
  butter: ['#eacb83', '#c79a4b'],
  midnight: ['#5a708a', '#34475c'],
  plum: ['#8b6a8c', '#64496a'],
  sage: ['#9eba9a', '#6f9070'],
} as const;

export type Scarf = keyof typeof SCARVES;
export const SCARF_NAMES = Object.keys(SCARVES) as Scarf[];
