import { pushTargetSchema } from '@chatapp/contracts';

export class NotificationDestinations {
  private readonly seen = new Set<string>();
  private flight: AbortController | undefined;

  cancel() {
    this.flight?.abort();
  }

  async open(
    data: unknown,
    validate: (conversationId: string, signal: AbortSignal) => Promise<unknown>,
    current: () => boolean,
    navigate: (conversationId: string | null) => void,
  ) {
    const parsed = pushTargetSchema.safeParse(data);
    if (!parsed.success || this.seen.has(parsed.data.eventId)) return;
    const { eventId, conversationId } = parsed.data;
    this.cancel();
    const flight = new AbortController();
    this.flight = flight;
    let destination: string | null = conversationId;
    try {
      await validate(conversationId, flight.signal);
    } catch {
      destination = null;
    }
    if (flight.signal.aborted || !current()) return;

    this.seen.add(eventId);
    if (this.seen.size > 100) {
      const oldest = this.seen.values().next().value;
      if (oldest) this.seen.delete(oldest);
    }
    navigate(destination);
  }
}
