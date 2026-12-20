import { viteSingleFile } from "vite-plugin-singlefile";
export default {
  root: "games/train-racer",
  base: "./",
  build: { outDir: "../../dist/games/train-racer", emptyOutDir: true },
  plugins: [viteSingleFile()],
};
