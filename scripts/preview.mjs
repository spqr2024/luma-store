import { createServer } from "node:http";
import fs from "node:fs";
createServer((req, res) => {
  const file = req.url === "/" ? "index.html" : req.url.slice(1);
  if (
    !/^(images\/)?[\w-]+\.(html|css|js|webp|woff2|jpg|svg)$/.test(file) ||
    !fs.existsSync("showcase/" + file)
  ) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader(
    "Content-Type",
    {
      html: "text/html",
      js: "text/javascript",
      webp: "image/webp",
      jpg: "image/jpeg",
      svg: "image/svg+xml",
      css: "text/css",
      woff2: "font/woff2",
    }[file.split(".").pop()],
  );
  fs.createReadStream("showcase/" + file).pipe(res);
}).listen(3181, "127.0.0.1", () =>
  console.log("Sandbox at http://127.0.0.1:3181/"),
);
