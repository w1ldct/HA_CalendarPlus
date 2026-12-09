import { AlertCircle, AlertTriangle, Bell, ShieldAlert } from 'lucide-react';
import { SEVERITY_META } from '../lib/calendarEngine';
import type { SeverityLevel } from '../types/calendar';

interface SeverityTagProps {
  severity: SeverityLevel;
  compact?: boolean;
}

export function SeverityIcon({ severity, className = 'w-3.5 h-3.5' }: { severity: SeverityLevel; className?: string }) {
  switch (severity) {
    case 'critical':
      return <ShieldAlert className={className} aria-hidden="true" />;
    case 'high':
      return <AlertTriangle className={className} aria-hidden="true" />;
    case 'warning':
      return <Bell className={className} aria-hidden="true" />;
    case 'info':
    default:
      return <AlertCircle className={className} aria-hidden="true" />;
  }
}

export function SeverityTag({ severity, compact = false }: SeverityTagProps) {
  const meta = SEVERITY_META[severity];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border font-medium whitespace-nowrap shrink-0 ${meta.badgeClasses} ${
        compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs'
      }`}
    >
      <SeverityIcon severity={severity} className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
      <span>{meta.label}</span>
    </span>
  );
}
