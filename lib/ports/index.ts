import type { AppStateBundle } from '@/lib/types/domain';

export interface StateStorePort {
  readonly kind: 'browser_local' | 'raspberry_pi_hub';
  loadState(): Promise<AppStateBundle | null>;
  saveState(bundle: AppStateBundle): Promise<void>;
  clearState(): Promise<void>;
}
