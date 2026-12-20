import { mkdir } from "node:fs/promises";
import { build } from "esbuild";

await mkdir("plugin/server", { recursive: true });
await build({
  entryPoints: ["src/stdio.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  outfile: "plugin/server/humanitus-mcp.mjs",
});
console.log("Humanitus plugin bundle written to plugin/server/humanitus-mcp.mjs");
