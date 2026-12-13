import type { ArcadeGameInfo } from "./types.js";

export const ARCADE_CATALOG: readonly ArcadeGameInfo[] = [
  {
    id: "volt-rail",
    title: "Volt Rail",
    blurb: "A neon hover-bike. Thread the open lane, grab the sparks, and don't kiss the rails.",
    how: "The bike moves itself. Sparks score. A rail hit docks you. The cleaner, richer run wins.",
    controls: "Up and down change lanes. Space or J boosts.",
    palette: { sky: "#07081a", accent: "#3dfff2", player: "#f4f7ff", wash: "#ff2bd6" },
  },
  {
    id: "nova-break",
    title: "Nova Break",
    blurb: "A glass fighter in a live starfield. Break the crystals. Slip the comets.",
    how: "Shots only score on crystals. A comet clips your shield. Clear the field for a time bonus.",
    controls: "Arrows or WASD to fly. Space or J fires.",
    palette: { sky: "#05060f", accent: "#8eb4ff", player: "#e8f6ff", wash: "#ffb703" },
  },
  {
    id: "ember-run",
    title: "Ember Run",
    blurb: "Sprint the lava shelves at dusk. Pocket the cinders. Make the last arch.",
    how: "Same shelves for both players. Cinders, distance, and a clean finish decide it.",
    controls: "Arrows or A/D to run. Space or J to jump.",
    palette: { sky: "#2a0d12", accent: "#ffb020", player: "#ffe7c2", wash: "#ff4d1c" },
  },
  {
    id: "pool-deck",
    title: "Pool Deck Derby",
    blurb: "Race the wet deck. Jump the pools, slip past the chairs, hit the far cabana.",
    how: "Both players run the same seeded deck. Farther, or a faster finish, takes the stake.",
    controls: "Arrows or A/D to run. Space or J to jump.",
    palette: { sky: "#8fd4ee", accent: "#f2c14e", player: "#ff5d73", wash: "#1477a8" },
  },
  {
    id: "night-hunt",
    title: "Night Hunt",
    blurb: "A one-minute brush hunt. Drop quarry. Leave the purple decoys alone.",
    how: "Shots only count in front of you. Clean hits score; decoys dock you.",
    controls: "Arrows or WASD to move. Space or J to shoot.",
    palette: { sky: "#101820", accent: "#f2c14e", player: "#e7f6ff", wash: "#1c3d2e" },
  },
  {
    id: "cloud-run",
    title: "Cloud Run",
    blurb: "Flap a small plane through a cloud course and reach the last gate.",
    how: "Rings add score. Storm cores end the run. The farther flyer wins.",
    controls: "Space or J flaps. Up and down trim. Right boosts a little.",
    palette: { sky: "#b9e2ff", accent: "#ffe56b", player: "#ff7a59", wash: "#ffffff" },
  },
  {
    id: "canyon-drift",
    title: "Canyon Drift",
    blurb: "The canyon pulls you forward. Thread the gaps and miss the walls.",
    how: "Each gate you clear adds to the stake score. A wall ends the drift.",
    controls: "Up and down, or W/S. The course moves you.",
    palette: { sky: "#f3d2a2", accent: "#7dffa1", player: "#241c18", wash: "#c9845a" },
  },
  {
    id: "lantern-dive",
    title: "Lantern Dive",
    blurb: "Swim a dark pool, gather lanterns, sip bubbles, and find the exit.",
    how: "Air drains the whole way. Eels steal more. The richer dive wins.",
    controls: "Arrows or WASD to swim.",
    palette: { sky: "#06324a", accent: "#ffd56a", player: "#d7fff1", wash: "#0a4a66" },
  },
  {
    id: "rooftop-dash",
    title: "Rooftop Dash",
    blurb: "Jump a short skyline. Pocket the coins. Don't miss the last roof.",
    how: "Same roofs for both players. Distance, coins, and a clean finish decide it.",
    controls: "Arrows or A/D to run. Space or J to jump.",
    palette: { sky: "#1b2240", accent: "#ffd15c", player: "#ff5d8f", wash: "#3a4258" },
  },
  {
    id: "meteor-garden",
    title: "Meteor Garden",
    blurb: "Pick the starfruit in a tiny garden while meteors comb the sky.",
    how: "Fruit scores. A direct hit knocks points off and stuns you.",
    controls: "Arrows or WASD to move.",
    palette: { sky: "#160c28", accent: "#ff4d8d", player: "#b8ff7a", wash: "#2a1848" },
  },
  {
    id: "tide-jump",
    title: "Tide Jump",
    blurb: "Hop pier posts while the tide climbs. The buoy is the whole point.",
    how: "Later posts sit higher. Reach the buoy, or get farther than the other player.",
    controls: "Arrows or A/D to run. Space or J to jump.",
    palette: { sky: "#d7f3ff", accent: "#ff5a5a", player: "#203040", wash: "#2f7ea8" },
  },
];

export function arcadeGameInfo(id: string): ArcadeGameInfo | undefined {
  return ARCADE_CATALOG.find((game) => game.id === id);
}
