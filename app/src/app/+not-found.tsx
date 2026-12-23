import { Redirect } from 'expo-router';

/** Nieznany adres (np. literówka w przeglądarce) prowadzi na stronę główną. */
export default function NotFound() {
  return <Redirect href="/" />;
}
