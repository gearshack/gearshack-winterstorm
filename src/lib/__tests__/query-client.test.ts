import { AppState } from 'react-native';

type FocusManager = typeof import('@tanstack/react-query').focusManager;
type QueryClientModule = typeof import('../query-client');

/** Lädt `query-client` frisch, damit der AppState-Zugriff beim Laden des Moduls beobachtet werden kann. */
function loadFresh() {
  const remove = jest.fn();
  let listener: (state: string) => void = () => undefined;
  const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    listener = handler as (state: string) => void;
    return { remove } as never;
  });
  let focusManager!: FocusManager;
  let module!: QueryClientModule;
  jest.isolateModules(() => {
    focusManager = (jest.requireActual('@tanstack/react-query') as { focusManager: FocusManager }).focusManager;
    module = jest.requireActual('../query-client') as QueryClientModule;
  });
  return { focusManager, queryClient: module.queryClient, spy, remove, emit: (state: string) => listener(state) };
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('queryClient', () => {
  it('hält Abfragen 30 Sekunden frisch und versucht es bei Fehlern einmal erneut', () => {
    const { queryClient } = loadFresh();
    const defaults = queryClient.getDefaultOptions().queries;
    expect(defaults?.staleTime).toBe(30_000);
    expect(defaults?.retry).toBe(1);
    // Das Neuladen beim Zurückkehren in die App bleibt an (Standard); es hängt am AppState, nicht am Browserfenster.
    expect(defaults?.refetchOnWindowFocus).toBeUndefined();
  });

  it('meldet dem Cache über AppState, ob die App im Vordergrund ist', () => {
    const { focusManager, spy, emit } = loadFresh();
    expect(spy).toHaveBeenCalledWith('change', expect.any(Function));

    emit('background');
    expect(focusManager.isFocused()).toBe(false);
    emit('active');
    expect(focusManager.isFocused()).toBe(true);
    emit('inactive');
    expect(focusManager.isFocused()).toBe(false);
  });

  it('löst beim Zurückkehren in die App die Beobachter aus', () => {
    const { focusManager, emit } = loadFresh();
    const seen: boolean[] = [];
    const unsubscribe = focusManager.subscribe((focused) => seen.push(focused));
    emit('background');
    emit('active');
    expect(seen).toEqual([false, true]);
    unsubscribe();
  });
});
