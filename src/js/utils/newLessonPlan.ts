import type {FairMarkdownDocument} from '../types';

/** Router state passed to the editor when creating a lesson plan that is not on GitHub yet. */
export interface NewLessonState {
    newLesson?: {title: string};
}

export const createBlankDocument = (title: string): FairMarkdownDocument => ({
    number: '',
    title,
    status: 'draft',
    layout: 'lesson-plan',
    authors: [],
    reviewers: [],
    summary: '',
    fair_elements: [],
    learning_outcomes: [],
    activities: {before: [], during: [], after: []},
    prerequisites: [],
    terms4FAIRskills: [],
    additionalResources: [],
    content: '',
});
