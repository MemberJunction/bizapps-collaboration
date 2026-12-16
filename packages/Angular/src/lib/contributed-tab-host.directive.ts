import {
    ComponentRef,
    Directive,
    EventEmitter,
    Inject,
    Input,
    OnChanges,
    OnDestroy,
    Output,
    SimpleChanges,
    Type,
    ViewContainerRef,
    reflectComponentType,
} from '@angular/core';
import {
    normalizeArtifactOpenRequest,
    type CollabMeetingDrawerItem,
    type CollabMeetingFilter,
    type NewSpaceMeetingDraft,
    type SpaceArtifactOpenRequest,
    type SpaceMeetingCardItem,
} from '@mj-biz-apps/collaboration-ng-widgets';

export interface ContributedMeetingTabInstance {
    completeSchedule?: () => void;
    failSchedule?: (errorMessage: string) => void;
    loadForSpace?: (spaceId: string) => Promise<void>;
}

export interface CreateSpaceMeetingEvent {
    draft: NewSpaceMeetingDraft;
    instance: ContributedMeetingTabInstance | null;
}

/**
 * Mounts a contributed space tab component via ViewContainerRef, forwarding only the
 * inputs declared on the target component (`reflectComponentType`) and subscribing
 * to its meeting workflow outputs (`CreateMeetingRequested`, `OpenMeetingChatRequested`,
 * `OpenMeetingRequested`).
 */
@Directive({
    selector: '[mjcContributedTabHost]',
    standalone: true,
})
export class CollabContributedTabHostDirective implements OnChanges, OnDestroy {
    @Input('mjcContributedTabHost') ComponentType: Type<unknown> | null = null;
    @Input() TabInputs: Record<string, unknown> = {};

    @Output() CreateMeetingRequested = new EventEmitter<CreateSpaceMeetingEvent>();
    @Output() OpenMeetingChatRequested = new EventEmitter<SpaceMeetingCardItem>();
    @Output() OpenMeetingRequested = new EventEmitter<SpaceMeetingCardItem>();
    @Output() OpenArtifactRequested = new EventEmitter<SpaceArtifactOpenRequest>();
    @Output() OpenTaskRequested = new EventEmitter<string>();
    @Output() MeetingsChanged = new EventEmitter<CollabMeetingDrawerItem[]>();
    @Output() MeetingDrawerRequested = new EventEmitter<CollabMeetingDrawerItem>();
    @Output() AskInGeneralRequested = new EventEmitter<void>();
    @Output() OpenIntegrationsRequested = new EventEmitter<void>();
    @Output() FilterChanged = new EventEmitter<CollabMeetingFilter>();
    @Output() SearchQueryChanged = new EventEmitter<string>();

    private componentRef: ComponentRef<unknown> | null = null;
    private currentType: Type<unknown> | null = null;
    private declaredInputs = new Set<string>();
    private outputSubs: Array<{ unsubscribe(): void }> = [];

    public get Instance(): unknown {
        return this.componentRef?.instance ?? null;
    }

    constructor(@Inject(ViewContainerRef) private readonly vcr: ViewContainerRef) {}

    ngOnChanges(_changes: SimpleChanges): void {
        if (this.ComponentType !== this.currentType) {
            this.teardown();
            this.currentType = this.ComponentType;
            if (this.ComponentType) {
                const mirror = reflectComponentType(this.ComponentType);
                this.declaredInputs = new Set((mirror?.inputs ?? []).map((input) => input.templateName));
                this.componentRef = this.vcr.createComponent(this.ComponentType);
                this.bindOutputs(this.componentRef.instance as Record<string, unknown>, mirror?.outputs ?? []);
            }
        }

        if (this.componentRef) {
            for (const [key, value] of Object.entries(this.TabInputs ?? {})) {
                if (this.declaredInputs.has(key)) {
                    this.componentRef.setInput(key, value);
                }
            }
            this.componentRef.changeDetectorRef.markForCheck();
        }
    }

    ngOnDestroy(): void {
        this.teardown();
    }

    private bindOutputs(
        instance: Record<string, unknown> | null | undefined,
        outputs: ReadonlyArray<{ propName: string; templateName: string }>,
    ): void {
        if (!instance) return;
        const findEmitter = (name: string): EventEmitter<unknown> | null => {
            const match = outputs.find((o) => o.templateName === name || o.propName === name);
            const prop = match ? match.propName : name;
            const candidate = instance[prop] as EventEmitter<unknown> | undefined;
            return candidate && typeof candidate.subscribe === 'function' ? candidate : null;
        };

        const createEmitter = findEmitter('CreateMeetingRequested');
        if (createEmitter) {
            this.outputSubs.push(
                createEmitter.subscribe((draft: unknown) => {
                    this.CreateMeetingRequested.emit({
                        draft: draft as NewSpaceMeetingDraft,
                        instance: (this.componentRef?.instance as ContributedMeetingTabInstance) ?? null,
                    });
                }),
            );
        }

        const chatEmitter = findEmitter('OpenMeetingChatRequested');
        if (chatEmitter) {
            this.outputSubs.push(
                chatEmitter.subscribe((meeting: unknown) => {
                    this.OpenMeetingChatRequested.emit(meeting as SpaceMeetingCardItem);
                }),
            );
        }

        const openEmitter = findEmitter('OpenMeetingRequested');
        if (openEmitter) {
            this.outputSubs.push(
                openEmitter.subscribe((meeting: unknown) => {
                    this.OpenMeetingRequested.emit(meeting as SpaceMeetingCardItem);
                }),
            );
        }

        const artifactEmitter = findEmitter('OpenArtifactRequested');
        if (artifactEmitter) {
            this.outputSubs.push(
                artifactEmitter.subscribe((payload: unknown) => {
                    const normalized = normalizeArtifactOpenRequest(payload as string | SpaceArtifactOpenRequest | null | undefined);
                    if (normalized) {
                        this.OpenArtifactRequested.emit(normalized);
                    }
                }),
            );
        }

        const taskEmitter = findEmitter('OpenTaskRequested');
        if (taskEmitter) {
            this.outputSubs.push(
                taskEmitter.subscribe((taskId: unknown) => {
                    if (typeof taskId === 'string' && taskId.trim()) {
                        this.OpenTaskRequested.emit(taskId.trim());
                    }
                }),
            );
        }

        const meetingsChangedEmitter = findEmitter('MeetingsChanged');
        if (meetingsChangedEmitter) {
            this.outputSubs.push(
                meetingsChangedEmitter.subscribe((items: unknown) => {
                    if (Array.isArray(items)) {
                        this.MeetingsChanged.emit(items as CollabMeetingDrawerItem[]);
                    }
                }),
            );
        }

        const meetingDrawerEmitter = findEmitter('MeetingDrawerRequested');
        if (meetingDrawerEmitter) {
            this.outputSubs.push(
                meetingDrawerEmitter.subscribe((item: unknown) => {
                    if (
                        item &&
                        typeof item === 'object' &&
                        typeof (item as Partial<CollabMeetingDrawerItem>).Id === 'string'
                    ) {
                        this.MeetingDrawerRequested.emit(item as CollabMeetingDrawerItem);
                    }
                }),
            );
        }

        const askEmitter = findEmitter('AskInGeneralRequested');
        if (askEmitter) this.outputSubs.push(askEmitter.subscribe(() => this.AskInGeneralRequested.emit()));

        const integrationsEmitter = findEmitter('OpenIntegrationsRequested');
        if (integrationsEmitter) this.outputSubs.push(integrationsEmitter.subscribe(() => this.OpenIntegrationsRequested.emit()));

        const filterEmitter = findEmitter('FilterChanged');
        if (filterEmitter) {
            this.outputSubs.push(
                filterEmitter.subscribe((filter: unknown) => {
                    if (typeof filter === 'string') this.FilterChanged.emit(filter as CollabMeetingFilter);
                }),
            );
        }

        const searchEmitter = findEmitter('SearchQueryChanged');
        if (searchEmitter) {
            this.outputSubs.push(
                searchEmitter.subscribe((query: unknown) => {
                    if (typeof query === 'string') this.SearchQueryChanged.emit(query);
                }),
            );
        }
    }

    private teardown(): void {
        for (const sub of this.outputSubs) {
            sub.unsubscribe();
        }
        this.outputSubs = [];
        this.declaredInputs.clear();
        if (this.componentRef) {
            this.componentRef.destroy();
            this.componentRef = null;
        }
        this.vcr.clear();
    }
}
