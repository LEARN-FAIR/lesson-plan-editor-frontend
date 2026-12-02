import type {LessonPlan} from '../types/lessonPlan';

const WORKSPACE_KEY = 'lpe.workspace';
const RECENTS_KEY = 'lpe.recentPlans';
const MAX_RECENTS = 12;

export interface Workspace {
    repo?: string; // full_name, e.g. "owner/name"
    branch?: string;
}

export interface RecentPlan {
    repo: string;
    branch: string;
    path: string;
    name: string;
    title: string;
    openedAt: number;
}

// localStorage can be missing or throw (private mode, quota): every helper degrades to "nothing stored".
const read = <T,>(key: string, fallback: T): T => {
    try {
        const raw = window.localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
        return fallback;
    }
};

const write = (key: string, value: unknown) => {
    try {
        window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
        /* ignore */
    }
};

export const loadWorkspace = (): Workspace => read<Workspace>(WORKSPACE_KEY, {});

export const saveWorkspace = (workspace: Workspace) => write(WORKSPACE_KEY, workspace);

export const loadRecents = (repo: string, branch: string): RecentPlan[] =>
    read<RecentPlan[]>(RECENTS_KEY, [])
        .filter((r) => r.repo === repo && r.branch === branch)
        .sort((a, b) => b.openedAt - a.openedAt);

export const rememberRecent = (repo: string, branch: string, plan: Pick<LessonPlan, 'path' | 'name' | 'title'>) => {
    const all = read<RecentPlan[]>(RECENTS_KEY, []).filter(
        (r) => !(r.repo === repo && r.branch === branch && r.path === plan.path),
    );
    all.unshift({
        repo,
        branch,
        path: plan.path,
        name: plan.name,
        title: plan.title?.trim() || plan.name.replace(/\.md$/, '').replace(/-/g, ' '),
        openedAt: Date.now(),
    });
    write(RECENTS_KEY, all.slice(0, MAX_RECENTS));
};

export const formatOpenedAt = (timestamp: number, now: number = Date.now()): string => {
    const date = new Date(timestamp);
    const today = new Date(now);
    const time = date.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
    if (date.toDateString() === today.toDateString()) return `Opened today, ${time}`;
    const yesterday = new Date(now - 24 * 60 * 60 * 1000);
    if (date.toDateString() === yesterday.toDateString()) return 'Opened yesterday';
    return `Opened ${date.toLocaleDateString([], {day: 'numeric', month: 'short'})}`;
};
