import { act, fireEvent, screen } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import { Alert } from 'react-native';

import VipLoadoutScreen from '@/app/(app)/community/vip/loadout/[id]';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';
import { referenceItem, vipLoadout, vipLoadoutDetail } from '@/test/vip-fixtures';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));
jest.mock('expo-haptics', () => ({ notificationAsync: jest.fn(), NotificationFeedbackType: { Success: 'success' } }));

let mockFlag: { enabled: boolean; isLoading: boolean };
jest.mock('@/features/flags/queries', () => ({ useFeatureFlag: () => mockFlag }));
jest.mock('@/features/profile/queries', () => ({ usePreferences: () => ({ weightUnit: 'g', currency: 'EUR' }) }));
jest.mock('@/features/categories/queries', () => {
  const { buildCategoryIndex, parseCategories } = jest.requireActual('@/features/categories');
  const index = buildCategoryIndex(
    parseCategories([
      { id: 'shelter', parent_id: null, level: 1, label: 'Shelter', slug: 's', i18n: { en: 'Shelter' } },
      { id: 'sleep', parent_id: null, level: 1, label: 'Sleep', slug: 'sl', i18n: { en: 'Sleep' } },
    ]),
  );
  return { useCategoryIndex: () => ({ isLoading: false, index }) };
});

const mockRefetch = jest.fn();
const mockDuplicate = jest.fn();
const mockUseVipLoadout = jest.fn();
let mockQuery: Record<string, unknown>;
let mockDuplicating = false;

jest.mock('@/features/loadouts/queries', () => ({
  useActivityTypes: () => ({ data: [] }),
  useDuplicateLoadout: () => ({ mutate: mockDuplicate, isPending: mockDuplicating }),
}));
jest.mock('@/features/vip/queries', () => ({
  useVipLoadout: (id: unknown) => {
    mockUseVipLoadout(id);
    return { refetch: mockRefetch, ...mockQuery };
  },
}));

const loaded = (data: unknown) => ({ data, isLoading: false, isError: false });
const reference = (id: string, name: string, grams: number, extra: Record<string, unknown> = {}) =>
  referenceItem({ id, reference: { name, brand: null, weightGrams: grams, category: null, imageUrl: null, notes: null, productTypeId: null, ...extra } as never });

beforeEach(() => {
  jest.clearAllMocks();
  routerMock.params.current = { id: 'l1' };
  mockFlag = { enabled: true, isLoading: false };
  mockDuplicating = false;
  mockQuery = loaded(vipLoadoutDetail({ loadout: vipLoadout({ items: [reference('i1', 'Zpacks Duplex', 539), reference('i2', 'Sawyer Squeeze', 85)] }) }));
});

describe('VipLoadoutScreen', () => {
  it('zeigt Titel, Beschreibung, Tags, Gewichte und die Einträge', async () => {
    await renderScreen(<VipLoadoutScreen />);
    expect(mockUseVipLoadout).toHaveBeenCalledWith('l1');
    expect(screen.getByText('PCT 2026 base kit')).toBeTruthy();
    expect(screen.getByText('Lightweight desert setup')).toBeTruthy();
    expect(screen.getByText('Hiking')).toBeTruthy();
    expect(screen.getByText('Summer')).toBeTruthy();
    expect(screen.getByText('Zpacks Duplex')).toBeTruthy();
    expect(screen.getByText('Sawyer Squeeze')).toBeTruthy();
  });

  it('zeigt die Einträge nur zum Ansehen, ohne Knopf', async () => {
    await renderScreen(<VipLoadoutScreen />);
    const row = screen.getByTestId('loadout-item-i1');
    expect(row.props.accessibilityRole).toBeUndefined();
    expect(row.props.accessibilityHint).toBeUndefined();
    await fireEvent.press(row);
    expect(routerMock.router.push).not.toHaveBeenCalled();
  });

  it('blendet verknüpfte Inventarteile des VIP aus: gezeigt und kopiert werden nur Referenzeinträge', async () => {
    const linked = { ...referenceItem({ id: 'i3' }), kind: 'gear', gearItemId: 'fremd', reference: null } as never;
    mockQuery = loaded(vipLoadoutDetail({ loadout: vipLoadout({ items: [reference('i1', 'Zpacks Duplex', 539), linked] }) }));
    await renderScreen(<VipLoadoutScreen />);
    expect(screen.queryByTestId('loadout-item-i3')).toBeNull();
    await fireEvent.press(screen.getByTestId('vip-loadout-copy'));
    const { source } = mockDuplicate.mock.calls[0][0];
    expect(source.items.map((item: { id: string }) => item.id)).toEqual(['i1']);
  });

  it('kopiert in die eigenen Packlisten und öffnet die Kopie', async () => {
    await renderScreen(<VipLoadoutScreen />);
    await fireEvent.press(screen.getByTestId('vip-loadout-copy'));
    expect(mockDuplicate).toHaveBeenCalledWith(expect.objectContaining({ name: 'PCT 2026 base kit (copy)' }), expect.objectContaining({ onSuccess: expect.any(Function), onError: expect.any(Function) }));
    await act(async () => mockDuplicate.mock.calls[0][1].onSuccess({ id: 'neu-1' }));
    expect(routerMock.router.push).toHaveBeenCalledWith('/loadouts/neu-1');
  });

  it('meldet, wenn das Kopieren scheitert', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderScreen(<VipLoadoutScreen />);
    await fireEvent.press(screen.getByTestId('vip-loadout-copy'));
    await act(async () => mockDuplicate.mock.calls[0][1].onError());
    expect(alert).toHaveBeenCalledWith('The loadout could not be copied. Please try again.');
    alert.mockRestore();
  });

  it('öffnet die Quelle im Browser und lässt die Zeile ohne Quelle weg', async () => {
    const first = await renderScreen(<VipLoadoutScreen />);
    await fireEvent.press(screen.getByTestId('vip-loadout-source'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://www.youtube.com/watch?v=abcdefghijk');
    await first.unmount();

    mockQuery = loaded(vipLoadoutDetail({ sourceUrl: null }));
    await renderScreen(<VipLoadoutScreen />);
    expect(screen.queryByTestId('vip-loadout-source')).toBeNull();
  });

  it('sagt ehrlich, wenn die Einträge (noch) nicht lesbar sind, und bietet kein Kopieren an', async () => {
    mockQuery = loaded(vipLoadoutDetail({ loadout: vipLoadout({ items: [] }) }));
    await renderScreen(<VipLoadoutScreen />);
    expect(screen.getByText('This loadout does not list its items yet.')).toBeTruthy();
    expect(screen.queryByTestId('vip-loadout-copy')).toBeNull();
  });

  it('zeigt "nicht gefunden" mit Zurück', async () => {
    mockQuery = loaded(null);
    await renderScreen(<VipLoadoutScreen />);
    expect(screen.getByText('Loadout not found')).toBeTruthy();
    await fireEvent.press(screen.getByText('Back'));
    expect(routerMock.router.back).toHaveBeenCalled();
  });

  it('zeigt einen Fehler mit Wiederholen', async () => {
    mockQuery = { data: undefined, isLoading: false, isError: true };
    await renderScreen(<VipLoadoutScreen />);
    expect(screen.getByText('VIP profiles could not be loaded')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('zeigt beim Laden Platzhalter', async () => {
    mockQuery = { data: undefined, isLoading: true, isError: false };
    await renderScreen(<VipLoadoutScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
  });

  it('leitet zur Community-Übersicht, wenn der Bereich aus ist', async () => {
    mockFlag = { enabled: false, isLoading: false };
    await renderScreen(<VipLoadoutScreen />);
    expect(screen.getByText('weiter-zu-/community')).toBeTruthy();
  });
});
