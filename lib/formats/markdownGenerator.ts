import { getBrandShortName } from '@/lib/config/appBrand';
import { APP_VERSION } from '@/lib/version';
import type { AppStateBundle, Locale, ViewshedResult } from '@/lib/types/domain';

export function generateOperationalMarkdown(
  bundle: AppStateBundle,
  viewshed: ViewshedResult | null,
  locale: Locale,
  generatedAt?: string
): string {
  const isPl = locale === 'pl';
  const lines: string[] = [];

  lines.push(
    `# ${getBrandShortName(locale)} v${APP_VERSION} — ${isPl ? 'Raport Sytuacyjny' : 'Situational Report'}`
  );
  lines.push('');
  lines.push(
    `- **${isPl ? 'Wygenerowano' : 'Generated'}**: ${generatedAt ?? bundle.exportedAt}`
  );
  lines.push(
    `- **${isPl ? 'Tryb połączenia' : 'Connection mode'}**: ${
      bundle.networkMode === 'online_hub'
        ? isPl
          ? 'Połączony z Hubem'
          : 'Hub Connected'
        : isPl
          ? 'Tryb Offgrid (kolejka lokalna)'
          : 'Offgrid Mode (local queue)'
    }`
  );
  lines.push(
    `- **${isPl ? 'Aktywny operator' : 'Active operator'}**: ${bundle.activeOperatorId}`
  );
  lines.push(
    `- **${isPl ? 'Kanał domyślny' : 'Default channel'}**: ${bundle.activeChannel}`
  );
  lines.push('');

  lines.push(`## ${isPl ? '1. Parametry i wynik widoczności' : '1. Visibility Parameters & Result'}`);
  lines.push('');
  const vc = bundle.visibilityConfig;
  lines.push(
    `- **${isPl ? 'Obserwator' : 'Observer'}**: \`${vc.observerLat.toFixed(5)}, ${vc.observerLon.toFixed(5)}\``
  );
  lines.push(
    `- **${isPl ? 'Wzrost / korekta pozycji' : 'Height / stance offset'}**: ${vc.observerHumanHeightM.toFixed(2)} m / ${vc.postureOffsetM >= 0 ? '+' : ''}${vc.postureOffsetM.toFixed(1)} m`
  );
  lines.push(
    `- **${isPl ? 'Wysokość celu / zasięg' : 'Target height / radius'}**: ${vc.targetHeightM.toFixed(1)} m / ${(vc.radiusM / 1000).toFixed(1)} km`
  );
  if (viewshed) {
    lines.push(
      `- **${isPl ? 'Pokrycie widoczności' : 'Visible coverage'}**: ${viewshed.visibleAreaPercent}% (${viewshed.durationMs} ms, ${viewshed.elevationSource})`
    );
  }
  lines.push('');

  lines.push(`## ${isPl ? '2. Punkty obserwacyjne i obiekty' : '2. Observation Posts & Objects'} (${bundle.objects.length})`);
  lines.push('');
  for (const obj of bundle.objects) {
    lines.push(`### ${obj.name} (${obj.kind})`);
    lines.push(
      `- ${isPl ? 'Współrzędne' : 'Coords'}: \`${obj.lat.toFixed(5)}, ${obj.lon.toFixed(5)}\` | ${isPl ? 'Teren' : 'Ground'}: ${obj.groundElevationM} m | +${obj.heightOffsetM} m`
    );
    lines.push(`- ${isPl ? 'Autor / Status' : 'Author / Status'}: ${obj.authorId} · ${obj.syncStatus}`);
    if (obj.notesMd.trim()) {
      lines.push('');
      lines.push(obj.notesMd.trim());
    }
    lines.push('');
  }

  lines.push(`## ${isPl ? '3. Meldunki grupowe' : '3. Group Reports'} (${bundle.reports.length})`);
  lines.push('');
  for (const rep of bundle.reports) {
    const coordInfo =
      rep.lat !== null && rep.lon !== null
        ? `\`${rep.lat.toFixed(5)}, ${rep.lon.toFixed(5)}\``
        : '—';
    lines.push(
      `- **[${rep.priority.toUpperCase()}]** \`${rep.authorId}\` (${rep.createdAt}) · ${rep.targetChannel} · ${coordInfo}: ${rep.text}`
    );
  }
  lines.push('');

  const pending = bundle.outbox.filter((q) => q.status === 'pending');
  lines.push(`## ${isPl ? '4. Kolejka synchronizacji (Outbox)' : '4. Sync Queue (Outbox)'}`);
  lines.push('');
  lines.push(
    `- ${isPl ? 'Oczekujące elementy' : 'Pending items'}: ${pending.length}`
  );
  for (const item of pending) {
    lines.push(`  - \`${item.entityType}\` (${item.channel}, ${item.byteSize} B): ${item.summary}`);
  }

  return lines.join('\n');
}
