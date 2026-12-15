import { render, screen } from '@testing-library/react-native';

import i18n from '@/i18n';
import { renderScreen } from '@/test/render';

import { LoadingGroup } from '../loading-group';
import { Skeleton } from '../skeleton';

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('LoadingGroup', () => {
  it('ist für Screenreader ein einziges, als beschäftigt markiertes Element', async () => {
    await renderScreen(
      <LoadingGroup>
        <Skeleton />
        <Skeleton />
      </LoadingGroup>,
    );
    const group = screen.getByLabelText('Loading...');
    // Ohne `accessible` fände VoiceOver das Label nicht.
    expect(group.props.accessible).toBe(true);
    expect(group.props.accessibilityRole).toBe('progressbar');
    expect(group.props.accessibilityState).toEqual({ busy: true });
  });

  it('spricht in der Sprache der App', async () => {
    await i18n.changeLanguage('de');
    // Ohne `renderScreen`, das die Sprache auf Englisch zurücksetzt.
    await render(<LoadingGroup />);
    expect(screen.getByLabelText('Laden...')).toBeTruthy();
  });
});
