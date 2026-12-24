"use client";

import { useEffect, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Check, ChevronDown, CircleParking, Clock3, Lightbulb, MapPin, MoveVertical,
  Scan, Sofa, Truck, Users,
} from "lucide-react";
import { TranslatedText, useTranslatedContent } from "./ContentTranslation";
import type { LocationMeta } from "./LocationDetail";
import { locationDescriptionBlocks } from "@/lib/location-description";
import { locationRoomLabel } from "@/lib/location-rooms";
import web from "./LocationWeb.module.css";

function useListingText(id: string, field: "title" | "description", source: string) {
  const t = useTranslations("contentTranslation");
  const result = useTranslatedContent({kind: "listing", id, field, source});
  return {
    text: result.text || source,
    props: {
      "data-content-kind": "listing", "data-content-field": field,
      "data-machine-translated": result.translated ? "true" : undefined,
      lang: result.translated ? result.locale : undefined,
      title: result.translated ? t("machineLabel") : undefined,
    },
  };
}

export function LocationTitle({id, title}: {id: string; title: string}) {
  const {text, props} = useListingText(id, "title", title);
  const parts = text.match(/^(.+?)\s+\|\s+(.+)$/u);
  return <div {...props}>
    <h1>{parts ? parts[1] : text}</h1>
    {parts && <p className={web.subtitle}>{parts[2]}</p>}
  </div>;
}

export function LocationDescription({id, source}: {id: string; source: string}) {
  const t = useTranslations();
  const {text, props} = useListingText(id, "description", source);
  return <section className={web.description}>
    <h2>{t("Ui.text_802131a6b63644")}</h2>
    <div {...props}>
      {locationDescriptionBlocks(text).map(({heading, lines, isList, bulleted}, i) => (
        <div key={i} data-list={isList || undefined}>
          {heading && <h3>{heading}</h3>}
          {isList ? <ul>{lines.map((line, j) => <li key={j}>
            {!bulleted && <Check size={15} aria-hidden />}{line}
          </li>)}</ul> : <p>{lines.join("\n")}</p>}
        </div>
      ))}
    </div>
  </section>;
}

type OverviewProps = {
  id: string; city: string; type: string; meta: LocationMeta;
  amenityLabels: Record<string, string>; setting: string | null;
};

export function LocationOverview({id, city, type, meta, amenityLabels, setting}: OverviewProps) {
  const t = useTranslations();
  const numbers = new Intl.NumberFormat(useLocale());
  const cards = useRef<HTMLDivElement>(null);
  const facts = [
    {icon: Scan, label: t("Ui.text_858a56aaf92c35"), value: meta.sqm && numbers.format(meta.sqm) + " m²"},
    {icon: MoveVertical, label: t("Ui.text_2097c8965823f2"), value: meta.ceiling_height_m && numbers.format(meta.ceiling_height_m) + " m"},
    {icon: Users, label: t("Ui.text_8c95b59cdc03d1"), value: meta.max_crew && t("Ui.text_c245b9e060f31e", {value1: numbers.format(meta.max_crew)})},
    {icon: CircleParking, label: t("AdminReview.fields.parking_spots"), value: meta.parking_spots != null && numbers.format(meta.parking_spots)},
  ].filter(fact => fact.value);

  const facilities = new Set<string>();
  const lighting = new Set<string>();
  const delivery = new Set<string>();
  if (setting) facilities.add(setting);
  if (meta.natural_light) lighting.add(t("AdminReview.fields.natural_light"));
  if (meta.blackout_possible) lighting.add(t("Ui.text_71f7048b9c1392") + " · " + t("Ui.text_00cc54c4d91fa1"));
  if (meta.power_available) lighting.add([t("Ui.text_ef4eb59f4ec025"), meta.power_details].filter(Boolean).join(" · "));
  if (meta.loading_access) delivery.add(t("Ui.text_78f3462ff79135") + " · " + t("Ui.text_6f775dde6e8764"));
  for (const key of meta.amenities ?? []) {
    const group = ["loading_bay", "elevator"].includes(key) ? delivery
      : ["generator", "sound_insulated"].includes(key) ? lighting : facilities;
    if (key.trim()) group.add(amenityLabels[key] || key);
  }
  if (Array.isArray(meta.rooms)) {
    for (const room of meta.rooms) facilities.add(locationRoomLabel(room, type, t));
  }
  const groups = [
    {icon: Sofa, label: t("LocationProfile.infrastructure"), items: facilities},
    {icon: Lightbulb, label: t("LocationProfile.lighting"), items: lighting},
    {icon: Truck, label: t("LocationProfile.delivery"), items: delivery},
  ].filter(group => group.items.size);
  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 767px)");
    const arrange = () => cards.current?.querySelectorAll("details").forEach((card, i) => {
      card.open = i === 0 || !narrow.matches;
    });
    arrange();
    narrow.addEventListener("change", arrange);
    return () => narrow.removeEventListener("change", arrange);
  }, [id, groups.length]);

  return <>
    {!!facts.length && <dl className={web.facts} data-item-facts>
      {facts.map(({icon: Icon, label, value}) => <div key={label}>
        <dt><Icon size={21} aria-hidden />{label}</dt><dd>{value}</dd>
      </div>)}
    </dl>}
    {!!groups.length && <div ref={cards} className={web.cards} data-location-info>
      {groups.map(({icon: Icon, label, items}) => <details key={label} open>
        <summary><Icon size={21} aria-hidden />{label}<ChevronDown size={16} aria-hidden /></summary>
        <ul>{Array.from(items, item => <li key={item}><Check size={16} aria-hidden />{item}</li>)}</ul>
      </details>)}
    </div>}
    {(meta.shooting_hours || meta.availability_notes || meta.access_notes) && <div className={web.conditions}>
      {(meta.shooting_hours || meta.availability_notes) && <details>
        <summary><Clock3 size={19} aria-hidden />{t("LocationProfile.terms")}<ChevronDown size={16} aria-hidden /></summary>
        <dl>
          {meta.shooting_hours && <div><dt>{t("AdminReview.fields.shooting_hours")}</dt><dd>{meta.shooting_hours}</dd></div>}
          {meta.availability_notes && <div><dt>{t("Ui.text_e6c48894da484b")}</dt>
            <dd><TranslatedText kind="listing" id={id} field="availability_notes">{meta.availability_notes}</TranslatedText></dd>
          </div>}
        </dl>
      </details>}
      {meta.access_notes && <details>
        <summary><MapPin size={19} aria-hidden />{t("Ui.text_9c68248af7b8fc")}<span>{city}</span><ChevronDown size={16} aria-hidden /></summary>
        <p><TranslatedText kind="listing" id={id} field="access_notes">{meta.access_notes}</TranslatedText></p>
      </details>}
    </div>}
  </>;
}
