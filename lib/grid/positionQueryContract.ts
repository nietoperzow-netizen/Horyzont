import { formatMgrs, formatUtm, formatWgs84 } from './mgrs';
import type { OwnPositionReport } from './types';
import { useAppStore } from '@/lib/store/appStore';

export const HORIZON_QUERY_OWN_POSITION_EVENT = 'horizon:query-own-position';
export const HORIZON_OWN_POSITION_RESPONSE_EVENT =
  'horizon:own-position-response';

export interface QueryOwnPositionDetail {
  requestId?: string;
  requester?: string;
  replyToEvent?: string;
}

export function getOwnPositionReportSnapshot(): OwnPositionReport {
  const state = useAppStore.getState();
  const { lat, lon } = state.mapContext;
  return {
    ok: state.devicePosition !== null,
    position: state.devicePosition,
    fallbackCenter: {
      lat,
      lon,
      mgrs: formatMgrs(lat, lon, 1),
      utm: formatUtm(lat, lon),
      wgs84: formatWgs84(lat, lon, 5),
    },
  };
}

/**
 * Helper for future tactical chat or telemetry consumers to request own
 * device GPS + MGRS position via the shared event bus.
 */
export function queryOwnPositionReport(
  requester = 'chat'
): OwnPositionReport {
  const snapshot = getOwnPositionReportSnapshot();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(HORIZON_QUERY_OWN_POSITION_EVENT, {
        detail: { requester } satisfies QueryOwnPositionDetail,
      })
    );
  }
  return snapshot;
}

/**
 * Installs a lightweight listener responding to `horizon:query-own-position`
 * events regardless of whether visual grid lines are turned ON or OFF.
 */
export function installOwnPositionResponder(): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleQuery = (ev: Event) => {
    const detail = (ev as CustomEvent<QueryOwnPositionDetail>).detail;
    const report = getOwnPositionReportSnapshot();
    const targetEvent =
      detail?.replyToEvent || HORIZON_OWN_POSITION_RESPONSE_EVENT;

    window.dispatchEvent(
      new CustomEvent(targetEvent, {
        detail: {
          requestId: detail?.requestId,
          requester: detail?.requester,
          ...report,
        },
      })
    );
  };

  window.addEventListener(HORIZON_QUERY_OWN_POSITION_EVENT, handleQuery);
  return () => {
    window.removeEventListener(HORIZON_QUERY_OWN_POSITION_EVENT, handleQuery);
  };
}
