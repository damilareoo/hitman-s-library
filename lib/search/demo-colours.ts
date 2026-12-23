// lib/search/demo-colours.ts
// The colours the Pro page's demo runs (lib/read/pro-sample.ts) and Refine
// offers as a start (components/refine.tsx). Each matches dozens of sites in
// the library, so a first pick never comes back empty.
export const DEMO_COLOURS = [
  { hex: '#ff4f00', name: 'Vermilion' },
  { hex: '#2f5bff', name: 'Cobalt' },
  { hex: '#1f8a4c', name: 'Green' },
  { hex: '#f2c94c', name: 'Yellow' },
  { hex: '#7c3aed', name: 'Violet' },
] as const

/** Refine's starting swatches: the demo colours plus near-black and cream. */
export const REFINE_STARTERS = [
  ...DEMO_COLOURS,
  { hex: '#111111', name: 'Near black' },
  { hex: '#f5f1e8', name: 'Cream' },
] as const
