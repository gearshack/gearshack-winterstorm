import { Redirect, type Href } from 'expo-router';
import type { PropsWithChildren } from 'react';
import { View } from 'react-native';

import { Skeleton } from '@/components/ui/skeleton';
import { spacing } from '@/theme/tokens';

import { useFeatureFlag } from './queries';

export interface FlagGateProps extends PropsWithChildren {
  /** Schalter des Webs (`feature_flags.feature_key`), der den Bereich freigibt; bei mehreren genügt einer. */
  flag: string | readonly string[];
  /** Wohin es geht, wenn der Schalter für den Nutzer aus ist (auch bei einem direkten Link). */
  redirectTo: Href;
}

/** Zeigt den Inhalt nur, wenn der Schalter an ist. Bis er bekannt ist, stehen Platzhalter da; es wird nicht vorzeitig umgeleitet. */
export function FlagGate({ flag, redirectTo, children }: FlagGateProps) {
  const { enabled, isLoading } = useFeatureFlag(flag);
  if (isLoading) {
    return (
      <View style={{ padding: spacing.md, gap: spacing.md }} accessibilityLabel="loading" accessibilityRole="progressbar">
        <Skeleton height={32} width="50%" />
        <Skeleton height={104} />
      </View>
    );
  }
  if (!enabled) return <Redirect href={redirectTo} />;
  return <>{children}</>;
}
