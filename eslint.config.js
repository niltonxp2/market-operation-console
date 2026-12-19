//  @ts-check

import { tanstackConfig } from "@tanstack/eslint-config"
import reactHooks from "eslint-plugin-react-hooks"

export default [
  ...tanstackConfig,
  reactHooks.configs.flat["recommended-latest"],
  {
    rules: {
      "import/no-cycle": "off",
      "import/order": "off",
      "import/consistent-type-specifier-style": "off",
      "sort-imports": "off",
      "@typescript-eslint/array-type": "off",
      "@typescript-eslint/require-await": "off",
      "pnpm/json-enforce-catalog": "off",
    },
  },
  {
    // shadcn primitives are generated; keep them byte-compatible with the CLI diff workflow.
    files: ["src/components/ui/**"],
    rules: {
      "@typescript-eslint/consistent-type-imports": "off",
      "@typescript-eslint/no-unnecessary-condition": "off",
      "@typescript-eslint/no-unnecessary-type-assertion": "off",
      "no-shadow": "off",
    },
  },
  {
    ignores: [
      ".agents/**",
      ".scratch/**",
      "eslint.config.js",
      ".prettierrc",
      ".output/**",
      "frontend-assignment-starter-pack/**",
      "src/routeTree.gen.ts",
      "scripts/**",
      "playwright-report/**",
      "test-results/**",
    ],
  },
]
