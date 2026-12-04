import { createServer } from "node:http";
import crypto from "node:crypto";
import { fileURLToPath } from "url";
import { hostname } from "node:os";
import { server as wisp, logging } from "@mercuryworkshop/wisp-js/server";
import Fastify from "fastify";
import fastifyStatic from "@fastify/static";

import { scramjetPath } from "@mercuryworkshop/scramjet/path";
import { libcurlPath } from "@mercuryworkshop/libcurl-transport";
import { baremuxPath } from "@mercuryworkshop/bare-mux/node";

const publicPath = fileURLToPath(new URL("../public/", import.meta.url));

const PASSCODE = process.env.PASSCODE;
const SECRET = process.env.SECRET || crypto.randomBytes(32).toString("hex");
const TITLE = process.env.TITLE || "SAT Prep Planner";
const SESSION_HOURS = 12;

if (!PASSCODE) {
  console.error("Missing PASSCODE environment variable. Refusing to start unlocked.");
  process.exit(1);
}

const sha = (s) => crypto.createHash("sha256").update(s).digest();
const sign = (v) => crypto.createHmac("sha256", SECRET).update(v).digest("hex");

function makeSession() {
  const exp = Date.now() + SESSION_HOURS * 3600 * 1000;
  return `${exp}.${sign(String(exp))}`;
}

function validSession(rawReq) {
  const m = /(?:^|;\s*)s=([^;]+)/.exec(rawReq.headers.cookie || "");
  if (!m) return false;
  const [exp, sig] = m[1].split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const good = sign(exp);
  return sig.length === good.length &&
    crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}

const passcodeOk = (input) =>
  crypto.timingSafeEqual(sha(String(input)), sha(PASSCODE));

const attempts = new Map();
const clientIp = (req) =>
  (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
  req.socket.remoteAddress;

function tooMany(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter((t) => now - t < 600000);
  attempts.set(ip, list);
  return list.length >= 8;
}

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

const loginPage = (err) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#050505">
<title>${esc(TITLE)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{color-scheme:dark;--bg:#050505;--white:#f5f5f5;--muted:#858585;--line:#292929;--red:#ff4545;--mono:"JetBrains Mono",monospace}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;overflow:hidden;background:radial-gradient(ellipse at 50% -20%,#202020 0%,transparent 48%),#050505;color:var(--white);font-family:var(--mono)}
body:before{content:"";position:fixed;inset:0;pointer-events:none;opacity:.14;background-image:linear-gradient(#fff1 1px,transparent 1px),linear-gradient(90deg,#fff1 1px,transparent 1px);background-size:44px 44px;mask-image:linear-gradient(#000,transparent 85%)}
main{position:relative;min-height:100vh;padding:clamp(28px,8vw,110px);display:flex;flex-direction:column}
.topline{display:flex;align-items:center;gap:12px;color:#777;font-size:11px;letter-spacing:.14em;text-transform:uppercase}
.dot{width:7px;height:7px;border-radius:50%;background:#ddd;box-shadow:0 0 12px #fff8}
.hero{margin:auto auto 9vh;max-width:780px;width:100%;padding-top:7vh}
h1{margin:0;font-size:clamp(3.4rem,10vw,8rem);line-height:.98;font-weight:500;letter-spacing:-.105em}
h1 span{display:block}
.subtitle{margin-top:28px;color:#777;font-size:11px;letter-spacing:.14em;text-transform:uppercase}
.login{width:min(520px,100%);margin-top:auto}
.label{display:block;margin-bottom:12px;color:#aaa;font-size:12px;letter-spacing:.06em}
.field{display:flex;align-items:center;gap:12px;border-bottom:1px solid #555;padding:0 0 12px;transition:border-color .2s}
.field:focus-within{border-color:#eee}
.prompt{color:#777;font-size:18px}
input{width:100%;min-width:0;border:0;outline:0;background:transparent;color:#fff;font:500 19px var(--mono);letter-spacing:.16em}
input::placeholder{color:#555;letter-spacing:0}
.hint{min-height:20px;margin:12px 0 0;color:#777;font-size:11px}
.err{color:#ff7777}
@media(max-width:600px){main{padding:28px 22px}.hero{margin-bottom:14vh}h1{font-size:clamp(3rem,17vw,5rem)}input{font-size:16px}}
</style>
</head>
<body>
<main>
  <div class="topline"><span class="dot"></span> SAT PREP PLANNER <span>/</span> PRIVATE ACCESS</div>
  <section class="hero">
    <h1><span>SAT Prep</span><span>Planner</span></h1>
    <div class="subtitle">A focused workspace // access required</div>
  </section>
  <form class="login" method="POST" action="/login" autocomplete="off">
    <label class="label" for="passcode">LOGIN: ENTER ACCESS CODE</label>
    <div class="field"><span class="prompt">&gt;</span><input id="passcode" type="password" name="code" placeholder="••••••••" autocomplete="off" autofocus required maxlength="${PASSCODE.length}" data-code-length="${PASSCODE.length}"></div>
    <p class="hint ${err ? "err" : ""}" id="hint" aria-live="polite">${err ? esc(err) : "Awaiting authentication..."}</p>
  </form>
</main>
<script>
(() => {
  const overlay = document.createElement("div");
  overlay.setAttribute("aria-hidden", "true");
  Object.assign(overlay.style, {
    position: "fixed",
    inset: "0",
    background: "#ff0000",
    opacity: "0",
    zIndex: "2147483647",
    pointerEvents: "none",
    transition: "opacity 180ms ease"
  });
  document.body.appendChild(overlay);
  requestAnimationFrame(() => {
    overlay.style.opacity = "0.7";
    setTimeout(() => {
      overlay.style.opacity = "0";
      setTimeout(() => overlay.remove(), 220);
    }, 350);
  });
  console.info("[SATPrepPlanner] Login-page flash activated.");
})();
</script>
<script>
const form=document.querySelector(".login");
const input=document.getElementById("passcode");
const hint=document.getElementById("hint");
const expected=Number(input.dataset.codeLength);
let submitted=false;
input.addEventListener("input",()=>{
  if(submitted)return;
  if(input.value.length===expected){
    submitted=true;
    hint.textContent="Verifying access...";
    form.requestSubmit();
  }
});
</script>
</body>
</html>`;

logging.set_level(logging.NONE);
Object.assign(wisp.options, {
  allow_udp_streams: false,
  hostname_blacklist: [/example\.com/],
  dns_servers: ["1.1.1.3", "1.0.0.3"],
});

const fastify = Fastify({
  serverFactory: (handler) => {
    return createServer()
      .on("request", (req, res) => {
        res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
        res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
        handler(req, res);
      })
      .on("upgrade", (req, socket, head) => {
        if (!validSession(req)) {
          socket.end("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
          return;
        }
        if (req.url.endsWith("/wisp/")) wisp.routeRequest(req, socket, head);
        else socket.end();
      });
  },
});

fastify.addContentTypeParser(
  "application/x-www-form-urlencoded",
  { parseAs: "string", bodyLimit: 10000 },
  (req, body, done) => {
    try { done(null, Object.fromEntries(new URLSearchParams(body))); }
    catch (e) { done(e); }
  }
);

fastify.addHook("onRequest", async (req, reply) => {
  const path = req.url.split("?")[0];
  if (path === "/login") return;
  if (validSession(req.raw)) return;
  return reply.redirect("/login");
});

fastify.get("/login", async (req, reply) => {
  if (validSession(req.raw)) return reply.redirect("/");
  return reply.type("text/html").send(loginPage());
});

fastify.post("/login", async (req, reply) => {
  const ip = clientIp(req.raw);
  if (tooMany(ip)) {
    return reply.code(429).type("text/html").send(loginPage("Too many attempts. Try again later."));
  }
  const code = (req.body && req.body.code) || "";
  if (!passcodeOk(code)) {
    const list = attempts.get(ip) || [];
    list.push(Date.now());
    attempts.set(ip, list);
    return reply.code(401).type("text/html").send(loginPage("Incorrect passcode."));
  }
  const secure = req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
  reply.header("Set-Cookie",
    `s=${makeSession()}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_HOURS * 3600}${secure}`);
  return reply.redirect("/");
});

fastify.post("/logout", async (req, reply) => {
  reply.header("Set-Cookie", "s=; Max-Age=0; Path=/");
  return reply.redirect("/login");
});

fastify.register(fastifyStatic, { root: publicPath, decorateReply: true });
fastify.register(fastifyStatic, { root: scramjetPath, prefix: "/scram/", decorateReply: false });
fastify.register(fastifyStatic, { root: libcurlPath, prefix: "/libcurl/", decorateReply: false });
fastify.register(fastifyStatic, { root: baremuxPath, prefix: "/baremux/", decorateReply: false });

fastify.setNotFoundHandler((res, reply) =>
  reply.code(404).type("text/html").sendFile("404.html")
);

fastify.server.on("listening", () => {
  const address = fastify.server.address();
  console.log("Listening on:");
  console.log(`\thttp://localhost:${address.port}`);
  console.log(`\thttp://${hostname()}:${address.port}`);
  console.log(`\thttp://${address.family === "IPv6" ? `[${address.address}]` : address.address}:${address.port}`);
});

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
function shutdown() {
  console.log("SIGTERM signal received: closing HTTP server");
  fastify.close();
  process.exit(0);
}

let port = parseInt(process.env.PORT || "");
if (isNaN(port)) port = 8080;
fastify.listen({ port, host: "0.0.0.0" });
