import { defineWorkspaceConfig } from "../../vitest.shared.ts";

export default defineWorkspaceConfig({ coverageInclude: ["index.js", "rules/**/*.js"] });
