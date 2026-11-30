import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import type { BaseEntity } from '@memberjunction/core';
import { BaseFormsModule, type EntityFormConfig } from '@memberjunction/ng-base-forms';
import {
    MJBadgeComponent,
    MJCardBodyDirective,
    MJCardComponent,
    MJCardHeaderDirective,
    MJIconComponent,
    MJRowComponent,
    MJRowContentDirective,
    MJRowLeadingDirective,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import type { DetailField } from '@mj-biz-apps/collaboration-core';
import type { DetailsPresentation, DetailsViewModel } from './logic/details-view.js';

/** A subtype's form, in the page and not in a page of its own: no toolbar (the screen owns Save and Cancel), no related entities, no record links. */
export const DETAILS_FORM_CONFIG: EntityFormConfig = {
    Toolbar: null,
    ShowRelatedEntities: false,
    CollapsibleSections: false,
    EnableRecordLinks: false,
    WidthMode: 'full-width',
};

/**
 * Draws the details a space keeps in its subtype, on the New space dialog, in Settings and on the Overview. One place decides how:
 * a component the type's UI driver gave, else the form MemberJunction has for the subtype (the form host), else a field for each
 * column. The fields and the form edit `Record` directly; a change is announced as `Changed`, from what the person typed (`input`,
 * `change`, `focusout`) and from a field's own change event.
 */
@Component({
    selector: 'mjc-space-details-view',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        CommonModule,
        BaseFormsModule,
        MJSurfaceComponent,
        MJCardComponent,
        MJCardHeaderDirective,
        MJCardBodyDirective,
        MJBadgeComponent,
        MJIconComponent,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
    ],
    template: `
        <mj-surface
            class="details-view"
            Level="bare"
            [Frameless]="true"
            Padding="none"
            (input)="Changed.emit()"
            (change)="Changed.emit()"
            (focusout)="Changed.emit()"
        >
            <mj-card class="details-card" Level="base" Elevation="none" Padding="sm" Gap="sm">
                <div mjCardHeader class="details-card-header">
                    <span class="details-card-title">
                        <i [class]="detailsIconClass" aria-hidden="true"></i>
                        <mj-icon [Name]="EditMode ? 'activity' : 'info'" Size="xs" [Tone]="detailsModeTone" [Decorative]="true" />
                        <span>{{ detailsEntityLabel }}</span>
                    </span>
                    <span class="details-card-badges">
                        @if (Presentation === 'fields') {
                            <mj-badge Tone="neutral" Variant="outline" Size="xs" Pill>
                                {{ fieldsCountLabel }}
                            </mj-badge>
                        }
                        <mj-badge [Tone]="detailsModeTone" Variant="subtle" Size="xs" Pill>
                            {{ detailsModeLabel }}
                        </mj-badge>
                    </span>
                </div>
                <div mjCardBody class="details-card-body">
                    @switch (Presentation) {
                        @case ('component') {
                            @if (Component) {
                                <ng-container *ngComponentOutlet="Component; inputs: { Record: Record, EditMode: EditMode }"></ng-container>
                            }
                        }
                        @case ('form') {
                            <mj-entity-form-host [Record]="Record" [Config]="FormConfig" [EditMode]="EditMode"></mj-entity-form-host>
                        }
                        @default {
                            @if (Fields.length === 0) {
                                <mj-row Density="sm" class="details-empty-row">
                                    <span mjRowLeading>
                                        <mj-icon Name="info" Size="sm" Tone="neutral" [Decorative]="true" />
                                    </span>
                                    <span mjRowContent class="details-empty-copy">No detail fields configured.</span>
                                </mj-row>
                            } @else {
                                <div class="fields">
                                    @for (field of Fields; track field.name) {
                                        <mj-form-field [Record]="Record" [FieldName]="field.name" [EditMode]="EditMode" (ValueChange)="Changed.emit()"></mj-form-field>
                                    }
                                </div>
                            }
                        }
                    }
                </div>
            </mj-card>
        </mj-surface>
    `,
    styles: [`
        :host { display: block; }
        .details-card-header {
            width: 100%;
        }
        .details-card-title {
            display: inline-flex;
            align-items: center;
            gap: var(--mj-space-2);
            font-size: var(--mj-text-xs);
            font-weight: var(--mj-font-semibold);
            color: var(--mj-text-secondary);
        }
        .details-card-title i {
            color: var(--mj-brand-primary);
        }
        .details-card-badges {
            display: inline-flex;
            align-items: center;
            gap: var(--mj-space-1-5);
        }
        .details-empty-copy {
            font-size: var(--mj-text-xs);
            color: var(--mj-text-muted);
        }
        .fields {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
            gap: var(--mj-space-4);
        }
    `],
})
export class SpaceDetailsViewComponent {
    /** The subtype's record: the space's own record with its subtype attached, or the subtype loaded through the space. */
    @Input() public Record!: BaseEntity;
    @Input() public Presentation: DetailsPresentation = 'fields';
    /** The columns to draw when there is no form or component. */
    @Input() public Fields: readonly DetailField[] = [];
    @Input() public Component: DetailsViewModel['component'] = null;
    @Input() public EditMode = false;
    /**
     * For a form: the sections that hold only the subtype's columns. The form lays out the space's columns too, so it shows these
     * alone. Setting them makes the form's config, which stays the same object until they are set again, so the form host isn't
     * handed a new one on every pass.
     */
    @Input()
    public set FormSections(sections: readonly string[]) {
        this._formSections = sections;
        this.FormConfig = { ...DETAILS_FORM_CONFIG, VisibleSectionKeys: [...sections] };
    }
    public get FormSections(): readonly string[] {
        return this._formSections;
    }
    private _formSections: readonly string[] = [];

    /** The config the form host is given. */
    public FormConfig: EntityFormConfig = DETAILS_FORM_CONFIG;

    @Output() public Changed = new EventEmitter<void>();

    public get detailsEntityLabel(): string {
        const entityInfo = this.Record?.EntityInfo;
        return entityInfo?.DisplayName || entityInfo?.Name || 'Space details';
    }

    public get detailsModeTone(): 'info' | 'neutral' {
        return this.EditMode ? 'info' : 'neutral';
    }

    public get detailsModeLabel(): string {
        return this.EditMode ? 'Editable' : 'Read-only';
    }

    public get detailsIconClass(): string {
        return this.EditMode ? 'fa-solid fa-sliders' : 'fa-solid fa-circle-info';
    }

    public get fieldsCountLabel(): string {
        const count = this.Fields.length;
        return `${count} ${count === 1 ? 'field' : 'fields'}`;
    }
}
