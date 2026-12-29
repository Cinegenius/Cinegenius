import {test} from "node:test";
import assert from "node:assert/strict";
import {markets} from "./markets.mjs";

const load=async url=>{
  if (url.includes("areas=")) return Response.json({countries:[{id:"CH"},{id:"US"},{id:"abc"}]});
  if (url.includes("schools")) return new Response('<option value="FI">');
  if (url.includes("projects")) return new Response('{\\"place_country_code\\":\\"GE\\"}');
  if (url.includes("news")) return new Response('{"country":"XX","facets":[{"country":"FR"}],"count":1}');
  return new Response('{"country":"DE","countries":[{"value":"NZ","count":4},{"value":"SE","count":0}]}');
};

test("Combines all areas, global organization facets and news facets once",async()=>{
  assert.deepEqual(await markets(load),["CH","DE","FI","FR","GE","NZ","US"]);
});
test("A partial discovery preserves other results for research and fails closed for publishing",async()=>{
  const failed=[];
  const offline=url=>url.includes("schools")?new Response("",{status:503}):load(url);
  assert.deepEqual(await markets(offline,area=>failed.push(area)),["CH","DE","FR","GE","NZ","US"]);
  assert.deepEqual(failed,["schools"]);
  await assert.rejects(markets(offline));
});
test("Missing country evidence cannot look like a fully searched empty directory",async()=>{
  await assert.rejects(markets(async()=>new Response(""),()=>{}),/countries_unavailable/);
});
