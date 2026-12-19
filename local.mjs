import { createServer } from "node:net";
import { createServer as dev, preview } from "vite";
const host = "127.0.0.1";
export async function localPort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.on("error", (e) => {
      if (e.code !== "EACCES") return reject(e);
      console.warn(
        "Windows reserved 4719. Using 14719.",
      );
      resolve(14719);
    });
    probe.listen(4719, host, () => probe.close(() => resolve(4719)));
  });
}
export async function startLocal(production = true) {
  const config = { host, port: Number(process.env.FLOW_PORT) || await localPort(), strictPort: true };
  const app = production
    ? await preview({ preview: config })
    : await dev({ server: config });
  if (!production) await app.listen();
  const url = "http://" + host + ":" + app.httpServer.address().port;
  console.log(url);
  return { app, url };
}
if (["dev", "preview"].includes(process.argv[2]))
  await startLocal(process.argv[2] === "preview");
