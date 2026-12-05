import { defineWorkspaceConfig } from "../../vitest.shared.ts";

// This package holds only JSON presets and has no `src/`: there is no code to measure, and its
// tests check the presets by compiling sample files with them.
export default defineWorkspaceConfig({ coverageInclude: ["src/**/*.{ts,js}"] });
