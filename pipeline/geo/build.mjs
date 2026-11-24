// Builds src/data/geo/<mapId>.topo.json and src/data/geo/attribution.json from openly licensed boundary sources.
// Run from the repository root: `node pipeline/geo/build.mjs` (downloads are cached in pipeline/geo/.cache/).
// See src/data/geo/README.md for the sources, the licences and the TopoJSON layout.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../..");
const cache = join(here, ".cache");
const work = join(cache, "work");
const out = join(root, "src/data/geo");
for (const d of [cache, work, out]) mkdirSync(d, { recursive: true });

const MAPSHAPER = "mapshaper@0.8.9";
const mapshaper = (...args) => execFileSync("npx", ["--yes", MAPSHAPER, "-quiet", ...args], { stdio: ["ignore", "inherit", "inherit"] });
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const writeJson = (p, v) => writeFileSync(p, JSON.stringify(v));

// Lower-case ASCII kebab case: "l'Hospitalet de Llobregat" -> "l-hospitalet-de-llobregat".
const kebab = (s) =>
  s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function download(name, url) {
  const file = join(cache, name);
  if (existsSync(file)) return file;
  console.log(`fetch ${url}`);
  const res = await fetch(url, { headers: { "user-agent": "crimacasa-geo-pipeline" } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

// mapshaper reads GeoJSON rings by winding (clockwise is an outer ring), but sources differ: the ICGC service packs
// islands and the main body into one polygon as loose counter-clockwise rings. So every polygon is rebuilt from its
// rings by containment: a ring inside an even number of others is an outer ring, made clockwise, and the rest are
// holes of the smallest outer ring around them, made counter-clockwise.
const signedArea = (r) => r.reduce((s, [x, y], i) => s + (r[(i + 1) % r.length][0] - x) * (r[(i + 1) % r.length][1] + y), 0) * -0.5;
const inside = ([x, y], r) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};
function nest(g) {
  if (g.type !== "Polygon" && g.type !== "MultiPolygon") return g;
  const rings = (g.type === "Polygon" ? [g.coordinates] : g.coordinates).flat().filter((r) => r.length >= 4);
  const parents = rings.map((r, i) => rings.map((_, j) => j).filter((j) => j !== i && inside(r[0], rings[j])));
  const area = rings.map((r) => Math.abs(signedArea(r)));
  const orient = (r, cw) => (signedArea(r) < 0 === cw ? r : [...r].reverse());
  const outers = rings.map((_, i) => i).filter((i) => parents[i].length % 2 === 0);
  const polygons = new Map(outers.map((i) => [i, [orient(rings[i], true)]]));
  rings.forEach((r, i) => {
    if (parents[i].length % 2 === 0) return;
    const owner = parents[i].filter((j) => polygons.has(j)).sort((a, b) => area[a] - area[b])[0];
    polygons.get(owner).push(orient(r, false));
  });
  return { type: "MultiPolygon", coordinates: [...polygons.values()] };
}
const fc = (features) => ({ type: "FeatureCollection", features: features.map((f) => ({ ...f, geometry: nest(f.geometry) })) });
const feature = (id, name, geometry) => ({ type: "Feature", properties: { id, name }, geometry });

// Extracts one shapefile from a zip into the cache and returns its .shp path.
function unzipShp(zip, layer) {
  const shp = join(cache, `${layer}.shp`);
  if (!existsSync(shp)) execFileSync("unzip", ["-o", "-q", zip, `${layer}.*`, "-d", cache]);
  return shp;
}

// Converts a shapefile to GeoJSON in WGS84, after optional mapshaper commands.
function shpToGeojson(input, name, commands = []) {
  const file = join(work, `${name}.json`);
  mapshaper("-i", input, ...commands, "-proj", "wgs84", "-o", file, "format=geojson", "force");
  return readJson(file).features;
}

// --- Sources -------------------------------------------------------------------------------------------------

const ICGC_WFS =
  "https://geoserveis.icgc.cat/servei/catalunya/divisions-administratives/wfs?service=WFS&version=2.0.0&request=GetFeature&outputFormat=GEOJSON&typeNames=divisions_administratives_wfs:divisions_administratives_";
const BCN_DATASTORE =
  "https://opendata-ajuntament.barcelona.cat/data/api/3/action/datastore_search?resource_id=576bc645-9481-4bc4-b8bf-f5972c20df3f&limit=100";
const ONS_LAD =
  "https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/Local_Authority_Districts_December_2024_Boundaries_UK_BGC/FeatureServer/0/query?" +
  new URLSearchParams({ where: "LAD24CD LIKE 'E09%' OR LAD24CD = 'E08000025'", outFields: "LAD24CD,LAD24NM", outSR: "4326", f: "geojson" });
// The local authorities of three English police force areas, dissolved into one outline each.
const forceAreas = {
  "gb-suffolk": ["E07000200", "E07000202", "E07000203", "E07000244", "E07000245"], // Babergh, Ipswich, Mid Suffolk, East Suffolk, West Suffolk
  "gb-dorset": ["E06000058", "E06000059"], // Bournemouth, Christchurch and Poole; Dorset
  "gb-cumbria": ["E06000063", "E06000064"], // Cumberland; Westmorland and Furness
};
const ONS_FORCE_LADS = ONS_LAD.replace(
  /where=[^&]*/,
  new URLSearchParams({ where: `LAD24CD IN (${Object.values(forceAreas).flat().map((c) => `'${c}'`).join(",")})` }).toString(),
);
const NYC_BOROUGHS = "https://data.cityofnewyork.us/resource/gthc-hcne.geojson";
const census = (state) => `https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_${state}_place_500k.zip`;
const SWISSBOUNDARIES =
  "https://data.geo.admin.ch/ch.swisstopo.swissboundaries3d/swissboundaries3d_2026-01/swissboundaries3d_2026-01_2056_5728.shp.zip";
const NE = (layer) => `https://naciscdn.org/naturalearth/10m/cultural/ne_10m_${layer}.zip`;
const osm = (relation) => `https://polygons.openstreetmap.fr/get_geojson.py?id=${relation}&params=0`;

// --- Catalonia: provinces and the 70 municipalities over 20,000 residents ---------------------------------------

const provinceIds = { "08": "es-barcelona-province", 17: "es-girona-province", 25: "es-lleida-province", 43: "es-tarragona-province" };
const provinces = readJson(await download("icgc-provinces.json", ICGC_WFS + "provincies_250000")).features.map((f) =>
  feature(provinceIds[f.properties.CODIPROV], f.properties.NOMPROV, f.geometry),
);

// The Balance de Criminalidad lists every municipality over 20,000 residents; its Catalan rows are the town columns.
const balance = readFileSync(join(root, "data/spain/raw/mir_balance/balance_2025q4_municipios.csv"), "utf8");
const townCodes = new Set(
  [...balance.matchAll(/^(\d{5}) /gm)].map((m) => m[1]).filter((c) => ["08", "17", "25", "43"].includes(c.slice(0, 2))),
);
const municipalityNames = new Map(
  readJson(await download("icgc-municipalities.json", ICGC_WFS + "municipis_1000000")).features.map((f) => [
    f.properties.CODIMUNI.slice(0, 5),
    f.properties.NOMMUNI,
  ]),
);
// Each column stands on the municipality's seat (cap de municipi), so it sits on the town rather than its land.
const towns = readJson(await download("icgc-seats.json", ICGC_WFS + "capsdemunicipi_capmunicipi"))
  .features.filter((f) => townCodes.has(f.properties.CODIMUNI.slice(0, 5)))
  .map((f) => {
    const ine = f.properties.CODIMUNI.slice(0, 5);
    const name = municipalityNames.get(ine);
    return { type: "Feature", properties: { id: `es-${kebab(name)}`, name, ine }, geometry: f.geometry };
  })
  .sort((a, b) => a.properties.ine.localeCompare(b.properties.ine));
if (towns.length !== townCodes.size) throw new Error(`found ${towns.length} town seats for ${townCodes.size} codes`);

// --- Barcelona districts (WKT in the Ajuntament's datastore) ------------------------------------------------------

const ring = (s) => s.split(",").map((p) => p.trim().split(/\s+/).map(Number));
function wkt(s) {
  const body = s.slice(s.indexOf("(")).replace(/\s+/g, " ");
  const polygons = s.startsWith("MULTIPOLYGON")
    ? body.slice(1, -1).split(/\)\s*\)\s*,\s*\(\s*\(/).map((p) => p.replace(/^[\s(]+|[\s)]+$/g, ""))
    : [body.replace(/^[\s(]+|[\s)]+$/g, "")];
  return { type: "MultiPolygon", coordinates: polygons.map((p) => p.split(/\)\s*,\s*\(/).map(ring)) };
}
const districts = readJson(await download("bcn-districts.json", BCN_DATASTORE))
  .result.records.sort((a, b) => a.Codi_Districte - b.Codi_Districte)
  .map((r) => feature(`es-barcelona-${kebab(r.nom_districte)}`, r.nom_districte, wkt(r.geometria_wgs84)));

// --- London boroughs and Birmingham -------------------------------------------------------------------------------

const lads = readJson(await download("ons-lad.json", ONS_LAD)).features;
const itl = new Map(
  readFileSync(join(root, "data/uk/population/london_borough_itl2_lookup.csv"), "utf8")
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => line.split(","))
    .map(([, code, itl2, , innerOuter]) => [code, { group: `gb-${kebab(itl2)}`, outer: innerOuter === "Outer" }]),
);
const boroughs = lads
  .filter((f) => f.properties.LAD24CD.startsWith("E09"))
  .map((f) => ({ ...feature(`gb-${kebab(f.properties.LAD24NM)}`, f.properties.LAD24NM, f.geometry), lookup: itl.get(f.properties.LAD24CD) }));
if (boroughs.length !== 33 || boroughs.some((b) => !b.lookup)) throw new Error("expected 33 boroughs, all in the ITL2 lookup");
const birmingham = lads.filter((f) => f.properties.LAD24CD === "E08000025").map((f) => feature("gb-birmingham", "Birmingham", f.geometry));
const strip = ({ lookup, ...f }) => f;
const forceLads = readJson(await download("ons-lad-forces.json", ONS_FORCE_LADS)).features;
const forceArea = (id, name) => {
  const lads = forceLads.filter((f) => forceAreas[id].includes(f.properties.LAD24CD));
  if (lads.length !== forceAreas[id].length) throw new Error(`${id}: found ${lads.length} of ${forceAreas[id].length} local authorities`);
  writeJson(join(work, `${id}.lads.json`), fc(lads));
  return shpToGeojson(join(work, `${id}.lads.json`), id, ["-each", "force=1", "-dissolve", "force"]).map((f) => feature(id, name, f.geometry));
};

// --- New York City boroughs and US cities -------------------------------------------------------------------------

const nyc = readJson(await download("nyc-boroughs.geojson", NYC_BOROUGHS)).features.map((f) =>
  feature(`us-${kebab(f.properties.boroname)}`, f.properties.boroname, f.geometry),
);
const place = async (state, geoid, id) => {
  const features = shpToGeojson(await download(`census-place-${state}.zip`, census(state)), id, ["-filter", `GEOID == '${geoid}'`]);
  return features.map((f) => feature(id, f.properties.NAME, f.geometry));
};

// --- Switzerland ------------------------------------------------------------------------------------------------

// Canton ids use the name as the BFS files list it first, in ASCII; ch-zurich is the canton.
const cantonIds = [
  "zurich", "bern", "luzern", "uri", "schwyz", "obwalden", "nidwalden", "glarus", "zug", "fribourg", "solothurn", "basel-stadt", "basel-landschaft",
  "schaffhausen", "appenzell-ausserrhoden", "appenzell-innerrhoden", "st-gallen", "graubunden", "aargau", "thurgau", "ticino", "vaud", "valais",
  "neuchatel", "geneve", "jura",
];
const swissZip = await download("swissboundaries3d.shp.zip", SWISSBOUNDARIES);
const cantons = shpToGeojson(unzipShp(swissZip, "swissBOUNDARIES3D_1_5_TLM_KANTONSGEBIET"), "cantons", [
  "-dissolve", "KANTONSNUM", "copy-fields=NAME",
]).map((f) => feature(`ch-${cantonIds[f.properties.KANTONSNUM - 1]}`, f.properties.NAME, f.geometry));

// --- Other twins: Natural Earth (countries, a French region, Stockholm county) and OpenStreetMap (inland cities) ----

const ne0 = unzipShp(await download("ne_10m_admin_0_countries.zip", NE("admin_0_countries")), "ne_10m_admin_0_countries");
const ne1 = unzipShp(await download("ne_10m_admin_1_states_provinces.zip", NE("admin_1_states_provinces")), "ne_10m_admin_1_states_provinces");
const country = (iso, id) => shpToGeojson(ne0, id, ["-filter", `ISO_A2 == '${iso}'`]).map((f) => feature(id, f.properties.NAME_EN, f.geometry));
// Mainland Portugal only: the Azores and Madeira lie 900 to 1,500 km away and would shrink the mainland to a sliver.
const mainland = ([f]) => [{ ...f, geometry: { type: "MultiPolygon", coordinates: f.geometry.coordinates.filter((p) => p[0][0][0] > -10) } }];
const osmCity = async (relation, id, name) => [feature(id, name, readJson(await download(`osm-${relation}.json`, osm(relation))))];
// One Natural Earth Admin 1 unit by its ISO 3166-2 code: a French department, an Austrian state, an Italian province
// or a Portuguese district.
const admin1 = (iso, id) => shpToGeojson(ne1, id, ["-filter", `iso_3166_2 == '${iso}'`]).map((f) => feature(id, f.properties.name, f.geometry));

// --- Maps ---------------------------------------------------------------------------------------------------------

const outer = boroughs.filter((b) => b.lookup.outer);
const group = (id) => boroughs.filter((b) => b.lookup.group === id).map(strip);
const only = (features, id) => features.filter((f) => f.properties.id === id);

// Each map lists its areas (parts, or the region itself), optional town points, and the attribution sources it uses.
const maps = {
  "es-catalonia": { areas: provinces, towns, sources: ["icgc"] },
  ...Object.fromEntries(
    Object.entries(provinceIds).map(([code, id]) => [
      id,
      { areas: only(provinces, id), towns: towns.filter((t) => t.properties.ine.startsWith(code)), sources: ["icgc"] },
    ]),
  ),
  "es-barcelona": { areas: districts, sources: ["bcn"] },
  "gb-greater-london": { areas: boroughs.map(strip), sources: ["ons"] },
  "gb-outer-london": { areas: outer.map(strip), sources: ["ons"] },
  ...Object.fromEntries([...new Set(boroughs.map((b) => b.lookup.group))].map((g) => [g, { areas: group(g), sources: ["ons"] }])),
  "gb-birmingham": { areas: birmingham, sources: ["ons"] },
  "us-new-york-city": { areas: nyc, sources: ["nyc"] },
  "us-manhattan": { areas: only(nyc, "us-manhattan"), sources: ["nyc"] },
  "us-bronx": { areas: only(nyc, "us-bronx"), sources: ["nyc"] },
  "us-philadelphia": { areas: await place("42", "4260000", "us-philadelphia"), sources: ["census"] },
  "us-phoenix": { areas: await place("04", "0455000", "us-phoenix"), sources: ["census"] },
  "us-san-antonio": { areas: await place("48", "4865000", "us-san-antonio"), sources: ["census"] },
  "ch-switzerland": { areas: cantons, sources: ["swisstopo"] },
  "ch-zurich": { areas: only(cantons, "ch-zurich"), sources: ["swisstopo"] },
  "ch-vaud": { areas: only(cantons, "ch-vaud"), sources: ["swisstopo"] },
  "ch-luzern": { areas: only(cantons, "ch-luzern"), sources: ["swisstopo"] },
  "gb-suffolk": { areas: forceArea("gb-suffolk", "Suffolk"), sources: ["ons"] },
  "gb-dorset": { areas: forceArea("gb-dorset", "Dorset"), sources: ["ons"] },
  "gb-cumbria": { areas: forceArea("gb-cumbria", "Cumbria"), sources: ["ons"] },
  "fr-haute-savoie": { areas: admin1("FR-74", "fr-haute-savoie"), sources: ["naturalearth"] },
  "fr-pyrenees-atlantiques": { areas: admin1("FR-64", "fr-pyrenees-atlantiques"), sources: ["naturalearth"] },
  "fr-gard": { areas: admin1("FR-30", "fr-gard"), sources: ["naturalearth"] },
  "fr-pyrenees-orientales": { areas: admin1("FR-66", "fr-pyrenees-orientales"), sources: ["naturalearth"] },
  "fr-savoie": { areas: admin1("FR-73", "fr-savoie"), sources: ["naturalearth"] },
  "at-tyrol": { areas: admin1("AT-7", "at-tyrol"), sources: ["naturalearth"] },
  "at-vorarlberg": { areas: admin1("AT-8", "at-vorarlberg"), sources: ["naturalearth"] },
  "at-salzburg": { areas: admin1("AT-5", "at-salzburg"), sources: ["naturalearth"] },
  "it-genoa": { areas: admin1("IT-GE", "it-genoa"), sources: ["naturalearth"] },
  "it-south-tyrol": { areas: admin1("IT-BZ", "it-south-tyrol"), sources: ["naturalearth"] },
  "pt-algarve": { areas: admin1("PT-08", "pt-algarve"), sources: ["naturalearth"] },
  "at-austria": { areas: country("AT", "at-austria"), sources: ["naturalearth"] },
  "se-sweden": { areas: country("SE", "se-sweden"), sources: ["naturalearth"] },
  "cz-czechia": { areas: country("CZ", "cz-czechia"), sources: ["naturalearth"] },
  "hu-hungary": { areas: country("HU", "hu-hungary"), sources: ["naturalearth"] },
  "pt-portugal": { areas: mainland(country("PT", "pt-portugal")), sources: ["naturalearth"] },
  "fr-auvergne-rhone-alpes": {
    areas: shpToGeojson(ne1, "fr-auvergne-rhone-alpes", ["-filter", "region == 'Auvergne-Rhône-Alpes'", "-dissolve", "region"]).map((f) =>
      feature("fr-auvergne-rhone-alpes", f.properties.region, f.geometry),
    ),
    sources: ["naturalearth"],
  },
  "se-stockholm": {
    areas: shpToGeojson(ne1, "se-stockholm", ["-filter", "iso_3166_2 == 'SE-AB'"]).map((f) => feature("se-stockholm", "Stockholms län", f.geometry)),
    sources: ["naturalearth"],
  },
  "at-vienna": { areas: await osmCity(109166, "at-vienna", "Wien"), sources: ["osm"] },
  "de-munich": { areas: await osmCity(62428, "de-munich", "München"), sources: ["osm"] },
  "cz-prague": { areas: await osmCity(435514, "cz-prague", "Praha"), sources: ["osm"] },
  "hu-budapest": { areas: await osmCity(37244, "hu-budapest", "Budapest"), sources: ["osm"] },
  "it-milan": { areas: await osmCity(44881, "it-milan", "Città metropolitana di Milano"), sources: ["osm"] },
};

// Simplification scales with the map: a vertex every 1/300 of its longer side, and islands under 1/10,000 of its
// bounding square dropped, so every map keeps about the same detail in its frame.
function extentKm(features) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  const visit = (c) => (typeof c[0] === "number" ? ([x0, y0, x1, y1] = [Math.min(x0, c[0]), Math.min(y0, c[1]), Math.max(x1, c[0]), Math.max(y1, c[1])]) : c.forEach(visit));
  features.forEach((f) => visit(f.geometry.coordinates));
  const kmPerDegree = 111.32;
  return Math.max((x1 - x0) * kmPerDegree * Math.cos((((y0 + y1) / 2) * Math.PI) / 180), (y1 - y0) * kmPerDegree);
}

for (const [id, map] of Object.entries(maps)) {
  if (map.areas.length === 0) throw new Error(`${id}: no areas`);
  const km = extentKm(map.areas);
  const areas = join(work, `${id}.areas.json`);
  writeJson(areas, fc(map.areas));
  const inputs = [areas];
  if (map.towns) writeJson(join(work, `${id}.towns.json`), fc(map.towns)), inputs.push(join(work, `${id}.towns.json`));
  mapshaper(
    "-i", ...inputs, "combine-files",
    "-rename-layers", map.towns ? "areas,towns" : "areas",
    "-filter-islands", `min-area=${Math.round((km * 10) ** 2)}`, "target=areas",
    // -clean rebuilds arcs from every vertex, so it runs before -simplify or the simplification is lost.
    "-clean",
    "-simplify", `interval=${Math.round((km * 1000) / 300)}`, "keep-shapes",
    "-o", join(out, `${id}.topo.json`), "format=topojson", "id-field=id", "quantization=10000", "bbox", "target=*", "force",
  );
  // id-field sets each geometry's id but leaves a copy in its properties; drop the copy.
  const topo = readJson(join(out, `${id}.topo.json`));
  for (const o of Object.values(topo.objects)) for (const g of o.geometries) delete g.properties?.id;
  writeJson(join(out, `${id}.topo.json`), topo);
}

// --- Attribution ----------------------------------------------------------------------------------------------------

const fetched = new Date().toISOString().slice(0, 10);
const sources = {
  icgc: {
    publisher: "Institut Cartogràfic i Geològic de Catalunya (ICGC)",
    title: "Divisions administratives v2.2 (provinces 1:250,000, municipal seats, municipality names)",
    url: "https://www.icgc.cat/en/Geoinformation-and-Maps/Data-and-products/Cartographic-geoinformation/Administrative-boundaries",
    licence: "CC BY 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
    attribution: "Map derived from Divisions administratives of the Institut Cartogràfic i Geològic de Catalunya (ICGC), used under a CC BY 4.0 licence",
  },
  bcn: {
    publisher: "Ajuntament de Barcelona",
    title: "Districtes i barris de la ciutat de Barcelona (BarcelonaCiutat_Districtes)",
    url: "https://opendata-ajuntament.barcelona.cat/data/en/dataset/20170706-districtes-barris",
    licence: "CC BY 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
    attribution: "Ajuntament de Barcelona, Open Data BCN (CC BY 4.0), simplified",
  },
  ons: {
    publisher: "Office for National Statistics",
    title: "Local Authority Districts (December 2024) Boundaries UK BGC",
    url: "https://geoportal.statistics.gov.uk/",
    licence: "Open Government Licence v3.0",
    licenceUrl: "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
    attribution:
      "Source: Office for National Statistics licensed under the Open Government Licence v.3.0. Contains OS data © Crown copyright and database right 2024",
  },
  nyc: {
    publisher: "NYC Department of City Planning, via NYC Open Data",
    title: "Borough Boundaries (gthc-hcne)",
    url: "https://data.cityofnewyork.us/d/gthc-hcne",
    licence: "NYC Open Data: no restrictions on use (NYC Administrative Code § 23-502(d))",
    licenceUrl: "https://opendata.cityofnewyork.us/overview/#termsofuse",
    attribution: "NYC Department of City Planning, Borough Boundaries, NYC Open Data, simplified",
  },
  census: {
    publisher: "US Census Bureau",
    title: "2024 Cartographic Boundary Files, places 1:500,000 (Arizona, Pennsylvania, Texas)",
    url: "https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.html",
    licence: "Public domain (work of the US federal government, 17 U.S.C. § 105)",
    licenceUrl: "https://www.census.gov/about/policies/open-gov/open-data.html",
    attribution: "US Census Bureau, Cartographic Boundary Files 2024",
  },
  swisstopo: {
    publisher: "Federal Office of Topography swisstopo",
    title: "swissBOUNDARIES3D 2026-01 (cantons)",
    url: "https://www.swisstopo.admin.ch/en/landscape-model-swissboundaries3d",
    licence: "swisstopo free geodata (OGD): use, distribution and commercial use allowed with source reference",
    licenceUrl: "https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices",
    attribution: "Federal Office of Topography swisstopo",
  },
  naturalearth: {
    publisher: "Natural Earth",
    title: "Admin 0 countries and Admin 1 states and provinces, 1:10m, v5.1",
    url: "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/",
    licence: "Public domain",
    licenceUrl: "https://www.naturalearthdata.com/about/terms-of-use/",
    attribution: "Made with Natural Earth",
  },
  osm: {
    publisher: "OpenStreetMap contributors",
    title: "Administrative boundary relations 109166 (Wien), 62428 (München), 435514 (Praha), 37244 (Budapest), 44881 (Città metropolitana di Milano)",
    url: "https://www.openstreetmap.org/copyright",
    licence: "ODbL 1.0",
    licenceUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
    attribution: "© OpenStreetMap contributors",
    shareAlike: "The OSM-derived maps (at-vienna, de-munich, cz-prague, hu-budapest, it-milan) are derived databases and are available under the ODbL 1.0.",
  },
};
const attribution = {
  note: "Boundaries for every map in src/data/geo, simplified and quantised with mapshaper by pipeline/geo/build.mjs. Each map names the sources whose attribution it needs.",
  fetched,
  sources,
  maps: Object.fromEntries(Object.entries(maps).map(([id, m]) => [id, m.sources])),
  notes: {
    "pt-portugal": "Drawn as mainland Portugal; the Azores and Madeira are left out of the drawing, not out of the figures.",
    "it-milan": "The Metropolitan City of Milan (NUTS 3 ITC4C), the unit of the Eurostat figures, not the comune.",
    "se-stockholm": "Stockholm County (NUTS 3 SE110), the unit of the Eurostat figures; Natural Earth because the OpenStreetMap county boundary extends into the sea.",
    "ch-zurich": "The canton of Zürich.",
    "ch-vaud": "The canton of Vaud.",
    "ch-luzern": "The canton of Lucerne.",
    "gb-suffolk": "Suffolk police force area: Babergh, East Suffolk, Ipswich, Mid Suffolk and West Suffolk, dissolved.",
    "gb-dorset": "Dorset police force area: Dorset and Bournemouth, Christchurch and Poole, dissolved.",
    "gb-cumbria": "Cumbria police force area: Cumberland and Westmorland and Furness, dissolved.",
    "it-genoa": "The Metropolitan City of Genoa (NUTS 3 ITC33), drawn from Natural Earth's province of Genova, which has the same boundary.",
    "it-south-tyrol": "The Autonomous Province of Bolzano/Bozen – South Tyrol (NUTS 3 ITH10).",
    "pt-algarve": "The Algarve (NUTS 3 PT150), drawn from Natural Earth's district of Faro, which has the same boundary.",
  },
  notUsed: {
    "eurostat-gisco": {
      publisher: "Eurostat GISCO",
      title: "NUTS, countries, LAU and communes boundaries",
      licence: "Non-commercial use only, © EuroGeographics for the administrative boundaries; commercial use needs a EuroGeographics licence",
      licenceUrl: "https://ec.europa.eu/eurostat/web/gisco/geodata/statistical-units",
      reason: "Checked 2026-11-24: the GISCO download terms grant use 'on condition that the data will not be used for commercial purposes'. Not used, so the site carries no non-commercial restriction.",
    },
  },
};
writeFileSync(join(out, "attribution.json"), JSON.stringify(attribution, null, 2) + "\n");
console.log(`wrote ${Object.keys(maps).length} maps to src/data/geo`);
