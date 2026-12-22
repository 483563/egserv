const http = require("http");
const WebSocket = require("ws");
const Jimp = require("jimp");

const TARGET_URL = "wss://eagler263.eagler.host";
const PORT = process.env.PORT || 8080;

const SERVER_NAME = "Queebis Server";
const SERVER_DESCRIPTION = "A totally EPIC server that is cool and also Queebis";
const ICON_URL = "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTmBZVmcWkUpoeSS68KUbQoc9pb246ant3RQ5Wp0ghQe5l6TEmE2WgZlg4:https://m.media-amazon.com/images/I/71po4dnIH4L.jpg&s=10";

let iconBuffer = null;

// Download and convert the image to a 64x64 raw RGBA buffer on startup (Eaglercraft MOTD format)
async function loadIcon() {
  try {
    const image = await Jimp.read(ICON_URL);
    image.resize(64, 64);
    const rgba = Buffer.alloc(64 * 64 * 4);
    image.scan(0, 0, 64, 64, function (x, y, idx) {
      rgba[idx + 0] = this.bitmap.data[idx + 0]; // R
      rgba[idx + 1] = this.bitmap.data[idx + 1]; // G
      rgba[idx + 2] = this.bitmap.data[idx + 2]; // B
      rgba[idx + 3] = this.bitmap.data[idx + 3]; // A
    });
    iconBuffer = rgba;
    console.log("Loaded 64x64 server icon from URL.");
  } catch (err) {
    console.error("Could not load icon:", err.message);
  }
}

loadIcon();

const server = http.createServer((req, res) => {
  res.writeHead(200);
  res.end("Relay running");
});

const wss = new WebSocket.Server({ server });

wss.on("connection", (clientWs) => {
  let isMotdPing = false;
  let upstreamWs = null;
  const pendingMessages = [];

  clientWs.on("message", (data, isBinary) => {
    // Intercept Eaglercraft's "Accept: MOTD" ping request
    if (!isBinary && data.toString().trim() === "Accept: MOTD") {
      isMotdPing = true;

      const motdPayload = JSON.stringify({
        name: SERVER_NAME,
        brand: "Queebis Relay",
        vers: "EaglerXBungee",
        cracked: true,
        time: Date.now(),
        uuid: "00000000-0000-0000-0000-000000000000",
        type: "motd",
        data: {
          cache: true,
          motd: [SERVER_NAME, SERVER_DESCRIPTION],
          icon: Boolean(iconBuffer),
          online: 0,
          max: 20,
          players: []
        }
      });

      clientWs.send(motdPayload);
      if (iconBuffer) {
        clientWs.send(iconBuffer, { binary: true });
      }
      clientWs.close();
      return;
    }

    if (isMotdPing) return;

    // Normal game connection: open upstream relay to eagler.host
    if (!upstreamWs) {
      upstreamWs = new WebSocket(TARGET_URL, {
        headers: {
          "Origin": "https://eagler263.eagler.host",
          "User-Agent": "Mozilla/5.0"
        }
      });

      upstreamWs.on("open", () => {
        console.log("Connected to upstream:", TARGET_URL);
        while (pendingMessages.length > 0) {
          const msg = pendingMessages.shift();
          upstreamWs.send(msg.data, { binary: msg.isBinary });
        }
      });

      upstreamWs.on("message", (upData, upIsBinary) => {
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(upData, { binary: upIsBinary });
        }
      });

      upstreamWs.on("error", (err) => {
        console.error("Upstream error:", err.message);
        clientWs.close();
      });

      upstreamWs.on("close", (code, reason) => {
        console.log(`Upstream closed: ${code} ${reason.toString()}`);
        clientWs.close();
      });
    }

    if (upstreamWs.readyState === WebSocket.OPEN) {
      upstreamWs.send(data, { binary: isBinary });
    } else if (upstreamWs.readyState === WebSocket.CONNECTING) {
      pendingMessages.push({ data, isBinary });
    }
  });

  clientWs.on("close", () => {
    if (upstreamWs) upstreamWs.close();
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Relay listening on port ${PORT}`);
});
