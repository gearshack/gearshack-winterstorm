import { act, renderHook } from '@testing-library/react-native';

import { useDebouncedValue } from '../use-debounced-value';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('useDebouncedValue', () => {
  it('gibt zuerst den Anfangswert aus und übernimmt Änderungen erst nach der Pause', async () => {
    const { result, rerender } = await renderHook(({ value }: { value: string }) => useDebouncedValue(value, 400), { initialProps: { value: 'a' } });
    expect(result.current).toBe('a');

    await rerender({ value: 'ab' });
    expect(result.current).toBe('a');
    await act(async () => {
      jest.advanceTimersByTime(399);
    });
    expect(result.current).toBe('a');
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(result.current).toBe('ab');
  });

  it('beginnt bei jeder neuen Eingabe von vorn', async () => {
    const { result, rerender } = await renderHook(({ value }: { value: string }) => useDebouncedValue(value, 400), { initialProps: { value: '' } });
    await rerender({ value: 'i' });
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    await rerender({ value: 'is' });
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(result.current).toBe('');
    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    expect(result.current).toBe('is');
  });
});
