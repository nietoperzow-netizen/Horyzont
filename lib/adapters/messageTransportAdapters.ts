import type {
  MessageEnvelope,
  MessageTransportPort,
  MessageTransportResult,
} from '@/lib/ports';
import type { ChannelConfig, DeliveryChannel, FieldReport } from '@/lib/types/domain';

function formatReportCoords(report: FieldReport): string {
  if (report.lat !== null && report.lon !== null) {
    return `${report.lat.toFixed(5)}, ${report.lon.toFixed(5)}`;
  }
  return '—';
}

class BaseChannelAdapter implements MessageTransportPort {
  readonly channel: DeliveryChannel;

  constructor(channel: DeliveryChannel) {
    this.channel = channel;
  }

  prepareEnvelope(report: FieldReport, config: ChannelConfig): MessageEnvelope {
    const coordStr = formatReportCoords(report);
    const formattedText = `[${report.priority.toUpperCase()}] ${report.authorId} (${coordStr}): ${report.text}`;

    let hubPayload: Record<string, unknown>;
    if (this.channel === 'signal_bridge') {
      // Compatible with signal-cli-rest-api /v2/send pattern on companion Hub
      hubPayload = {
        bridge: 'signal-cli-rest-api',
        endpoint: config.endpointHint,
        message: formattedText,
        metadata: {
          reportId: report.id,
          linkedObjectId: report.linkedObjectId,
          coords: report.lat !== null && report.lon !== null ? [report.lat, report.lon] : null,
        },
      };
    } else if (this.channel === 'self_hosted') {
      // Compatible with local Matrix / MQTT / XMPP bridge on Hub
      hubPayload = {
        bridge: 'self-hosted-im',
        endpoint: config.endpointHint,
        msgtype: 'm.text',
        body: formattedText,
        spatial: {
          reportId: report.id,
          lat: report.lat,
          lon: report.lon,
          linkedObjectId: report.linkedObjectId,
        },
      };
    } else if (this.channel === 'radio_lora_vhf') {
      hubPayload = {
        bridge: 'lora-vhf-serial',
        endpoint: config.endpointHint,
        frame: {
          v: 1,
          t: 'rep',
          id: report.id.slice(-6),
          src: report.authorId,
          p: {
            pr: report.priority[0],
            msg: report.text.slice(0, 110),
            lat: report.lat !== null ? Number(report.lat.toFixed(4)) : null,
            lon: report.lon !== null ? Number(report.lon.toFixed(4)) : null,
          },
        },
      };
    } else {
      // Custom Hub WebSocket / REST delta protocol
      hubPayload = {
        protocol: 'hub-ws/v1',
        endpoint: config.endpointHint,
        event: 'report.created',
        data: report,
      };
    }

    return {
      report,
      channel: this.channel,
      channelConfig: config,
      formattedText,
      hubPayloadJson: JSON.stringify(hubPayload),
    };
  }

  async dispatch(
    envelope: MessageEnvelope,
    isOnline: boolean
  ): Promise<MessageTransportResult> {
    return {
      delivered: isOnline,
      mode: isOnline ? 'simulated_local' : 'hub_queued',
      channel: this.channel,
      endpointHint: envelope.channelConfig.endpointHint,
      envelopePreview: envelope.hubPayloadJson,
    };
  }
}

export const messageTransportRegistry: Record<DeliveryChannel, MessageTransportPort> = {
  hub_custom: new BaseChannelAdapter('hub_custom'),
  signal_bridge: new BaseChannelAdapter('signal_bridge'),
  self_hosted: new BaseChannelAdapter('self_hosted'),
  radio_lora_vhf: new BaseChannelAdapter('radio_lora_vhf'),
};
