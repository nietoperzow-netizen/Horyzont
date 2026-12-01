import type {
  AppStateBundle,
  ChannelConfig,
  CompactRadioPacket,
  DeliveryChannel,
  FieldReport,
  MapObject,
  SyncQueueItem,
} from '@/lib/types/domain';

export interface StateStorePort {
  readonly kind: 'browser_local' | 'raspberry_pi_hub';
  loadState(): Promise<AppStateBundle | null>;
  saveState(bundle: AppStateBundle): Promise<void>;
  clearState(): Promise<void>;
}

export interface HubSyncResult {
  syncedItemIds: string[];
  hubTimestamp: string;
  acceptedCount: number;
}

export interface HubSyncPort {
  readonly adapterId: string;
  isOnline(): boolean;
  setOnlineMode(online: boolean): void;
  flushQueue(queue: SyncQueueItem[]): Promise<HubSyncResult>;
}

export interface MessageEnvelope {
  report: FieldReport;
  channel: DeliveryChannel;
  channelConfig: ChannelConfig;
  formattedText: string;
  hubPayloadJson: string;
}

export interface MessageTransportResult {
  delivered: boolean;
  mode: 'simulated_local' | 'hub_queued';
  channel: DeliveryChannel;
  endpointHint: string;
  envelopePreview: string;
}

export interface MessageTransportPort {
  readonly channel: DeliveryChannel;
  prepareEnvelope(report: FieldReport, config: ChannelConfig): MessageEnvelope;
  dispatch(envelope: MessageEnvelope, isOnline: boolean): Promise<MessageTransportResult>;
}

export interface RadioTransportPort {
  readonly protocolName: string;
  readonly recommendedMaxBytes: number;
  encodeObject(obj: MapObject): { packet: CompactRadioPacket; json: string; byteSize: number };
  encodeReport(report: FieldReport): { packet: CompactRadioPacket; json: string; byteSize: number };
}
