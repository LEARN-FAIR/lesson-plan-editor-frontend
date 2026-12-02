import type {LessonPlan} from '../types/lessonPlan';
import {parseMarkdown} from './markdownUtils';

export type PlanStatus = 'draft' | 'ready_for_review' | 'published';

export interface PlanMeta {
    number?: string;
    status?: PlanStatus;
}

export const STATUS_LABELS: Record<PlanStatus, string> = {
    draft: 'Draft',
    ready_for_review: 'Ready for review',
    published: 'Published',
};

const STATUS_ORDER: PlanStatus[] = ['draft', 'ready_for_review', 'published'];

/** Pulls number and status from the front matter, when the list response carries the file body. */
export const getPlanMeta = (plan: LessonPlan): PlanMeta => {
    if (!plan.decoded_content) return {};
    try {
        const doc = parseMarkdown(plan.decoded_content);
        const status = STATUS_ORDER.includes(doc.status as PlanStatus) ? (doc.status as PlanStatus) : undefined;
        return {number: doc.number ? String(doc.number) : undefined, status};
    } catch {
        return {};
    }
};

export const getPlanTitle = (plan: LessonPlan): string =>
    plan.title?.trim() || plan.name.replace(/\.md$/, '').replace(/-/g, ' ');

export type SortKey = 'number' | 'title' | 'status';

export const sortPlans = (plans: LessonPlan[], key: SortKey): LessonPlan[] => {
    const withMeta = plans.map((plan) => ({plan, meta: getPlanMeta(plan), title: getPlanTitle(plan)}));
    const byTitle = (a: {title: string}, b: {title: string}) => a.title.localeCompare(b.title);
    withMeta.sort((a, b) => {
        if (key === 'number') {
            const an = a.meta.number, bn = b.meta.number;
            if (an && bn) return an.localeCompare(bn, undefined, {numeric: true}) || byTitle(a, b);
            if (an) return -1;
            if (bn) return 1;
            return byTitle(a, b);
        }
        if (key === 'status') {
            const ai = a.meta.status ? STATUS_ORDER.indexOf(a.meta.status) : -1;
            const bi = b.meta.status ? STATUS_ORDER.indexOf(b.meta.status) : -1;
            return ai - bi || byTitle(a, b);
        }
        return byTitle(a, b);
    });
    return withMeta.map((x) => x.plan);
};
