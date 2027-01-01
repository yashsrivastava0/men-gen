/** One file of the app in Monaco, view only. The text follows the file as the harness writes it. */
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { createViewer, monaco } from '../editor/monaco.ts';
import { useFiles } from '../editor/watch.ts';
import { getFile, Refused } from '../lib/api.ts';
import { useUi } from '../lib/ui.ts';
import { Empty, Spinner } from './ui/Button.tsx';

const uriOf = (path: string) => monaco.Uri.from({ scheme: 'studio', path: `/${path}` });
/** where the person was in each file */
const places = new Map<string, monaco.editor.ICodeEditorViewState>();

export default function CodeView({ path, openPaths }: { path: string; openPaths: string[] }) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const files = useFiles();
  const listed = files.data?.files.find((f) => f.path === path);
  // a new time or size in the list asks for the text again
  const stamp = listed ? `${listed.mtime}:${listed.size}` : files.data ? 'gone' : 'unknown';
  const file = useQuery({
    queryKey: ['file', path, stamp],
    queryFn: () => getFile(path),
    enabled: !files.isPending,
    placeholderData: (before) => (before?.path === path ? before : undefined),
    retry: (count, error) => !(error instanceof Refused) && count < 1,
    gcTime: 30_000,
  });
  const text = file.data?.path === path ? file.data.text : null;
  const error = file.isError ? file.error.message : null;

  useEffect(() => {
    const made = createViewer(host.current!);
    editor.current = made;
    return () => {
      const model = made.getModel();
      const place = made.saveViewState();
      if (model && place) places.set(model.uri.toString(), place);
      made.dispose();
      editor.current = null;
    };
  }, []);

  useEffect(() => {
    const view = editor.current;
    if (!view) return;
    const uri = uriOf(path);
    const key = uri.toString();
    const shown = view.getModel();
    if (shown && shown.uri.toString() !== key) {
      const place = view.saveViewState();
      if (place) places.set(shown.uri.toString(), place);
      view.setModel(null);
    }
    if (text === null) return;
    // the language comes from the file's ending
    const model = monaco.editor.getModel(uri) ?? monaco.editor.createModel(text, undefined, uri);
    const here = view.getModel() === model;
    const place = here ? view.saveViewState() : places.get(key);
    if (model.getValue() !== text) model.setValue(text);
    if (!here) view.setModel(model);
    if (place) view.restoreViewState(place);
    view.updateOptions({ ariaLabel: `${path}, view only` });
  }, [path, text]);

  // after the text is there: the line a tapped element leads to
  const goto = useUi((s) => s.goto);
  useEffect(() => {
    const view = editor.current;
    if (!view || text === null || goto?.path !== path) return;
    view.revealLineInCenter(goto.line);
    view.setPosition({ lineNumber: goto.line, column: 1 });
    useUi.setState({ goto: null });
  }, [goto, path, text]);

  // closed tabs give their memory back
  useEffect(() => {
    const keep = new Set(openPaths.map((p) => uriOf(p).toString()));
    for (const model of monaco.editor.getModels()) {
      const key = model.uri.toString();
      if (model.uri.scheme !== 'studio' || keep.has(key)) continue;
      model.dispose();
      places.delete(key);
    }
  }, [openPaths]);

  return (
    <div className="relative h-full min-h-0 bg-code">
      <div ref={host} className="absolute inset-0" />
      {(error !== null || text === null) && (
        <div className="absolute inset-0 grid place-content-center bg-code text-code-soft">
          {error !== null ? (
            <Empty title="This file cannot be shown" className="text-code-ink"><span className="text-code-soft">{error}</span></Empty>
          ) : <Spinner label="Loading the file" />}
        </div>
      )}
    </div>
  );
}
