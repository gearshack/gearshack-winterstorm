import { fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import NewConversationScreen from '@/app/(app)/community/messages/new';
import { MessagingError } from '@/features/messaging/messaging';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));

let mockFlag: { enabled: boolean; isLoading: boolean };
jest.mock('@/features/flags/queries', () => ({ useFeatureFlag: () => mockFlag }));

// Ohne Verzögerung, damit die Tests nicht auf den Zeitgeber warten müssen.
jest.mock('@/lib/use-debounced-value', () => ({ useDebouncedValue: <T,>(value: T) => value }));

const mockUseUserSearch = jest.fn();
const mockRefetch = jest.fn();
const mockStart = jest.fn();
let mockSearch: Record<string, unknown>;
let mockStartState: Record<string, unknown>;

jest.mock('@/features/messaging/queries', () => ({
  USER_SEARCH_MIN_LENGTH: 2,
  useUserSearch: (term: string) => {
    mockUseUserSearch(term);
    return { refetch: mockRefetch, ...mockSearch };
  },
  useStartConversation: () => ({ mutate: mockStart, ...mockStartState }),
}));

const mira = { id: 'u2', name: 'Mira Berg', avatar: null, canMessage: true };
const jonas = { id: 'u3', name: 'Jonas Fels', avatar: null, canMessage: false };

beforeEach(() => {
  jest.clearAllMocks();
  mockFlag = { enabled: true, isLoading: false };
  mockSearch = { data: [mira, jonas], isLoading: false, isError: false };
  mockStartState = { isPending: false, variables: undefined };
});

async function search(text: string) {
  await fireEvent.changeText(screen.getByTestId('user-search'), text);
}

describe('NewConversationScreen', () => {
  it('erklärt zu Beginn, wie die Suche funktioniert, und sucht noch nichts', async () => {
    await renderScreen(<NewConversationScreen />);
    expect(screen.getByText('Search for a member by name. Only members who can be found appear here.')).toBeTruthy();
    expect(screen.queryByText('Mira Berg')).toBeNull();
  });

  it('verlangt mindestens zwei Zeichen und zeigt bis dahin keine Treffer', async () => {
    await renderScreen(<NewConversationScreen />);
    await search('m');
    expect(screen.getByText('Type at least 2 characters.')).toBeTruthy();
    expect(screen.queryByText('Mira Berg')).toBeNull();
  });

  it('sucht mit dem bereinigten Begriff und zeigt die Treffer', async () => {
    await renderScreen(<NewConversationScreen />);
    await search('  mi ');
    expect(mockUseUserSearch).toHaveBeenLastCalledWith('mi');
    expect(screen.getByText('Mira Berg')).toBeTruthy();
    expect(screen.getByText('Jonas Fels')).toBeTruthy();
  });

  it('kennzeichnet Nutzer, denen man nicht schreiben darf, und startet mit ihnen nichts', async () => {
    await renderScreen(<NewConversationScreen />);
    await search('jo');
    expect(screen.getByText('Cannot be messaged')).toBeTruthy();
    expect(screen.getByLabelText('Jonas Fels, Cannot be messaged').props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));

    await fireEvent.press(screen.getByTestId('user-u3'));
    expect(mockStart).not.toHaveBeenCalled();
  });

  it('startet die Unterhaltung und ersetzt den Bildschirm durch sie', async () => {
    await renderScreen(<NewConversationScreen />);
    await search('mi');
    await fireEvent.press(screen.getByTestId('user-u2'));
    expect(mockStart).toHaveBeenCalledWith('u2', expect.any(Object));

    (mockStart.mock.calls[0][1] as { onSuccess: (id: string) => void }).onSuccess('c9');
    expect(routerMock.router.replace).toHaveBeenCalledWith('/community/messages/c9');
    expect(routerMock.router.push).not.toHaveBeenCalled();
  });

  it('sagt, wenn die Person keine Nachrichten annimmt', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderScreen(<NewConversationScreen />);
    await search('mi');
    await fireEvent.press(screen.getByTestId('user-u2'));
    (mockStart.mock.calls[0][1] as { onError: (e: unknown) => void }).onError(new MessagingError('not_allowed'));
    expect(alert).toHaveBeenCalledWith('This person does not accept messages from you.');
    alert.mockRestore();
  });

  it('meldet andere Fehler beim Öffnen allgemein', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderScreen(<NewConversationScreen />);
    await search('mi');
    await fireEvent.press(screen.getByTestId('user-u2'));
    (mockStart.mock.calls[0][1] as { onError: (e: unknown) => void }).onError(new Error('netz'));
    expect(alert).toHaveBeenCalledWith('The conversation could not be opened. Please try again.');
    alert.mockRestore();
  });

  it('startet nicht ein zweites Mal, solange die erste Unterhaltung geöffnet wird', async () => {
    mockStartState = { isPending: true, variables: 'u2' };
    await renderScreen(<NewConversationScreen />);
    await search('mi');
    await fireEvent.press(screen.getByTestId('user-u2'));
    expect(mockStart).not.toHaveBeenCalled();
  });

  it('sagt, wenn niemand gefunden wurde', async () => {
    mockSearch = { data: [], isLoading: false, isError: false };
    await renderScreen(<NewConversationScreen />);
    await search('zz');
    expect(screen.getByText('No one found')).toBeTruthy();
  });

  it('zeigt bei einem Fehler der Suche eine Meldung und sucht auf Wunsch erneut', async () => {
    mockSearch = { data: undefined, isLoading: false, isError: true };
    await renderScreen(<NewConversationScreen />);
    await search('mi');
    expect(screen.getByText('The search failed')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('zeigt während der Suche weder Hinweis noch Ergebnis-Meldung', async () => {
    mockSearch = { data: undefined, isLoading: true, isError: false };
    await renderScreen(<NewConversationScreen />);
    await search('mi');
    expect(screen.queryByText('No one found')).toBeNull();
    expect(screen.queryByText('Type at least 2 characters.')).toBeNull();
  });

  it('bricht über die Symbolleiste ab', async () => {
    await renderScreen(<NewConversationScreen />);
    await fireEvent.press(screen.getByLabelText('Cancel'));
    expect(routerMock.router.back).toHaveBeenCalledTimes(1);
  });

  it('leitet zur Community um, wenn der Schalter "messaging" aus ist', async () => {
    mockFlag = { enabled: false, isLoading: false };
    await renderScreen(<NewConversationScreen />);
    expect(screen.getByText('weiter-zu-/community')).toBeTruthy();
    expect(screen.queryByTestId('user-search')).toBeNull();
  });
});
