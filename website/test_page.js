// Run the built page in jsdom and exercise every control (needs node with the jsdom package):
//     node value_mpc/site/test_page.js value_mpc/site/public/index.html [folder for SVG snapshots]
// Checks: the page starts, every number in the text is filled, every voyage and every error level
// renders without NaN / undefined / null, and the buttons work. Exit code 1 if anything is wrong.
const fs = require("fs"); const { JSDOM, VirtualConsole } = require("jsdom");
const html = fs.readFileSync(process.argv[2], "utf8"), out = process.argv[3];
const problems = [];
const vc = new VirtualConsole(); vc.on("error", (e) => problems.push("console.error: " + e)); vc.on("jsdomError", (e) => problems.push("jsdomError: " + (e.detail && e.detail.stack || e.stack || e)));
const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc });
const w = dom.window, doc = w.document, $ = (s) => doc.querySelector(s), $$ = (s) => Array.from(doc.querySelectorAll(s));
const bad = /NaN|undefined|Infinity|\bnull\b|\[object|__[A-Z]+__/;
const check = (what, text) => { const m = bad.exec(text); if (m) problems.push(what + ": contains '" + m[0] + "' near: " + text.slice(Math.max(0, m.index - 60), m.index + 40).replace(/\s+/g, " ")); };
const fire = (node, type) => node.dispatchEvent(new w.Event(type, { bubbles: true }));

if (doc.body.getAttribute("data-ready") !== "1") problems.push("page did not finish start-up: " + doc.body.getAttribute("data-error"));
$$(".missing").forEach((s) => problems.push("unresolved number " + s.getAttribute("data-n")));
check("text of the page", doc.querySelector("main").textContent);
for (const id of ["chart-year", "chart-sigma", "chart-all"]) { const svg = $("#" + id + " svg"); if (!svg) problems.push("no chart in #" + id); else check(id, svg.outerHTML); }
const nVoyages = $("#voyage").options.length, nSigma = +$("#sigma").max + 1;
let drawn = 0;
for (let v = 0; v < nVoyages; v++) for (let k = 0; k < nSigma; k++) {
  w.setVoyage(v); w.setSigma(k);
  const what = `voyage ${v}, sigma index ${k}`;
  check(what + " readout", $("#readout").textContent + $("#verdict").textContent + $("#sigma-words").textContent);
  check(what + " map", $("#routes").innerHTML); check(what + " trust chart", $("#chart-trust").innerHTML); check(what + " sigma chart", $("#chart-sigma-live").innerHTML);
  if ($$("#routes path").length < 3) problems.push(what + ": fewer than 3 routes drawn");
  if (!$("#chart-trust path")) problems.push(what + ": no trust line");
  drawn++;
}
for (const id of ["previous", "next", "gain", "loss"]) { fire($("#" + id), "click"); check("after button " + id, $("#readout").textContent); }
$$("#toggles input").forEach((box) => { box.checked = !box.checked; fire(box, "change"); });
$("#sigma").value = "0"; fire($("#sigma"), "input"); if ($("#sigma-value").textContent !== String(w.D ? w.D.noises[0] : $("#sigma-value").textContent)) problems.push("slider did not move sigma");
if (out) {
  fs.mkdirSync(out, { recursive: true });
  const save = (sel, name, width) => { const svg = $(sel); if (svg) fs.writeFileSync(`${out}/${name}.svg`, svg.outerHTML.replace("<svg ", `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" style="background:#fff;font:12px sans-serif" `)); };
  $$("#toggles input").forEach((box) => { box.checked = true; fire(box, "change"); });
  fire($("#gain"), "click");
  save("#map", "map", 900); save("#chart-trust svg", "trust", 700); save("#chart-sigma svg", "sigma", 700); save("#chart-all svg", "all", 800); save("#chart-year svg", "year", 800);
  fs.writeFileSync(`${out}/text.txt`, doc.querySelector("main").textContent.replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n"));
}
console.log(`voyages ${nVoyages}, error levels ${nSigma}, states rendered ${drawn}, numbers in the text ${$$("[data-n]").length}, problems ${problems.length}`);
problems.slice(0, 25).forEach((p) => console.log("PROBLEM " + p));
process.exit(problems.length ? 1 : 0);
