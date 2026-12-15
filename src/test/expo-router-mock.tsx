import type { ReactNode } from 'react';
import { Pressable, Text } from 'react-native';

/**
 * Ersatz für `expo-router` in Komponententests. Nutzung:
 *   jest.mock('expo-router', () => require('@/test/expo-router-mock'));
 * Die Toolbar-Schaltflächen erscheinen als normale Buttons, damit Tests sie bedienen können.
 */
export const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
export const params: { current: Record<string, string> } = { current: {} };

const Nothing = () => null;

function ToolbarButton({ children, onPress, disabled, accessibilityLabel }: { children?: ReactNode; onPress?: () => void; disabled?: boolean; accessibilityLabel?: string }) {
  const label = accessibilityLabel ?? (typeof children === 'string' ? children : undefined);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}>
      {typeof children === 'string' ? <Text>{children}</Text> : null}
    </Pressable>
  );
}

function MenuAction({ children, onPress }: { children?: ReactNode; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole="menuitem" accessibilityLabel={typeof children === 'string' ? children : undefined} onPress={onPress}>
      {typeof children === 'string' ? <Text>{children}</Text> : null}
    </Pressable>
  );
}

function Passthrough({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}

export const Stack = Object.assign(Nothing, {
  Screen: Nothing,
  SearchBar: Nothing,
  Toolbar: Object.assign(Passthrough, { Button: ToolbarButton, Menu: Passthrough, MenuAction }),
});

export const useLocalSearchParams = () => params.current;

/** Umleitung als Text, damit Tests prüfen können, wohin es geht. */
export function Redirect({ href }: { href: unknown }) {
  return <Text>{`weiter-zu-${typeof href === 'string' ? href : JSON.stringify(href)}`}</Text>;
}
