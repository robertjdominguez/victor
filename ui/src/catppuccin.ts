// Catppuccin Mocha, by token name — the dark flavor; the other
// flavors (Latte, Frappé, Macchiato) live in the same shape, so a
// flavor is a choice, not a rewrite. Everything the web speaks in
// this tone comes from these tokens: the Mantine theme is built out
// of them (src/providers.tsx), and the remaining chrome
// (app/globals.css) uses the same values.
export const mocha = {
  rosewater: "#f5c2e7",
  flamingo: "#f38ba8",
  pink: "#f2cdcd",
  red: "#f38ba8",
  maroon: "#eba0ac",
  mauve: "#cba6f7",
  blue: "#89b4fa",
  sapphire: "#74c7ec",
  skyy: "#89dceb",
  sage: "#94e2d5",
  green: "#a6e3a1",
  yellow: "#f9e2af",
  peach: "#fab387",
  text: "#cdd6f4",
  subtext1: "#bac2de",
  subtext0: "#a6adc8",
  overlay2: "#6c7086",
  overlay1: "#7f849c",
  overlay0: "#9399b2",
  surface2: "#585b70",
  surface1: "#45475a",
  surface0: "#313244",
  base: "#181825",
  mantle: "#1e1e2e",
  crust: "#11111b",
} as const;

/** Mantine 9 speaks its colors as a tuple of at least ten shades. */
export type MantineColorShades = readonly [
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  ...string[],
];

/** Catppuccin accents are flat; Mantine colors are ten-shade ramps
 *  (and Mantine picks its button text color from the shade). Anchor
 *  the ramp at shade 7 — the accent itself — lighting toward the text
 *  through shade 0 and darkening toward the crust through shade 9: a
 *  quiet ramp that keeps the accent's hue and reads on both schemes. */
export function ramp(accent: string): MantineColorShades {
  const toRgb = (hex: string): [number, number, number] => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
  const toHex = ([r, g, b]: [number, number, number]): string =>
    "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
  const mix = (
    a: [number, number, number],
    b: [number, number, number],
    t: number,
  ): [number, number, number] =>
    a.map((v, i) => Math.round(v + (b[i] - v) * t)) as [number, number, number];

  const c = toRgb(accent);
  const light = toRgb(mocha.text);
  const dark = toRgb(mocha.crust);
  const shades = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) =>
    n <= 7
      ? toHex(mix(c, light, (7 - n) / 7))
      : toHex(mix(c, dark, (n - 7) / 2)),
  );
  return shades as unknown as MantineColorShades;
}
