import React, { useState, useEffect, useRef } from 'react';
import { ToolOptionsBar } from '@/features/system/components/ToolOptionsBar';
import { ToolBar } from '@/features/system/components/ToolBar';
import { CanvasViewport } from '@/features/canvas/components/CanvasViewport';
import { StudioSidebar } from '@/features/system/components/StudioSidebar';
import { StatusBar } from '@/features/system/components/StatusBar';
import { NewDocumentModal } from '@/features/document/components/NewDocumentModal';
import { ExportModal } from '@/features/document/components/ExportModal';
import { UpdateModal } from '@/features/document/components/UpdateModal';
import { CanvasSizeModal } from '@/features/document/components/CanvasSizeModal';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { HomeScreen } from '@/features/system/components/HomeScreen';
import { HelpDialog } from '@/features/system/components/HelpDialog';
import { PreferencesModal } from '@/features/system/components/PreferencesModal';
import { CommandPalette } from '@/features/system/components/CommandPalette';
import { useEditorStore } from '@/stores/editorStore';
import { useDocumentStore } from '@/stores/documentStore';
import { useAppShortcuts } from '@/features/system/hooks/useAppShortcuts';
import { checkForAppUpdate } from '@/services/updaterService';
import { useAutosave } from '@/features/document/hooks/useAutosave';

export const App: React.FC = () => {
  useAutosave();
  const [isNewDocOpen, setIsNewDocOpen] = useState(false);
  const [isCanvasSizeOpen, setIsCanvasSizeOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isUpdateOpen, setIsUpdateOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const doc = useDocumentStore((state) => state.doc);
  const theme = useEditorStore((state) => state.theme);
  const isPreferencesOpen = useEditorStore((state) => state.isPreferencesOpen);
  const setIsPreferencesOpen = useEditorStore((state) => state.setIsPreferencesOpen);
  const isCommandPaletteOpen = useEditorStore((state) => state.isCommandPaletteOpen);
  const setIsCommandPaletteOpen = useEditorStore((state) => state.setIsCommandPaletteOpen);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const isOpeningFileRef = useRef(false);

  const handleOpenFileDialog = React.useCallback(async () => {
    if (isOpeningFileRef.current) return;
    isOpeningFileRef.current = true;
    try {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        const { open } = await import('@tauri-apps/plugin-dialog');
        const selected = await open({
          filters: [
            {
              name: 'Images & Projects',
              extensions: [
                'png',
                'jpg',
                'jpeg',
                'webp',
                'bmp',
                'tiff',
                'ico',
                'gif',
                'psd',
                'cdraw',
              ],
            },
          ],
          multiple: false,
        });
        if (selected && typeof selected === 'string') {
          if (
            selected.toLowerCase().endsWith('.psd') ||
            selected.toLowerCase().endsWith('.cdraw')
          ) {
            const { openProjectFromPath } = await import('@/features/document/utils/project');
            await openProjectFromPath(selected);
            return;
          }
          const store = useDocumentStore.getState();
          if (store.doc) await store.importImagePathAsLayer(selected);
          else await store.openImagePathAsDocument(selected);
        }
      } else if (fileInputRef.current) {
        fileInputRef.current.value = '';
        fileInputRef.current.click();
      }
    } catch (err) {
      console.error('Failed to open file dialog:', err);
    } finally {
      setTimeout(() => {
        isOpeningFileRef.current = false;
      }, 400);
    }
  }, []);

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.psd')) {
      const { openPsd } = await import('@/features/document/utils/psdImport');
      try {
        await openPsd(await file.arrayBuffer(), file.name);
      } catch (error) {
        const { toast } = await import('@/stores/toastStore');
        toast.error('PSD import failed', String(error));
      }
      return;
    }
    const store = useDocumentStore.getState();
    if (store.doc) await store.importImageAsLayer(file);
    else await store.openImageAsDocument(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  useAppShortcuts({
    onOpenNewDoc: () => setIsNewDocOpen(true),
    onOpenOpenFile: handleOpenFileDialog,
    onOpenCanvasSize: () => setIsCanvasSizeOpen(true),
    onOpenExport: () => setIsExportOpen(true),
    onOpenHueSaturation: () => useEditorStore.getState().setActiveAdjustmentTab('huesat'),
    onOpenUpdateModal: () => setIsUpdateOpen(true),
    onOpenHelpModal: () => setIsHelpOpen(true),
  });

  useEffect(() => {
    const protect = (event: BeforeUnloadEvent) => {
      if (useDocumentStore.getState().isDirty) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      checkForAppUpdate()
        .then((info) => {
          if (info.available) setIsUpdateOpen(true);
        })
        .catch(() => {});
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  // Native window close guard for unsaved edits
  useEffect(() => {
    let isMounted = true;
    let unlistenFn: (() => void) | null = null;
    let isHandlingClose = false;

    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      import('@tauri-apps/api/window')
        .then(async ({ getCurrentWindow }) => {
          if (!isMounted) return;
          const appWindow = getCurrentWindow();
          const unlisten = await appWindow.onCloseRequested(async (event) => {
            if (!useDocumentStore.getState().isDirty) return;
            event.preventDefault();
            if (isHandlingClose) return;
            isHandlingClose = true;

            try {
              const { message } = await import('@tauri-apps/plugin-dialog');
              const { saveProjectFile } = await import('@/features/document/utils/project');
              const docState = useDocumentStore.getState().doc;
              const projectName = docState?.title || 'Untitled Project';

              const choice = await message(
                `Do you want to save the changes to "${projectName}" before closing?`,
                {
                  title: 'Unsaved Changes',
                  kind: 'warning',
                  buttons: { yes: 'Save', no: "Don't Save", cancel: 'Cancel' },
                }
              );

              const terminateApp = async () => {
                try {
                  const { exit } = await import('@tauri-apps/plugin-process');
                  await exit(0);
                } catch {
                  try {
                    await appWindow.destroy();
                  } catch {
                    await appWindow.close();
                  }
                }
              };

              if (choice === 'Save' || choice === 'yes' || choice === 'Yes') {
                await saveProjectFile(false);
                if (!useDocumentStore.getState().isDirty) await terminateApp();
              } else if (choice === "Don't Save" || choice === 'no' || choice === 'No') {
                const { clearAutosaveSnapshot } =
                  await import('@/features/document/utils/recovery');
                await clearAutosaveSnapshot();
                useDocumentStore.setState({ isDirty: false });
                await terminateApp();
              }
            } catch (err) {
              console.error('Close confirmation error:', err);
            } finally {
              setTimeout(() => {
                isHandlingClose = false;
              }, 400);
            }
          });

          if (!isMounted) unlisten();
          else unlistenFn = unlisten;
        })
        .catch(console.error);
    }

    return () => {
      isMounted = false;
      unlistenFn?.();
    };
  }, []);

  // Theme & native color-scheme observer
  useEffect(() => {
    const root = window.document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const isDark = theme === 'dark' || (theme === 'system' && mediaQuery.matches);
      root.classList.toggle('dark', isDark);
      root.style.colorScheme = isDark ? 'dark' : 'light';
    };

    applyTheme();
    if (theme === 'system') {
      mediaQuery.addEventListener('change', applyTheme);
      return () => mediaQuery.removeEventListener('change', applyTheme);
    }
  }, [theme]);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-ps-bg text-ps-text select-none">
      {!doc ? (
        <div className="flex-1 overflow-hidden relative">
          <HomeScreen
            onNewDoc={() => setIsNewDocOpen(true)}
            onOpenDoc={() => void handleOpenFileDialog()}
            onOpenHelp={() => setIsHelpOpen(true)}
          />
        </div>
      ) : (
        <>
          <ToolOptionsBar
            onOpenHelp={() => setIsHelpOpen(true)}
            onOpenExport={() => setIsExportOpen(true)}
          />

          <div className="flex flex-1 overflow-hidden relative">
            <ToolBar />
            <CanvasViewport />
            <StudioSidebar />
          </div>

          <StatusBar onOpenUpdateModal={() => setIsUpdateOpen(true)} />
        </>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.psd"
        onChange={handleFileInputChange}
        className="hidden"
      />

      <NewDocumentModal isOpen={isNewDocOpen} onClose={() => setIsNewDocOpen(false)} />
      {isCanvasSizeOpen && doc && (
        <CanvasSizeModal
          key={`${doc.id}-${doc.width}x${doc.height}-${doc.dpi ?? 72}`}
          isOpen={isCanvasSizeOpen}
          onClose={() => setIsCanvasSizeOpen(false)}
        />
      )}
      <ExportModal isOpen={isExportOpen} onClose={() => setIsExportOpen(false)} />
      {isUpdateOpen && <UpdateModal isOpen={isUpdateOpen} onClose={() => setIsUpdateOpen(false)} />}
      <HelpDialog isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
      <PreferencesModal isOpen={isPreferencesOpen} onClose={() => setIsPreferencesOpen(false)} />
      {isCommandPaletteOpen && (
        <CommandPalette
          isOpen={isCommandPaletteOpen}
          onClose={() => setIsCommandPaletteOpen(false)}
          onOpenNewDoc={() => setIsNewDocOpen(true)}
          onOpenOpenFile={() => void handleOpenFileDialog()}
          onOpenCanvasSize={() => setIsCanvasSizeOpen(true)}
          onOpenExport={() => setIsExportOpen(true)}
          onOpenHelp={() => setIsHelpOpen(true)}
        />
      )}
      <ToastContainer />
    </div>
  );
};

export default App;
