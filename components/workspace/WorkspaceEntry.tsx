"use client";
import type {ReactNode} from 'react';
import {useNativeCapability} from '@/lib/use-native-capability';
import NativeWorkspaceEntry from '@/components/app/NativeWorkspaceEntry';

/** Presentation choice only; both native and browser verify their own access. */
export default function WorkspaceEntry({browser}: {browser:ReactNode}) {
  const native=useNativeCapability('workspace');
  return native?<NativeWorkspaceEntry/>:browser??<NativeWorkspaceEntry/>;
}
