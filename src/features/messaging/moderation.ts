import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { useBlockUser } from '@/features/community/blocks';
import { showActionSheet } from '@/lib/action-sheet';

import { USER_REPORT_REASONS } from './messaging';
import { useReportUser } from './queries';

/** Nachricht oder Nutzer, den man melden oder blockieren kann. */
export interface MessageModerationTarget {
  userId: string;
  userName: string | null;
  /** Gemeldet wird dann genau diese Nachricht. */
  messageId?: string;
}

/**
 * Melden und Blockieren in einem Aktionsblatt: die Meldegründe und "Nutzer blockieren" (Apple 1.2). Ein einziges Blatt, weil iOS
 * ein zweites nicht zuverlässig direkt nach dem ersten zeigt.
 */
export function useMessageModeration(): (target: MessageModerationTarget) => void {
  const { t } = useTranslation();
  const { mutate: report } = useReportUser();
  const { mutate: block } = useBlockUser();

  return useCallback(
    (target) => {
      const name = target.userName ?? t('community.unknownMember');

      const confirmBlock = () =>
        Alert.alert(t('community.block.title', { name }), t('community.block.message'), [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('community.block.confirm'),
            style: 'destructive',
            onPress: () =>
              block(target.userId, {
                onSuccess: () => Alert.alert(t('community.block.done', { name })),
                onError: () => Alert.alert(t('community.block.failed')),
              }),
          },
        ]);

      showActionSheet({
        title: target.messageId ? t('messages.report.titleMessage') : t('messages.report.titleUser', { name }),
        message: t('messages.report.message'),
        cancelLabel: t('common.cancel'),
        actions: [
          ...USER_REPORT_REASONS.map((reason) => ({
            label: t(`community.report.reasons.${reason}`),
            onPress: () =>
              report(
                { reportedUserId: target.userId, messageId: target.messageId, reason },
                { onSuccess: () => Alert.alert(t('community.report.done')), onError: () => Alert.alert(t('community.report.failed')) },
              ),
          })),
          { label: t('community.block.action', { name }), onPress: confirmBlock, destructive: true },
        ],
      });
    },
    [t, report, block],
  );
}
