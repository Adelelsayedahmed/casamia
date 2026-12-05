# Workflows

`seed/`: the create-if-missing steps used by `src/scripts/seed.ts`. Each finds its records by a
stable key (handle, name, ISO code) and adds only what is missing (FR-008).
