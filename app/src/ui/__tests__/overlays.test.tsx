import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Modal, Platform } from 'react-native';

import { ActionSheet } from '../overlays';

jest.mock('@expo/vector-icons/MaterialIcons', () => () => null);
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const originalOS = Platform.OS;

async function chooseReport(os: 'ios' | 'android') {
  Platform.OS = os;
  const report = jest.fn();
  const dismiss = jest.fn();
  let root!: ReactTestRenderer;
  await act(async () => {
    root = create(<ActionSheet visible onDismiss={dismiss} items={[{ label: 'Zgłoś', icon: 'flag', onPress: report }]} />);
  });
  const item = root.root.findAll((n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function')[0];
  await act(async () => item.props.onPress());
  return { report, dismiss, modalDismissed: () => root.root.findByType(Modal).props.onDismiss() };
}

describe('menu akcji', () => {
  afterEach(() => {
    Platform.OS = originalOS;
  });

  it('na iOS uruchamia akcję dopiero po zamknięciu menu, i to raz', async () => {
    const { report, dismiss, modalDismissed } = await chooseReport('ios');
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(report).not.toHaveBeenCalled();
    modalDismissed();
    modalDismissed();
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('na Androidzie uruchamia akcję od razu', async () => {
    const { report, dismiss } = await chooseReport('android');
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledTimes(1);
  });
});
