import React, {useEffect, useState} from 'react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import {Download, GitBranch, GitCommitHorizontal, RefreshCw, TriangleAlert, X} from 'lucide-react';
import {useRepositories} from '../services/githubRepoQueryHooks';
import {useFileContent} from '../services/githubQueryHooks';
import {exportMarkdownFile, getCurrentFilename} from '../services/markdownService';
import {MarkdownParseError, parseMarkdown, serializeMarkdown} from '../utils/markdownUtils';
import {constructLessonPath} from '../utils/urlUtils';
import {createBlankDocument, type NewLessonState} from '../utils/newLessonPlan';
import logger from '../utils/logger';
import type {FairMarkdownDocument} from '../types';
import UserMenu from '../components/navigation/UserMenu';
import CommitReviewView from '../components/CommitReviewView';
import SinglePageEditor from '../components/editor/SinglePageEditor';
import {Button} from '../components/ui/button';
import {PageSpinner} from '../components/ui/spinner';
import {Alert, AlertDescription, AlertTitle} from '../components/ui/alert';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '../components/ui/dialog';

const EditorPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    // Set when arriving from "Create new lesson plan": the file does not exist on GitHub yet.
    const newLessonTitle = (location.state as NewLessonState | null)?.newLesson?.title;
    const isNewLesson = newLessonTitle !== undefined;
    const [document, setDocument] = useState<FairMarkdownDocument>();
    const [markdownContent, setMarkdownContent] = useState<string>('');
    const [commitOpen, setCommitOpen] = useState<boolean>(false);
    // The serialized content as first loaded / last committed — used to detect edits.
    const [baselineContent, setBaselineContent] = useState<string | null>(null);
    const [leaveOpen, setLeaveOpen] = useState<boolean>(false);
    const [parseError, setParseError] = useState<MarkdownParseError>();

    const params = useParams<{owner: string; repo: string; branch: string; category?: string; lesson: string}>();
    const {owner, repo, branch, category, lesson} = params;
    // Back to the lesson list of this repository and branch, independent of local storage.
    const startUrl = `/?${new URLSearchParams({repo: `${owner}/${repo}`, branch: branch ?? ''}).toString()}`;
    const fullLessonPath = lesson ? constructLessonPath(category, lesson) : '';

    const {repositories = []} = useRepositories();
    const repository = repositories.find((r) => r.owner.login === owner && r.name === repo);

    const {
        data: fileContent,
        error: fileContentError,
        isError: isFileContentError,
        isLoading: isLoadingFileContent,
        refetch: refetchFileContent,
    } = useFileContent(
        owner || '',
        repo || '',
        fullLessonPath,
        branch || '',
        {enabled: !!owner && !!repo && !!branch && !!fullLessonPath && !isNewLesson},
    );

    // Seed a blank document for a new lesson plan. The baseline is empty so the
    // whole file counts as an uncommitted change and shows up in the commit diff.
    useEffect(() => {
        if (!isNewLesson || newLessonTitle === undefined) return;
        const blank = createBlankDocument(newLessonTitle);
        setDocument((prev) => prev ?? blank);
        setMarkdownContent((prev) => prev || serializeMarkdown(blank));
        setBaselineContent((prev) => prev ?? '');
    }, [isNewLesson, newLessonTitle]);

    useEffect(() => {
        if (fileContent !== undefined) {
            try {
                const parsed = parseMarkdown(fileContent);
                setDocument(parsed);
                setParseError(undefined);
                // Seed the serialized content so the Commit button + diff are available
                // immediately (not only after the first edit).
                const serialized = serializeMarkdown(parsed);
                setMarkdownContent(serialized);
                setBaselineContent((prev) => prev ?? serialized);
            } catch (error) {
                logger.error('Error loading markdown:', error);
                setDocument(undefined);
                setParseError(error instanceof MarkdownParseError
                    ? error
                    : new MarkdownParseError('The lesson file could not be read.'));
            }
        }
    }, [fileContent]);

    const loadError = parseError || (isFileContentError
        ? new MarkdownParseError(fileContentError instanceof Error
            ? fileContentError.message
            : 'The lesson file could not be loaded.')
        : undefined);

    const normalize = (s: string) => s.replace(/\r\n/g, '\n').trim();
    const hasUnsavedChanges =
        baselineContent !== null && normalize(markdownContent) !== normalize(baselineContent);

    // Warn on browser-level navigation (refresh, tab close, external link).
    useEffect(() => {
        if (!hasUnsavedChanges) return;
        const handler = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', handler);
        return () => window.removeEventListener('beforeunload', handler);
    }, [hasUnsavedChanges]);

    // Guard the browser Back button. BrowserRouter has no useBlocker, so we push
    // a sentinel history entry and intercept the resulting popstate: re-arm the
    // sentinel to stay put and prompt. Confirming "Leave" navigates to the list.
    useEffect(() => {
        if (!hasUnsavedChanges) return;
        window.history.pushState(null, '', window.location.href);
        const onPopState = () => {
            window.history.pushState(null, '', window.location.href);
            setLeaveOpen(true);
        };
        window.addEventListener('popstate', onPopState);
        return () => window.removeEventListener('popstate', onPopState);
    }, [hasUnsavedChanges]);

    if (loadError) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-6 font-sans">
                <main className="w-full max-w-2xl rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
                    <Alert variant="error" className="items-start gap-3 p-4 text-sm">
                        <TriangleAlert className="mt-0.5 h-5 w-5" />
                        <div>
                            <AlertTitle className="text-base">Unable to open this lesson plan</AlertTitle>
                            <AlertDescription className="mt-2 text-sm">
                                {parseError
                                    ? 'Fix the YAML front matter in the source file, then reload the editor.'
                                    : 'The lesson file could not be retrieved. Check your access and try again.'}
                            </AlertDescription>
                            {loadError.reason && (
                                <p className="mt-3 font-mono text-xs">YAML error: {loadError.reason}</p>
                            )}
                            {loadError.line && (
                                <p className="mt-1 font-mono text-xs">
                                    Location: line {loadError.line}{loadError.column ? `, column ${loadError.column}` : ''}
                                </p>
                            )}
                        </div>
                    </Alert>
                    <div className="mt-6 flex gap-3">
                        <Button variant="secondary" onClick={() => navigate(startUrl)}>Back to lesson selection</Button>
                        <Button variant="outline" onClick={() => refetchFileContent()}>
                            <RefreshCw className="h-4 w-4" />
                            Try again
                        </Button>
                    </div>
                </main>
            </div>
        );
    }

    if (document === undefined || (!isNewLesson && (isLoadingFileContent || fileContent === undefined))) {
        return <PageSpinner />;
    }

    const originalGithubContent = isNewLesson ? '' : fileContent || '';

    const handleDocumentChange = (updatedDocument: Partial<FairMarkdownDocument>) => {
        const newDocument = {...document, ...updatedDocument};
        setDocument(newDocument);
        try {
            setMarkdownContent(serializeMarkdown(newDocument));
        } catch (error) {
            logger.error('Error serializing markdown:', error);
        }
    };

    const handleExportMarkdown = () => {
        if (markdownContent) {
            exportMarkdownFile(markdownContent, getCurrentFilename(fullLessonPath) || lesson);
        }
    };

    // In-app navigation back to the lesson list — guard when there are edits.
    const requestLeave = () => {
        if (hasUnsavedChanges) {
            setLeaveOpen(true);
        } else {
            navigate(startUrl);
        }
    };

    return (
        <div className="flex h-screen flex-col font-sans">
            {/* Header bar */}
            <header
                className="flex flex-shrink-0 items-center justify-between px-8 py-[18px]"
                style={{background: 'linear-gradient(180deg, rgb(12,52,80), rgb(10,44,68))'}}
            >
                <div className="min-w-0">
                    <div className="text-lg font-semibold text-white">Lesson Plan Editor</div>
                    <div className="mt-1 flex items-center gap-2.5 text-xs text-white/65">
                        <GitBranch className="h-3.5 w-3.5 shrink-0" />
                        <button
                            type="button"
                            onClick={requestLeave}
                            className="max-w-full cursor-pointer appearance-none truncate border-0 bg-transparent p-0 text-white/65 transition-colors hover:text-white"
                            title="Back to lesson selection"
                        >
                            {owner}/{repo}
                        </button>
                        <span className="opacity-50">•</span>
                        <span>{branch}</span>
                        {lesson && (
                            <>
                                <span className="opacity-50">•</span>
                                <span className="truncate">{lesson}</span>
                            </>
                        )}
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <Button
                        variant="ghost"
                        onClick={handleExportMarkdown}
                        className="h-9 border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                    >
                        <Download className="h-4 w-4" />
                        Export
                    </Button>
                    {markdownContent &&
                        (commitOpen ? (
                            <Button
                                variant="ghost"
                                onClick={() => setCommitOpen(false)}
                                className="h-9 border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                            >
                                <X className="h-4 w-4" />
                                Hide changes
                            </Button>
                        ) : (
                            <Button variant="teal" className="h-9" onClick={() => setCommitOpen(true)}>
                                <GitCommitHorizontal className="h-4 w-4" />
                                Commit
                            </Button>
                        ))}
                    <UserMenu />
                </div>
            </header>

            {commitOpen ? (
                <CommitReviewView
                    content={markdownContent}
                    originalGithubContent={originalGithubContent}
                    filePath={getCurrentFilename(fullLessonPath)}
                    repository={repository}
                    branch={branch}
                    document={document}
                    onCommitted={() => setBaselineContent(markdownContent)}
                    onClose={() => setCommitOpen(false)}
                />
            ) : (
                <SinglePageEditor
                    document={document}
                    onDocumentChange={handleDocumentChange}
                    owner={owner}
                    repo={repo}
                    branch={branch}
                />
            )}

            {/* Unsaved-changes guard for in-app navigation */}
            <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Leave without committing?</DialogTitle>
                        <DialogDescription>
                            You have uncommitted changes that will be lost if you leave this lesson plan. Commit them
                            first to keep your work.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="secondary" onClick={() => setLeaveOpen(false)}>
                            Stay
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={() => {
                                setLeaveOpen(false);
                                navigate(startUrl);
                            }}
                        >
                            Leave without committing
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default EditorPage;
