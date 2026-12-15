import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '@/test/render';

import { ErrorFallback } from '../error-fallback';

const mockReport = jest.fn();
jest.mock('@/lib/monitoring', () => ({ reportError: (...args: unknown[]) => mockReport(...args) }));

beforeEach(() => jest.clearAllMocks());

describe('ErrorFallback', () => {
  it('zeigt einen verständlichen Text ohne die technische Fehlermeldung und meldet den Fehler', async () => {
    const error = new Error('Cannot read properties of undefined');
    await renderScreen(<ErrorFallback error={error} retry={jest.fn()} />);
    expect(screen.getByText('Something went wrong')).toBeTruthy();
    expect(screen.getByText('Something went wrong. Please try again.')).toBeTruthy();
    expect(screen.queryByText(/Cannot read properties/)).toBeNull();
    expect(mockReport).toHaveBeenCalledWith(error, 'error-boundary');
  });

  it('versucht es erneut', async () => {
    const retry = jest.fn();
    await renderScreen(<ErrorFallback error={new Error('x')} retry={retry} />);
    await fireEvent.press(screen.getByText('Try Again'));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
