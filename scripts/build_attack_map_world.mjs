#!/usr/bin/env node
// Builds data/attack-map-world.json for the live attack map (/attack-map/).
//
//   countries  outlines from Natural Earth 1:110m admin-0 countries (public domain), read from the
//              world-atlas package, as [lon, lat] rings
//   anchors    one [lon, lat] point per ISO 3166-1 alpha-2 code, from world-countries `latlng`. Every code
//              gets one, so places too small for the 110m outlines (Hong Kong, Singapore, Seychelles)
//              can still start or end an arc
//   names      short English names, from world-countries `name.common`
//
// Coordinates are rounded to 2 decimal places. Antarctica is dropped (the map is cropped at 58 degrees south).
//
// Run from the repository root. The packages are only needed to build the file, never by the site:
//   npm install --no-save world-atlas@2 topojson-client@3 world-countries@5
//   node scripts/build_attack_map_world.mjs
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { feature } = require("topojson-client");
const topology = require("world-atlas/countries-110m.json");
const countries = require("world-countries");

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), "../data/attack-map-world.json");
const MAX_BYTES = 250 * 1024;
const round = (n) => Math.round(n * 100) / 100;

// GOV.UK still writes "Turkey". Every other name is the package's common name
// ("United Kingdom", "United States", "Russia", "South Korea", "Vietnam", "Czechia").
const NAME_OVERRIDES = { TR: "Turkey" };
// Outlines that carry no ISO numeric id in world-atlas. Kosovo has a user-assigned code. The other two
// (N. Cyprus, Somaliland) are drawn as land with an empty id, so no alert can be pinned to them.
const CODE_BY_NAME = { Kosovo: "XK" };

// world-atlas joins outlines across the antimeridian (Russia's far east, Fiji), which suits a globe. On a flat
// map such a ring would draw a line right across the world, so it is unwrapped and cut in two at 180 degrees.
let cut = 0;
function cutAtAntimeridian(ring) {
  const open = ring.slice(0, -1);      // GeoJSON repeats the first point at the end
  let shift = 0;
  const unwrapped = open.map(([lon, lat], i) => {
    if (i) {
      const step = lon - open[i - 1][0];
      if (step > 180) shift -= 360; else if (step < -180) shift += 360;
    }
    return [lon + shift, lat];
  });
  const lons = unwrapped.map((p) => p[0]);
  const edge = Math.max(...lons) > 180 ? 180 : Math.min(...lons) < -180 ? -180 : null;
  if (edge === null) return [open];
  const side = (keep) => {             // Sutherland-Hodgman clip against the meridian
    const out = [];
    unwrapped.forEach((a, i) => {
      const b = unwrapped[(i + 1) % unwrapped.length];
      const aIn = (a[0] - edge) * keep >= 0, bIn = (b[0] - edge) * keep >= 0;
      if (aIn) out.push(a);
      if (aIn !== bIn) out.push([edge, a[1] + (edge - a[0]) / (b[0] - a[0]) * (b[1] - a[1])]);
    });
    return out;
  };
  cut++;
  const within = side(edge > 0 ? -1 : 1);
  const beyond = side(edge > 0 ? 1 : -1).map(([lon, lat]) => [lon - 2 * edge, lat]);      // wrapped back to the other edge
  return [within, beyond].filter((part) => part.length >= 3);
}

const byNumeric = new Map(countries.filter((c) => c.ccn3).map((c) => [c.ccn3, c.cca2]));

const outlines = [];
let points = 0;
for (const f of feature(topology, topology.objects.countries).features) {
  const id = f.id !== undefined ? byNumeric.get(String(f.id).padStart(3, "0")) : CODE_BY_NAME[f.properties.name];
  if (id === "AQ") continue;
  const polygons = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  const rings = [];
  for (const polygon of polygons) {
    for (const ring of polygon.flatMap(cutAtAntimeridian)) {
      const pts = [];
      for (const [lon, lat] of ring) {
        const p = [round(lon), round(lat)];
        const last = pts[pts.length - 1];
        if (!last || last[0] !== p[0] || last[1] !== p[1]) pts.push(p);
      }
      // A ring must not end on its first point; the page closes each ring itself.
      if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
      if (pts.length >= 3) { rings.push(pts); points += pts.length; }
    }
  }
  if (rings.length) outlines.push({ id: id || "", rings });
}
outlines.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

const anchors = {};
const names = {};
for (const c of [...countries].sort((a, b) => (a.cca2 < b.cca2 ? -1 : 1))) {
  if (!/^[A-Z]{2}$/.test(c.cca2) || !Array.isArray(c.latlng) || c.latlng.length !== 2) continue;
  anchors[c.cca2] = [round(c.latlng[1]), round(c.latlng[0])];
  names[c.cca2] = NAME_OVERRIDES[c.cca2] || c.name.common;
}

const world = {
  note: "Outlines: Natural Earth, public domain (1:110m, via world-atlas). Country codes, names and anchor points: world-countries (mledoze/countries), Open Database License 1.0.",
  countries: outlines,
  anchors,
  names,
};
const json = JSON.stringify(world);
const bytes = Buffer.byteLength(json);

const gb = outlines.find((c) => c.id === "GB");
const problems = [];
if (!gb) problems.push("no outline for GB");
if (!anchors.GB || anchors.GB[0] !== -2 || anchors.GB[1] !== 54) problems.push("unexpected GB anchor " + JSON.stringify(anchors.GB));
for (const code of ["HK", "SG", "SC"]) if (!anchors[code]) problems.push("no anchor for " + code);
if (outlines.some((c) => c.id === "AQ")) problems.push("Antarctica was not dropped");
for (const c of outlines) {
  for (const ring of c.rings) {
    if (ring.some((p, i) => Math.abs(p[0] - ring[(i + 1) % ring.length][0]) > 180)) problems.push("an outline of " + (c.id || "(no code)") + " still crosses the antimeridian");
    if (ring.some((p) => Math.abs(p[0]) > 180 || Math.abs(p[1]) > 90)) problems.push("an outline of " + (c.id || "(no code)") + " leaves the globe");
  }
}
if (bytes > MAX_BYTES) problems.push(`file is ${bytes} bytes, over ${MAX_BYTES}`);
if (problems.length) { console.error("build_attack_map_world: " + problems.join("; ")); process.exit(1); }

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, json + "\n");
console.log(`attack-map-world.json: ${outlines.length} outlines (${outlines.filter((c) => !c.id).length} with no code), ${points} points, ` +
  `${Object.keys(anchors).length} anchors, ${cut} rings cut at the antimeridian, ${bytes} bytes`);
