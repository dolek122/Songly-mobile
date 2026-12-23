import * as WebBrowser from 'expo-web-browser';

import { API_BASE_URL } from '../api/config';
import { useToast } from '../ui/overlays';

export function useLegalPages() {
  const toast = useToast();
  const open = (path: string) => () => {
    WebBrowser.openBrowserAsync(`${API_BASE_URL}${path}`).catch(() => toast('Nie udało się otworzyć strony'));
  };
  return { openTerms: open('/terms'), openPrivacy: open('/privacy') };
}
