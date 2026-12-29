import {get,readText,site} from "../../lib/job-desk-source.ts";

export async function markets(load=get, onFailure) {
  const codes=new Set();
  const patterns={projects:/"place_country_code":"([A-Z]{2})"/g,schools:/option value="([A-Z]{2})"/g,
    news:/"country":"([A-Z]{2})"/g,organizations:/"country":"([A-Z]{2})"/g};
  for (const area of ["crew","companies","locations","marketplace","jobs",...Object.keys(patterns)]) {
    const path=patterns[area] ? area+"?geo=off" : "api/places/discovery?mode=countries&surface=directory&areas="+area;
    try {
      let text=await readText(await load(site+"/"+path),5_000_000);
      if (!patterns[area]) {
        for (const row of JSON.parse(text).countries) if (/^[A-Z]{2}$/.test(row.id)) codes.add(row.id);
        continue;
      }
      text=text.replaceAll('\\"','"');
      if (area==="news") {
        if (onFailure && !text.includes('"facets":[')) throw Error("news_facets_missing");
        text=text.split('"facets":[').at(-1).split('],"count":')[0];
      }
      // Organization facets include countries whose entries are on later pages.
      if (area==="organizations") {
        for (const match of text.matchAll(/"countries":\[([^\]]*)\]/g)) {
          for (const hit of match[1].matchAll(/"value":"([A-Z]{2})","count":[1-9]/g)) codes.add(hit[1]);
        }
      }
      if (onFailure && !text.match(patterns[area]) && !text.includes("<main")) throw Error("directory_missing");
      for (const hit of text.matchAll(patterns[area])) codes.add(hit[1]);
    } catch (error) {
      if (!onFailure) throw error;
      onFailure(area);
    }
  }
  if (!codes.size) throw Error("countries_unavailable");
  return [...codes].sort();
}

if (import.meta.main) {
  const failed=[];
  const codes=await markets(get,area=>failed.push(area));
  const names=new Intl.DisplayNames("de",{type:"region"});
  console.log(JSON.stringify({failed,countries:Object.fromEntries(codes.map(code=>[code,names.of(code)]))}));
}
