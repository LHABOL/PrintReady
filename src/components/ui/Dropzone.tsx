'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ImageUp, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { makeSample, type SampleKind } from '@/lib/sample';
import { ACCEPT, LoadError, loadImageFile, type LoadedImage } from '@/lib/image';
import { getDict } from '@/i18n';
import type { Locale } from '@/i18n/routes';
import { Alert, buttonClass, cx } from './primitives';
import { track } from '@/lib/analytics';

export interface DropzoneProps {
  locale: Locale;
  multiple?: boolean;
  onImages: (imgs: LoadedImage[]) => void;
  compact?: boolean;
  tool: string;
  /** Listen for Ctrl+V on the whole page. */
  paste?: boolean;
  /** Offer a built-in sample image so the tool can be tried without a file. */
  sample?: SampleKind;
}

export function Dropzone({ locale, multiple, onImages, compact, tool, paste = true, sample }: DropzoneProps) {
  const t = getDict(locale);
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const handle = useCallback(
    async (files: File[]) => {
      if (!files.length) return;
      const list = multiple ? files : files.slice(0, 1);
      setBusy(true);
      setErrors([]);
      const ok: LoadedImage[] = [];
      const errs: string[] = [];
      for (const f of list) {
        try {
          ok.push(await loadImageFile(f, f.name || 'image.png'));
        } catch (e) {
          const code = e instanceof LoadError ? e.code : 'decode-failed';
          errs.push(list.length > 1 ? `${f.name}: ${t.errors[code]}` : t.errors[code]);
          track('file_error', { tool, code });
        }
      }
      setBusy(false);
      setErrors(errs);
      if (ok.length) {
        track('file_selected', { tool, count: ok.length });
        onImages(ok);
      }
    },
    [multiple, onImages, t, tool],
  );

  useEffect(() => {
    if (!paste) return;
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'));
      if (!files.length) {
        if (e.clipboardData?.types.includes('Files')) setErrors([t.errors.pasteNoImage]);
        return;
      }
      e.preventDefault();
      handle(files.map((f, i) => (f.name && f.name !== 'image.png' ? f : new File([f], `pasted-${i + 1}.png`, { type: f.type }))));
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handle, paste, t]);

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          handle(Array.from(e.dataTransfer.files));
        }}
        className={cx(
          'flex flex-col items-center justify-center rounded-lg border-2 border-dashed text-center transition-colors',
          compact ? 'gap-2 px-4 py-5' : 'gap-3 px-6 py-12 sm:py-16',
          over ? 'border-brand bg-brand-light' : 'border-control/60 bg-surface-2',
        )}
      >
        {busy ? (
          <Loader2 aria-hidden className="size-8 animate-spin text-brand" />
        ) : (
          <ImageUp aria-hidden className={cx('text-brand', compact ? 'size-6' : 'size-10')} strokeWidth={1.5} />
        )}
        {!compact && <p className="text-lg font-semibold text-ink">{multiple ? t.toolShell.dropTitleMulti : t.toolShell.dropTitle}</p>}
        {!compact && <p className="text-sm text-muted">{t.toolShell.dropOr}</p>}
        <button type="button" onClick={() => input.current?.click()} className={buttonClass(compact ? 'secondary' : 'primary', compact ? 'sm' : 'lg')} disabled={busy}>
          {busy ? t.toolShell.loading : multiple ? t.toolShell.chooseMulti : t.toolShell.choose}
        </button>
        <input
          ref={input}
          type="file"
          accept={ACCEPT}
          multiple={multiple}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            handle(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
        <p className="text-xs text-muted">{t.toolShell.accepted}</p>
        {sample && !compact && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setErrors([]);
              try {
                onImages(await makeSample(sample, locale));
              } catch {
                setErrors([t.errors.generic]);
              } finally {
                setBusy(false);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-brand underline-offset-2 hover:underline"
          >
            <Sparkles aria-hidden className="size-4" />
            {t.toolShell.trySample}
          </button>
        )}
        {!compact && paste && <p className="hidden text-xs text-muted sm:block">{t.toolShell.pasteHint}</p>}
        {!compact && (
          <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-success">
            <ShieldCheck aria-hidden className="size-3.5" />
            {t.common.localProcessing}
          </p>
        )}
      </div>
      {errors.length > 0 && (
        <Alert tone="error" className="mt-3">
          <ul className="space-y-0.5">
            {errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </Alert>
      )}
    </div>
  );
}
