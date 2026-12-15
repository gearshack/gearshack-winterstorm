import { screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import TripsLayout from '@/app/(app)/trips/_layout';
import { renderScreen } from '@/test/render';

let mockFlag: { enabled: boolean; isLoading: boolean };

jest.mock('expo-router', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  const Stack = Object.assign(({ children }: { children?: ReactNode }) => <MockText>stack-geöffnet{children}</MockText>, { Screen: () => null });
  return { Stack, Redirect: ({ href }: { href: string }) => <MockText>weiter-zu-{href}</MockText> };
});
jest.mock('@/features/flags/queries', () => ({ useFeatureFlag: () => mockFlag }));

describe('TripsLayout', () => {
  it('öffnet den Bereich, wenn der Schalter an ist', async () => {
    mockFlag = { enabled: true, isLoading: false };
    await renderScreen(<TripsLayout />);
    expect(screen.getByText(/stack-geöffnet/)).toBeTruthy();
  });

  it('führt zurück ins Inventar, wenn der Schalter aus ist', async () => {
    mockFlag = { enabled: false, isLoading: false };
    await renderScreen(<TripsLayout />);
    expect(screen.getByText('weiter-zu-/inventory')).toBeTruthy();
    expect(screen.queryByText(/stack-geöffnet/)).toBeNull();
  });

  it('wartet mit Platzhaltern, bis der Schalter bekannt ist, und leitet nicht vorzeitig um', async () => {
    mockFlag = { enabled: false, isLoading: true };
    await renderScreen(<TripsLayout />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
    expect(screen.queryByText(/weiter-zu/)).toBeNull();
  });
});

