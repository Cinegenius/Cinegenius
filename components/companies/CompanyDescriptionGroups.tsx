import { companyDescriptionGroups } from "@/lib/company-description";
import CompanyDescription from "./CompanyDescription";
import styles from "./CompanyDescriptionGroups.module.css";

export function renderCompanyDescription(text: string) {
  const description = companyDescriptionGroups(text);
  if (!description) return <CompanyDescription>{text}</CompanyDescription>;
  const {intro, groups} = description;
  const lengths = groups.map(({items}) => Math.max(...items.map(line => line.length)));
  // Give a column with substantially longer entries a little more room.
  const wide = groups.length === 2 && Math.max(...lengths) > Math.min(...lengths) * 1.5
    ? lengths.indexOf(Math.max(...lengths)) : undefined;

  return <div data-company-groups="" className={styles.description}>
    {intro.length > 0 && <div className={styles.intro}>
      {intro.map((line, index) => <span key={index}>{line}</span>)}
    </div>}
    <div className={styles.groups} data-wide={wide}>
      {groups.map(({title, items}, index) => (
        <section key={index}>
          <h3>{title}</h3>
          <ul>
            {items.map((item, itemIndex) => {
              const prefix = item.match(/^(\/\/|[•▪–*-]|(?:19|20)\d\d)\s+(?=\S)/u)?.[1];
              return <li key={itemIndex}>
                {prefix && <span className={styles.prefix}>{prefix} </span>}
                <span>{prefix ? item.slice(prefix.length).trimStart() : item}</span>
              </li>;
            })}
          </ul>
        </section>
      ))}
    </div>
  </div>;
}
