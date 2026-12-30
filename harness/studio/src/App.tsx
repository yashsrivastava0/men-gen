/** The workbench: top bar, sidebar, editor with its bottom panel, and the running app with the conversation. */
import { BottomPanel } from './components/BottomPanel.tsx';
import { ChatDock } from './components/ChatDock.tsx';
import { EditorPane } from './components/EditorPane.tsx';
import { PreviewPane } from './components/PreviewPane.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { TopBar } from './components/TopBar.tsx';
import { TurnBanner } from './components/TurnBanner.tsx';
import { Empty, Spinner } from './components/ui/Button.tsx';
import { useLive } from './lib/live.ts';

export function App() {
  const envelope = useLive((s) => s.envelope);
  const online = useLive((s) => s.online);
  const toast = useLive((s) => s.toast);
  if (!envelope) {
    return (
      <main className="h-full">
        <Empty title={online ? 'Connecting to the harness' : 'The harness does not answer'} tone={online ? 'quiet' : 'bad'}>
          {online ? <Spinner /> : 'Is the studio command still running? This page tries again by itself.'}
        </Empty>
      </main>
    );
  }
  return (
    <div className="grid h-full grid-rows-[auto_auto_minmax(0,1fr)] bg-paper text-ink">
      <TopBar />
      <TurnBanner />
      <div className="row-start-3 grid min-h-0 grid-cols-[minmax(200px,256px)_minmax(0,1fr)_minmax(300px,400px)]">
        <aside className="min-h-0 border-r border-line" aria-label="Project"><Sidebar /></aside>
        <main className="grid min-h-0 grid-rows-[minmax(0,1fr)_auto]">
          <EditorPane />
          <BottomPanel />
        </main>
        <aside className="grid min-h-0 grid-rows-[minmax(0,1fr)_auto] border-l border-line" aria-label="Running app and conversation">
          <PreviewPane />
          <ChatDock />
        </aside>
      </div>
      <p role="status" className={`pointer-events-none fixed bottom-5 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-[10px] bg-[var(--toast-bg)] px-4 py-2.5 t-small text-[var(--toast-ink)] shadow-[var(--paper-lift)] transition-opacity ${toast ? 'opacity-100' : 'opacity-0'}`}>
        {toast?.say}
      </p>
    </div>
  );
}
