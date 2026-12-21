import { fileURLToPath } from "node:url";
import inertia from "@inertiajs/vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import laravel from "laravel-vite-plugin";
import { defineConfig, lazyPlugins } from "vite-plus";

export default defineConfig(({ isSsrBuild }) => ({
  lint: {
    ignorePatterns: [
      "public/**",
      "public/build/**",
      "bootstrap/ssr/**",
      "storage/**",
      "target/**",
      ".agents/**",
      "resources/js/**/*.test.ts",
    ],
    options: { denyWarnings: true, typeAware: true, typeCheck: true },
  },
  fmt: {
    printWidth: 100,
    tabWidth: 2,
    singleQuote: false,
    ignorePatterns: [
      "**/*.md",
      "resources/views/**",
      "resources/js/**/*.test.ts",
      "public/build/**",
      ".agents/**",
    ],
  },
  resolve: {
    alias: {
      "#": fileURLToPath(new URL("./resources/js", import.meta.url)),
    },
  },
  plugins: lazyPlugins(() => [
    laravel({
      input: "resources/js/app.tsx",
      refresh: ["resources/views/**"],
      detectTls: false,
    }),
    inertia(),
    react(),
    tailwindcss(),
  ]),
  ssr: isSsrBuild ? { noExternal: true } : undefined,
  server: {
    host: "127.0.0.1",
    port: 5173,
    watch: { ignored: ["**/storage/**", "**/target/**"] },
  },
}));
