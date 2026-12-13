'use client';
import {Children, isValidElement, useSyncExternalStore, type ComponentProps} from 'react';
import Link from 'next/link';
import {ExternalLink} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {nativeWorkBrowserContainerAvailable, nativeWorkBrowserContainerServer, nativeWorkBrowserContainerSubscribe} from '@/lib/native-work-browser-container';
import {nativeWorkExternalPath} from '@/lib/native-work-browser-path';

/** Native capture handles the click before either Next routing or the draft
 * guard. This component only makes the separate browser destination explicit. */
export default function WorkspaceLink({href, children, ...props}: ComponentProps<typeof Link>) {
  const native = useSyncExternalStore(nativeWorkBrowserContainerSubscribe, nativeWorkBrowserContainerAvailable, nativeWorkBrowserContainerServer);
  const t = useTranslations('BrowserWorkspace');
  const external = native && typeof href === 'string' && nativeWorkExternalPath(href) !== null;
  const hasIcon = Children.toArray(children).some(child => isValidElement(child) && child.type === ExternalLink);
  return <Link {...props} href={href} {...(external ? {title: t('openInBrowser'), 'data-work-browser-external': 'v1'} : {})}>
    {children}
    {external && <>{!hasIcon && <ExternalLink size={14} aria-hidden='true'/>}<span className='sr-only'> · {t('openInBrowser')}</span></>}
  </Link>;
}
