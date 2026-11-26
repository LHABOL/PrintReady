import Link from 'next/link';
import { ArrowRight, type LucideIcon } from 'lucide-react';
import { Badge } from '../ui/primitives';

export function ToolCard({ href, icon: Icon, name, description, badge }: { href: string; icon: LucideIcon; name: string; description: string; badge?: string }) {
  return (
    <Link
      href={href}
      className="group relative flex h-full flex-col rounded-lg border border-line bg-white p-5 transition-[border-color,box-shadow] hover:border-brand/60 hover:shadow-card focus-visible:border-brand"
    >
      <div className="flex items-start justify-between">
        <span className="flex size-10 items-center justify-center rounded-md bg-brand-light text-brand">
          <Icon aria-hidden className="size-5" strokeWidth={1.75} />
        </span>
        {badge && <Badge>{badge}</Badge>}
      </div>
      <h3 className="mt-4 text-base font-semibold text-ink">{name}</h3>
      <p className="mt-1 flex-1 text-sm leading-relaxed text-muted">{description}</p>
      <span aria-hidden className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand">
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
