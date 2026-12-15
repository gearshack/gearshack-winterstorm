import DateTimePicker from '@react-native-community/datetimepicker';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { SelectRow } from '@/components/ui/form';
import { Text } from '@/components/ui/text';
import { spacing } from '@/theme/tokens';

import { safeDateOnly, toDateOnly } from '../gear-form';

export interface DateFieldProps {
  label: string;
  placeholder: string;
  /** "YYYY-MM-DD" oder null. */
  value: string | null;
  onChange: (value: string | null) => void;
  /** Erlaubt Daten in der Zukunft (z. B. Reisedatum). Standard: nur bis heute (z. B. Kaufdatum). */
  allowFuture?: boolean;
  /** Frühestes wählbares Datum ("YYYY-MM-DD"), z. B. der Start einer Tour für das Enddatum. */
  minimumDate?: string | null;
  /** Wert, der beim ersten Antippen gesetzt wird. Standard: heute. */
  initialValue?: string;
  /** Zeigt "Datum entfernen". Pflichtfelder (Startdatum) schalten es ab. Standard: an. */
  clearable?: boolean;
}

/** Datumsfeld: ohne Wert eine Auswahlzeile, mit Wert der native Datumswähler und "Datum entfernen". */
export function DateField({ label, placeholder, value, onChange, allowFuture = false, minimumDate, initialValue, clearable = true }: DateFieldProps) {
  const { t } = useTranslation();
  const date = safeDateOnly(value);
  const minimum = safeDateOnly(minimumDate ?? null) ?? undefined;

  if (!date) {
    return <SelectRow label={label} placeholder={placeholder} onPress={() => onChange(initialValue ?? toDateOnly(new Date()))} trailing={<View />} />;
  }

  return (
    <View style={styles.row}>
      <View style={styles.labelBlock}>
        <Text variant="bodySm" style={styles.label}>
          {label}
        </Text>
        {clearable ? (
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => onChange(null)}>
            <Text variant="caption" tone="primary">
              {t('inventory.form.clearDate')}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <DateTimePicker
        value={date}
        mode="date"
        display="compact"
        minimumDate={minimum}
        maximumDate={allowFuture ? undefined : new Date()}
        accessibilityLabel={label}
        onChange={(_event, selected) => {
          if (selected) onChange(toDateOnly(selected));
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, minHeight: 44 },
  labelBlock: { gap: spacing.xxs },
  label: { fontWeight: '500' },
});
