import { useLocalSearchParams } from 'expo-router';
import { mongoIdSchema } from '@chatapp/contracts';
import { EmptyState } from '../../../../src/components/feedback';
import { MessagingScreen } from '../../../../src/messaging/screen';
import { ConnectedThread } from '../../../../src/messaging/thread-screen';

export default function ThreadRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const result = mongoIdSchema.safeParse(id);
  return result.success ? (
    <ConnectedThread key={result.data} id={result.data} />
  ) : (
    <MessagingScreen title="Conversation">
      <EmptyState
        title="Invalid conversation link"
        detail="Go back to your conversations."
      />
    </MessagingScreen>
  );
}
