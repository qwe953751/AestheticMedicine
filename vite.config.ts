/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  base: "/",
  // Skill 附檔含 node:test 測試，只跑本專案的 tests/。
  test: { dir: "tests" },
});
