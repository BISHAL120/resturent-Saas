import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // eslint-plugin-react@7.37.5 (pulled in transitively) is incompatible with
  // ESLint v10 — every rule throws `getFilename is not a function` from the
  // rule loader. Disable the whole plugin prefix until it ships a fix; the
  // Next config's other rules still cover JSX a11y & hooks.
  {
    rules: {
      "react/": "off",
      // Style-only rule: apostrophes inside JSX text are valid content.
      "react/no-unescaped-entities": "off",
      // The legacy storefront/theme components hydrate client state in effects
      // and are removed in the storefront consolidation phase. Keep these as
      // warnings so new code does not add more of them.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Local Playwright browser cache installed by `pnpm test:e2e:install`.
    ".cache/**",
    "test-results/**",
    "playwright-report/**",
  ]),
]);

export default eslintConfig;
