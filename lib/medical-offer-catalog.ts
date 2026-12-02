/** Film locations and props only; categories do not certify clinical use or staff qualifications. */
export const MEDICAL_LOCATION_CATEGORIES = [
  {
    "value": "Krankenhaus",
    "messageKey": "locationTypes.hospital"
  },
  {
    "value": "Arztpraxis",
    "messageKey": "locationTypes.practice"
  },
  {
    "value": "Zahnarztpraxis",
    "messageKey": "locationTypes.dental"
  },
  {
    "value": "Therapie-Reha",
    "messageKey": "locationTypes.rehab"
  },
  {
    "value": "Pflegeeinrichtung",
    "messageKey": "locationTypes.care"
  },
  {
    "value": "Medizinisches Labor",
    "messageKey": "locationTypes.laboratory"
  },
  {
    "value": "Pathologie",
    "messageKey": "locationTypes.pathology"
  },
  {
    "value": "Rettungswache",
    "messageKey": "locationTypes.rescueStation"
  }
] as const;
export const MEDICAL_LOCATION_ROOMS = [
  [
    "medical_operating",
    "Operationssaal"
  ],
  [
    "medical_emergency",
    "Notaufnahme / Schockraum"
  ],
  [
    "medical_intensive",
    "Intensivstation"
  ],
  [
    "medical_ward",
    "Patientenzimmer / Station"
  ],
  [
    "medical_examination",
    "Behandlungs- / Untersuchungsraum"
  ],
  [
    "medical_waiting",
    "Anmeldung / Wartezimmer"
  ],
  [
    "medical_laboratory",
    "Labor"
  ],
  [
    "medical_imaging",
    "Röntgen / CT / MRT"
  ],
  [
    "medical_maternity",
    "Geburtshilfe / Kreißsaal"
  ],
  [
    "medical_pathology",
    "Pathologie / Obduktion"
  ],
  [
    "medical_therapy",
    "Therapie- / Reharaum"
  ]
] as const;
export const MEDICAL_VEHICLE_CATEGORIES = [
  [
    "fahrzeuge-rtw",
    "Rettungswagen (RTW)"
  ],
  [
    "fahrzeuge-ktw",
    "Krankentransportwagen (KTW)"
  ],
  [
    "fahrzeuge-nef",
    "Notarzteinsatzfahrzeug (NEF)"
  ],
  [
    "fahrzeuge-naw",
    "Notarztwagen (NAW)"
  ],
  [
    "fahrzeuge-itw",
    "Intensivtransportwagen (ITW)"
  ],
  [
    "fahrzeuge-medizin-historisch",
    "Historisches Rettungsfahrzeug"
  ],
  [
    "fahrzeuge-medizin-sonstige",
    "Weiteres medizinisches Fahrzeug"
  ]
] as const;
export const MEDICAL_PROP_CATEGORIES = [
  [
    "medizin-moebel",
    "Krankenhaus- und Praxismöbel"
  ],
  [
    "medizin-betten",
    "Krankenbetten und Untersuchungsliegen"
  ],
  [
    "medizin-mobilitaet",
    "Tragen, Rollstühle und Gehhilfen"
  ],
  [
    "medizin-op-intensiv",
    "OP- und Intensiv-Requisiten"
  ],
  [
    "medizin-diagnostik",
    "Monitore und Diagnostik-Requisiten"
  ],
  [
    "medizin-labor-zahnarzt",
    "Labor- und Zahnarzt-Requisiten"
  ],
  [
    "medizin-instrumente",
    "Medizinische Instrumente und Verbrauchsrequisiten"
  ]
] as const;
export const MEDICAL_COMPANY_CATEGORIES = [
  [
    "medizin-requisitenverleih",
    "Medizinischer Requisiten- und Ausstattungsverleih"
  ],
  [
    "medizin-motivservice",
    "Medizinische Locations und Motivservice"
  ]
] as const;

export function locationCategoryMatches(value: string, selected: string): boolean {
  return value === selected || (selected === "Medizin" && MEDICAL_LOCATION_CATEGORIES.some(item => item.value === value));
}
