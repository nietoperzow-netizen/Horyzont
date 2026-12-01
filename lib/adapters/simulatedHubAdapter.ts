import type { HubSyncPort, HubSyncResult } from '@/lib/ports';
import type { SyncQueueItem } from '@/lib/types/domain';

export class SimulatedHubAdapter implements HubSyncPort {
  readonly adapterId = 'simulated-raspberry-pi-hub-v1';
  private online = true;

  isOnline(): boolean {
    return this.online;
  }

  setOnlineMode(online: boolean): void {
    this.online = online;
  }

  async flushQueue(queue: SyncQueueItem[]): Promise<HubSyncResult> {
    if (!this.online) {
      return {
        syncedItemIds: [],
        hubTimestamp: new Date().toISOString(),
        acceptedCount: 0,
      };
    }

    const pending = queue.filter((item) => item.status === 'pending');
    // Simulate lightweight local LAN hub roundtrip
    await new Promise((resolve) => setTimeout(resolve, 180));

    return {
      syncedItemIds: pending.map((item) => item.id),
      hubTimestamp: new Date().toISOString(),
      acceptedCount: pending.length,
    };
  }
}

export const simulatedHubAdapter = new SimulatedHubAdapter();
