export type Locale = 'pl' | 'en';

export type MapObjectKind = 'observation_post' | 'landmark' | 'hazard' | 'relay';

export type SyncStatus = 'synced_hub' | 'queued_offgrid' | 'local_only' | 'queued_radio';

export type ReportPriority = 'routine' | 'priority' | 'urgent';

export type DeliveryChannel =
  | 'hub_custom'
  | 'signal_bridge'
  | 'self_hosted'
  | 'radio_lora_vhf';

export type ElevationSourceMode = 'terrarium_live' | 'terrarium_cache' | 'synthetic_fallback';

export type IdentityMode =
  | 'local_self_asserted'
  | 'drive_directory_matched'
  | 'central_verified';

export interface OperatorIdentity {
  uid: string;
  displayName: string;
  opTeamId: string;
  identityMode: IdentityMode;
  publicKeyFingerprint: string | null;
  centralIssuerUrl: string | null;
}

export type OperationTeamUploadPolicy = 'immutable' | 'owner_within_team';

export interface OperationTeamDefinition {
  id: string;
  name: string;
  parentOpTeamId: string | null;
  folder: string;
  mediaFolder: string;
  uploadPolicy: OperationTeamUploadPolicy;
  allowedLayerCats: string[];
}

export interface OperationRosterEntry {
  userId: string;
  userName: string;
  opTeamId: string;
}

export interface OperationManifest {
  version: '1.0.0';
  operationId: string;
  name: string;
  baselineImmutable: boolean;
  layerCats: string[];
  opTeams: OperationTeamDefinition[];
  roster?: OperationRosterEntry[];
}

export interface LayerAuthorSignature {
  uid: string;
  displayName: string;
  identityMode: IdentityMode;
  publicKeyFingerprint: string | null;
  signature: string | null;
}

export type ObjectStatus = 'active' | 'inactive';

export type ObjectLifecycleAction =
  | 'created'
  | 'moved'
  | 'deactivated'
  | 'reactivated'
  | 'edited';

export interface ObjectLifecycleEvent {
  action: ObjectLifecycleAction;
  at: string;
  byUid: string;
  byName: string;
  coordinates?: [number, number]; // [lon, lat]
}

export interface PhotoAttachmentRef {
  id: string;
  fileName: string;
  mediaType?: 'photo' | 'video' | 'stream';
  mimeType?: string;
  streamUrl?: string;
  streamLive?: boolean;
  takenAt: string;
  authorUid: string;
  authorName: string;
  captureLat: number | null;
  captureLon: number | null;
  captureAltM: number | null;
  bearingDeg: number | null;
  bearingSource: 'exif' | 'compass' | 'manual' | null;
}

export type HorizonFeatureType =
  | 'map_object'
  | 'point_symbol'
  | 'text_annotation'
  | 'vector_drawing'
  | 'media_frame';

export type HorizonGeometryType = 'Point' | 'LineString' | 'Polygon';

export type HorizonScaleMode = 'fixed_screen' | 'map_scaled';

export type VectorShapeType =
  | 'freehand'
  | 'line'
  | 'arrow'
  | 'curved_arrow'
  | 'rectangle'
  | 'circle'
  | 'polygon';

export type TextSizePreset = 'sm' | 'md' | 'lg';

export interface HorizonStyleMetadata {
  symbolId?: string;
  packId?: string;
  color?: string;
  strokeWidth?: number;
  lineDash?: 'solid' | 'dashed' | 'dotted';
  fillColor?: string;
  fillOpacity?: number;
  fillEnabled?: boolean;
  roughness?: number;
  scaleMode?: HorizonScaleMode;
  sizePx?: number;
  sizeMeters?: number;
  rotationDeg?: number;
  textContent?: string;
  textSize?: TextSizePreset;
  textHalo?: boolean;
  shapeType?: VectorShapeType;
  controlPoints?: number[][];
}

export interface OperatorProfile {
  id: string;
  callsign: string;
  role: string;
  online: boolean;
}

export interface HorizonObjectGroup {
  id: string;
  name: string;
  collapsed?: boolean;
  locked?: boolean;
  visible?: boolean;
}

export interface VectorLayer {
  id: string;
  name: string;
  fileName: string;
  relativePath?: string;
  opTeamId?: string;
  layerCat?: string;
  immutable?: boolean;
  visible: boolean;
  locked: boolean;
  revision: number;
  contentHash: string;
  lastSyncedHash: string | null;
  author: LayerAuthorSignature;
  updatedAt: string;
  groups?: HorizonObjectGroup[];
}

export interface MapObject {
  id: string;
  layerId: string;
  kind: MapObjectKind;
  name: string;
  lat: number;
  lon: number;
  groundElevationM: number;
  heightOffsetM: number;
  notesMd: string;
  authorId: string;
  authorName: string;
  status: ObjectStatus;
  createdAt: string;
  updatedAt: string;
  movedAt: string[];
  deactivatedAt: string[];
  lifecycleLog: ObjectLifecycleEvent[];
  attachments?: PhotoAttachmentRef[];
  syncStatus: SyncStatus;
  horizonFeatureType?: HorizonFeatureType;
  geometryType?: HorizonGeometryType;
  coordinates?: number[][] | number[][][];
  horizonStyle?: HorizonStyleMetadata;
  locked?: boolean;
  horizonGroupId?: string;
}

export interface VisibilityConfig {
  observerObjectId: string | null;
  observerLat: number;
  observerLon: number;
  observerHumanHeightM: number;
  postureOffsetM: number;
  targetHeightM: number;
  radiusM: number;
  azimuthDeg: number;
  sectorAngleDeg: number; // 360 = full circle
  rayCount: number;
  samplesPerRay: number;
  earthCurvature: boolean;
}

export interface LosSamplePoint {
  distanceM: number;
  lat: number;
  lon: number;
  terrainM: number;
  losHeightM: number;
  effectiveTerrainM: number;
  visible: boolean;
}

export interface LosProfileResult {
  fromLat: number;
  fromLon: number;
  toLat: number;
  toLon: number;
  distanceM: number;
  azimuthDeg: number;
  observerTotalM: number;
  targetTotalM: number;
  isClear: boolean;
  firstObstructionDistanceM: number | null;
  maxClearanceDeficitM: number;
  elevationSource: ElevationSourceMode;
  samples: LosSamplePoint[];
}

export interface ViewshedRayResult {
  azimuthDeg: number;
  maxVisibleDistanceM: number;
  visibleSegments: Array<[number, number]>; // [startDistM, endDistM]
  endLat: number;
  endLon: number;
}

export interface ViewshedResult {
  observerLat: number;
  observerLon: number;
  observerTotalM: number;
  radiusM: number;
  computedAt: string;
  durationMs: number;
  elevationSource: ElevationSourceMode;
  visibleAreaPercent: number;
  rays: ViewshedRayResult[];
  // Pre-built GeoJSON polygons/lines for fast 2D map rendering
  visiblePolygonGeoJson: GeoJSON.FeatureCollection;
  sectorOutlineGeoJson: GeoJSON.FeatureCollection;
}

export interface FieldReport {
  id: string;
  authorId: string;
  priority: ReportPriority;
  text: string;
  linkedObjectId: string | null;
  lat: number | null;
  lon: number | null;
  targetChannel: DeliveryChannel;
  createdAt: string;
  syncStatus: SyncStatus;
}

export interface SyncQueueItem {
  id: string;
  entityType: 'object_upsert' | 'object_delete' | 'report_create';
  entityId: string;
  channel: DeliveryChannel;
  summary: string;
  payloadJson: string;
  byteSize: number;
  createdAt: string;
  attempts: number;
  status: 'pending' | 'delivered';
}

export interface CompactRadioPacket {
  v: 1;
  t: 'obj' | 'rep' | 'pos';
  id: string;
  src: string;
  ch: string;
  p: Record<string, string | number | boolean | null>;
}

export interface ChannelConfig {
  channel: DeliveryChannel;
  enabled: boolean;
  endpointHint: string;
}

export type SyncBackendType = 'google_drive' | 'nas_ip' | 'local_offline';

export type WorkspaceMode = 'hq_create' | 'field_join';

export type PeriodicSyncIntervalMin = 0 | 1 | 5 | 10;

export interface HashedRosterEntry {
  emailHash: string;
  opTeamId: string;
  callsignHint?: string;
}

export interface OperationRosterDocument {
  version: '1.0.0';
  hashAlgorithm: 'sha256';
  operationId: string;
  entries: HashedRosterEntry[];
}

export interface SyncConfigState {
  backend: SyncBackendType;
  googleDriveConnected: boolean;
  googleDriveUserEmail?: string;
  googleDriveFolderId?: string;
  googleDriveFolderName?: string;
  googleDriveOperationFolderId?: string;
  autoSyncOnCommit?: boolean;
  periodicSyncIntervalMin?: PeriodicSyncIntervalMin;
  nasEndpoint: string;
  status: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt?: string;
}

export type PoiScope = 'hq' | 'team';

export type PoiPriority = 'high' | 'normal' | 'low';

export type PoiLinkMode = 'object' | 'coordinates';

export interface PoiItem {
  id: string;
  scope: PoiScope;
  opTeamId: string;
  title: string;
  role: string;
  priority: PoiPriority;
  notesMd?: string;
  linkMode: PoiLinkMode;
  linkedObjectId?: string;
  linkedLayerId?: string;
  fallbackName?: string;
  lat: number;
  lon: number;
  createdAt: string;
  updatedAt: string;
  authorUid: string;
  authorName: string;
}

export interface PoiCatalogsState {
  hq: PoiItem[];
  teams: Record<string, PoiItem[]>;
}

export interface PoiCatalogDocument {
  schemaVersion: '1.0.0';
  operationId: string;
  scope: PoiScope;
  opTeamId: string;
  updatedAt: string;
  items: PoiItem[];
}

export type PersonalFavoriteTargetType = 'object' | 'poi';

export interface PersonalPoiFavorite {
  id: string;
  operationId: string;
  targetType: PersonalFavoriteTargetType;
  targetId: string;
  linkedLayerId?: string;
  poiScope?: PoiScope;
  poiTeamId?: string;
  cachedTitle: string;
  cachedLat: number;
  cachedLon: number;
  note?: string;
  createdAt: string;
}

export interface AppStateBundle {
  schemaVersion: '1.0';
  appVersion: string;
  exportedAt: string;
  workspaceMode?: WorkspaceMode;
  modeSelected?: boolean;
  identityLocked?: boolean;
  operationId: string;
  operationName: string;
  operationManifest: OperationManifest;
  operationRoster?: OperationRosterDocument;
  activeLayerId: string;
  layers: VectorLayer[];
  activeOperatorId: string;
  operatorIdentity: OperatorIdentity;
  networkMode: 'online_hub' | 'offgrid';
  syncConfig?: SyncConfigState;
  activeChannel: DeliveryChannel;
  channelConfigs: ChannelConfig[];
  operators: OperatorProfile[];
  objects: MapObject[];
  reports: FieldReport[];
  outbox: SyncQueueItem[];
  poiCatalogs?: PoiCatalogsState;
}

export interface GpsDevicePosition {
  id: string;
  name: string;
  lat: number;
  lon: number;
  speedKmh: number;
  bearing?: number | null;
  altitudeM?: number | null;
  accuracyM?: number | null;
  batteryPct?: number | null;
  protocol?: string | null;
  valid?: boolean | null;
  updatedAt: string;
  receivedAt?: string;
}

