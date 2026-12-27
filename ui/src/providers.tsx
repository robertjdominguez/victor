"use client";

import type * as React from "react";
import { MantineProvider, createTheme } from "@mantine/core";
import "@mantine/core/styles.css";

import { mocha, ramp } from "./catppuccin";
import type { MantineColorShades } from "./catppuccin";

// The web's tone: Catppuccin Mocha, worn through Mantine. The neutral
// steps are Mocha's surface and overlay chain; the accents are the flat
// Catppuccin hues, each stretched into Mantine's ten-shade ramp (see
// src/catppuccin.ts).
const theme = createTheme({
  white: mocha.text,
  black: mocha.crust,
  primaryColor: "blue",
  colors: {
    gray: [
      mocha.text,
      mocha.overlay0,
      mocha.overlay1,
      mocha.overlay2,
      mocha.surface2,
      mocha.surface1,
      mocha.surface0,
      mocha.mantle,
      mocha.base,
      mocha.crust,
    ] as MantineColorShades,
    red: ramp(mocha.red),
    pink: ramp(mocha.pink),
    grape: ramp(mocha.mauve),
    blue: ramp(mocha.blue),
    cyan: ramp(mocha.skyy),
    teal: ramp(mocha.sage),
    green: ramp(mocha.green),
    lime: ramp(mocha.green),
    yellow: ramp(mocha.yellow),
    orange: ramp(mocha.peach),
  },
});

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MantineProvider theme={theme} defaultColorScheme="dark">
      {children}
    </MantineProvider>
  );
}
