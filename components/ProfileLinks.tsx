import {ArrowUpRight} from 'lucide-react';
import {publicProfileLinks} from '@/lib/profile-links';

export default function ProfileLinks({value, website, className = ''}: {value?: unknown; website?: string | null; className?: string}) {
  const links = publicProfileLinks(value, website);
  if (!links.length) return null;
  return <div className={`flex min-w-0 flex-wrap gap-2 ${className}`} data-profile-links>
    {links.map(link => <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer nofollow ugc" className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm text-gold hover:bg-bg-elevated"><span className="min-w-0 break-words [overflow-wrap:anywhere]">{link.label}</span><ArrowUpRight size={16} className="shrink-0"/></a>)}
  </div>;
}
