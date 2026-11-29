import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { defineConfig } from "vite";

const src = resolve("src");
const build = () => spawnSync(process.execPath, ["src/build/build.ts", "--dev"], { stdio: "inherit" });

/** Dev server only: serves dist/, rebuilds it with the site's own build script when src/ changes, then reloads. */
export default defineConfig({
  root: "dist",
  // "mpa": missing files 404 instead of falling back to index.html.
  appType: "mpa",
  server: { port: 5173 },
  plugins: [{
    name: "site-build",
    configureServer(server) {
      build();
      server.watcher.add(src);
      server.watcher.on("change", (file) => {
        if (!resolve(file).startsWith(src)) return;
        build();
        server.ws.send({ type: "full-reload" });
      });
    },
  }],
});
