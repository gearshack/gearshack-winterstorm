import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { showActionSheet } from '@/lib/action-sheet';

import { BulletinError, REPORT_REASONS } from './bulletin/bulletin';
import { useReportContent } from './bulletin/queries';
import { useBlockUser } from './blocks';

/** Text zu einem Fehler beim Schreiben: bekannte Ablehnungen (gesperrt, Limit, Dublette, Frist) genau, sonst allgemein. */
export function useWriteErrorMessage(): (error: unknown) => string {
  const { t } = useTranslation();
  return useCallback((error) => (error instanceof BulletinError ? t(`community.errors.${error.kind}`) : t('community.errors.saveFailed')), [t]);
}

/** Fremder Inhalt, den der Nutzer melden oder dessen Verfasser er blockieren kann. */
export interface ModerationTarget {
  type: 'post' | 'reply';
  id: string;
  authorId: string;
  authorName: string | null;
}

/**
 * Meldeweg und Blockieren für fremde Beiträge und Antworten in einem Aktionsblatt: die Meldegründe und "Nutzer blockieren".
 * Apple verlangt für nutzererzeugte Inhalte beides (Richtlinie 1.2). Ein einziges Blatt statt zweier hintereinander, weil
 * iOS ein zweites Blatt nicht zuverlässig direkt nach dem ersten zeigt.
 */
export function useModeration(): (target: ModerationTarget) => void {
  const { t } = useTranslation();
  const { mutate: report } = useReportContent();
  const { mutate: block } = useBlockUser();

  return useCallback(
    (target) => {
      const name = target.authorName ?? t('community.unknownMember');

      const confirmBlock = () =>
        Alert.alert(t('community.block.title', { name }), t('community.block.message'), [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('community.block.confirm'),
            style: 'destructive',
            onPress: () =>
              block(target.authorId, {
                onSuccess: () => Alert.alert(t('community.block.done', { name })),
                onError: () => Alert.alert(t('community.block.failed')),
              }),
          },
        ]);

      showActionSheet({
        title: t('community.report.title'),
        message: t('community.report.message'),
        cancelLabel: t('common.cancel'),
        actions: [
          ...REPORT_REASONS.map((reason) => ({
            label: t(`community.report.reasons.${reason}`),
            onPress: () =>
              report(
                { targetType: target.type, targetId: target.id, reason },
                {
                  onSuccess: () => Alert.alert(t('community.report.done')),
                  onError: (error) => Alert.alert(error instanceof BulletinError && error.kind === 'duplicate' ? t('community.report.duplicate') : t('community.report.failed')),
                },
              ),
          })),
          { label: t('community.block.action', { name }), onPress: confirmBlock, destructive: true },
        ],
      });
    },
    [t, report, block],
  );
}
