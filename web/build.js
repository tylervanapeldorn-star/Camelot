#!/usr/bin/env node
// Camelot browser build: glues web/src/*.js into one self-contained HTML file, then plays headless test games.
//
//   node web/build.js                      build + 3 test games (seeds 1-3)        <- the normal command
//   node web/build.js --games 5 --days 20  more / longer test games
//   node web/build.js --no-test            build only
//   node web/build.js --publish            also copy the builds to /mnt/project-files (share/Camelot.html, camelot-web/index.html)
//   node web/build.js --import FILE.html   split a single-file build (e.g. one edited elsewhere) back into web/src
//
// Outputs: web/dist/Camelot.html (the one-click copy for players) and web/dist/index.html (the artifact copy).
// The source files are plain slices of one script, concatenated in PARTS order inside one { } block, so they share
// one scope: no imports or exports. Each part begins at its anchor line, which --import uses to re-split.
const fs = require("fs"), path = require("path");

const SRC = path.join(__dirname, "src"), DIST = path.join(__dirname, "dist");
const PARTS = [   // [file, first line of that part]
  ["01_settings.js",        "// ============================================================ settings"],
  ["02_core.js",            "// ============================================================ simulation"],
  ["03_camps.js",           "// ---- rival camps"],
  ["04_social.js",          "// ---- personality and relationships"],
  ["05_steward.js",         "// ---- the steward"],
  ["06_trade_tech.js",      "// ---- neighbouring communities"],
  ["07_world.js",           "class World{"],
  ["08_input.js",           "// ============================================================ rendering and input"],
  ["09_render_terrain.js",  "// ============================================================ detailed renderer"],
  ["10_render_buildings.js","// ---- buildings"],
  ["11_render_people.js",   "// ---- people"],
  ["12_ui.js",              "const JOB_NAME="],
  ["13_screens_loop.js",    "// ---- tech tree screen"],
];
const MARK = "@@GAME@@\n";
const SHARE_TITLE = "Camelot: From Nothing";
const PUBLISH = { "Camelot.html": "/mnt/project-files/share/Camelot.html", "index.html": "/mnt/project-files/camelot-web/index.html" };

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };

// ---- split one built file into page.html + parts
function importFile(file) {
  const html = fs.readFileSync(file, "utf8");
  const open = html.indexOf("<script>\n{\n"), close = html.lastIndexOf("}\n</script>");
  if (open < 0 || close < 0) throw new Error("can't find the <script>{ ... }</script> block");
  const head = html.slice(0, open + "<script>\n{\n".length), tail = html.slice(close);
  const lines = html.slice(head.length, close).split("\n"); lines.pop();   // body ends with "\n"
  const starts = PARTS.map(([f, a]) => {
    const i = lines.findIndex(l => l.startsWith(a));
    if (i < 0) throw new Error(`anchor for ${f} not found: ${a}`);
    return i;
  });
  if (starts[0] !== 0) throw new Error("the script must begin with the settings anchor");
  starts.forEach((s, i) => { if (i && s <= starts[i - 1]) throw new Error(`anchors out of order at ${PARTS[i][0]}`); });
  fs.mkdirSync(SRC, { recursive: true });
  for (const f of fs.readdirSync(SRC)) if (f.endsWith(".js")) fs.unlinkSync(path.join(SRC, f));
  PARTS.forEach(([f], i) => fs.writeFileSync(path.join(SRC, f), lines.slice(starts[i], starts[i + 1] ?? lines.length).join("\n") + "\n"));
  // the page shell keeps the artifact head (title + search meta); the share copy is derived from it
  fs.writeFileSync(path.join(SRC, "page.html"), head.replace(/<title>[^<]*<\/title>/, "<title>Camelot prototype</title>") + MARK + tail);
  console.log(`imported ${file} into ${PARTS.length} parts in web/src`);
}

// ---- build
function build() {
  const page = fs.readFileSync(path.join(SRC, "page.html"), "utf8");
  if (!page.includes(MARK)) throw new Error("page.html lost its @@GAME@@ line");
  const game = PARTS.map(([f]) => fs.readFileSync(path.join(SRC, f), "utf8")).join("");
  const artifact = page.replace(MARK, () => game);
  const share = artifact.replace(/<title>[^<]*<\/title>/, `<title>${SHARE_TITLE}</title>`).replace(/<meta name="claude:search"[^>]*>\n/, "");
  fs.mkdirSync(DIST, { recursive: true });
  fs.writeFileSync(path.join(DIST, "index.html"), artifact);
  fs.writeFileSync(path.join(DIST, "Camelot.html"), share);
  const kb = n => (n / 1024).toFixed(0) + " KB";
  console.log(`built web/dist/Camelot.html (${kb(share.length)}) and web/dist/index.html from ${PARTS.length} parts`);
  return path.join(DIST, "Camelot.html");
}

// ---- headless test games: the steward plays (upgrades the hall and researches whenever it can, like selftest.py)
async function test(file, games, days) {
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  const errors = [], results = [];
  try {
    await Promise.all(Array.from({ length: games }, (_, i) => i + 1).map(async seed => {   // games run side by side
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      page.on("pageerror", e => errors.push(`seed ${seed}: ${e.message}`));
      page.on("console", m => { if (m.type() === "error") errors.push(`seed ${seed} console: ${m.text()}`); });
      // a seeded Math.random, so a seed replays the same game
      await page.addInitScript(s => { let st = 1;
        window.__reseed = () => { st = s * 2654435761 >>> 0 || 1; };
        window.__reseed(); Math.random = () => { st = (Math.imul(st, 1664525) + 1013904223) >>> 0; return st / 4294967296; }; }, seed);
      await page.goto("file://" + path.resolve(file));
      await page.waitForFunction(() => window.__camelot);
      // let the real game loop run (render + UI) for a bit at x8 with the help screen closed
      await page.evaluate(() => { const { G } = window.__camelot; G.help = false; G.speed_i = 3; });
      await page.waitForTimeout(3000);
      const r = await page.evaluate(days => {
        window.__reseed();   // the test game itself replays exactly for a seed
        const { S, World } = window.__camelot, w = new World(), dt = 1 / 30;
        let t = 0, next = 0;
        const t0 = performance.now();
        while (w.state === "playing" && w.day <= days) {
          if (t >= next) {
            if (!w.upgradeError()) w.upgrade();
            if (!w.tech.current) { const id = Object.keys(S.TECHS).find(id => w.tech.error(id) === null); if (id) w.tech.start(id); }
            next += 2;
          }
          w.update(dt, [0, 0], false); t += dt;
        }
        return { state: w.state, day: w.day, tier: S.TIERS[w.tier].name, pop: w.settlers.length,
                 techs: w.tech.done.size ?? w.tech.done.length, secs: Math.round((performance.now() - t0) / 1000) };
      }, days);
      results[seed - 1] = r;
      console.log(`  game ${seed}: ${r.state.toUpperCase()} day ${r.day}, ${r.tier}, pop ${r.pop}, techs ${r.techs} (${r.secs}s)`);
      await page.close();
    }));
  } finally { await browser.close(); }
  const won = results.filter(r => r.state === "won");
  console.log(`RESULT: ${won.length}/${results.length} reached Castle` +
    (won.length ? ` (days ${won.map(r => r.day).join(", ")})` : "") + `, ${errors.length} errors`);
  for (const e of errors.slice(0, 20)) console.log("  ERROR " + e);
  return errors.length === 0;
}

(async () => {
  if (args.includes("--import")) { importFile(opt("--import")); return; }
  const file = build();
  let ok = true;
  if (!args.includes("--no-test")) {
    const games = +opt("--games", 3), days = +opt("--days", 22);
    console.log(`playing ${games} headless test game(s), up to day ${days}...`);
    ok = await test(file, games, days);
  }
  if (args.includes("--publish")) {
    if (!ok) { console.log("not publishing: the test games had errors"); process.exitCode = 1; return; }
    for (const [f, to] of Object.entries(PUBLISH)) { fs.copyFileSync(path.join(DIST, f), to); console.log(`copied ${f} -> ${to}`); }
  }
  if (!ok) process.exitCode = 1;
})().catch(e => { console.error(e.message); process.exitCode = 1; });
