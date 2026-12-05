# Gate fixtures

Test data for `scripts/gates.test.ts`. `clean/` is a tiny package that passes every gate; each
other folder holds only the files that differ from `clean/` and breaks exactly one gate. These
files are deliberately broken, so the repository's own lint, typecheck, Prettier and tests leave
this folder out.
