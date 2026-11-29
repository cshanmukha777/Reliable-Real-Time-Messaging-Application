import { Alert } from 'react-native';
import { desktopBuild } from '../desktop';

export function confirmAction(
  title: string,
  detail: string | undefined,
  label: string,
  action: () => void,
) {
  if (desktopBuild) {
    if (window.confirm(detail ? `${title}\n\n${detail}` : title)) action();
    return;
  }
  Alert.alert(title, detail, [
    { text: 'Cancel', style: 'cancel' },
    { text: label, style: 'destructive', onPress: action },
  ]);
}
