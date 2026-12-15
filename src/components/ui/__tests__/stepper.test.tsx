import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '@/test/render';

import { Stepper } from '../stepper';

jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(), impactAsync: jest.fn(), notificationAsync: jest.fn() }));

async function renderStepper(value: number, props: Partial<React.ComponentProps<typeof Stepper>> = {}) {
  const onChange = jest.fn();
  await renderScreen(
    <Stepper testID="s" label="Quantity" decreaseLabel="Less" increaseLabel="More" value={value} onChange={onChange} {...props} />,
  );
  return { onChange };
}

describe('Stepper', () => {
  it('zählt hoch und runter', async () => {
    const { onChange } = await renderStepper(3);
    expect(screen.getByTestId('s').props.accessibilityValue).toMatchObject({ now: 3, text: '3' });
    await fireEvent.press(screen.getByLabelText('More'));
    expect(onChange).toHaveBeenLastCalledWith(4);
    await fireEvent.press(screen.getByLabelText('Less'));
    expect(onChange).toHaveBeenLastCalledWith(2);
  });

  it('geht nicht unter das Minimum und nicht über das Maximum', async () => {
    const { onChange } = await renderStepper(1, { min: 1, max: 1 });
    expect(screen.getByTestId('s').props.accessibilityValue).toMatchObject({ now: 1 });
    await fireEvent.press(screen.getByLabelText('Less'));
    await fireEvent.press(screen.getByLabelText('More'));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Less').props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('ist für VoiceOver einstellbar', async () => {
    const { onChange } = await renderStepper(5);
    const control = screen.getByTestId('s');
    expect(control.props.accessibilityRole).toBe('adjustable');
    expect(control.props.accessibilityValue).toMatchObject({ min: 1, max: 999, now: 5 });
    await fireEvent(control, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onChange).toHaveBeenLastCalledWith(6);
    await fireEvent(control, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onChange).toHaveBeenLastCalledWith(4);
  });
});
