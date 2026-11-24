import { test } from "node:test";
import assert from "node:assert/strict";
import { afterPreposition } from "./common.ts";

test("place names inside a sentence take a lower-case, contracted article", () => {
  assert.equal(afterPreposition("ca", "a", "El Bronx"), "al Bronx");
  assert.equal(afterPreposition("ca", "de", "El Bronx"), "del Bronx");
  assert.equal(afterPreposition("ca", "a", "Província de Barcelona"), "a la província de Barcelona");
  assert.equal(afterPreposition("ca", "a", "Cantó de Zuric"), "al cantó de Zuric");
  assert.equal(afterPreposition("ca", "de", "Àustria"), "d'Àustria");
  assert.equal(afterPreposition("ca", "a", "Barcelona"), "a Barcelona");
  assert.equal(afterPreposition("es", "en", "El Bronx"), "en el Bronx");
  assert.equal(afterPreposition("es", "de", "El Bronx"), "del Bronx");
  assert.equal(afterPreposition("es", "en", "Cantón de Zúrich"), "en el cantón de Zúrich");
  assert.equal(afterPreposition("en", "in", "The Bronx"), "in the Bronx");
  assert.equal(afterPreposition("en", "in", "Barcelona province"), "in Barcelona province");
});
