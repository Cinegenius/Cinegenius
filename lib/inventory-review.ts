export type ReviewScope = {
  companyId: string | null;
  name: string;
  count: number;
  confirmedAt: string | null;
  dueAt: string;
  due: boolean;
};

export type ReviewDetail = ReviewScope & {
  version: string;
  company: { city: string | null; website: string | null; description: string | null } | null;
  items: {
    id: string;
    name: string;
    image: string | null;
    category: string;
    source: "catalog" | "listing" | "personal";
  }[];
};
