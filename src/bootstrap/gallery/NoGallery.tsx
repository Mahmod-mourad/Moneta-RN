import { Redirect } from 'expo-router';

/** What the gallery route is in production: a way back. */
export function NoGallery() {
  return <Redirect href="/settings" />;
}
