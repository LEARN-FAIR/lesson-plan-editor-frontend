import React from 'react';
import {cn} from '../../lib/utils';
import {STATUS_LABELS, type PlanStatus} from '../../utils/lessonPlanMeta';

const STYLES: Record<PlanStatus, string> = {
    draft: 'bg-zinc-100 text-zinc-600',
    ready_for_review: 'bg-amber-100 text-amber-900',
    published: 'bg-teal-surface text-teal-ink',
};

const StatusPill: React.FC<{status: PlanStatus; className?: string}> = ({status, className}) => (
    <span
        className={cn(
            'inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium',
            STYLES[status],
            className,
        )}
    >
        {STATUS_LABELS[status]}
    </span>
);

export default StatusPill;
