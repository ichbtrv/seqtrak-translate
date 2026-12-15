import js from "@eslint/js"
import reactHooks from "eslint-plugin-react-hooks"
import { defineConfig, globalIgnores } from "eslint/config"
import globals from "globals"
import tseslint from "typescript-eslint"

export default defineConfig([
  globalIgnores([
    "out/**",
    "dist/**",
    // Runs inside Max for Live (CommonJS Node and the ES5 [js] engine), not in the app.
    "bridge/**",
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  { files: ["src/**/*.{ts,tsx}"], extends: [reactHooks.configs.flat.recommended], languageOptions: { globals: globals.browser } },
  { files: ["electron/**", "scripts/**", "*.config.*"], languageOptions: { globals: globals.node } },
  // Preloaded into the page.
  { files: ["scripts/screenshots/fake-midi.cjs"], languageOptions: { globals: globals.browser } },
])
