type Props = {sources:string[]; label:string; provider:string; license:string};

export default function JobDataCredit({sources,label,provider,license}:Props) {
  if (!sources.some(url=>/^https:\/\/karriere\.nrw\/stellenausschreibung\/[0-9a-f-]{36}$/.test(url))) return null;
  return <p className="mt-2 text-xs text-text-secondary [overflow-wrap:anywhere]">
    {label}{" "}
    <a className="underline" href="https://developer.karriere.nrw/" target="_blank" rel="noopener noreferrer">{provider}</a>
    {" · "}<a className="underline" href="https://www.govdata.de/dl-de/by-2-0" target="_blank" rel="noopener noreferrer">{license}</a>
  </p>;
}
