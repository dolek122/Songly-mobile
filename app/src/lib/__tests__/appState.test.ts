import { focusManager } from '@tanstack/react-query';
import { AppState, type AppStateStatus } from 'react-native';

import { refreshQueriesOnForeground } from '../appState';

it('powrót z tła odświeża dane, a samo przysłonięcie aplikacji nie', () => {
  const remove = jest.fn();
  let change!: (state: AppStateStatus) => void;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    change = listener as typeof change;
    return { remove } as never;
  });
  const focus = jest.fn();
  const unsubscribeFocus = focusManager.subscribe(focus);
  const stop = refreshQueriesOnForeground();

  change('inactive');
  change('active');
  expect(focus).not.toHaveBeenCalled();

  change('inactive');
  change('background');
  expect(focusManager.isFocused()).toBe(false);
  change('active');
  expect(focusManager.isFocused()).toBe(true);
  expect(focus.mock.calls).toEqual([[false], [true]]);

  stop();
  expect(remove).toHaveBeenCalledTimes(1);
  unsubscribeFocus();
});
