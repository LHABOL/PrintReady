'use client';
import dynamic from 'next/dynamic';
import { Suspense, useEffect } from 'react';
import type { Locale, ToolId } from '@/i18n/routes';
import { track } from '@/lib/analytics';

// Each tool is its own chunk so a visitor only downloads the tool they opened.
const Placeholder = () => <div className="min-h-[420px] rounded-lg border border-line bg-surface-2" aria-hidden />;
const TOOLS = {
  resize: dynamic(() => import('./ResizeTool'), { loading: Placeholder }),
  labels: dynamic(() => import('./LabelSheetTool'), { loading: Placeholder }),
  trim: dynamic(() => import('./TrimTool'), { loading: Placeholder }),
  dpi: dynamic(() => import('./ResolutionCalculator'), { loading: Placeholder }),
  pdf: dynamic(() => import('./ImageToPdfTool'), { loading: Placeholder }),
} satisfies Record<ToolId, unknown>;

export function ToolMount({ tool, locale }: { tool: ToolId; locale: Locale }) {
  useEffect(() => track('tool_view', { tool, locale }), [tool, locale]);
  const C = TOOLS[tool];
  return (
    <Suspense fallback={<Placeholder />}>
      <C locale={locale} />
    </Suspense>
  );
}
