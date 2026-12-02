import React from 'react';
import {ChevronRight, Clock} from 'lucide-react';
import type {LessonPlan} from '../../types/lessonPlan';
import {getPlanMeta, getPlanTitle} from '../../utils/lessonPlanMeta';
import {formatOpenedAt, type RecentPlan} from '../../utils/workspaceStorage';
import StatusPill from './StatusPill';

export interface RecentEntry {
    plan: LessonPlan;
    recent: RecentPlan;
}

const RecentPlans: React.FC<{entries: RecentEntry[]; onOpen: (plan: LessonPlan) => void}> = ({entries, onOpen}) => {
    if (entries.length === 0) return null;
    return (
        <div className="flex flex-col gap-3">
            <h2 className="text-[15px] font-semibold text-navy">Continue editing</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {entries.map(({plan, recent}) => {
                    const meta = getPlanMeta(plan);
                    return (
                        <button
                            key={plan.path}
                            type="button"
                            onClick={() => onOpen(plan)}
                            className="flex cursor-pointer appearance-none flex-col gap-2.5 rounded-xl border border-border bg-white p-4 text-left transition-colors hover:border-navy/40 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50"
                        >
                            <span className="flex items-center gap-2">
                                {meta.number && (
                                    <span className="font-mono text-xs font-medium text-muted-foreground">
                                        {meta.number}
                                    </span>
                                )}
                                {meta.status && <StatusPill status={meta.status} />}
                                <ChevronRight className="ml-auto h-4 w-4 text-teal" />
                            </span>
                            <span className="text-[15px] font-semibold text-zinc-900">{getPlanTitle(plan)}</span>
                            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Clock className="h-3.5 w-3.5" />
                                {formatOpenedAt(recent.openedAt)}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default RecentPlans;
