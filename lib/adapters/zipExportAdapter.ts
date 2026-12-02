import type { VirtualWorkspaceNode } from '@/lib/workspace/virtualWorkspace';
import { flattenWorkspaceFiles } from '@/lib/workspace/virtualWorkspace';

export async function exportWorkspaceZip(
  rootNode: VirtualWorkspaceNode,
  operationId: string
): Promise<void> {
  const JSZipModule = await import('jszip');
  const JSZip = JSZipModule.default ?? JSZipModule;
  const zip = new JSZip();
  const horizonFolder = zip.folder('.horizon');
  if (!horizonFolder) return;

  const files = flattenWorkspaceFiles(rootNode);
  for (const file of files) {
    horizonFolder.file(file.relativePath, file.content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `horizon-mission-${operationId}-${new Date().toISOString().slice(0, 10)}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
