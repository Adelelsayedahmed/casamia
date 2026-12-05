// Unmount rendered components after each test.
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
// next-intl's server build loads the request config (next-intl/config → src/i18n/request.ts),
// which itself imports next-intl's server build. Next's bundler handles that loop; Vitest needs
// the config loaded first.
import "@/i18n/request";

afterEach(() => {
  cleanup();
});
