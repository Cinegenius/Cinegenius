import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as media from "./company-video.ts";
import * as privacy from "./profile-privacy.ts";

const code = ts.transpileModule(readFileSync(new URL("./home-showreels.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
function fixture({ profiles = [], companies = [], settings = [], blocked = [], deny = [], settingsError = null } = {}) {
  const requests = [];
  const db = {
    from(table) {
      let data = { profiles, companies, user_settings: settings }[table];
      return {
        select() { return this; }, order() { return this; }, in() { return this; },
        eq(key, value) { data = data.filter(row => row[key] === value); return this; },
        neq(key, value) { data = data.filter(row => JSON.stringify(row[key]) !== value); return this; },
        limit(n) { data = data.slice(0, n); return this; },
        abortSignal(signal) { signal.throwIfAborted(); return { data, error: table === "user_settings" ? settingsError : null }; },
      };
    },
    rpc(name, args) {
      assert.equal(name, "readable_portfolio_clip");
      assert.equal(args.p_viewer, null);
      requests.push(args.p_poster);
      return { abortSignal: () => ({data: deny.includes(args.p_poster) ? null : 2048}) };
    },
  };
  const mocks = {
    "server-only": {}, "@/lib/db": { db }, "@/lib/company-video": media, "@/lib/profile-privacy": privacy,
    "@/lib/linked-profile-access": { blockedMediaOwnerIds: async () => blocked },
  };
  const api = {};
  new Function("exports", "require", code)(api, name => mocks[name]);
  return { run: () => api.homeShowreels("viewer", new AbortController().signal), requests };
}
const person = name => ({
  user_id: name, display_name: name, slug: name,
  portfolio_videos: [{ title: "Work", after: "/api/media/" + name + "/" + "a".repeat(32) + ".webp", description:"private-test-detail" }],
});
test("only approved public work reaches the web feature, without unrelated metadata", async () => {
  const profiles = ["ready","members","optout","ghost","blocked","friends"].map(person);
  const settings = [
    {user_id:"members",profile_visibility:"members"}, {user_id:"optout",show_in_home_crew:false},
    {user_id:"ghost",ghost_mode:true}, {user_id:"friends",profile_visibility:"private"},
  ];
  const companies = [true,false].map(published => ({ ...person("office"), name:"Office", slug:"office", published }));
  const { run, requests } = fixture({profiles,settings,companies,blocked:["blocked"]});
  const result = await run();
  assert.deepEqual(result.map(row=>row.href).sort(),["/companies/office","/profile/ready"]);
  assert.equal(requests.length,2);
  assert.ok(!JSON.stringify(result).includes("private-test-detail"));
});
test("failed visibility checks, denied media and malformed clips are not featured", async () => {
  const hidden = person("hidden");
  assert.deepEqual(await fixture({profiles:[hidden],settingsError:{}}).run(),[]);
  assert.deepEqual(await fixture({profiles:[hidden],deny:[hidden.portfolio_videos[0].after]}).run(),[]);
  hidden.portfolio_videos[0].after = 'https://example.invalid/untrusted.mp4';
  const bad = fixture({profiles:[hidden]});
  assert.deepEqual(await bad.run(),[]);
  assert.deepEqual(bad.requests,[]);
});
