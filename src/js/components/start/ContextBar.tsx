import React from 'react';
import {Check, ChevronDown, GitBranch, Lock, Plus} from 'lucide-react';
import type {Repository} from '../../types/github';
import {Avatar, AvatarFallback, AvatarImage} from '../ui/avatar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import {Card} from '../ui/card';
import {cn} from '../../lib/utils';
import {initialsOf} from '../editor/editorTypes';

const FieldLabel: React.FC<React.PropsWithChildren<{htmlFor?: string}>> = ({htmlFor, children}) => (
    <label htmlFor={htmlFor} className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {children}
    </label>
);

const TRIGGER_CLASS =
    'flex h-11 w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-input bg-background px-3 text-left text-sm font-medium outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60';

const RepoLabel: React.FC<{repo: Repository}> = ({repo}) => (
    <span className="flex min-w-0 items-center gap-2">
        <Avatar className="h-[22px] w-[22px] shrink-0">
            <AvatarImage src={repo.owner.avatar_url} alt={repo.owner.login} />
            <AvatarFallback className="bg-zinc-200 text-[10px]">{initialsOf(repo.owner.login)}</AvatarFallback>
        </Avatar>
        <span className="truncate text-sm font-medium text-zinc-900">{repo.full_name}</span>
    </span>
);

interface ContextBarProps {
    repositories: Repository[];
    repository: Repository | null;
    onRepositoryChange: (repo: Repository) => void;
    /** All branches of the repository, `main` included. */
    branchNames: string[];
    branch: string | null;
    onBranchChange: (branch: string) => void;
    onNewBranch: () => void;
    /** Highlight the field the user should fill in next. */
    focusField?: 'repository' | 'branch';
}

const ContextBar: React.FC<ContextBarProps> = ({
    repositories,
    repository,
    onRepositoryChange,
    branchNames,
    branch,
    onBranchChange,
    onNewBranch,
    focusField,
}) => {
    const editable = branchNames.filter((b) => b !== 'main');
    const hasMain = branchNames.includes('main');
    const ring = (field: 'repository' | 'branch') => (focusField === field ? 'border-navy ring-2 ring-navy/30' : '');

    return (
        <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-end">
            <div className="flex w-full min-w-0 flex-col gap-1.5 sm:flex-1">
                <FieldLabel htmlFor="start-repo">Repository</FieldLabel>
                <DropdownMenu>
                    <DropdownMenuTrigger id="start-repo" className={cn(TRIGGER_CLASS, ring('repository'))}>
                        {repository ? (
                            <RepoLabel repo={repository} />
                        ) : (
                            <span className="flex-1 font-normal text-muted-foreground">Select a repository</span>
                        )}
                        <ChevronDown className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="w-auto min-w-(--anchor-width) max-w-[min(36rem,calc(100vw-2rem))] p-1.5">
                        {repositories.map((repo) => (
                            <DropdownMenuItem
                                key={repo.id}
                                onClick={() => onRepositoryChange(repo)}
                                className={cn('gap-2.5 px-3 py-2.5', repo.id === repository?.id && 'bg-teal-surface')}
                            >
                                <RepoLabel repo={repo} />
                                {repo.id === repository?.id && <Check className="ml-auto h-4 w-4 shrink-0 text-teal" />}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            <div className="flex w-full min-w-0 flex-col gap-1.5 sm:flex-1">
                <FieldLabel htmlFor="start-branch">Branch</FieldLabel>
                <DropdownMenu>
                    <DropdownMenuTrigger
                        id="start-branch"
                        disabled={!repository}
                        className={cn(
                            TRIGGER_CLASS,
                            ring('branch'),
                        )}
                    >
                        <GitBranch className="h-4 w-4 shrink-0 text-muted-foreground" />
                        {branch ? (
                            <span className="flex-1 truncate">{branch}</span>
                        ) : (
                            <span className="flex-1 font-normal text-muted-foreground">Select a branch</span>
                        )}
                        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="min-w-[300px] p-1.5">
                        {editable.length > 0 && (
                            <DropdownMenuGroup>
                                <DropdownMenuLabel className="text-[11px] font-semibold uppercase tracking-wider">
                                    Your branches
                                </DropdownMenuLabel>
                            {editable.map((b) => (
                                <DropdownMenuItem
                                    key={b}
                                    onClick={() => onBranchChange(b)}
                                    className={cn('gap-2.5 px-3 py-2.5', b === branch && 'bg-teal-surface')}
                                >
                                    <GitBranch className="h-4 w-4 text-muted-foreground" />
                                    <span className={cn('flex-1 truncate', b === branch && 'font-semibold')}>{b}</span>
                                    {b === branch && <Check className="h-4 w-4 text-teal" />}
                                </DropdownMenuItem>
                            ))}
                            </DropdownMenuGroup>
                        )}
                        {hasMain && (
                            <>
                                {editable.length > 0 && <DropdownMenuSeparator />}
                                <DropdownMenuItem disabled className="gap-2.5 px-3 py-2.5">
                                    <Lock className="h-4 w-4" />
                                    <span className="flex-1">main</span>
                                    <span className="text-xs">Read-only</span>
                                </DropdownMenuItem>
                            </>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={onNewBranch} className="gap-2.5 px-3 py-2.5 font-semibold text-teal-ink">
                            <Plus className="h-4 w-4 text-teal" />
                            New branch from main
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </Card>
    );
};

export default ContextBar;
