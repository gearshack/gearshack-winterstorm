import { Redirect } from 'expo-router';

/** Der Einstieg "/" führt in den ersten Tab. */
export default function AppIndex() {
  return <Redirect href="/inventory" />;
}
