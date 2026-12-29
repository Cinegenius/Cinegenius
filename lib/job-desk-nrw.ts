import {createHash} from "node:crypto";

// Open.NRW is a separate licence and trust boundary from JobSearch SE.
// Never follow a URL supplied by a caller or an unrecognised employer.
export const nrwBasis = "https://developer.karriere.nrw/";
export const nrwApi = "https://api.karriere.nrw/v1.0/opennrw/";
export const nrwSource = "https://karriere.nrw/stellenausschreibung/";
export const nrwId = /^nrw:[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

const cologne = "https://karriere.stadt-koeln.de/job/";
export const nrwRules = [
  {employer:"Stadt Köln", city:"Köln", location:"Oper Köln , Offenbachplatz", query:"Requisite",
    role:"leiter*in der requisite und rüstkammer", title:"Leitung der Requisite und Rüstkammer an der Oper", trade:"szenenbild",
    ref:"44648118", target:cologne+"Innenstadt-Leiterin-der-Requisite-und-R%C3%BCstkammer-%28mwd%29/1468534733/"},
  {employer:"Stadt Köln", city:"Köln", location:"Köln", query:"Veranstaltungstechnik",
    role:"meister*in der veranstaltungstechnik", title:"Meisterstelle für Veranstaltungstechnik in Porz", trade:"veranstaltungstechnik",
    ref:"44637963", target:cologne+"Porz-Meisterin-der-Veranstaltungstechnik-%28mwd%29-Bezirk-Porz/1457559733/"},
  {employer:"Stadt Troisdorf", city:"Troisdorf", location:"Troisdorf", query:"Veranstaltungstechnik",
    role:"ausbildung als fachkraft für veranstaltungstechnik", title:"Ausbildung in der Veranstaltungstechnik",
    trade:"veranstaltungstechnik", host:"karriere.troisdorf.de"},
  {employer:"Stadt Wesel", city:"Wesel", location:"Wesel", query:"Bühnenhaus",
    role:"leitung des städtischen bühnenhauses", title:"Leitung des Bühnenhauses", trade:"theater", host:"jobs.wesel.de"},
  {employer:"Westfälische Hochschule - Campus Gelsenkirchen", city:"Gelsenkirchen", location:"Gelsenkirchen", query:"Videopodcasts",
    role:"mitarbeiter/in social media und veranstaltungsmanagement", title:"Social Media und Veranstaltungen mit Video- und Audioproduktion",
    trade:"content-creation", host:"karriere.w-hs.de"}
] as const;
type Load=(url:string,fields?:string)=>Promise<Response>;
type Read=(res:Response,limit?:number)=>Promise<string>;
const clean=(raw:string)=>raw.replace(/<!--[\s\S]*?-->/g," ").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi," ")
  .replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/\s+/g," ").trim().toLowerCase();
const closed=/crew[\s.-]*united|stelle (?:ist |wurde )?(?:nicht mehr verfügbar|besetzt)|bewerbungsfrist (?:ist )?abgelaufen|keine bewerbungen mehr|unentgeltlich|unbezahlt/;

export function openData(load:Load,read:Read) {
  async function licensed() {
    const html=await read(await load(nrwBasis));
    return clean(html).includes("die daten stehen unter der lizenz datenlizenz deutschland – namensnennung 2.0")
      && html.includes('href="https://www.govdata.de/dl-de/by-2-0"') && html.includes("https://open.nrw/dataset/stellenangebote_des_stellenmarkt_nrw_");
  }
  async function discover() {
    const ids=new Set<string>();
    for(const query of new Set(nrwRules.map(rule=>rule.query))) {
      const raw=await read(await load(nrwApi+"suche?text="+encodeURIComponent(query),"json"));
      const data=JSON.parse(raw);
      if (!Array.isArray(data.items) || data.count!==data.items.length) throw Error("nrw_search_incomplete");
      for(const item of data.items) {
        if (!nrwId.test("nrw:"+item.uuid) || typeof item.title!=="string") throw Error("nrw_search_changed");
        if (nrwRules.some(r=>item.authority===r.employer && item.title.toLowerCase().startsWith(r.role))) ids.add("nrw:"+item.uuid);
      }
    }
    return [...ids];
  }
  async function html(url:string) {
    const res=await load(url);
    if ([404,410].includes(res.status)) return "";
    if (!res.headers.get("content-type")?.includes("text/html")) throw Error("nrw_portal_unavailable");
    return await read(res,1_000_000);
  }
  async function verify(id:string,now=new Date()) {
    if(!nrwId.test(id)) throw Error("invalid_nrw_id");
    const uuid=id.slice(4),source=nrwSource+uuid;
    const res=await load(nrwApi+"stellenausschreibungen/"+uuid+"/","json");
    if ([404,410].includes(res.status)) return null;
    const ad=JSON.parse(await read(res));
    if (ad?.uuid!==uuid || typeof ad.titel_der_stelle!=="string" || !ad.stellenbeschreibung) throw Error("invalid_nrw_ad");
    const rule=nrwRules.find(r=>r.employer===ad.ausschreibende_behoerde && r.location===ad.ort
      && ad.titel_der_stelle.toLowerCase().startsWith(r.role));
    const deadline=ad.bewerbungsfrist;
    if(!rule || ad.url!==source || typeof ad.jetzt_bewerben!=="string" || typeof deadline!=="string"
      || !/^\d{4}-\d\d-\d\d$/.test(deadline) || !Number.isFinite(Date.parse(deadline))
      || new Date(deadline).toISOString().slice(0,10)!==deadline || deadline<now.toLocaleDateString("sv-SE",{timeZone:"Europe/Berlin"})
      || closed.test(clean(ad.stellenbeschreibung))) return null;
    const date=deadline.split("-").reverse().join(".");
    let apply:string, details:string;
    if ("ref" in rule) {
      if(ad.jetzt_bewerben!=="https://kdn-dachverband-kommunale.contactrh.com/jobs/14239/"+rule.ref+"/de_DE") return null;
      // Use the reviewed municipal job and application page, without redirectors or tracking.
      apply=rule.target;
      details=clean(await html(apply));
      if (!details.includes("jetzt bewerben") || !details.includes("bewerbungsfrist: "+date)) return null;
    } else {
      const base="https://"+rule.host;
      let dest=ad.jetzt_bewerben;
      if(!dest.startsWith(base+"/")) return null;
      if (/^\/[a-z0-9]{5}$/.test(dest.slice(base.length))) {
        const jump=await load(dest);
        if([404,410].includes(jump.status)) return null;
        if(![301,302,307,308].includes(jump.status)) throw Error("nrw_redirect_unavailable");
        dest=jump.headers.get("location")??"";
      }
      const path=dest.split("?")[0];
      if(!path.startsWith(base+"/jobposting/") || !/^[a-f0-9]{40,41}$/.test(path.slice((base+"/jobposting/").length))) return null;
      const page=await html(path);
      details=clean(page);
      apply=base+"/de"+path.slice(base.length)+"/apply";
      if(!details.includes(date) || !page.includes('href="'+apply+'"')) return null;
      const form=clean(await html(apply));
      if(!form.startsWith(rule.role) || closed.test(form)) return null;
    }
    if(!details.startsWith(rule.role) || closed.test(details)
      || !/tvöd|tv-l|nv bühne|ausbildungsvergütung|attraktive vergütung|entgeltgruppe/.test(details)) return null;
    if(rule.trade==="content-creation" && !/videoschnitt|videoclips|videopodcast/.test(details)) return null;
    const facts={title:rule.title,employer:rule.employer,city:rule.city,country:"DE",trade:rule.trade,language:"de",
      source_url:source,source_key:id,apply_url:apply,deadline,pay:"paid",permission:"link",evidence:nrwBasis};
    const digest=createHash("sha256").update(JSON.stringify(facts)).digest("hex");
    return {digest,proposal:{...facts,last_checked_at:now.toISOString(),review_note:"Karriere.NRW · dl-de/by-2-0 · "+uuid}};
  }
  return {licensed,discover,verify};
}
