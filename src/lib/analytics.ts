/**
 * Privacy-respecting analytics facade. Disabled by default: events are
 * dropped unless a provider is registered AND NEXT_PUBLIC_ANALYTICS=on.
 * Payloads must never contain file contents, file names or personal data —
 * enforced here by an allow-list of primitive props.
 */
export type EventName =
  | 'tool_view'
  | 'file_selected'
  | 'file_error'
  | 'process_started'
  | 'process_completed'
  | 'process_error'
  | 'download_completed'
  | 'tool_handoff'
  | 'pricing_view';

type Props = Record<string, string | number | boolean>;
type Provider = (name: EventName, props: Props) => void;

let provider: Provider | null = null;
const ENABLED = process.env.NEXT_PUBLIC_ANALYTICS === 'on';
const ALLOWED_KEYS = new Set(['tool', 'code', 'count', 'format', 'mode', 'pages', 'locale', 'from', 'to']);

export function registerAnalytics(p: Provider) {
  provider = p;
}

export function track(name: EventName, props: Props = {}) {
  if (!ENABLED || !provider) return;
  const safe: Props = {};
  for (const [k, v] of Object.entries(props)) if (ALLOWED_KEYS.has(k)) safe[k] = v;
  try {
    provider(name, safe);
  } catch {
    /* analytics must never break the product */
  }
}
