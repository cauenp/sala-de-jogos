// Transforma as artes (vitrine/arte/*.svg) nas capas em WebP que o site usa.
//   node vitrine/ferramentas/capas.js            → todas
//   node vitrine/ferramentas/capas.js truco bar  → só essas
// Precisa do Playwright e do Pillow (pip install pillow). O site no ar não usa nada disto.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");

const RAIZ = path.join(__dirname, ".."), TAMANHOS = [["", 480, 270, 80], ["-g", 1280, 720, 78]];
const PARA_WEBP = "import sys;from PIL import Image;a,b,l,h,q=sys.argv[1:];Image.open(a).convert('RGB').resize((int(l),int(h)),Image.LANCZOS).save(b,'WEBP',quality=int(q),method=6)";

(async () => {
  const pedidos = process.argv.slice(2);
  const artes = fs.readdirSync(path.join(RAIZ, "arte")).filter((a) => a.endsWith(".svg")).map((a) => a.slice(0, -4)).filter((id) => !pedidos.length || pedidos.includes(id));
  const letra = fs.readFileSync(path.join(RAIZ, "fontes/letreiro.woff2")).toString("base64");
  const navegador = await chromium.launch(), pagina = await navegador.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  const provisorio = fs.mkdtempSync(path.join(os.tmpdir(), "capas-"));
  for (const id of artes) {
    const svg = fs.readFileSync(path.join(RAIZ, "arte", id + ".svg"), "utf8");
    await pagina.setContent(`<style>@font-face{font-family:Letreiro;src:url(data:font/woff2;base64,${letra})}*{margin:0}body{background:#090c1c}svg{display:block;width:1280px;height:720px}</style>${svg}`);
    await pagina.evaluate(() => document.fonts.load("40px Letreiro").then(() => document.fonts.ready));
    const png = path.join(provisorio, id + ".png");
    await pagina.screenshot({ path: png });
    for (const [sufixo, l, h, q] of TAMANHOS) {
      const destino = path.join(RAIZ, "capas", id + sufixo + ".webp");
      execFileSync("python3", ["-c", PARA_WEBP, png, destino, l, h, q].map(String));
      console.log(path.relative(process.cwd(), destino), (fs.statSync(destino).size / 1024).toFixed(1) + " KB");
    }
  }
  fs.rmSync(provisorio, { recursive: true });
  await navegador.close();
})();
