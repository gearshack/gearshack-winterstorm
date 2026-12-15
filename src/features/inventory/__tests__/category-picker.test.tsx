import { fireEvent, screen } from '@testing-library/react-native';

import { buildCategoryIndex, parseCategories } from '@/features/categories';
import { renderScreen } from '@/test/render';

import { CategoryPicker } from '../components/category-picker';

const index = buildCategoryIndex(
  parseCategories([
    { id: 'shelter', parent_id: null, level: 1, label: 'Shelter', slug: 's', sort_order: 1, i18n: { en: 'Shelter' } },
    { id: 'tents', parent_id: 'shelter', level: 2, label: 'Tents', slug: 't', sort_order: 1, i18n: { en: 'Tents' } },
    { id: 'tent1', parent_id: 'tents', level: 3, label: '1-Person Tents', slug: 't1', sort_order: 1, i18n: { en: '1-Person Tents' } },
    { id: 'tarps', parent_id: 'shelter', level: 2, label: 'Tarps', slug: 'tp', sort_order: 2, i18n: { en: 'Tarps' } },
    { id: 'sleep', parent_id: null, level: 1, label: 'Sleep', slug: 'sl', sort_order: 2, i18n: { en: 'Sleep' } },
  ]),
);

function setup(selectedId: string | null = null) {
  const onSelect = jest.fn();
  const onClose = jest.fn();
  return { onSelect, onClose, ...{ element: <CategoryPicker visible index={index} locale="en" selectedId={selectedId} onSelect={onSelect} onClose={onClose} /> } };
}

describe('CategoryPicker', () => {
  it('blättert von Ebene 1 über 2 zu 3 und wählt eine Kategorie', async () => {
    const { element, onSelect, onClose } = setup();
    await renderScreen(element);

    await fireEvent.press(screen.getByText('Shelter'));
    await fireEvent.press(screen.getByText('Tents'));
    await fireEvent.press(screen.getByText('1-Person Tents'));

    expect(onSelect).toHaveBeenCalledWith('tent1');
    expect(onClose).toHaveBeenCalled();
  });

  it('erlaubt, eine Ebene-2-Kategorie direkt zu wählen', async () => {
    const { element, onSelect } = setup();
    await renderScreen(element);

    await fireEvent.press(screen.getByText('Shelter'));
    await fireEvent.press(screen.getByText('Tents'));
    await fireEvent.press(screen.getByText('Use “Tents”'));

    expect(onSelect).toHaveBeenCalledWith('tents');
  });

  it('wählt Kategorien ohne Unterkategorien sofort, auch wenn sie auf Ebene 2 liegen', async () => {
    const { element, onSelect } = setup();
    await renderScreen(element);

    await fireEvent.press(screen.getByText('Shelter'));
    await fireEvent.press(screen.getByText('Tarps'));

    expect(onSelect).toHaveBeenCalledWith('tarps');
  });

  it('geht mit dem Zurück-Knopf eine Ebene hoch', async () => {
    const { element } = setup();
    await renderScreen(element);

    await fireEvent.press(screen.getByText('Shelter'));
    expect(screen.getByText('Tents')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(screen.getByText('Sleep')).toBeTruthy();
  });

  it('sucht über alle Ebenen und zeigt den Pfad', async () => {
    const { element, onSelect } = setup();
    await renderScreen(element);

    await fireEvent.changeText(screen.getByTestId('category-search'), 'person');
    expect(screen.getByText('Shelter › Tents › 1-Person Tents')).toBeTruthy();

    await fireEvent.press(screen.getByText('1-Person Tents'));
    expect(onSelect).toHaveBeenCalledWith('tent1');
  });

  it('meldet, wenn die Suche nichts findet', async () => {
    const { element } = setup();
    await renderScreen(element);
    await fireEvent.changeText(screen.getByTestId('category-search'), 'xyz');
    expect(screen.getByText('No categories found.')).toBeTruthy();
  });

  it('bietet "Kategorie entfernen" nur bei bestehender Auswahl an', async () => {
    const { element, onSelect } = setup('tent1');
    await renderScreen(element);
    await fireEvent.press(screen.getByText('Remove category'));
    expect(onSelect).toHaveBeenCalledWith(null);
  });
});
