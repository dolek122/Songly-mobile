import { focusManager } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

const isForeground = (state: string | null | undefined) => state !== 'background';

export function onForegroundChange(listener: (foreground: boolean) => void): () => void {
  let foreground = isForeground(AppState.currentState);
  const subscription = AppState.addEventListener('change', (state) => {
    if (isForeground(state) === foreground) return;
    foreground = !foreground;
    listener(foreground);
  });
  return () => subscription.remove();
}

export function refreshQueriesOnForeground(): () => void {
  if (Platform.OS === 'web') return () => undefined;
  return onForegroundChange((foreground) => focusManager.setFocused(foreground));
}
