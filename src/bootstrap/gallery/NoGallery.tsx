import { Redirect } from 'expo-router';

/** What the gallery's route is in production: a way back. */
export function NoGallery() {
  return <Redirect href="/settings" />;
}
