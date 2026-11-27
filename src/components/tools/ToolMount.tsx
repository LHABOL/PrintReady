'use client';
import dynamic from 'next/dynamic';
import { Component, Suspense, useEffect, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { getDict } from '@/i18n';
import type { Locale, ToolId } from '@/i18n/routes';
import { track } from '@/lib/analytics';
import { buttonClass } from '../ui/primitives';

// Each tool is its own chunk so a visitor only downloads the tool they opened.
const Placeholder = () => <div className="min-h-[420px] rounded-lg border border-line bg-surface-2" aria-hidden />;
const TOOLS = {
  resize: dynamic(() => import('./ResizeTool'), { loading: Placeholder }),
  labels: dynamic(() => import('./LabelSheetTool'), { loading: Placeholder }),
  trim: dynamic(() => import('./TrimTool'), { loading: Placeholder }),
  dpi: dynamic(() => import('./ResolutionCalculator'), { loading: Placeholder }),
  pdf: dynamic(() => import('./ImageToPdfTool'), { loading: Placeholder }),
} satisfies Record<ToolId, unknown>;

/**
 * Safety net: if a tool throws, show a recovery panel instead of a blank page.
 * Files never left the browser, so restarting the tool is always safe.
 */
class ToolErrorBoundary extends Component<{ locale: Locale; tool: ToolId; children: ReactNode }, { failed: boolean; key: number }> {
  state = { failed: false, key: 0 };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    console.error('[PrintReady] tool crashed:', error);
    track('process_error', { tool: this.props.tool, code: 'crash' });
  }
  render() {
    const t = getDict(this.props.locale);
    if (this.state.failed) {
      return (
        <div role="alert" className="rounded-lg border border-danger/30 bg-danger-bg p-6 text-center">
          <AlertTriangle aria-hidden className="mx-auto size-8 text-danger" />
          <p className="mt-3 font-semibold text-ink">{t.errors.crashTitle}</p>
          <p className="mx-auto mt-1 max-w-lg text-sm text-ink/80">{t.errors.crashText}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" className={buttonClass('primary')} onClick={() => this.setState((s) => ({ failed: false, key: s.key + 1 }))}>
              <RotateCcw aria-hidden className="size-4" />
              {t.errors.crashRetry}
            </button>
            <button type="button" className={buttonClass('secondary')} onClick={() => location.reload()}>
              {t.errors.crashReload}
            </button>
          </div>
        </div>
      );
    }
    return <div key={this.state.key}>{this.props.children}</div>;
  }
}

export function ToolMount({ tool, locale }: { tool: ToolId; locale: Locale }) {
  useEffect(() => track('tool_view', { tool, locale }), [tool, locale]);

  // A file dropped outside the drop zone would make the browser open it and the
  // user would lose their work. Swallow page-level drops; drop zones handle their own.
  useEffect(() => {
    const stop = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
    };
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => {
      window.removeEventListener('dragover', stop);
      window.removeEventListener('drop', stop);
    };
  }, []);

  const C = TOOLS[tool];
  return (
    <ToolErrorBoundary locale={locale} tool={tool}>
      <Suspense fallback={<Placeholder />}>
        <C locale={locale} />
      </Suspense>
    </ToolErrorBoundary>
  );
}
