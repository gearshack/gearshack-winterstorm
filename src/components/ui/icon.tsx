import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';

/** Alle in der App genutzten Symbole: SF Symbols auf iOS, Material Symbols auf Android. */
const symbols = {
  add: { ios: 'plus', android: 'add' },
  archive: { ios: 'archivebox', android: 'archive' },
  back: { ios: 'chevron.left', android: 'arrow_back' },
  bell: { ios: 'bell', android: 'notifications' },
  calendar: { ios: 'calendar', android: 'calendar_today' },
  camera: { ios: 'camera', android: 'photo_camera' },
  check: { ios: 'checkmark', android: 'check' },
  chevron: { ios: 'chevron.right', android: 'chevron_right' },
  close: { ios: 'xmark', android: 'close' },
  comment: { ios: 'bubble.left', android: 'chat_bubble' },
  compose: { ios: 'square.and.pencil', android: 'edit_square' },
  consumable: { ios: 'fork.knife', android: 'restaurant' },
  delete: { ios: 'trash', android: 'delete' },
  edit: { ios: 'pencil', android: 'edit' },
  flag: { ios: 'flag', android: 'flag' },
  filter: { ios: 'line.3.horizontal.decrease', android: 'filter_list' },
  friends: { ios: 'person.2', android: 'group' },
  gear: { ios: 'backpack', android: 'backpack' },
  link: { ios: 'link', android: 'link' },
  loadout: { ios: 'list.bullet.clipboard', android: 'checklist' },
  location: { ios: 'mappin.and.ellipse', android: 'location_on' },
  lock: { ios: 'lock', android: 'lock' },
  messages: { ios: 'bubble.left.and.bubble.right', android: 'forum' },
  mute: { ios: 'bell.slash', android: 'notifications_off' },
  offer: { ios: 'tag', android: 'sell' },
  luxury: { ios: 'sparkles', android: 'auto_awesome' },
  more: { ios: 'ellipsis', android: 'more_horiz' },
  minus: { ios: 'minus', android: 'remove' },
  trip: { ios: 'map', android: 'map' },
  photo: { ios: 'photo', android: 'image' },
  play: { ios: 'play.fill', android: 'play_arrow' },
  send: { ios: 'arrow.up', android: 'send' },
  search: { ios: 'magnifyingglass', android: 'search' },
  sort: { ios: 'arrow.up.arrow.down', android: 'swap_vert' },
  star: { ios: 'star', android: 'star' },
  starFilled: { ios: 'star.fill', android: 'star' },
  warning: { ios: 'exclamationmark.triangle', android: 'warning' },
  weight: { ios: 'scalemass', android: 'scale' },
  worn: { ios: 'tshirt', android: 'checkroom' },
} as const satisfies Record<string, { ios: string; android: string }>;

export type IconName = keyof typeof symbols;

export interface IconProps {
  name: IconName;
  size?: number;
  color: ColorValue;
  weight?: SymbolViewProps['weight'];
}

export function Icon({ name, size = 20, color, weight }: IconProps) {
  const symbol = symbols[name];
  return (
    <SymbolView
      name={symbol as unknown as SymbolViewProps['name']}
      size={size}
      tintColor={color}
      weight={weight}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
