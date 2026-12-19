import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  base: "./",
  publicDir: false,
  plugins: [viteSingleFile()],
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
});
