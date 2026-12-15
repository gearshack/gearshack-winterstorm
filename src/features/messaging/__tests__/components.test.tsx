import { fireEvent, screen } from '@testing-library/react-native';


import { renderScreen } from '@/test/render';
import { conversation, message } from '@/test/messaging-fixtures';

import { Composer } from '../components/composer';
import { ConversationRow, usePreviewText } from '../components/conversation-row';
import { DaySeparator, MessageBubble } from '../components/message-bubble';
import { MESSAGE_MAX_LENGTH } from '../messaging';

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

describe('ConversationRow', () => {
  const row = (overrides = {}, handlers = { onPress: jest.fn(), onLongPress: jest.fn() }) => renderScreen(<ConversationRow conversation={conversation({ updatedAt: minutesAgo(5), ...overrides })} myId="u1" {...handlers} />);

  it('zeigt Gegenüber, Vorschau und Zeit', async () => {
    await row({ lastMessage: { id: 'm', content: 'Bist du dabei?', type: 'text', senderId: 'u2', senderName: 'Mira Berg', createdAt: minutesAgo(5) } });
    expect(screen.getByText('Mira Berg')).toBeTruthy();
    expect(screen.getByText('Bist du dabei?')).toBeTruthy();
    expect(screen.getByText('5 min ago')).toBeTruthy();
  });

  it('kennzeichnet eigene Nachrichten und Nachrichten ohne Text', async () => {
    const first = await row({ lastMessage: { id: 'm', content: 'Ja', type: 'text', senderId: 'u1', senderName: 'Jyn', createdAt: minutesAgo(5) } });
    expect(screen.getByText('You: Ja')).toBeTruthy();
    await first.unmount();
    await row({ lastMessage: { id: 'm', content: null, type: 'location', senderId: 'u2', senderName: 'Mira', createdAt: minutesAgo(5) } });
    expect(screen.getByText('Location')).toBeTruthy();
  });

  it('zeigt Zähler (gekürzt) und das Stumm-Zeichen im Hinweis', async () => {
    await row({ unread: 120, muted: true });
    expect(screen.getByText('99+')).toBeTruthy();
    expect(screen.getByLabelText(/120 unread/)).toBeTruthy();
  });

  it('zeigt ohne letzte Nachricht einen Hinweis und ohne bekannten Namen einen Ersatz', async () => {
    await row({ lastMessage: null, participants: [] });
    expect(screen.getByText('No messages yet')).toBeTruthy();
    expect(screen.getByText('Conversation')).toBeTruthy();
  });

  it('meldet Tippen und langes Drücken', async () => {
    const handlers = { onPress: jest.fn(), onLongPress: jest.fn() };
    await row({}, handlers);
    await fireEvent.press(screen.getByTestId('conversation-c1'));
    await fireEvent(screen.getByTestId('conversation-c1'), 'longPress');
    expect(handlers.onPress).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1' }));
    expect(handlers.onLongPress).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1' }));
  });
});

describe('usePreviewText', () => {
  it('liefert einzeilige Vorschauen', async () => {
    let preview: ReturnType<typeof usePreviewText> = () => '';
    function Probe() {
      preview = usePreviewText('u1');
      return null;
    }
    await renderScreen(<Probe />);
    expect(preview({ id: 'm', content: 'Zeile 1\n\nZeile 2', type: 'text', senderId: 'u2', senderName: null, createdAt: '' })).toBe('Zeile 1 Zeile 2');
    expect(preview(null)).toBe('No messages yet');
  });
});

describe('MessageBubble', () => {
  const bubble = (overrides = {}, extra: Partial<React.ComponentProps<typeof MessageBubble>> = {}) =>
    renderScreen(<MessageBubble message={message({ createdAt: '2026-12-15T10:30:00', ...overrides })} isOwn={false} senderName={null} locale="en" onLongPress={jest.fn()} onRetry={jest.fn()} {...extra} />);

  it('zeigt Text und Uhrzeit', async () => {
    await bubble({ content: 'Treffpunkt 8 Uhr' });
    expect(screen.getByText('Treffpunkt 8 Uhr')).toBeTruthy();
    expect(screen.getByText(/10:30/)).toBeTruthy();
  });

  it('zeigt in Gruppen den Namen des Absenders', async () => {
    await bubble({}, { senderName: 'Jonas Fels' });
    expect(screen.getByText('Jonas Fels')).toBeTruthy();
  });

  it('zeigt Orte, Ausrüstung und Einladungen mit ihren Angaben', async () => {
    const first = await bubble({ type: 'location', content: null, metadata: { place_name: 'Brocken' } });
    expect(screen.getByText('Location')).toBeTruthy();
    expect(screen.getByText('Brocken')).toBeTruthy();
    await first.unmount();
    const second = await bubble({ type: 'gear_reference', content: null, metadata: { name: 'Neoair XLite' } });
    expect(screen.getByText('Neoair XLite')).toBeTruthy();
    await second.unmount();
    await bubble({ type: 'trip_invitation', content: null, metadata: { location: { name: 'Harz' } } });
    expect(screen.getByText('Harz')).toBeTruthy();
  });

  it('weist bei nicht unterstützten Arten auf das Web hin', async () => {
    await bubble({ type: 'voice', content: null });
    expect(screen.getByText('Voice message')).toBeTruthy();
    expect(screen.getByText('This kind of message can only be viewed in the web app.')).toBeTruthy();
  });

  it('zeigt Bilder', async () => {
    await bubble({ type: 'image', content: null, mediaUrl: 'https://x/foto.png' });
    expect(screen.getByLabelText('Photo')).toBeTruthy();
  });

  it('zeigt Status beim Senden und bei Fehlern; Antippen sendet erneut', async () => {
    const onRetry = jest.fn();
    const first = await bubble({ status: 'sending', senderId: 'u1' }, { isOwn: true, onRetry });
    expect(screen.getByText('Sending…')).toBeTruthy();
    await first.unmount();
    await bubble({ id: 'pending-1', status: 'failed', senderId: 'u1' }, { isOwn: true, onRetry });
    expect(screen.getByText('Not sent. Tap to try again.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('message-pending-1'));
    expect(onRetry).toHaveBeenCalledWith(expect.objectContaining({ id: 'pending-1' }));
  });

  it('meldet langes Drücken', async () => {
    const onLongPress = jest.fn();
    await bubble({}, { onLongPress });
    await fireEvent(screen.getByTestId('message-m1'), 'longPress');
    expect(onLongPress).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }));
  });
});

describe('DaySeparator', () => {
  it('sagt Heute und Gestern, sonst das Datum', async () => {
    const now = new Date();
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12);
    const first = await renderScreen(<DaySeparator date={now.toISOString()} locale="en" />);
    expect(screen.getByText('Today')).toBeTruthy();
    await first.unmount();
    const second = await renderScreen(<DaySeparator date={yesterday.toISOString()} locale="en" />);
    expect(screen.getByText('Yesterday')).toBeTruthy();
    await second.unmount();
    await renderScreen(<DaySeparator date="2026-01-05T12:00:00" locale="en" />);
    expect(screen.getByText('Jan 5, 2026')).toBeTruthy();
  });
});

describe('Composer', () => {
  it('sendet nur mit Text', async () => {
    const onSend = jest.fn();
    const first = await renderScreen(<Composer value="  " onChangeText={jest.fn()} onSend={onSend} />);
    expect(screen.getByTestId('message-send').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('message-send'));
    expect(onSend).not.toHaveBeenCalled();
    await first.unmount();

    await renderScreen(<Composer value="Hallo" onChangeText={jest.fn()} onSend={onSend} />);
    await fireEvent.press(screen.getByTestId('message-send'));
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it('meldet Eingaben', async () => {
    const onChangeText = jest.fn();
    await renderScreen(<Composer value="" onChangeText={onChangeText} onSend={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId('message-input'), 'Neu');
    expect(onChangeText).toHaveBeenCalledWith('Neu');
  });

  it('zeigt den Zähler erst kurz vor der Grenze und sperrt darüber', async () => {
    const first = await renderScreen(<Composer value={'a'.repeat(100)} onChangeText={jest.fn()} onSend={jest.fn()} />);
    expect(screen.queryByText(/characters/)).toBeNull();
    await first.unmount();
    const second = await renderScreen(<Composer value={'a'.repeat(MESSAGE_MAX_LENGTH - 10)} onChangeText={jest.fn()} onSend={jest.fn()} />);
    expect(screen.getByText(`${MESSAGE_MAX_LENGTH - 10} of ${MESSAGE_MAX_LENGTH} characters`)).toBeTruthy();
    expect(screen.getByTestId('message-send').props.accessibilityState.disabled).toBe(false);
    await second.unmount();
    await renderScreen(<Composer value={'a'.repeat(MESSAGE_MAX_LENGTH + 1)} onChangeText={jest.fn()} onSend={jest.fn()} />);
    expect(screen.getByTestId('message-send').props.accessibilityState.disabled).toBe(true);
  });
});

