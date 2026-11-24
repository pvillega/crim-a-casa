// Downloads the Ajuntament de Barcelona dataset pad_mdbas_sexe (residents on 1 January by census
// section and sex, CC BY 4.0) into data/spain/raw/ajuntament_bcn/. The portal's file downloads answer
// 403 to scripts, so this reads the same rows through its CKAN datastore API.
// Run: node pipeline/es/fetch-ajuntament.ts
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const api = "https://opendata-ajuntament.barcelona.cat/data/api/3/action";
const firstYear = 2016;
const columns = ["Data_Referencia", "Codi_Districte", "Nom_Districte", "Codi_Barri", "Nom_Barri", "AEB", "Seccio_Censal", "SEXE", "Valor"];

type Resource = { id: string; name: string; format: string; datastore_active: boolean };

const get = async <T>(url: string): Promise<T> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const body = (await res.json()) as { success: boolean; result: T };
  if (!body.success) throw new Error(`CKAN error for ${url}`);
  return body.result;
};

const pkg = await get<{ resources: Resource[] }>(`${api}/package_show?id=pad_mdbas_sexe`);
const yearly = pkg.resources
  .filter((r) => r.format === "CSV" && r.datastore_active)
  .map((r) => ({ id: r.id, year: Number(r.name.slice(0, 4)) }))
  .filter((r) => r.year >= firstYear)
  .sort((a, b) => a.year - b.year);

const lines = [columns.join(",")];
for (const { id, year } of yearly) {
  const result = await get<{ records: Record<string, string>[]; total: number }>(
    `${api}/datastore_search?resource_id=${id}&limit=10000`,
  );
  if (result.records.length !== result.total) throw new Error(`${year}: got ${result.records.length} of ${result.total} rows`);
  for (const r of result.records) {
    if (!r.Data_Referencia.startsWith(`${year}-01-01`)) throw new Error(`${year}: unexpected date ${r.Data_Referencia}`);
    lines.push(columns.map((c) => (c === "Data_Referencia" ? r[c].slice(0, 10) : `"${String(r[c]).replace(/"/g, '""')}"`)).join(","));
  }
  console.log(`${year}: ${result.total} rows`);
}

const out = new URL("../../data/spain/raw/ajuntament_bcn/pad_mdbas_sexe.csv.gz", import.meta.url);
writeFileSync(out, gzipSync(lines.join("\n") + "\n", { level: 9 }));
console.log(`wrote ${out.pathname}`);
