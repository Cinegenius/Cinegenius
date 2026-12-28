"use client";

import { Check, ChevronDown } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";

type Choice = { value: string; label: string; shortLabel?: string; disabled?: boolean };

export default function DirectoryChoices({ label, options, values, onChange, multiple = true, list = false }: {
  label: string;
  options: readonly Choice[];
  values: readonly string[];
  onChange: (values: string[]) => void;
  multiple?: boolean;
  list?: boolean;
}) {
  const id = useId();
  const row = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);

  // Keep one actual line of options at rest, regardless of language or font.
  // Clipped rows must also be out of the tab order and accessibility tree.
  useLayoutEffect(() => {
    const element = row.current;
    if (!element || list) return;
    const buttons = Array.from(element.querySelectorAll<HTMLButtonElement>("[data-value]"));
    const measure = () => {
      const top = toggle.current?.offsetTop ?? 0;
      const wrapped = buttons.map(button => button.offsetTop > top + 1);
      buttons.forEach((button, index) => { button.inert = !expanded && wrapped[index]; });
      setOverflow(wrapped.some(Boolean));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    buttons.forEach(button => observer.observe(button));
    return () => observer.disconnect();
  }, [expanded, options, list]);

  if (!options.length && !values.length) return null;
  return <div className="directory-choices" data-list={list || undefined} role="group" aria-label={label} ref={row} id={id}
    data-expanded={list || expanded} onKeyDown={event => {
      if (event.key === "Escape" && expanded) {
        event.stopPropagation();
        setExpanded(false);
        toggle.current?.focus();
      }
    }}>
    {!list && <button className="directory-choices__toggle" type="button" ref={toggle}
      disabled={!overflow && !expanded && !options.some(option => option.shortLabel && option.shortLabel !== option.label)} aria-expanded={expanded} aria-controls={id}
      onClick={() => setExpanded(value => !value)}>
      <span>{label}</span><ChevronDown size={15} aria-hidden="true" />
    </button>}
    {options.map(({value, label: name, shortLabel, disabled}) => {
      const active = values.includes(value);
      return <button type="button" key={value} data-value={value} aria-pressed={active}
        disabled={disabled && !active} title={name}
        onClick={() => onChange(active ? values.filter(entry => entry !== value) : multiple ? [...values, value] : [value])}>
        {list && <span className="directory-choice-check" aria-hidden="true">{active && <Check size={13} />}</span>}
        <span>{list || expanded ? name : shortLabel || name}</span>
      </button>;
    })}
  </div>;
}
