import { ActionSheetIOS, Alert, Platform } from 'react-native';

export interface ActionSheetOption {
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

/**
 * Zeigt eine Auswahl von Aktionen: als iOS-Aktionsblatt, auf anderen Plattformen als Dialog.
 * Der Abbrechen-Eintrag kommt immer dazu.
 */
export function showActionSheet(options: { title?: string; message?: string; actions: ActionSheetOption[]; cancelLabel: string }): void {
  const { title, message, actions, cancelLabel } = options;

  if (Platform.OS === 'ios') {
    const destructiveButtonIndex = actions.findIndex((action) => action.destructive);
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        message,
        options: [...actions.map((action) => action.label), cancelLabel],
        cancelButtonIndex: actions.length,
        destructiveButtonIndex: destructiveButtonIndex >= 0 ? destructiveButtonIndex : undefined,
      },
      (index) => actions[index]?.onPress(),
    );
    return;
  }

  Alert.alert(title ?? '', message, [
    ...actions.map((action) => ({
      text: action.label,
      style: action.destructive ? ('destructive' as const) : ('default' as const),
      onPress: action.onPress,
    })),
    { text: cancelLabel, style: 'cancel' as const },
  ]);
}
