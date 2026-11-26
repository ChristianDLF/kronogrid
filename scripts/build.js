#!/usr/bin/env node
/* Sincroniza el backend y arma la demo de un solo archivo.
 *   node scripts/build.js
 * - apps-script/Handlers.gs  ← copia exacta de handlers.js (misma lógica en navegador y servidor)
 * - dist/kronogrid-demo.html ← index.html con config.js, handlers.js y app.js incrustados (modo demo)
 */
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

fs.writeFileSync(path.join(root, "apps-script/Handlers.gs"), read("handlers.js"));

let html = read("index.html");
const inline = (file, code) => {
  const tag = `<script src="${file}"></script>`;
  if (!html.includes(tag)) throw new Error("No encontré " + tag);
  html = html.replace(tag, () => "<script>\n" + code.replace(/<\/script/gi, "<\\/script") + "\n</script>");
};
inline("config.js", 'window.KRONOGRID_CONFIG = { API_URL: "", REFRESH_SECONDS: 30 };');
inline("handlers.js", read("handlers.js"));
inline("app.js", read("app.js"));
fs.mkdirSync(path.join(root, "dist"), { recursive: true });
fs.writeFileSync(path.join(root, "dist/kronogrid-demo.html"), html);
console.log("Listo: apps-script/Handlers.gs y dist/kronogrid-demo.html");
