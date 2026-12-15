import { fireEvent, screen } from '@testing-library/react-native';

import PrivacyScreen from '@/app/(app)/settings/privacy';
import { renderScreen } from '@/test/render';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));

const mockUpdate = jest.fn();
const mockRefetch = jest.fn();
let mockQuery: Record<string, unknown>;
let mockUpdateState: Record<string, unknown>;
jest.mock('@/features/social/privacy-queries', () => ({
  usePrivacySettings: () => ({ refetch: mockRefetch, ...mockQuery }),
  useUpdatePrivacy: () => ({ mutate: mockUpdate, ...mockUpdateState }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockQuery = { data: { messagingPrivacy: 'everyone', discoverable: true }, isLoading: false };
  mockUpdateState = { isError: false };
});

describe('PrivacyScreen', () => {
  it('zeigt die aktuelle Auswahl', async () => {
    mockQuery = { data: { messagingPrivacy: 'friends_only', discoverable: false }, isLoading: false };
    await renderScreen(<PrivacyScreen />);
    expect(screen.getByLabelText('Friends').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(screen.getByLabelText('Everyone').props.accessibilityState).toEqual(expect.objectContaining({ selected: false }));
    expect(screen.getByTestId('privacy-discoverable').props.value).toBe(false);
  });

  it('speichert die Wahl, wer schreiben darf', async () => {
    await renderScreen(<PrivacyScreen />);
    await fireEvent.press(screen.getByLabelText('Nobody'));
    expect(mockUpdate).toHaveBeenCalledWith({ messaging_privacy: 'nobody' });
    await fireEvent.press(screen.getByLabelText('Friends'));
    expect(mockUpdate).toHaveBeenLastCalledWith({ messaging_privacy: 'friends_only' });
  });

  it('speichert die Sichtbarkeit in der Mitgliedersuche', async () => {
    await renderScreen(<PrivacyScreen />);
    await fireEvent(screen.getByTestId('privacy-discoverable'), 'valueChange', false);
    expect(mockUpdate).toHaveBeenCalledWith({ discoverable: false });
  });

  it('erklärt beide Einstellungen', async () => {
    await renderScreen(<PrivacyScreen />);
    expect(screen.getByText('People you blocked can never message you. This setting also applies on the web.')).toBeTruthy();
    expect(screen.getByText('When this is off, others cannot find you by name to start a conversation.')).toBeTruthy();
  });

  it('meldet, wenn das Speichern scheitert', async () => {
    mockUpdateState = { isError: true };
    await renderScreen(<PrivacyScreen />);
    expect(screen.getByText('Your changes could not be saved. Please try again.')).toBeTruthy();
  });

  it('zeigt beim Laden Platzhalter', async () => {
    mockQuery = { data: undefined, isLoading: true };
    await renderScreen(<PrivacyScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
  });

  it('zeigt ohne Einstellungen eine Meldung und lädt auf Wunsch neu', async () => {
    mockQuery = { data: null, isLoading: false };
    await renderScreen(<PrivacyScreen />);
    expect(screen.getByText('Your settings could not be loaded')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });
});
