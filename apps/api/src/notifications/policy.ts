export function isPushEligible(input: {
  recipientId: string;
  senderId: string | null | undefined;
  eventType: string | null | undefined;
  activeMember: boolean;
  notificationsEnabled: boolean;
  conversationMuted: boolean;
  activeConversation: boolean;
  messageExists: boolean;
  messageDeleted: boolean;
  messageSequence: number | null | undefined;
  visibleFrom: number | null | undefined;
}) {
  if (
    !input.activeMember ||
    !input.notificationsEnabled ||
    input.conversationMuted ||
    input.activeConversation
  )
    return false;
  if (input.eventType === 'message.created') {
    if (
      input.senderId === input.recipientId ||
      !input.messageExists ||
      input.messageDeleted
    )
      return false;
    if (
      input.messageSequence === undefined ||
      input.messageSequence === null ||
      input.visibleFrom === undefined ||
      input.visibleFrom === null
    )
      return false;
    return input.messageSequence >= input.visibleFrom;
  }
  return input.eventType === 'membership.granted';
}

export function buildOpaquePush(event: {
  eventId: string;
  conversationId: string;
  messageId?: string;
  membershipGrant?: boolean;
}) {
  return {
    title: 'ChatApp',
    body: event.membershipGrant
      ? 'You were added to a conversation.'
      : 'You have a new message.',
    data: {
      v: 1,
      eventId: event.eventId,
      conversationId: event.conversationId,
      ...(event.messageId && { messageId: event.messageId }),
    },
    sound: 'default',
    channelId: 'messages',
    collapseId: event.eventId,
    tag: event.eventId,
    priority: 'high',
  };
}
