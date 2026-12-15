import { StyleSheet, Text, View } from 'react-native';

/**
 * Wird statt der App gezeigt, wenn EXPO_PUBLIC_*-Variablen fehlen. Nur für
 * Entwickler gedacht (Release-Builds bekommen die Werte über EAS), deshalb
 * bewusst ohne Übersetzung und ohne Abhängigkeit von Theme, Fonts oder i18n.
 */
export function ConfigErrorScreen({ missing }: { missing: string[] }) {
  return (
    <View style={styles.root}>
      <Text style={styles.title}>Gearshack: Konfiguration fehlt</Text>
      <Text style={styles.body}>
        Diese Variablen sind nicht gesetzt (siehe .env.example):
      </Text>
      {missing.map((name) => (
        <Text key={name} style={styles.code}>
          {name}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', padding: 24, gap: 8, backgroundColor: '#fdfaf4' },
  title: { fontSize: 20, fontWeight: '600', color: '#201c17' },
  body: { fontSize: 15, color: '#403c37' },
  code: { fontSize: 14, fontFamily: 'Courier', color: '#97400d' },
});
