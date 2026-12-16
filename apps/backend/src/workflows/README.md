# Workflows

`seed/`: the create-if-missing steps used by `src/scripts/seed.ts`. Each finds its records by a
stable key (handle, name, ISO code) and adds only what is missing (FR-008).

`percent-off/`: "% off" on a sale price list (data-model.md D13). `plan.ts` holds the rules (money
code, 100% coverage); `index.ts` reads the list and the variants and saves through Medusa's
`batchPriceListPricesWorkflow`.
