import { View } from 'react-native';
import { AppScreen } from '../../src/components/primitives';
import { EmptyState } from '../../src/components/feedback';
import { desktopBuild } from '../../src/desktop';
import { ConnectedInbox } from '../../src/messaging/inbox-screen';

export default function Inbox() {
  return desktopBuild ? (
    <AppScreen>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <EmptyState
          title="Select a conversation"
          detail="Choose a conversation from the sidebar or start a new one."
        />
      </View>
    </AppScreen>
  ) : (
    <ConnectedInbox />
  );
}
