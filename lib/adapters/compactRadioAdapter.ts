import type { RadioTransportPort } from '@/lib/ports';
import type { CompactRadioPacket, FieldReport, MapObject } from '@/lib/types/domain';

const KIND_CODE: Record<MapObject['kind'], string> = {
  observation_post: 'op',
  landmark: 'lm',
  hazard: 'hz',
  relay: 'rl',
};

function utf8ByteLength(str: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  return str.length;
}

export class CompactJsonRadioAdapter implements RadioTransportPort {
  readonly protocolName = 'Compact-JSON-v1 (LoRa / VHF)';
  readonly recommendedMaxBytes = 200;

  encodeObject(obj: MapObject): {
    packet: CompactRadioPacket;
    json: string;
    byteSize: number;
  } {
    const packet: CompactRadioPacket = {
      v: 1,
      t: 'obj',
      id: obj.id.slice(-6),
      src: obj.authorId,
      ch: 'lora',
      p: {
        k: KIND_CODE[obj.kind],
        n: obj.name.slice(0, 28),
        la: Number(obj.lat.toFixed(5)),
        lo: Number(obj.lon.toFixed(5)),
        el: Math.round(obj.groundElevationM),
        ho: Number(obj.heightOffsetM.toFixed(1)),
      },
    };
    const json = JSON.stringify(packet);
    return { packet, json, byteSize: utf8ByteLength(json) };
  }

  encodeReport(report: FieldReport): {
    packet: CompactRadioPacket;
    json: string;
    byteSize: number;
  } {
    const packet: CompactRadioPacket = {
      v: 1,
      t: 'rep',
      id: report.id.slice(-6),
      src: report.authorId,
      ch: report.targetChannel,
      p: {
        pr: report.priority[0],
        tx: report.text.slice(0, 96),
        la: report.lat !== null ? Number(report.lat.toFixed(4)) : null,
        lo: report.lon !== null ? Number(report.lon.toFixed(4)) : null,
        ob: report.linkedObjectId ? report.linkedObjectId.slice(-6) : null,
      },
    };
    const json = JSON.stringify(packet);
    return { packet, json, byteSize: utf8ByteLength(json) };
  }
}

export const compactRadioAdapter = new CompactJsonRadioAdapter();
