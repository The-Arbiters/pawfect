export interface DomainEvent {
  source: string;
  detailType: string;
  detail: Record<string, unknown>;
}

// Log-only stub until Phase 9 adds the shared EventBridge bus and events:PutEvents grant.
export async function publishEvent(event: DomainEvent): Promise<void> {
  console.info('DomainEvent', {
    source: event.source,
    detailType: event.detailType,
  });
}