import { RuleTester } from "eslint";
import { describe, it } from "vitest";
import rule from "../../rules/no-physical-classes.js";

// T072, research R8: the left/right classes eslint-plugin-rtl-friendly 0.5.1 misses (found by
// test/rtl.test.ts and a probe of the plugin): bare border-l/r, bare rounded corners, float and
// clear. Each has a logical Tailwind 4 class that mirrors in Arabic.
RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
});

const jsx = (value: string) => `const a = <div className=${value} />;`;

tester.run("no-physical-classes", rule, {
  valid: [
    jsx('"border-s border-e rounded-s rounded-ee float-start clear-end"'),
    jsx('"border-l-2 rounded-tl-lg"'), // left to eslint-plugin-rtl-friendly
    jsx('"border-x origin-left"'),
    jsx("{`flex ${gap} border-s`}"),
    jsx("{classes}"),
    jsx("{42}"),
    'const a = <div id="border-l" />;',
    "const a = <div className />;",
  ],
  invalid: [
    ...[
      ["border-l", "border-s"],
      ["border-r", "border-e"],
      ["rounded-l", "rounded-s"],
      ["rounded-r", "rounded-e"],
      ["rounded-tl", "rounded-ss"],
      ["rounded-tr", "rounded-se"],
      ["rounded-bl", "rounded-es"],
      ["rounded-br", "rounded-ee"],
      ["float-left", "float-start"],
      ["float-right", "float-end"],
      ["clear-left", "clear-start"],
      ["clear-right", "clear-end"],
    ].map(([physical, logical]) => ({
      code: jsx(`"p-2 ${physical ?? ""}"`),
      errors: [{ messageId: "physical", data: { physical, logical } }],
    })),
    {
      code: jsx('"desktop:border-l hover:float-right"'),
      errors: [
        {
          messageId: "physical",
          data: { physical: "desktop:border-l", logical: "desktop:border-s" },
        },
        {
          messageId: "physical",
          data: { physical: "hover:float-right", logical: "hover:float-end" },
        },
      ],
    },
    {
      code: jsx("{`flex border-r ${extra}`}"),
      errors: [{ messageId: "physical", data: { physical: "border-r", logical: "border-e" } }],
    },
    {
      code: 'const a = <div class="clear-left" />;',
      errors: [{ messageId: "physical", data: { physical: "clear-left", logical: "clear-start" } }],
    },
  ],
});
