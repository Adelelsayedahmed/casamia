// Reports left/right Tailwind classes that eslint-plugin-rtl-friendly 0.5.1 does not: bare
// border-l/r, bare rounded corners, float and clear (research R8; found by test/rtl.test.ts).
// Each has a logical class that mirrors in Arabic (right to left).

/** Physical class → its logical Tailwind 4 class. */
const LOGICAL = {
  "border-l": "border-s",
  "border-r": "border-e",
  "rounded-l": "rounded-s",
  "rounded-r": "rounded-e",
  "rounded-tl": "rounded-ss",
  "rounded-tr": "rounded-se",
  "rounded-bl": "rounded-es",
  "rounded-br": "rounded-ee",
  "float-left": "float-start",
  "float-right": "float-end",
  "clear-left": "clear-start",
  "clear-right": "clear-end",
};

/**
 * The parts of a JSX attribute this rule reads.
 * @typedef {{ type: string, value?: unknown, quasis?: { value: { raw: string } }[],
 *   expression?: AttrValue }} AttrValue
 * @typedef {{ name: { name: unknown }, value: AttrValue | null,
 *   loc: import("eslint").AST.SourceLocation }} JsxAttribute
 */

/**
 * The class list's text: a string, or the fixed parts of a template literal.
 * @param {AttrValue | null | undefined} node
 * @returns {string[]}
 */
function classTexts(node) {
  if (typeof node?.value === "string" && node.type === "Literal") return [node.value];
  return (node?.quasis ?? []).map((q) => q.value.raw);
}

/** @type {import("eslint").Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: { description: "Use logical (start/end) Tailwind classes instead of left/right ones" },
    messages: { physical: '"{{physical}}" does not mirror in Arabic; use "{{logical}}".' },
    schema: [],
  },
  create(context) {
    return {
      /** @param {import("eslint").Rule.Node} estreeNode */
      JSXAttribute(estreeNode) {
        // ESLint types its nodes from estree, which has no JSX; read the JSX fields we need.
        const node = /** @type {JsxAttribute} */ (/** @type {unknown} */ (estreeNode));
        if (node.name.name !== "className" && node.name.name !== "class") return;
        const value = node.value?.expression ?? node.value;
        for (const text of classTexts(value)) {
          for (const token of text.split(/\s+/)) {
            const variants = token.slice(0, token.lastIndexOf(":") + 1);
            const logical =
              LOGICAL[/** @type {keyof typeof LOGICAL} */ (token.slice(variants.length))];
            if (logical) {
              context.report({
                loc: node.loc,
                messageId: "physical",
                data: { physical: token, logical: variants + logical },
              });
            }
          }
        }
      },
    };
  },
};

export default rule;
