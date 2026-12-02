import React, {useEffect, useMemo, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {useQueryClient} from '@tanstack/react-query';
import {FileText, GitBranch, GitFork, Lock, Plus} from 'lucide-react';
import type {Branch, Repository} from '../../types/github';
import type {LessonPlan} from '../../types/lessonPlan';
import {useBranches, useRepositories} from '../../services/githubRepoQueryHooks';
import {useLessonPlans} from '../../services/lessonPlanQueryHooks';
import {slugifyTitle} from '../../utils/urlUtils';
import {loadRecents, loadWorkspace, rememberRecent, saveWorkspace} from '../../utils/workspaceStorage';
import {Alert} from '../ui/alert';
import {Button} from '../ui/button';
import {Spinner} from '../ui/spinner';
import ContextBar from './ContextBar';
import LessonPlanList from './LessonPlanList';
import NewBranchDialog from './NewBranchDialog';
import RecentPlans, {type RecentEntry} from './RecentPlans';

interface StartScreenProps {
    onOpen: (repo: Repository, lessonPlan: LessonPlan, branch: string, newLessonTitle?: string) => void;
}

const EmptyCard: React.FC<{
    icon: React.ReactNode;
    title: string;
    text: string;
    children?: React.ReactNode;
}> = ({icon, title, text, children}) => (
    <div className="flex flex-col items-center gap-3 rounded-xl border-[1.5px] border-dashed border-zinc-300 px-6 py-14 text-center">
        {icon}
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{text}</p>
        <div className="mt-1.5 flex flex-col items-center gap-2.5">{children}</div>
    </div>
);

const StartScreen: React.FC<StartScreenProps> = ({onOpen}) => {
    const queryClient = useQueryClient();
    const {repositories} = useRepositories();

    // The URL is the source of truth (`/?repo=owner/name&branch=x&q=text`), so the browser's
    // Back and Forward buttons step through repository and branch choices.
    const [searchParams, setSearchParams] = useSearchParams();
    const repoParam = searchParams.get('repo');
    const branchParam = searchParams.get('branch');
    const query = searchParams.get('q') ?? '';
    const workspace = {repo: repoParam ?? undefined, branch: branchParam ?? undefined};
    const [branchDialogOpen, setBranchDialogOpen] = useState(false);

    const repository = useMemo(
        () => repositories.find((r) => r.full_name === workspace.repo) ?? null,
        [repositories, workspace.repo],
    );

    const {data: branchData = [], isLoading: loadingBranches, error: branchError} = useBranches(
        repository?.owner.login,
        repository?.name,
    );
    const branchNames = useMemo(() => branchData.map((b: Branch) => b.name), [branchData]);
    const editableBranches = useMemo(() => branchNames.filter((b) => b !== 'main'), [branchNames]);

    const go = (next: {repo?: string; branch?: string}, replace = false) => {
        const params = new URLSearchParams();
        if (next.repo) params.set('repo', next.repo);
        if (next.branch) params.set('branch', next.branch);
        setSearchParams(params, {replace});
    };

    // A bare `/` restores the last repository and branch. Replace the entry so Back does not bounce.
    useEffect(() => {
        if (repoParam) return;
        const remembered = loadWorkspace();
        if (remembered.repo) go(remembered, true);
    }, [repoParam]); // eslint-disable-line react-hooks/exhaustive-deps

    // Remember whatever the URL says, including links opened from someone else.
    useEffect(() => {
        if (repoParam) saveWorkspace({repo: repoParam, branch: branchParam ?? undefined});
    }, [repoParam, branchParam]);

    // Drop a branch that no longer exists. Never pick one for the user.
    useEffect(() => {
        if (!repository || loadingBranches || branchError) return;
        if (branchParam && !editableBranches.includes(branchParam)) {
            go({repo: repository.full_name}, true);
        }
    }, [repository, loadingBranches, branchError, editableBranches, branchParam]); // eslint-disable-line react-hooks/exhaustive-deps

    const branch = workspace.branch && editableBranches.includes(workspace.branch) ? workspace.branch : null;

    const {
        data: lessonPlans = [],
        isLoading: loadingPlans,
        error: plansError,
    } = useLessonPlans(repository?.owner.login, repository?.name, branch ?? undefined);

    const recents: RecentEntry[] = useMemo(() => {
        if (!repository || !branch) return [];
        return loadRecents(repository.full_name, branch)
            .map((recent) => ({recent, plan: lessonPlans.find((p) => p.path === recent.path)}))
            .filter((e): e is RecentEntry => !!e.plan)
            .slice(0, 2);
    }, [repository, branch, lessonPlans]);

    const handleRepositoryChange = (repo: Repository) => go({repo: repo.full_name});
    const handleBranchChange = (name: string) => go({repo: repoParam ?? undefined, branch: name});
    const handleQueryChange = (value: string) => {
        const params = new URLSearchParams(searchParams);
        if (value) params.set('q', value);
        else params.delete('q');
        setSearchParams(params, {replace: true});
    };

    const handleFork = () => {
        window.open('https://github.com/elixir-europe-training/ELIXIR-TrP-FAIR-Converge/fork', '_blank');
        queryClient.invalidateQueries({queryKey: ['repositories']});
    };

    const handleOpen = (plan: LessonPlan) => {
        if (!repository || !branch) return;
        rememberRecent(repository.full_name, branch, plan);
        onOpen(repository, plan, branch);
    };

    const handleCreate = (title: string) => {
        if (!repository || !branch) return;
        const slug = slugifyTitle(title);
        const plan: LessonPlan = {
            name: `${slug}.md`,
            title,
            path: `_lesson-plans/${slug}.md`,
            sha: '',
            content: null,
            decoded_content: null,
            html_url: '',
        };
        onOpen(repository, plan, branch, title);
    };

    const focusField = !repository ? 'repository' : !branch ? 'branch' : undefined;

    let body: React.ReactNode;
    if (!repository) {
        body = (
            <EmptyCard
                icon={<FileText className="h-7 w-7 text-zinc-400" strokeWidth={1.5} />}
                title="Choose a repository to get started"
                text="Your lesson plans are read from a branch of a GitHub repository. Pick the repository that holds them, then the branch you want to work on. We remember both for next time."
            >
                <Button variant="outline" onClick={handleFork}>
                    <GitFork className="h-4 w-4" />
                    Fork on GitHub
                </Button>
                <span className="text-xs text-muted-foreground">No fork yet? Fork the repository, then reload this page.</span>
            </EmptyCard>
        );
    } else if (loadingBranches) {
        body = (
            <div className="flex justify-center py-12">
                <Spinner />
            </div>
        );
    } else if (branchError) {
        body = <Alert variant="error">Error loading branches: {(branchError as Error).message}</Alert>;
    } else if (!branch && editableBranches.length > 0) {
        body = (
            <EmptyCard
                icon={<GitBranch className="h-7 w-7 text-zinc-400" strokeWidth={1.5} />}
                title="Choose a branch"
                text="Pick the branch you want to work on from the Branch menu. Your lesson plans load from it, and your commits go to it."
            />
        );
    } else if (!branch) {
        body = (
            <EmptyCard
                icon={<Lock className="h-7 w-7 text-zinc-400" strokeWidth={1.5} />}
                title="main is read-only"
                text="Your changes need their own branch. We create it from main, and your lesson plans show up here once it exists."
            >
                <Button onClick={() => setBranchDialogOpen(true)}>
                    <Plus className="h-4 w-4" />
                    New branch from main
                </Button>
            </EmptyCard>
        );
    } else if (loadingPlans) {
        body = (
            <div className="flex justify-center py-12">
                <Spinner />
            </div>
        );
    } else if (plansError) {
        body = <Alert variant="error">{(plansError as Error).message}</Alert>;
    } else {
        body = (
            <>
                <RecentPlans entries={recents} onOpen={handleOpen} />
                <LessonPlanList
                    plans={lessonPlans}
                    branch={branch}
                    query={query}
                    onQueryChange={handleQueryChange}
                    onOpen={handleOpen}
                    onCreate={handleCreate}
                />
            </>
        );
    }

    return (
        <div className="mx-auto flex w-full max-w-[880px] flex-col gap-7">
            <ContextBar
                repositories={repositories}
                repository={repository}
                onRepositoryChange={handleRepositoryChange}
                branchNames={branchNames}
                branch={branch}
                onBranchChange={handleBranchChange}
                onNewBranch={() => setBranchDialogOpen(true)}
                focusField={focusField}
            />
            {body}
            {repository && (
                <NewBranchDialog
                    open={branchDialogOpen}
                    onOpenChange={setBranchDialogOpen}
                    repository={repository}
                    existingBranches={branchNames}
                    onCreated={handleBranchChange}
                />
            )}
        </div>
    );
};

export default StartScreen;
