import { build } from "esbuild";
import fs from "node:fs";
const dir = "showcase";
fs.mkdirSync(dir, { recursive: true });
fs.cpSync("public/images", dir + "/images", { recursive: true });
fs.copyFileSync("app/icon.svg",dir+"/icon.svg");
fs.copyFileSync("portfolio/cover.jpg",dir+"/cover.jpg");
let css = "";
for (const [name, style] of [
  ["manrope", "normal"],
  ["lora", "normal"],
  ["lora", "italic"],
]) {
  const file = name + "-latin-wght-" + style + ".woff2";
  fs.copyFileSync(
    "node_modules/@fontsource-variable/" + name + "/files/" + file,
    dir + "/" + file,
  );
  css +=
    '@font-face{font-family:"' +
    name[0].toUpperCase() +
    name.slice(1) +
    ' Variable";src:url(' +
    file +
    ");font-weight:100 900;font-style:" +
    style +
    "}";
}
fs.cpSync("docs/licenses", dir + "/licenses", { recursive: true });
fs.writeFileSync(
  dir + "/style.css",
  css +
    fs.readFileSync("app/globals.css", "utf8") +
    fs.readFileSync("app/upgrade.css", "utf8"),
);
await build({
  stdin: {
    contents:
      "import {createRoot} from 'react-dom/client';import Store from './app/store';createRoot(document.getElementById('app')).render(<Store/>)",
    resolveDir: process.cwd(),
    loader: "tsx",
  },
  bundle: true,
  minify: true,
  jsx: "automatic",
  define: {
    "process.env.NEXT_PUBLIC_SANDBOX": '"yes"',
    "process.env.NODE_ENV": '"production"',
  },
  outfile: dir + "/app.js",
});
fs.writeFileSync(
  dir + "/index.html",
  '<!doctype html><html lang="en"><head><meta name="description" content="Explore 24 furniture designs, try guest checkout and manage the last chair in an interactive inventory demo."><meta name="theme-color" content="#455235"><meta property="og:title" content="Luma Store | Furniture and Lighting"><meta property="og:image" content="https://spqr2024.github.io/luma-store/cover.jpg"><link rel="icon" href="./icon.svg"><title>Luma Store · Interactive demo</title><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="./style.css"></head><body><div id="app"></div><script src="./app.js"></script></body></html>',
);
fs.writeFileSync(dir + "/.nojekyll", "");

const files = fs.readdirSync(dir);
const data = (file, type) =>
  "data:" +
  type +
  ";base64," +
  fs.readFileSync(dir + "/" + file).toString("base64");
const images = Object.fromEntries(
  fs
    .readdirSync(dir + "/images")
    .filter((x) => x.endsWith(".webp"))
    .map((x) => [x, data("images/" + x, "image/webp")]),
);
let styles = fs.readFileSync(dir + "/style.css", "utf8");
for (const f of files.filter((x) => x.endsWith(".woff2")))
  styles = styles.replaceAll(f, data(f, "font/woff2"));
const js = fs
  .readFileSync(dir + "/app.js", "utf8")
  .replace(/<\/script/gi, "<\\/script");
const license = fs
  .readdirSync(dir + "/licenses")
  .map((x) => fs.readFileSync(dir + "/licenses/" + x, "utf8"))
  .join("\n");
fs.mkdirSync(".local", { recursive: true });
fs.writeFileSync(
  ".local/Luma-Store-Demo.html",
  fs
    .readFileSync(dir + "/index.html", "utf8")
    .replace("./icon.svg",data("icon.svg","image/svg+xml"))
    .replace(/<link rel="stylesheet" [^>]*>/, () => "<style>" + styles + "</style>")
    .replace(
      '<script src="./app.js"></script>',
      () =>
        "<script>globalThis.lumaImages=" +
        JSON.stringify(images) +
        ";\n" +
        js +
        "\n</script><!--\n" +
        license.replaceAll("--", "- -") +
        "\n-->",
    ),
);
