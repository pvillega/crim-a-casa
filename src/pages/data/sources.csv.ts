import { getCollection } from "astro:content";
import { csv, methodUrl } from "./_csv";

export async function GET() {
  const sources = (await getCollection("sources")).sort((a, b) => a.id.localeCompare(b.id));
  return csv(
    ["source_id", "publisher", "title", "stage", "licence", "attribution", "url", "fetched", "entry"],
    sources.map((s) => [s.id, s.data.publisher, s.data.title, s.data.stage, s.data.licence, s.data.attribution, s.data.url, s.data.fetched, methodUrl(s.id)]),
  );
}
