import React, {useEffect, useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {CircleAlert, GitBranch, TriangleAlert} from 'lucide-react';
import type {Repository} from '../../types/github';
import githubService, {isAppAuthorizationError} from '../../services/githubService';
import apiAdapter from '../../services/apiAdapter';
import logger from '../../utils/logger';
import {Button} from '../ui/button';
import {Input} from '../ui/input';
import {Label} from '../ui/label';
import {Alert} from '../ui/alert';
import {Spinner} from '../ui/spinner';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '../ui/select';
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '../ui/dialog';

interface NewBranchDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    repository: Repository;
    /** Names of all existing branches, `main` included. */
    existingBranches: string[];
    onCreated: (branchName: string) => void;
}

const NewBranchDialog: React.FC<NewBranchDialogProps> = ({
    open,
    onOpenChange,
    repository,
    existingBranches,
    onCreated,
}) => {
    const queryClient = useQueryClient();
    const [name, setName] = useState('');
    const [source, setSource] = useState('main');
    const [creating, setCreating] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [installOpen, setInstallOpen] = useState(false);
    const [installUrl, setInstallUrl] = useState('');

    const owner = repository.owner.login;
    const repoName = repository.name;

    useEffect(() => {
        if (open) {
            setName('');
            setSubmitError(null);
            setSource(existingBranches.includes('main') ? 'main' : existingBranches[0] ?? 'main');
        }
    }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

    const trimmed = name.trim();
    const validationError = !trimmed
        ? null
        : !/^[\w.-]+$/.test(trimmed)
            ? 'Use only letters, numbers, hyphens, underscores and periods.'
            : existingBranches.includes(trimmed)
                ? `A branch named ${trimmed} already exists. Choose another name.`
                : null;
    const error = validationError ?? submitError;

    const showInstall = () => {
        setInstallUrl(githubService.getAppInstallationUrl(owner, repoName));
        onOpenChange(false);
        setInstallOpen(true);
    };

    const handleCreate = async () => {
        if (!trimmed || validationError) return;
        setCreating(true);
        setSubmitError(null);
        try {
            const hasAccess = await githubService.checkRepositoryWriteAccess(owner, repoName);
            if (!hasAccess) {
                showInstall();
                return;
            }
            await apiAdapter.createBranch(owner, repoName, trimmed, source);
            await queryClient.invalidateQueries({queryKey: ['branches', owner, repoName]});
            onCreated(trimmed);
            onOpenChange(false);
        } catch (err) {
            logger.error('Error creating branch:', err);
            if (isAppAuthorizationError(err)) {
                showInstall();
                return;
            }
            setSubmitError((err as Error).message);
        } finally {
            setCreating(false);
        }
    };

    return (
        <>
            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent className="max-w-md">
                    <form
                        className="flex flex-col gap-5"
                        onSubmit={(e) => {
                            e.preventDefault();
                            void handleCreate();
                        }}
                    >
                        <DialogHeader>
                            <DialogTitle className="text-lg text-navy">New branch</DialogTitle>
                            <DialogDescription>
                                Your changes are saved to this branch. {source} stays untouched.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="min-w-0">
                            <Label htmlFor="new-branch-name" className="mb-1.5 block">
                                Branch name
                            </Label>
                            <div className="relative">
                                <GitBranch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    id="new-branch-name"
                                    autoFocus
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="my-edits"
                                    aria-invalid={!!error}
                                    className="h-11 pl-9"
                                />
                            </div>
                            {error ? (
                                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-destructive">
                                    <CircleAlert className="h-3.5 w-3.5 shrink-0" />
                                    {error}
                                </p>
                            ) : (
                                <p className="mt-1.5 text-xs text-muted-foreground">
                                    Letters, numbers and hyphens. No spaces.
                                </p>
                            )}
                        </div>

                        <div className="min-w-0">
                            <Label className="mb-1.5 block">Create from</Label>
                            <Select value={source} onValueChange={(v) => v && setSource(v)}>
                                <SelectTrigger className="h-11 w-full min-w-0 rounded-lg border-input bg-background text-sm font-medium hover:bg-accent">
                                    <span className="flex items-center gap-2">
                                        <GitBranch className="h-4 w-4 text-muted-foreground" />
                                        <SelectValue placeholder="Select a source branch" />
                                    </span>
                                </SelectTrigger>
                                <SelectContent>
                                    {existingBranches.map((b) => (
                                        <SelectItem key={b} value={b}>
                                            {b}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <p className="mt-1.5 text-xs text-muted-foreground">
                                Start from main to get the latest published lesson plans.
                            </p>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={creating || !trimmed || !!validationError}>
                                {creating ? <Spinner size={16} className="text-white" /> : null}
                                Create branch
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={installOpen} onOpenChange={setInstallOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <TriangleAlert className="h-5 w-5 text-amber-500" />
                            GitHub App installation required
                        </DialogTitle>
                        <DialogDescription>
                            To create branches or commit changes, install the GitHub App for this repository.
                        </DialogDescription>
                    </DialogHeader>
                    <Alert variant="info">
                        <div className="mb-1 font-semibold">Installation steps:</div>
                        <ol className="ml-5 list-decimal space-y-0.5">
                            <li>Click "Install GitHub App" below</li>
                            <li>On the GitHub page, select your organization or account</li>
                            <li>Choose {repository.full_name}</li>
                            <li>Click "Install", then return here and try again</li>
                        </ol>
                    </Alert>
                    <DialogFooter>
                        <Button variant="secondary" onClick={() => setInstallOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            onClick={() => {
                                window.open(installUrl, '_blank');
                                setInstallOpen(false);
                            }}
                        >
                            Install GitHub App
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
};

export default NewBranchDialog;
