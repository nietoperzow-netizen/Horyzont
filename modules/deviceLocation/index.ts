'use client';

import type { ComponentProps } from 'react';
import dynamic from 'next/dynamic';
import { pluginRegistry, type HorizonPlugin } from '@/lib/plugins/pluginRegistry';
import { useAppStore } from '@/lib/store/appStore';
import { useDeviceLocationStore } from './deviceLocationStore';

const DeviceLocationMapLayer = dynamic<
  ComponentProps<NonNullable<HorizonPlugin['MapOverlayComponent']>>
>(
  () => import('./DeviceLocationMapLayer').then((m) => m.DeviceLocationMapLayer),
  { ssr: false }
);

const DeviceLocationControl = dynamic<
  ComponentProps<NonNullable<HorizonPlugin['HeaderControlComponent']>>
>(
  () => import('./DeviceLocationControl').then((m) => m.DeviceLocationControl),
  { ssr: false }
);

export const deviceLocationPlugin: HorizonPlugin = {
  id: 'deviceLocation',
  name: 'Device Location (GPS)',
  version: '1.0.0',
  slot: 'main_stage',
  order: 8,
  titleI18nKey: 'deviceLocation.pluginTitle',
  MapOverlayComponent: DeviceLocationMapLayer,
  HeaderControlComponent: DeviceLocationControl,
  init() {
    // Self-contained device Geolocation plugin; observer sync runs only while enabled & mounted
  },
  destroy() {
    useDeviceLocationStore.getState().markOff();
    useAppStore.getState().setDevicePosition(null);
  },
};

pluginRegistry.register(deviceLocationPlugin);
