import { useEffect, useState } from 'react';
import { View } from 'react-native';
import {
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  Surface,
} from '../components/primitives';
import { BackButton } from '../messaging/screen';
import { desktopBridge, desktopBuild } from '../desktop';
import {
  setDesktopNotifications,
  desktopNotifications,
} from './desktop-settings';
import { space } from '../design/tokens';

export default function NotificationSettings() {
  const [enabled, setEnabled] = useState(false);
  const [supported, setSupported] = useState(false);
  const [persistent, setPersistent] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!desktopBuild) return;
    setEnabled(desktopNotifications());
    void desktopBridge()
      .info()
      .then((info) => {
        setSupported(info.notifications);
        setPersistent(info.persistentCredentials);
      })
      .catch(() => setFailed(true));
  }, []);
  if (!desktopBuild) return null;
  return (
    <AppScreen scroll>
      <AppHeader title="Desktop notifications" leading={<BackButton />} />
      <View style={{ margin: space.gutter, gap: space.md }}>
        <Surface>
          <AppText variant="body">
            Alerts appear while ChatApp is running. They show no sender name or
            message text.
          </AppText>
          <AppText variant="caption" tone="muted">
            {supported
              ? 'Manage delivery permissions in your system notification settings.'
              : 'This system did not report support for notifications.'}
          </AppText>
          <AppButton
            disabled={!supported}
            label={
              enabled ? 'Turn off desktop alerts' : 'Turn on desktop alerts'
            }
            onPress={() => {
              try {
                setDesktopNotifications(!enabled);
                setEnabled(!enabled);
                setFailed(false);
              } catch {
                setFailed(true);
              }
            }}
          />
          {!persistent && (
            <AppText variant="caption" tone="muted">
              Secure credential storage is unavailable. Sign in again after
              quitting.
            </AppText>
          )}
          {failed && (
            <AppText accessibilityRole="alert" tone="error">
              Couldn’t update desktop settings.
            </AppText>
          )}
        </Surface>
      </View>
    </AppScreen>
  );
}
