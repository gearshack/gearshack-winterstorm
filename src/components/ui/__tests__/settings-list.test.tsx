import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '@/test/render';

import { Button } from '../button';
import { SettingsGroup, SettingsRow } from '../settings-list';

describe('SettingsGroup und SettingsRow', () => {
  it('zeigt Titel, Zeilen und Erklärung', async () => {
    await renderScreen(
      <SettingsGroup title="About" footer="Hinweis unter der Gruppe">
        <SettingsRow title="Version" value="1.0.0" />
        <SettingsRow title="Support" onPress={() => {}} />
      </SettingsGroup>,
    );
    expect(screen.getByText('About')).toBeTruthy();
    expect(screen.getByText('Hinweis unter der Gruppe')).toBeTruthy();
    expect(screen.getByText('Version')).toBeTruthy();
    expect(screen.getByText('1.0.0')).toBeTruthy();
  });

  it('macht nur Zeilen mit Aktion antippbar und beschriftet sie mit Wert', async () => {
    const onPress = jest.fn();
    await renderScreen(
      <SettingsGroup>
        <SettingsRow testID="static" title="Version" value="1.0.0" />
        <SettingsRow testID="action" title="Units" value="kg" onPress={onPress} />
      </SettingsGroup>,
    );
    expect(screen.getByTestId('static').props.accessibilityRole).toBeUndefined();
    expect(screen.getByTestId('static').props.accessibilityLabel).toBe('Version, 1.0.0');
    expect(screen.getByTestId('action').props.accessibilityRole).toBe('button');
    expect(screen.getByTestId('action').props.accessibilityLabel).toBe('Units, kg');
    await fireEvent.press(screen.getByTestId('action'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('Button destructive', () => {
  it('löst aus und ist im deaktivierten Zustand gesperrt', async () => {
    const onPress = jest.fn();
    const first = await renderScreen(<Button variant="destructive" title="Delete account" onPress={onPress} />);
    await fireEvent.press(screen.getByLabelText('Delete account'));
    expect(onPress).toHaveBeenCalledTimes(1);
    await first.unmount();

    await renderScreen(<Button variant="destructive" title="Delete account" disabled onPress={onPress} />);
    await fireEvent.press(screen.getByLabelText('Delete account'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
