import { useEffect, useRef } from 'react';
import { useDocumentStore } from '@/stores/documentStore';
import { useEditorStore } from '@/stores/editorStore';
import { saveAutosaveSnapshot } from '../utils/recovery';

/**
 * Periodically records background recovery snapshots when the canvas has unsaved changes.
 * Reads the user's configured interval from Preferences (editorStore.autosaveIntervalSec).
 */
export const useAutosave = (overrideIntervalMs?: number) => {
  const isDirty = useDocumentStore((s) => s.isDirty);
  const docId = useDocumentStore((s) => s.doc?.id ?? null);
  const autosaveIntervalSec = useEditorStore((s) => s.autosaveIntervalSec);
  const lastSavedRevision = useRef<number>(-1);

  const intervalMs = overrideIntervalMs ?? autosaveIntervalSec * 1000;

  useEffect(() => {
    if (!docId || !isDirty) return;

    const timer = setInterval(() => {
      const current = useDocumentStore.getState();
      if (!current.doc || !current.isDirty) return;
      if (current.canvasRevision === lastSavedRevision.current) return;
      if (current.isLoading || current.pendingLayerPixels) return;

      lastSavedRevision.current = current.canvasRevision;
      void saveAutosaveSnapshot(current.doc).catch(() => {
        // Silently tolerate background snapshot failure
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [docId, isDirty, intervalMs]);
};
