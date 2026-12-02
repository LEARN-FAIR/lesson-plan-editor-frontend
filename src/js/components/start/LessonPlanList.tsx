import React, {useMemo, useState} from 'react';
import {ChevronRight, FileText, Plus, Search, X} from 'lucide-react';
import type {LessonPlan} from '../../types/lessonPlan';
import {getPlanMeta, getPlanTitle, sortPlans, type SortKey} from '../../utils/lessonPlanMeta';
import {slugifyTitle} from '../../utils/urlUtils';
import {Button} from '../ui/button';
import {Input} from '../ui/input';
import {Label} from '../ui/label';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '../ui/select';
import StatusPill from './StatusPill';

const SORT_LABELS: Record<SortKey, string> = {number: 'Number', title: 'Title', status: 'Status'};

interface LessonPlanListProps {
    plans: LessonPlan[];
    branch: string;
    query: string;
    onQueryChange: (query: string) => void;
    onOpen: (plan: LessonPlan) => void;
    onCreate: (title: string) => void;
}

const LessonPlanList: React.FC<LessonPlanListProps> = ({plans, branch, query, onQueryChange, onOpen, onCreate}) => {
    const [sort, setSort] = useState<SortKey>('number');
    const [creating, setCreating] = useState(false);
    const [newTitle, setNewTitle] = useState('');

    const sorted = useMemo(() => sortPlans(plans, sort), [plans, sort]);
    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return sorted;
        return sorted.filter((plan) => {
            const meta = getPlanMeta(plan);
            return [getPlanTitle(plan), plan.name, meta.number ?? ''].some((s) => s.toLowerCase().includes(q));
        });
    }, [sorted, query]);

    const showNumbers = useMemo(() => plans.some((p) => getPlanMeta(p).number), [plans]);
    const showStatus = useMemo(() => plans.some((p) => getPlanMeta(p).status), [plans]);

    const slug = slugifyTitle(newTitle);
    const filename = slug ? `${slug}.md` : '';
    const path = filename ? `_lesson-plans/${filename}` : '';
    const taken = !!filename && plans.some((p) => p.path === path);

    const openCreate = (title = '') => {
        setNewTitle(title);
        setCreating(true);
    };
    const closeCreate = () => {
        setCreating(false);
        setNewTitle('');
    };
    const submitCreate = () => {
        if (!filename || taken) return;
        onCreate(newTitle.trim());
    };

    const gridCols = cn_grid(showNumbers, showStatus);

    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-baseline gap-2.5">
                <h2 className="text-[15px] font-semibold text-navy">All lesson plans</h2>
                <span className="text-[13px] text-muted-foreground">
                    {plans.length} on {branch}
                </span>
            </div>

            {creating && (
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        submitCreate();
                    }}
                    className="flex flex-col gap-3.5 rounded-xl border-[1.5px] border-teal bg-white p-5"
                >
                    <div className="flex items-center gap-2">
                        <Plus className="h-4 w-4 text-teal" />
                        <h3 className="text-[15px] font-semibold">New lesson plan</h3>
                        <span className="ml-auto text-xs text-muted-foreground">Starts as a draft on {branch}</span>
                    </div>
                    <div>
                        <Label htmlFor="new-lesson-title" className="mb-1.5 block">
                            Title
                        </Label>
                        <Input
                            id="new-lesson-title"
                            autoFocus
                            value={newTitle}
                            onChange={(e) => setNewTitle(e.target.value)}
                            placeholder="e.g. Introduction to FAIR data"
                            aria-invalid={taken}
                            className="h-11"
                        />
                        {filename && (
                            <p className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                                <FileText className="h-4 w-4" />
                                Saved as <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-zinc-900">{path}</code>
                            </p>
                        )}
                        {taken && (
                            <p className="mt-1.5 text-xs text-destructive">
                                A lesson plan with this filename already exists on this branch. Choose another title.
                            </p>
                        )}
                    </div>
                    <div className="flex gap-3">
                        <Button type="submit" disabled={!filename || taken}>
                            Create and open editor
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                        <Button type="button" variant="ghost" onClick={closeCreate}>
                            Cancel
                        </Button>
                    </div>
                </form>
            )}

            {plans.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-xl border-[1.5px] border-dashed border-zinc-300 px-6 py-10 text-center">
                    <FileText className="h-7 w-7 text-zinc-400" strokeWidth={1.5} />
                    <h3 className="text-base font-semibold">No lesson plans on {branch} yet</h3>
                    <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                        This branch has no <code>_lesson-plans</code> folder with lesson plans. Create the first one, or
                        pick a branch that already has some.
                    </p>
                    {!creating && (
                        <Button onClick={() => openCreate()}>
                            <Plus className="h-4 w-4" />
                            New lesson plan
                        </Button>
                    )}
                </div>
            ) : (
                <>
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="relative min-w-[220px] flex-1">
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={query}
                                onChange={(e) => onQueryChange(e.target.value)}
                                placeholder="Search by title, number or filename"
                                aria-label="Search lesson plans"
                                className="h-10 pl-9 pr-9"
                            />
                            {query && (
                                <button
                                    type="button"
                                    onClick={() => onQueryChange('')}
                                    aria-label="Clear search"
                                    className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer appearance-none items-center justify-center rounded-md border-0 bg-transparent text-muted-foreground hover:bg-accent"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                        <Select value={sort} onValueChange={(v) => v && setSort(v as SortKey)}>
                            <SelectTrigger className="h-10 w-[170px] rounded-lg border-input bg-background text-sm font-medium hover:bg-accent" aria-label="Sort lesson plans">
                                <span className="text-muted-foreground">Sort</span>
                                <SelectValue>{(v: string) => SORT_LABELS[v as SortKey] ?? v}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
                                    <SelectItem key={k} value={k}>
                                        {SORT_LABELS[k]}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {!creating && (
                            <Button className="h-10" onClick={() => openCreate()}>
                                <Plus className="h-4 w-4" />
                                New lesson plan
                            </Button>
                        )}
                    </div>

                    {query && (
                        <p className="text-[13px] text-muted-foreground">
                            {filtered.length} of {plans.length} lesson plans match “{query}”.
                        </p>
                    )}

                    {filtered.length > 0 && (
                        <div className="flex flex-col gap-1.5">
                            <div
                                className={`hidden gap-4 px-[17px] text-[11px] font-semibold uppercase tracking-wider text-muted-foreground sm:grid ${gridCols}`}
                            >
                                {showNumbers && <span>Number</span>}
                                <span>Title</span>
                                {showStatus && <span>Status</span>}
                                <span />
                            </div>
                            {filtered.map((plan) => {
                                const meta = getPlanMeta(plan);
                                return (
                                    <button
                                        key={plan.path}
                                        type="button"
                                        onClick={() => onOpen(plan)}
                                        className={`grid cursor-pointer appearance-none items-center gap-4 rounded-[10px] border border-border bg-white px-4 py-3 text-left transition-colors hover:border-navy/40 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50 ${gridCols}`}
                                    >
                                        {showNumbers && (
                                            <span className="font-mono text-xs font-medium text-muted-foreground">
                                                {meta.number ?? ''}
                                            </span>
                                        )}
                                        <span className="flex min-w-0 flex-col gap-0.5">
                                            <span className="truncate text-sm font-semibold text-zinc-900">
                                                {getPlanTitle(plan)}
                                            </span>
                                            <span className="truncate font-mono text-xs text-muted-foreground">
                                                {plan.name}
                                            </span>
                                        </span>
                                        {showStatus && (
                                            <span>{meta.status && <StatusPill status={meta.status} />}</span>
                                        )}
                                        <ChevronRight className="h-4 w-4 text-zinc-400" />
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {query && !creating && (
                        <button
                            type="button"
                            onClick={() => openCreate(query.trim())}
                            className="flex w-full cursor-pointer appearance-none items-center gap-3.5 rounded-[10px] border-[1.5px] border-dashed border-teal bg-white px-4 py-3.5 text-left hover:bg-teal-surface"
                        >
                            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-teal-surface text-teal">
                                <Plus className="h-4 w-4" />
                            </span>
                            <span className="flex flex-col gap-0.5">
                                <span className="text-sm font-semibold text-zinc-900">Not here? Create “{query.trim()}”</span>
                                <span className="text-xs text-muted-foreground">Start a new lesson plan with this title</span>
                            </span>
                            <ChevronRight className="ml-auto h-4 w-4 text-teal" />
                        </button>
                    )}
                </>
            )}
        </div>
    );
};

// Grid columns follow which optional columns exist, so rows stay aligned with the header.
// Full class names are spelled out so Tailwind can see them.
function cn_grid(numbers: boolean, status: boolean): string {
    const base = 'grid-cols-[minmax(0,1fr)_20px]';
    if (numbers && status) return `${base} sm:grid-cols-[64px_minmax(0,1fr)_140px_20px]`;
    if (numbers) return `${base} sm:grid-cols-[64px_minmax(0,1fr)_20px]`;
    if (status) return `${base} sm:grid-cols-[minmax(0,1fr)_140px_20px]`;
    return base;
}

export default LessonPlanList;
