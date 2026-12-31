import { CheckCircle2, ClipboardList, Clock, Search, Wrench } from 'lucide-react';
import type { ComplaintStatus } from '../shared/types.ts';

interface StatusIndicatorProps {
  status: ComplaintStatus;
  className?: string;
}

const STATUS_STYLE: Record<
  ComplaintStatus,
  { text: string; icon: typeof ClipboardList }
> = {
  Submitted: { text: 'text-slate-700', icon: ClipboardList },
  'Under Review': { text: 'text-amber-800', icon: Search },
  Assigned: { text: 'text-blue-800', icon: Clock },
  'In Progress': { text: 'text-teal-700', icon: Wrench },
  Resolved: { text: 'text-emerald-800', icon: CheckCircle2 },
};

// Unboxed accessible status text paired with an explicit icon (never color alone or pill capsules)
export function StatusIndicator({ status, className = '' }: StatusIndicatorProps) {
  const cfg = STATUS_STYLE[status] ?? STATUS_STYLE.Submitted;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium ${cfg.text} ${className}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="whitespace-nowrap">{status}</span>
    </span>
  );
}
