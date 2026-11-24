// Strings for the Sources and method page (WP13), and the two links other pages build to it.
import { path, type Locale } from "../i18n.ts";

type L<T> = Record<Locale, T>;

/** Link to one source's or caveat's entry on the Sources and method page: the anchor is the record id. */
export const methodHref = (lang: Locale, id?: string) => path("method", lang) + (id ? `#${id}` : "");

/** The static CSV with every recorded-crime figure for one region (the `csvHref` of its figures). */
/** The four shared caveats the "Who is counted" section links to, each where it explains the text. */
export const whoCaveats = {
  nonResidents: "who-no-resident-population",
  visitors: "who-visitors-not-separated",
  naturalised: "who-naturalised-count-as-nationals",
  people: "who-split-not-crimes",
  adjusted: "who-not-adjusted",
  // On maps: height is recorded crime, bands are arrests; the solved share says how far apart the two are.
  mapSplit: "map-split-arrests-not-crimes",
  solved: "es-mossos-solved",
} as const;

/** The three kinds of group the "Who is counted" section explains, as split group ids. */
export const kindGroups = ["nationals", "foreign-residents", "non-residents"] as const;

export const csvHref = (regionId: string) => `/data/${regionId}.csv`;

/** Sources are grouped by the country prefix of their id; every other prefix falls under "Rest of Europe". */
export const sourceGroups = ["es", "gb", "us", "ch", "eu"] as const;
export type SourceGroup = (typeof sourceGroups)[number];
export const groupOf = (id: string): SourceGroup => {
  const prefix = id.split("-")[0] as SourceGroup;
  return sourceGroups.includes(prefix) && prefix !== "eu" ? prefix : "eu";
};

export const method = {
  ca: {
    title: "Fonts i mètode",
    description: "Totes les fonts de crimacasa amb l'editor, la llicència i l'enllaç, com es calculen les taxes i quan dues xifres es poden comparar.",
    lead: (n: number) =>
      `Totes les xifres d'aquest web surten d'una font oficial i pública. Aquesta pàgina les llista totes (${n}), explica com es calculen les taxes i diu quan dues xifres es poden comparar amb justícia.`,
    toc: { sources: "Fonts", method: "Mètode", who: "Qui es compta", maps: "Mapes", caveats: "Advertiments", downloads: "Descàrregues" },
    groups: { es: "Catalunya i Espanya", gb: "Londres i el Regne Unit", us: "Nova York i els EUA", ch: "Suïssa", eu: "Resta d'Europa" },
    usedFor: "S'hi utilitza per a",
    population: "Població",
    measures: (n: number) => (n === 1 ? "1 mesura" : `${n} mesures`),
    more: (n: number) => `i ${n} àrees més`,
    areas: (n: number) => (n === 1 ? "1 àrea" : `${n} àrees`),
    noUse: "Encara no hi ha cap xifra publicada que la utilitzi.",
    credit: "Crèdit",
    open: "Obre la font",
    rateTitle: "Com es calcula una taxa",
    rateFormula: (per: string) => `Casos registrats en un any ÷ habitants × ${per}`,
    rateExample: "Els casos i els habitants sempre surten de fonts i anys que coincideixen.",
    gradesTitle: "Quan es poden comparar dues xifres",
    grades: {
      A: { what: "La mateixa definició i la mateixa manera de comptar, com l'homicidi, o dues regions dins d'una mateixa estadística nacional.", verdict: "Es dona un veredicte." },
      B: { what: "El mateix delicte segons dues fonts nacionals, amb una diferència coneguda.", verdict: "Es dona un veredicte i la diferència s'indica al costat." },
      C: { what: "Una etapa, una unitat o una definició diferents, i qualsevol total de tota la criminalitat entre països.", verdict: "Sense veredicte. Les dues xifres es mostren com a contorns i mai es classifiquen." },
    },
    tableSummary: "Totes les combinacions de fonts amb grau",
    tableSources: "Fonts",
    tableMissing: "Qualsevol combinació que no sigui en aquesta taula té el grau C.",
    rulesTitle: "Regles que segueix el web",
    rules: (min: number, band: string) => [
      "La xifra de cada regió surt d'una sola font. Mai es barregen dues fonts en un sol número.",
      "Una comparació fa servir el darrer any que tenen les dues regions.",
      `Menys de ${min} casos en un any: l'àrea es ratlla, es marca amb ≈ i no té veredicte. Per a l'homicidi es fa servir també la mitjana de tres anys.`,
      `Una diferència de menys del ${band} es llegeix «aproximadament igual».`,
      "La nacionalitat es compara amb la nacionalitat, i el lloc de naixement amb el lloc de naixement. Una comparació mixta s'etiqueta com a mixta.",
      "El darrer any es marca com a provisional quan l'editor ho diu.",
      "El web mostra el que es va registrar. No fa previsions.",
    ],
    caveatsLead: "Cada advertiment té la seva entrada; la línia que acompanya una xifra enllaça aquí.",
    severity: { info: "Informació", warn: "Atenció", strong: "Important" },
    publisherNote: "Nota de l'editor",
    downloadsLead: "Les dades del web, tal com es mostren, en fitxers CSV. Els noms de les columnes són en anglès. Reutilitza-les segons la llicència de cada font i cita l'editor.",
    who: {
      title: "Qui es compta",
      lead: "Les pàgines «Qui» divideixen les persones comptades en una etapa de la justícia (detencions, condemnes o presó) en grups, i comparen la part de cada grup amb la seva part dels habitants.",
      kindsTitle: "Tres menes de grup",
      // In the order of kindGroups; the names come from groups in src/i18n/common.ts.
      kinds: [
        { text: "Persones amb la nacionalitat del país. Les persones naturalitzades també hi compten." },
        { text: "Estrangers que viuen al país amb un permís de residència." },
        { text: "Turistes, treballadors transfronterers i persones sense residència legal. No hi ha cap població resident que els correspongui, de manera que no tenen ràtio." },
      ],
      local: "El grup local són els nacionals i, quan la font els distingeix, els estrangers residents. Cada font en dona només alguns: la majoria només registra la nacionalitat. El web diu «estrangers», i «immigrants» només quan la font mesura l'origen migratori.",
      basesTitle: "Les bases",
      bases: {
        nationality: "Nacionals i estrangers. Residents i visitants no se separen, i el web no estima quants estrangers no hi viuen.",
        residence: "Nacionals, estrangers residents, població en asil i no residents. Els no residents es mostren a part, ratllats i sense ràtio.",
        birth: "Nascuts al país i nascuts a l'estranger. S'usa com a segona població de referència.",
        background: "Origen autòcton, nascuts a l'estranger, o nascuts al país de pares nascuts a l'estranger. Només residents.",
      },
      usedIn: "S'utilitza per a",
      notUsed: "Encara no hi ha cap xifra amb aquesta base.",
      ratioTitle: "Quan es calcula una ràtio",
      ratio: (min: number, share: string) =>
        `La ràtio és la part del grup en l'etapa dividida per la seva part dels habitants. Només es calcula amb almenys ${min} casos i quan el grup és almenys el ${share} dels habitants; si no, la fila mostra les dues parts i un guió, perquè la ràtio mostraria sobretot qui està empadronat i qui no.`,
      partsTitle: "Continents i països",
      parts: "La part estrangera es divideix per continents i, un nivell més avall, per països, quan la font ho permet. Cada fila és una part del mateix total, de manera que les files sumen. Dues divisions amb bases diferents mai es mostren en el mateix gràfic.",
      countedLead: "Una etiqueta damunt de les barres diu què es compta:",
      mapTitle: "Als mapes",
      map: "Quan el mapa es divideix per nacionalitat, cada àrea té una columna. L'alçada continua sent la criminalitat registrada per a la mesura; les franges són les parts de les persones detingudes per aquesta mesura, per nacionalitat, perquè la nacionalitat només es coneix de les persones detingudes. Una àrea sense divisió es dibuixa com un contorn discontinu.",
      peopleTitle: "Persones, no delictes",
      people: "La majoria dels delictes registrats no tenen cap sospitós identificat. La divisió descriu les persones detingudes, condemnades o empresonades, no qui va cometre tots els delictes. Tampoc no s'ajusta per edat ni per sexe.",
    },
    maps: {
      title: "Crèdits dels mapes",
      lead: "Els límits dels mapes surten d'aquestes fonts, simplificats per dibuixar-los. Els mapes no fan servir cap servei extern.",
      drawn: "Mapes",
      licence: "Llicència",
    },
    dl: {
      observations: "Totes les xifres de criminalitat registrada, de totes les regions",
      factors: "Qui: detencions, condemnes i presó per grups, amb les poblacions de referència",
      sources: "Totes les fonts amb la llicència i l'enllaç",
      caveats: "Tots els advertiments, en tres idiomes",
      byRegion: "Xifres de criminalitat registrada per regió",
    },
  },
  es: {
    title: "Fuentes y método",
    description: "Todas las fuentes de crimacasa con el editor, la licencia y el enlace, cómo se calculan las tasas y cuándo dos cifras se pueden comparar.",
    lead: (n: number) =>
      `Todas las cifras de esta web salen de una fuente oficial y pública. Esta página las lista todas (${n}), explica cómo se calculan las tasas y dice cuándo dos cifras se pueden comparar con justicia.`,
    toc: { sources: "Fuentes", method: "Método", who: "A quién se cuenta", maps: "Mapas", caveats: "Advertencias", downloads: "Descargas" },
    groups: { es: "Cataluña y España", gb: "Londres y el Reino Unido", us: "Nueva York y EE. UU.", ch: "Suiza", eu: "Resto de Europa" },
    usedFor: "Se usa para",
    population: "Población",
    measures: (n: number) => (n === 1 ? "1 medida" : `${n} medidas`),
    more: (n: number) => `y ${n} áreas más`,
    areas: (n: number) => (n === 1 ? "1 área" : `${n} áreas`),
    noUse: "Todavía no hay ninguna cifra publicada que la use.",
    credit: "Crédito",
    open: "Abrir la fuente",
    rateTitle: "Cómo se calcula una tasa",
    rateFormula: (per: string) => `Casos registrados en un año ÷ habitantes × ${per}`,
    rateExample: "Los casos y los habitantes siempre salen de fuentes y años que coinciden.",
    gradesTitle: "Cuándo se pueden comparar dos cifras",
    grades: {
      A: { what: "La misma definición y la misma forma de contar, como el homicidio, o dos regiones dentro de una misma estadística nacional.", verdict: "Se da un veredicto." },
      B: { what: "El mismo delito según dos fuentes nacionales, con una diferencia conocida.", verdict: "Se da un veredicto y la diferencia se indica al lado." },
      C: { what: "Una etapa, una unidad o una definición distintas, y cualquier total de toda la criminalidad entre países.", verdict: "Sin veredicto. Las dos cifras se muestran como contornos y nunca se clasifican." },
    },
    tableSummary: "Todas las combinaciones de fuentes con grado",
    tableSources: "Fuentes",
    tableMissing: "Cualquier combinación que no esté en esta tabla tiene el grado C.",
    rulesTitle: "Reglas que sigue la web",
    rules: (min: number, band: string) => [
      "La cifra de cada región sale de una sola fuente. Nunca se mezclan dos fuentes en un solo número.",
      "Una comparación usa el último año que tienen las dos regiones.",
      `Menos de ${min} casos en un año: el área se raya, se marca con ≈ y no tiene veredicto. Para el homicidio se usa también la media de tres años.`,
      `Una diferencia de menos del ${band} se lee «aproximadamente igual».`,
      "La nacionalidad se compara con la nacionalidad, y el lugar de nacimiento con el lugar de nacimiento. Una comparación mixta se etiqueta como mixta.",
      "El último año se marca como provisional cuando el editor lo dice.",
      "La web muestra lo que se registró. No hace previsiones.",
    ],
    caveatsLead: "Cada advertencia tiene su entrada; la línea que acompaña a una cifra enlaza aquí.",
    severity: { info: "Información", warn: "Atención", strong: "Importante" },
    publisherNote: "Nota del editor",
    downloadsLead: "Los datos de la web, tal como se muestran, en archivos CSV. Los nombres de las columnas están en inglés. Reutilízalos según la licencia de cada fuente y cita al editor.",
    who: {
      title: "A quién se cuenta",
      lead: "Las páginas «Quién» dividen a las personas contadas en una etapa de la justicia (detenciones, condenas o prisión) en grupos, y comparan la parte de cada grupo con su parte de los habitantes.",
      kindsTitle: "Tres tipos de grupo",
      kinds: [
        { text: "Personas con la nacionalidad del país. Las personas naturalizadas también cuentan aquí." },
        { text: "Extranjeros que viven en el país con un permiso de residencia." },
        { text: "Turistas, trabajadores transfronterizos y personas sin residencia legal. Ninguna población residente les corresponde, así que no tienen ratio." },
      ],
      local: "El grupo local son los nacionales y, cuando la fuente los distingue, los extranjeros residentes. Cada fuente da solo algunos: la mayoría solo registra la nacionalidad. La web dice «extranjeros», e «inmigrantes» solo cuando la fuente mide el origen migratorio.",
      basesTitle: "Las bases",
      bases: {
        nationality: "Nacionales y extranjeros. Residentes y visitantes no se separan, y la web no estima cuántos extranjeros no viven en el país.",
        residence: "Nacionales, extranjeros residentes, población en asilo y no residentes. Los no residentes se muestran aparte, rayados y sin ratio.",
        birth: "Nacidos en el país y nacidos en el extranjero. Se usa como segunda población de referencia.",
        background: "Origen autóctono, nacidos en el extranjero, o nacidos en el país de padres nacidos en el extranjero. Solo residentes.",
      },
      usedIn: "Se usa para",
      notUsed: "Todavía no hay ninguna cifra con esta base.",
      ratioTitle: "Cuándo se calcula una ratio",
      ratio: (min: number, share: string) =>
        `La ratio es la parte del grupo en la etapa dividida por su parte de los habitantes. Solo se calcula con al menos ${min} casos y cuando el grupo es al menos el ${share} de los habitantes; si no, la fila muestra las dos partes y un guion, porque la ratio mostraría sobre todo quién está empadronado y quién no.`,
      partsTitle: "Continentes y países",
      parts: "La parte extranjera se divide por continentes y, un nivel más abajo, por países, cuando la fuente lo permite. Cada fila es una parte del mismo total, así que las filas suman. Dos divisiones con bases distintas nunca se muestran en el mismo gráfico.",
      countedLead: "Una etiqueta sobre las barras dice qué se cuenta:",
      mapTitle: "En los mapas",
      map: "Cuando el mapa se divide por nacionalidad, cada área tiene una columna. La altura sigue siendo la criminalidad registrada para la medida; las franjas son las partes de las personas detenidas por esa medida, por nacionalidad, porque la nacionalidad solo se conoce de las personas detenidas. Un área sin división se dibuja como un contorno discontinuo.",
      peopleTitle: "Personas, no delitos",
      people: "La mayoría de los delitos registrados no tienen ningún sospechoso identificado. La división describe a las personas detenidas, condenadas o encarceladas, no quién cometió todos los delitos. Tampoco se ajusta por edad ni por sexo.",
    },
    maps: {
      title: "Créditos de los mapas",
      lead: "Los límites de los mapas salen de estas fuentes, simplificados para dibujarlos. Los mapas no usan ningún servicio externo.",
      drawn: "Mapas",
      licence: "Licencia",
    },
    dl: {
      observations: "Todas las cifras de criminalidad registrada, de todas las regiones",
      factors: "Quién: detenciones, condenas y prisión por grupos, con las poblaciones de referencia",
      sources: "Todas las fuentes con la licencia y el enlace",
      caveats: "Todas las advertencias, en tres idiomas",
      byRegion: "Cifras de criminalidad registrada por región",
    },
  },
  en: {
    title: "Sources and method",
    description: "Every crimacasa source with its publisher, licence and link, how rates are worked out, and when two numbers can be compared.",
    lead: (n: number) =>
      `Every number on this site comes from an official, public source. This page lists all ${n} of them, explains how rates are worked out, and says when two numbers can fairly be compared.`,
    toc: { sources: "Sources", method: "Method", who: "Who is counted", maps: "Maps", caveats: "Caveats", downloads: "Downloads" },
    groups: { es: "Catalonia and Spain", gb: "London and the UK", us: "New York and the USA", ch: "Switzerland", eu: "Rest of Europe" },
    usedFor: "Used for",
    population: "Population",
    measures: (n: number) => (n === 1 ? "1 measure" : `${n} measures`),
    more: (n: number) => `and ${n} more areas`,
    areas: (n: number) => (n === 1 ? "1 area" : `${n} areas`),
    noUse: "No published figure uses it yet.",
    credit: "Credit",
    open: "Open the source",
    rateTitle: "How a rate is worked out",
    rateFormula: (per: string) => `Cases recorded in a year ÷ residents × ${per}`,
    rateExample: "Cases and residents always come from matching sources and years.",
    gradesTitle: "When two numbers can be compared",
    grades: {
      A: { what: "Same definition and same way of counting, such as homicide, or two regions inside one national statistic.", verdict: "A verdict is given." },
      B: { what: "The same offence from two national sources, with a known difference.", verdict: "A verdict is given and the difference is named beside it." },
      C: { what: "A different stage, unit or definition, and every total of all crime across countries.", verdict: "No verdict. Both numbers are shown as outlines and never ranked." },
    },
    tableSummary: "Every graded combination of sources",
    tableSources: "Sources",
    tableMissing: "Any combination missing from this table is graded C.",
    rulesTitle: "Rules the site follows",
    rules: (min: number, band: string) => [
      "Each region's figure comes from one source. Two sources are never blended into one number.",
      "A comparison uses the latest year both regions have.",
      `Fewer than ${min} cases in a year: the area is hatched, marked ≈, and gets no verdict. Homicide also uses a 3-year average.`,
      `A difference under ${band} reads "about the same".`,
      "Nationality is compared with nationality, and birthplace with birthplace. A mixed comparison is labelled as mixed.",
      "The newest year is marked provisional when the publisher says it is.",
      "The site shows what was recorded. It makes no forecasts.",
    ],
    caveatsLead: "Each caveat has its own entry; the line beside a figure links here.",
    severity: { info: "Note", warn: "Caution", strong: "Important" },
    publisherNote: "Publisher's note",
    downloadsLead: "The site's data as it is shown, in CSV files. Column names are in English. Reuse it under each source's licence and credit the publisher.",
    who: {
      title: "Who is counted",
      lead: "The Who pages split the people counted at one justice stage (arrests, convictions or prison) into groups, and compare each group's share with its share of residents.",
      kindsTitle: "Three kinds of group",
      kinds: [
        { text: "People who hold the country's nationality. Naturalised citizens count here too." },
        { text: "Foreign nationals who live in the country with a residence permit." },
        { text: "Tourists, cross-border commuters and people without legal residence. No resident population matches them, so they get no ratio." },
      ],
      local: "The local group is nationals and, where the source can tell, foreign residents. Each source gives only some of the groups: most record only nationality. The site says \"foreign nationals\", and \"immigrants\" only where a source measures migration background.",
      basesTitle: "The bases",
      bases: {
        nationality: "Nationals and foreign nationals. Residents and visitors are not separated, and the site does not estimate how many foreign nationals do not live there.",
        residence: "Nationals, foreign residents, the asylum population and non-residents. Non-residents are shown apart, hatched and without a ratio.",
        birth: "Born in the country and born abroad. Used as the second resident population.",
        background: "Native background, born abroad, or born in the country to parents born abroad. Residents only.",
      },
      usedIn: "Used for",
      notUsed: "No figure uses this basis yet.",
      ratioTitle: "When a ratio is given",
      ratio: (min: number, share: string) =>
        `The ratio is the group's share at the stage divided by its share of residents. It is given only with at least ${min} cases and when the group is at least ${share} of residents; otherwise the row shows both shares and a dash, because the ratio would mostly show who is and is not registered.`,
      partsTitle: "Continents and countries",
      parts: "The foreign part breaks down by continent and, one level deeper, by country, when the source has it. Each row is a share of the same total, so rows add up. Two splits on different bases are never put in one chart.",
      countedLead: "A tag above the bars says what is counted:",
      mapTitle: "On the maps",
      map: "When a map is split by nationality, each area gets one column. Its height is still recorded crime for the measure; its bands are the shares of people arrested for that measure, by nationality, because nationality is known only for people arrested. An area without a split is drawn as a dashed outline.",
      peopleTitle: "People, not crimes",
      people: "Most recorded offences have no identified suspect. The split describes the people arrested, convicted or imprisoned, not who committed all the crimes. Nothing is adjusted for age or sex.",
    },
    maps: {
      title: "Map credits",
      lead: "Map boundaries come from these sources, simplified for drawing. The maps use no outside service.",
      drawn: "Maps",
      licence: "Licence",
    },
    dl: {
      observations: "Every recorded-crime figure, for every region",
      factors: "Who: arrests, convictions and prison by group, with the resident populations",
      sources: "Every source with its licence and link",
      caveats: "Every caveat, in three languages",
      byRegion: "Recorded-crime figures by region",
    },
  },
} satisfies L<unknown>;
