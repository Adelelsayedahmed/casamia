/** The site under test. E2E_PORT lets several copies of the repo be tested on one computer. */
export const BASE_URL = `http://localhost:${process.env.E2E_PORT ?? "3200"}`;
