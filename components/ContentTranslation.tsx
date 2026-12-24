import type { ReactNode } from "react";
import type { ContentReference, ContentTranslation } from "@/lib/content-translation";

export type ContentTranslationObservation = ContentReference & {field: string; instance: object};

// Keep the public field wrappers and their formatting hooks. The caller supplies
// the exact text to display, including any editorially selected news edition.
export function useTranslatedContent({source}: ContentReference & {
  field: string;
  source: string | null | undefined;
  active?: boolean;
}) {
  return {text: source, translated: false, locale: undefined};
}

export function TranslatedText({kind, field, children, className, renderBlock}: ContentReference & {
  field: string;
  children: string | null | undefined;
  className?: string;
  renderBlock?: (text: string) => ReactNode;
  onStatusChange?: (reference: ContentTranslationObservation, status: ContentTranslation["status"] | undefined) => void;
}) {
  const Element = renderBlock ? "div" : "span";
  return <Element className={className} data-content-kind={kind} data-content-field={field}>
    {renderBlock ? renderBlock(children ?? "") : children}
  </Element>;
}

// Existing directory and app layouts still provide these optional slots.
export const ContentTranslationActions: (props: {unavailable?: boolean; className?: string}) => null = () => null;
export const ContentTranslationNotice: (props?: {hideAutomaticNotice?: boolean; hideStatusText?: boolean}) => null = () => null;
