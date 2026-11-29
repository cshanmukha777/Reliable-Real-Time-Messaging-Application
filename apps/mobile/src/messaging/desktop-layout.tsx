import type { ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { usePathname } from 'expo-router';
import { useTheme } from '../design/theme';
import { ConnectedInbox } from './inbox-screen';
import { DesktopRuntime } from '../notifications/desktop-runtime';

export function DesktopLayout({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const route = usePathname();
  const compact = width < 700;
  const showInbox = !compact || route === '/';
  const showPanel = !compact || route !== '/';
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <DesktopRuntime />
      <View style={{ flex: 1, flexDirection: 'row' }}>
        {showInbox && (
          <View
            style={{
              ...(compact
                ? { flex: 1 }
                : {
                    width: Math.round(
                      Math.min(390, Math.max(306, 0.31 * width)),
                    ),
                  }),
              borderRightWidth: compact ? 0 : StyleSheet.hairlineWidth,
              borderColor: colors.border,
            }}
          >
            <ConnectedInbox />
          </View>
        )}
        <View
          style={{ flex: 1, minWidth: 0, display: showPanel ? 'flex' : 'none' }}
        >
          {children}
        </View>
      </View>
    </View>
  );
}
