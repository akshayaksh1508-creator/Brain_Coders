import { defineConfig } from "vite";
export default defineConfig(({ mode }) => ({
  build: {
    outDir: mode === "windows" ? "release/public" : "dist",
    emptyOutDir: true,
    // The Windows server only serves files that its page names.
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
  esbuild: { jsx: "automatic" },
}));
