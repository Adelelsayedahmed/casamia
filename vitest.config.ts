import { defineWorkspaceConfig } from "./vitest.shared.ts";

// Root-level scripts (`scripts/*`). Gate fixtures in `scripts/fixtures/` are test data and are
// neither run as tests nor measured.
export default defineWorkspaceConfig({
  coverageInclude: ["scripts/*.{ts,mjs}"],
  testInclude: ["scripts/*.test.ts"],
});
