// @vitest-environment jsdom
import '@angular/compiler';
import {
  Component,
  ContentChildren,
  EventEmitter,
  QueryList,
  type TemplateRef,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { UserInfo } from '@memberjunction/core';
import {
  MJButtonDirective,
  MJMenuComponent,
  MJMenuItemComponent,
  MJMenuTriggerDirective,
} from '@memberjunction/ng-ui-components';
import { SharedGenericModule } from '@memberjunction/ng-shared-generic';
import {
  type AfterAgentTurnEventArgs,
  type BeforeAgentTurnEventArgs,
  ChatSlotDirective,
  ConversationStreamingService,
} from '@memberjunction/ng-conversations';
import { CollabAvatarComponent } from '../avatar.component.ts';
import { CollabBandChipComponent } from '../band-chip.component.ts';
import { CollabAnswerSourceReceiptsComponent } from '../answer-source-receipts.component.ts';
import {
  CollabChatScopeBarComponent,
  CollabSpaceChatComponent,
  type ChatThreadMessageLike,
  type SpaceChatBranchRequest,
} from '../space-chat.component.ts';
import { CollabSpacePeopleComponent } from '../space-people.component.ts';
import { SpaceMeetingsTabComponent } from '../space-meetings-tab.component.ts';
import type { SpaceMemberModel } from '../types.ts';
import {
  CollabSpacePrioritiesOkrsComponent,
  computePriorityRollupPercent,
  computeProgressPercent,
  getProgressTone,
  type CollabAddTaskForPriorityEvent,
  type CollabDeliverableSignOffEvent,
  type CollabDeliverableSignOffItem,
  type CollabKpiCreateEvent,
  type CollabKpiMetricItem,
  type CollabKpiUpdateEvent,
  type CollabPriorityCreateEvent,
  type CollabPriorityOkrItem,
  type CollabPriorityTaskItem,
  type CollabTaskNotifyToggleEvent,
} from '../space-priorities-okrs.component.ts';
import {
  CollabSpaceAssistantPanelComponent,
  formatExcludedSubSpacesNotice,
  type CollabAssistantMessage,
  type CollabAssistantSendEvent,
  type CollabAssistantSourceReceipt,
  type CollabAssistantSpaceOption,
} from '../space-assistant-panel.component.ts';
import {
  CollabChatBranchDialogComponent,
  resolveAllowedBranchBands,
  resolveEffectiveBranchBand,
  type CollabChatBranchSubmitEvent,
} from '../chat-branch-dialog.component.ts';
import {
  CollabChatFilesScopePanelComponent,
  CollabChatReadonlyBarComponent,
  type CollabScopedFileItem,
} from '../chat-files-scope-panel.component.ts';
import {
  CollabMeetingRailComponent,
  CollabSpaceMeetingDrawerComponent,
  type CollabMeetingAgendaToggleEvent,
  type CollabMeetingDrawerItem,
  type CollabMeetingLinkedDocument,
} from '../space-meeting-drawer.component.ts';

beforeAll(() => {
  getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
});

afterEach(() => {
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
});

describe('CollabSpacePrioritiesOkrsComponent', () => {
  const sampleMetrics: CollabKpiMetricItem[] = [
    {
      Id: 'kpi-shared-high',
      Title: 'Controls Verified',
      Group: 'Audit',
      Current: 80,
      Target: 100,
      Suffix: '%',
      Band: 'Shared',
    },
    {
      Id: 'kpi-shared-mid',
      Title: 'Client Interviews',
      Group: 'Discovery',
      Current: 5,
      Target: 10,
      Band: 'Shared',
    },
    {
      Id: 'kpi-team-low',
      Title: 'Internal Margin',
      Group: 'Finance',
      Current: 25,
      Target: 100,
      Suffix: '%',
      Band: 'Team',
    },
  ];

  const samplePriorities: CollabPriorityOkrItem[] = [
    {
      Id: 'prio-shared-tasks',
      Title: 'Deliver Q4 Audit Readiness',
      Group: 'Audit',
      Band: 'Shared',
      RollupMode: 'tasks',
      OwnerName: 'Dana Brooks',
      DueDate: '2026-12-30',
      Tasks: [
        {
          Id: 't-shared-done',
          Title: 'Publish evidence checklist',
          Status: 'Completed',
          Band: 'Shared',
          AssigneeId: 'u-1',
          AssigneeName: 'Dana Brooks',
          IsAssignedToCurrentUser: true,
          NotifyEnabled: true,
          TimeHours: 4.5,
          CostAmount: 900,
        },
        {
          Id: 't-shared-open',
          Title: 'Confirm client walkthrough date',
          Status: 'Blocked',
          Band: 'Shared',
          AssigneeId: 'u-2',
          AssigneeName: 'Sam Patel',
          NotifyEnabled: false,
          TimeHours: 2,
          CostAmount: 400,
        },
        {
          Id: 't-team-secret',
          Title: 'Internal partner fee review',
          Status: 'Open',
          Band: 'Team',
          AssigneeId: 'u-1',
          AssigneeName: 'Dana Brooks',
          IsAssignedToCurrentUser: true,
          TimeHours: 6,
          CostAmount: 1800,
        },
      ],
    },
    {
      Id: 'prio-shared-metric',
      Title: 'Reduce Open Findings',
      Group: 'Compliance',
      Band: 'Shared',
      RollupMode: 'metric',
      MetricCurrent: 15,
      MetricTarget: 20,
      MetricSuffix: ' resolved',
    },
    {
      Id: 'prio-team-only',
      Title: 'Internal Utilization Target',
      Group: 'Finance',
      Band: 'Team',
      RollupMode: 'metric',
      MetricCurrent: 30,
      MetricTarget: 100,
      MetricSuffix: '%',
    },
  ];

  const sampleDeliverables: CollabDeliverableSignOffItem[] = [
    {
      Id: 'deliv-shared',
      Title: 'SOC 2 Readiness Report v2',
      Band: 'Shared',
      Status: 'Pending',
      OwnerName: 'Dana Brooks',
    },
    {
      Id: 'deliv-team',
      Title: 'Internal Margin Memo',
      Band: 'Team',
      Status: 'Pending',
    },
  ];

  it('computes progress percentages and auto-colored thresholds accurately', () => {
    expect(computeProgressPercent(80, 100)).toBe(80);
    expect(computeProgressPercent(150, 100)).toBe(100);
    expect(computeProgressPercent(10, 0)).toBe(0);
    expect(getProgressTone(70)).toBe('success');
    expect(getProgressTone(69)).toBe('warning');
    expect(getProgressTone(40)).toBe('warning');
    expect(getProgressTone(39)).toBe('error');
    expect(computePriorityRollupPercent(samplePriorities[1], [])).toBe(75);
  });

  it('shows mixed Team supporting tasks, Team KPIs, and collapsible Time & cost for staff', async () => {
    const fixture = TestBed.createComponent(CollabSpacePrioritiesOkrsComponent);
    fixture.componentRef.setInput('Metrics', sampleMetrics);
    fixture.componentRef.setInput('Priorities', samplePriorities);
    fixture.componentRef.setInput('Deliverables', sampleDeliverables);
    fixture.componentRef.setInput('IsStaff', true);
    fixture.componentRef.setInput('CanSeeTeamSide', true);
    fixture.componentRef.setInput('IsClientPreview', false);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;

    // All 3 KPIs visible with expected color tones
    expect(host.querySelector('[data-testid="po-kpi-bar-kpi-shared-high"]')?.getAttribute('data-tone')).toBe('success');
    expect(host.querySelector('[data-testid="po-kpi-bar-kpi-shared-mid"]')?.getAttribute('data-tone')).toBe('warning');
    expect(host.querySelector('[data-testid="po-kpi-bar-kpi-team-low"]')?.getAttribute('data-tone')).toBe('error');

    // Shared priority includes Team supporting task for staff (1 of 3 complete = 33%)
    expect(host.textContent).toContain('Internal partner fee review');
    expect(host.querySelector('[data-testid="po-priority-pct-prio-shared-tasks"]')?.textContent?.trim()).toBe('33%');
    expect(host.querySelector('[data-testid="po-priority-pct-prio-shared-metric"]')?.textContent?.trim()).toBe('75%');

    // Time & cost toggle visible for staff and reveals hours + cost when expanded
    const tcBtn = host.querySelector<HTMLButtonElement>('[data-testid="po-toggle-time-cost-btn"]');
    expect(tcBtn).not.toBeNull();
    tcBtn?.click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="po-time-cost-panel"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="po-total-hours"]')?.textContent).toContain('12.5h');
    expect(host.querySelector('[data-testid="po-total-cost"]')?.textContent).toContain('$3,100');
  });

  it('strips Team tasks, Team KPIs, Team deliverables, recalculates task rollup, and hides Time & cost for clients and Client Preview', async () => {
    for (const viewer of [
      { IsStaff: false, CanSeeTeamSide: false, IsClientPreview: false },
      { IsStaff: true, CanSeeTeamSide: true, IsClientPreview: true },
    ]) {
      TestBed.resetTestingModule();
      const fixture = TestBed.createComponent(CollabSpacePrioritiesOkrsComponent);
      fixture.componentRef.setInput('Metrics', sampleMetrics);
      fixture.componentRef.setInput('Priorities', samplePriorities);
      fixture.componentRef.setInput('Deliverables', sampleDeliverables);
      fixture.componentRef.setInput('IsStaff', viewer.IsStaff);
      fixture.componentRef.setInput('CanSeeTeamSide', viewer.CanSeeTeamSide);
      fixture.componentRef.setInput('IsClientPreview', viewer.IsClientPreview);
      fixture.detectChanges();
      await fixture.whenStable();

      const host = fixture.nativeElement as HTMLElement;
      expect(host.textContent).not.toContain('Internal partner fee review');
      expect(host.textContent).not.toContain('Internal Margin');
      expect(host.textContent).not.toContain('Internal Utilization Target');
      expect(host.textContent).not.toContain('Internal Margin Memo');

      // Shared priority task rollup recalculates strictly from visible Shared tasks (1 of 2 = 50%)
      expect(host.querySelector('[data-testid="po-priority-pct-prio-shared-tasks"]')?.textContent?.trim()).toBe('50%');

      // Time & cost control and panel strictly absent
      expect(host.querySelector('[data-testid="po-toggle-time-cost-btn"]')).toBeNull();
      expect(host.querySelector('[data-testid="po-time-cost-panel"]')).toBeNull();
    }
  });

  it('emits KPI update, KPI creation, Priority creation, + Task, Deliverable sign-off, circle check, and notify bell events', async () => {
    const fixture = TestBed.createComponent(CollabSpacePrioritiesOkrsComponent);
    fixture.componentRef.setInput('Metrics', sampleMetrics);
    fixture.componentRef.setInput('Priorities', samplePriorities);
    fixture.componentRef.setInput('Deliverables', sampleDeliverables);
    fixture.detectChanges();
    await fixture.whenStable();

    const kpiUpdates: CollabKpiUpdateEvent[] = [];
    const kpiCreates: CollabKpiCreateEvent[] = [];
    const priorityCreates: CollabPriorityCreateEvent[] = [];
    const addTasks: CollabAddTaskForPriorityEvent[] = [];
    const signOffs: CollabDeliverableSignOffEvent[] = [];
    const toggledTasks: CollabPriorityTaskItem[] = [];
    const notifyEvents: CollabTaskNotifyToggleEvent[] = [];

    fixture.componentInstance.KpiMetricUpdated.subscribe((e) => kpiUpdates.push(e));
    fixture.componentInstance.KpiMetricCreated.subscribe((e) => kpiCreates.push(e));
    fixture.componentInstance.PriorityCreated.subscribe((e) => priorityCreates.push(e));
    fixture.componentInstance.AddTaskForPriority.subscribe((e) => addTasks.push(e));
    fixture.componentInstance.DeliverableSignOffAction.subscribe((e) => signOffs.push(e));
    fixture.componentInstance.TaskCircleToggled.subscribe((e) => toggledTasks.push(e));
    fixture.componentInstance.TaskNotifyToggled.subscribe((e) => notifyEvents.push(e));

    const host = fixture.nativeElement as HTMLElement;

    // Click KPI card -> update value via real DOM input -> save
    host.querySelector<HTMLButtonElement>('[data-testid="po-kpi-trigger-kpi-shared-high"]')?.click();
    fixture.detectChanges();
    const editInput = host.querySelector<HTMLInputElement>('[data-testid="po-kpi-edit-input"]')!;
    editInput.value = '92';
    editInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="po-kpi-edit-save"]')?.click();
    fixture.detectChanges();
    expect(kpiUpdates).toEqual([{ Id: 'kpi-shared-high', Current: 92 }]);

    // Collapse & show KPI metrics strip
    const toggleMetricsBtn = host.querySelector<HTMLButtonElement>('[data-testid="po-toggle-metrics-btn"]')!;
    expect(toggleMetricsBtn.textContent).toContain('Hide metrics');
    toggleMetricsBtn.click();
    fixture.detectChanges();
    expect(toggleMetricsBtn.textContent).toContain('Show metrics (3)');
    expect(host.querySelector('[data-testid="po-kpi-section"]')).toBeNull();
    toggleMetricsBtn.click();
    fixture.detectChanges();

    // Open Add Metric modal and submit via real DOM inputs
    host.querySelector<HTMLButtonElement>('[data-testid="po-add-metric-btn"]')?.click();
    fixture.detectChanges();
    const metricTitleInput = host.querySelector<HTMLInputElement>('#po-metric-title')!;
    metricTitleInput.value = 'Audit Sign-Offs';
    metricTitleInput.dispatchEvent(new Event('input'));
    const metricCurrentInput = host.querySelector<HTMLInputElement>('#po-metric-current')!;
    metricCurrentInput.value = '4';
    metricCurrentInput.dispatchEvent(new Event('input'));
    const metricTargetInput = host.querySelector<HTMLInputElement>('#po-metric-target')!;
    metricTargetInput.value = '8';
    metricTargetInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="po-metric-submit-btn"]')?.click();
    fixture.detectChanges();
    expect(kpiCreates).toHaveLength(1);
    expect(kpiCreates[0]).toMatchObject({ Title: 'Audit Sign-Offs', Current: 4, Target: 8, Band: 'Shared' });

    // Open New Priority modal and submit metric rollup priority via real DOM inputs
    host.querySelector<HTMLButtonElement>('[data-testid="po-new-priority-btn"]')?.click();
    fixture.detectChanges();
    const prioTitleInput = host.querySelector<HTMLInputElement>('#po-priority-title')!;
    prioTitleInput.value = 'Close 20 Controls';
    prioTitleInput.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('[data-testid="po-rollup-metric-opt"]')?.click();
    fixture.detectChanges();
    const prioCurInput = host.querySelector<HTMLInputElement>('#po-prio-m-cur')!;
    prioCurInput.value = '10';
    prioCurInput.dispatchEvent(new Event('input'));
    const prioTgtInput = host.querySelector<HTMLInputElement>('#po-prio-m-tgt')!;
    prioTgtInput.value = '20';
    prioTgtInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="po-priority-submit-btn"]')?.click();
    fixture.detectChanges();
    expect(priorityCreates).toHaveLength(1);
    expect(priorityCreates[0]).toMatchObject({
      Title: 'Close 20 Controls',
      RollupMode: 'metric',
      MetricCurrent: 10,
      MetricTarget: 20,
    });

    // + Task on priority card
    host.querySelector<HTMLButtonElement>('[data-testid="po-add-task-for-prio-shared-tasks"]')?.click();
    expect(addTasks).toHaveLength(1);
    expect(addTasks[0].PriorityId).toBe('prio-shared-tasks');

    // Deliverable sign off & ask for changes
    host.querySelector<HTMLButtonElement>('[data-testid="po-signoff-btn-deliv-shared"]')?.click();
    host.querySelector<HTMLButtonElement>('[data-testid="po-changes-btn-deliv-shared"]')?.click();
    expect(signOffs.map((s) => s.Action)).toEqual(['sign-off', 'request-changes']);

    // Circle check & notify bell
    host.querySelector<HTMLButtonElement>('[data-testid="po-circle-toggle-t-shared-open"]')?.click();
    host.querySelector<HTMLButtonElement>('[data-testid="po-notify-toggle-t-shared-open"]')?.click();
    expect(toggledTasks).toHaveLength(1);
    expect(toggledTasks[0].Id).toBe('t-shared-open');
    expect(notifyEvents).toHaveLength(1);
    expect(notifyEvents[0].NotifyEnabled).toBe(true);

    // 4-mode view switch (List, Board, Timeline) & Stat filter strip
    host.querySelector<HTMLButtonElement>('[data-testid="po-view-list"]')?.click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="po-list-view"]')).not.toBeNull();
    host.querySelector<HTMLButtonElement>('[data-testid="po-view-board"]')?.click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="po-board-view"]')).not.toBeNull();
    host.querySelector<HTMLButtonElement>('[data-testid="po-view-timeline"]')?.click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="po-timeline-view"]')).not.toBeNull();
  });

  it('hides view-mode toolbar when ShowViewModeToolbar is false and renders/emits Description, OwnerName, DueDate, and MetricPrefix', async () => {
    const fixture = TestBed.createComponent(CollabSpacePrioritiesOkrsComponent);
    const kpiCreates: CollabKpiCreateEvent[] = [];
    const priorityCreates: CollabPriorityCreateEvent[] = [];
    fixture.componentInstance.KpiMetricCreated.subscribe((e) => kpiCreates.push(e));
    fixture.componentInstance.PriorityCreated.subscribe((e) => priorityCreates.push(e));

    fixture.componentRef.setInput('ShowViewModeToolbar', false);
    fixture.componentRef.setInput('Metrics', [
      {
        Id: 'kpi-rev',
        Title: 'Recognized Revenue',
        Description: 'Monthly billed revenue vs plan',
        Group: 'Finance',
        Current: 45,
        Target: 100,
        Prefix: '$',
        Suffix: 'k',
        Band: 'Shared',
        OwnerName: 'Dana Brooks',
        DueDate: '2026-12-31',
      },
    ]);
    fixture.componentRef.setInput('Priorities', [
      {
        Id: 'prio-rev',
        Title: 'Hit Q4 Margin',
        Description: 'Hold gross margin above target',
        Group: 'Finance',
        Band: 'Shared',
        RollupMode: 'metric',
        MetricCurrent: 40,
        MetricTarget: 50,
        MetricPrefix: '$',
        MetricSuffix: 'M',
        OwnerName: 'Alex Rivera',
        DueDate: '2026-12-20',
      },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="po-view-switch"]')).toBeNull();
    expect(host.querySelector('[data-testid="po-new-priority-btn"]')).not.toBeNull();

    // KPI & Priority cards render Description, OwnerName, DueDate, and Prefix / MetricPrefix
    const kpiSectionText = host.querySelector('[data-testid="po-kpi-section"]')?.textContent ?? '';
    expect(kpiSectionText).toContain('Monthly billed revenue vs plan');
    expect(kpiSectionText).toContain('Dana Brooks');
    expect(kpiSectionText).toContain('2026-12-31');
    expect(kpiSectionText).toContain('$45k');

    const prioCardText = host.querySelector('[data-testid="po-priority-card-prio-rev"]')?.textContent ?? '';
    expect(prioCardText).toContain('Hold gross margin above target');
    expect(prioCardText).toContain('Alex Rivera');
    expect(prioCardText).toContain('2026-12-20');
    expect(prioCardText).toContain('$40M');
    expect(prioCardText).toContain('$50M');

    // Create KPI emits Prefix, Description, OwnerName, DueDate
    host.querySelector<HTMLButtonElement>('[data-testid="po-add-metric-btn"]')!.click();
    fixture.detectChanges();
    const kTitle = host.querySelector<HTMLInputElement>('#po-metric-title')!;
    kTitle.value = 'Gross Cash';
    kTitle.dispatchEvent(new Event('input'));
    const kPrefix = host.querySelector<HTMLInputElement>('#po-metric-prefix')!;
    kPrefix.value = '$';
    kPrefix.dispatchEvent(new Event('input'));
    const kDesc = host.querySelector<HTMLTextAreaElement>('#po-metric-desc')!;
    kDesc.value = 'Operating reserve';
    kDesc.dispatchEvent(new Event('input'));
    const kOwner = host.querySelector<HTMLInputElement>('#po-metric-owner')!;
    kOwner.value = 'Sam Lee';
    kOwner.dispatchEvent(new Event('input'));
    const kDue = host.querySelector<HTMLInputElement>('#po-metric-due')!;
    kDue.value = '2026-12-31';
    kDue.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="po-metric-submit-btn"]')!.click();
    fixture.detectChanges();

    expect(kpiCreates).toHaveLength(1);
    expect(kpiCreates[0]).toMatchObject({
      Title: 'Gross Cash',
      Prefix: '$',
      Description: 'Operating reserve',
      OwnerName: 'Sam Lee',
      DueDate: '2026-12-31',
    });

    // Create Priority emits MetricPrefix, Description, OwnerName, DueDate
    host.querySelector<HTMLButtonElement>('[data-testid="po-new-priority-btn"]')!.click();
    fixture.detectChanges();
    const pTitle = host.querySelector<HTMLInputElement>('#po-priority-title')!;
    pTitle.value = 'Expand ARR';
    pTitle.dispatchEvent(new Event('input'));
    const pDesc = host.querySelector<HTMLTextAreaElement>('#po-priority-desc')!;
    pDesc.value = 'New enterprise logo expansion';
    pDesc.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('[data-testid="po-rollup-metric-opt"]')!.click();
    fixture.detectChanges();
    const pPre = host.querySelector<HTMLInputElement>('#po-prio-m-pre')!;
    pPre.value = '$';
    pPre.dispatchEvent(new Event('input'));
    const pOwner = host.querySelector<HTMLInputElement>('#po-priority-owner')!;
    pOwner.value = 'Maya Patel';
    pOwner.dispatchEvent(new Event('input'));
    const pDue = host.querySelector<HTMLInputElement>('#po-priority-due')!;
    pDue.value = '2026-11-30';
    pDue.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="po-priority-submit-btn"]')!.click();
    fixture.detectChanges();

    expect(priorityCreates).toHaveLength(1);
    expect(priorityCreates[0]).toMatchObject({
      Title: 'Expand ARR',
      Description: 'New enterprise logo expansion',
      MetricPrefix: '$',
      OwnerName: 'Maya Patel',
      DueDate: '2026-11-30',
    });
  });
});

describe('CollabSpaceAssistantPanelComponent', () => {
  const spaceOptions: CollabAssistantSpaceOption[] = [
    {
      Id: 'sp-acme',
      Name: 'Acme Audit 2026',
      Subtitle: '3 sub-spaces',
      SubSpaceCount: 3,
      ClientLabel: 'Acme Corp',
      IsMixedSpace: true,
      ExcludedSubSpaceNames: ['HR Compensation'],
    },
    {
      Id: 'sp-northwind',
      Name: 'Northwind Tax',
      Subtitle: 'No sub-spaces',
      SubSpaceCount: 0,
      ClientLabel: 'Northwind',
      IsMixedSpace: true,
    },
  ];

  const sampleMessages: CollabAssistantMessage[] = [
    {
      Id: 'm-1',
      Role: 'assistant',
      Text: 'Here is the draft summary of Q4 controls.',
      PlanSteps: [
        { Id: 'ps-1', Title: 'Review Q4 evidence binder' },
        { Id: 'ps-2', Title: 'Draft client-ready summary' },
      ],
      PlanStatus: 'pending',
      Sources: [
        { Id: 'src-shared-1', Title: 'Q4 Controls Matrix.xlsx', Band: 'Shared', SpaceName: 'Acme Audit 2026' },
        { Id: 'src-team-1', Title: 'Internal Pricing Notes.docx', Band: 'Team', SpaceName: 'Acme Audit 2026' },
      ],
    },
  ];

  it('shows Home Space Picker when opened from Home without a space selected and allows switching', async () => {
    const fixture = TestBed.createComponent(CollabSpaceAssistantPanelComponent);
    fixture.componentRef.setInput('OpenedFromHome', true);
    fixture.componentRef.setInput('SelectedSpaceId', null);
    fixture.componentRef.setInput('SpaceOptions', spaceOptions);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="ap-home-space-picker"]')?.textContent).toContain(
      'Which space should the Assistant look in? Answers stay grounded in one space at a time so two clients never mix.',
    );

    const selectedSpaces: CollabAssistantSpaceOption[] = [];
    fixture.componentInstance.SpaceSelected.subscribe((s) => selectedSpaces.push(s));

    host.querySelector<HTMLButtonElement>('[data-testid="ap-space-option-sp-acme"]')?.click();
    fixture.detectChanges();
    expect(selectedSpaces).toHaveLength(1);
    expect(selectedSpaces[0].Id).toBe('sp-acme');

    // Change button appears once selected
    expect(host.querySelector('[data-testid="ap-change-space-btn"]')).not.toBeNull();
  });

  it('renders excluded sub-space notice, Client-safe Shared Teal banner, strips Team receipts in Client-safe mode, and emits plan/source/send events', async () => {
    const fixture = TestBed.createComponent(CollabSpaceAssistantPanelComponent);
    fixture.componentRef.setInput('SpaceName', 'Acme Audit 2026');
    fixture.componentRef.setInput('SelectedSpaceId', 'sp-acme');
    fixture.componentRef.setInput('SubSpaceCount', 2);
    fixture.componentRef.setInput('ExcludedSubSpaceNames', ['Executive Comp']);
    fixture.componentRef.setInput('ClientLabel', 'Acme Corp');
    fixture.componentRef.setInput('IsStaff', true);
    fixture.componentRef.setInput('IsMixedSpace', true);
    fixture.componentRef.setInput('Messages', sampleMessages);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="ap-only-you-badge"]')?.textContent).toContain('Only you');
    expect(host.querySelector('[data-testid="ap-excluded-subspaces-notice"]')?.textContent).toContain(
      'Executive Comp is excluded by its space settings.',
    );
    expect(formatExcludedSubSpacesNotice(['HR', 'Legal'])).toBe('HR, Legal are excluded by their space settings.');

    // Initially Team + Shared: 2 sources (1 Shared, 1 Team)
    expect(host.querySelector('[data-testid="ap-receipts-summary-m-1"]')?.textContent).toContain(
      'Used 2 sources (1 Shared, 1 Team) · Inspect',
    );
    expect(host.textContent).toContain('Internal Pricing Notes.docx');

    // Plan first approval buttons
    const approvedPlans: string[] = [];
    const adjustedPlans: string[] = [];
    const clickedSources: CollabAssistantSourceReceipt[] = [];
    const sentEvents: CollabAssistantSendEvent[] = [];
    fixture.componentInstance.PlanApproved.subscribe((id) => approvedPlans.push(id));
    fixture.componentInstance.PlanAdjusted.subscribe((id) => adjustedPlans.push(id));
    fixture.componentInstance.SourceClicked.subscribe((s) => clickedSources.push(s));
    fixture.componentInstance.MessageSent.subscribe((e) => sentEvents.push(e));

    host.querySelector<HTMLButtonElement>('[data-testid="ap-plan-approve-m-1"]')?.click();
    host.querySelector<HTMLButtonElement>('[data-testid="ap-plan-adjust-m-1"]')?.click();
    expect(approvedPlans).toEqual(['m-1']);
    expect(adjustedPlans).toEqual(['m-1']);

    // Enable Client-safe mode
    host.querySelector<HTMLButtonElement>('[data-testid="ap-sources-client-only"]')?.click();
    fixture.detectChanges();

    expect(host.querySelector('[data-testid="ap-client-safe-chip"]')?.textContent).toContain('Client-safe');
    expect(host.querySelector('[data-testid="ap-client-safe-banner"]')?.textContent).toContain(
      'Client-safe mode is on. Team files are excluded so answers match what Acme Corp can see.',
    );
    // Team receipt is strictly stripped in Client-safe mode
    expect(host.querySelector('[data-testid="ap-receipts-summary-m-1"]')?.textContent).toContain(
      'Used 1 source (1 Shared, 0 Team) · Inspect',
    );
    expect(host.textContent).not.toContain('Internal Pricing Notes.docx');

    // Click remaining Shared source
    host.querySelector<HTMLButtonElement>('[data-testid="ap-receipt-row-src-shared-1"]')?.click();
    expect(clickedSources).toHaveLength(1);
    expect(clickedSources[0].Id).toBe('src-shared-1');

    // Enter-to-send composer
    fixture.componentInstance.draftText = 'Summarize open findings';
    fixture.detectChanges();
    const textarea = host.querySelector<HTMLTextAreaElement>('[data-testid="ap-composer-input"]')!;
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true }));
    expect(sentEvents).toHaveLength(0);
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: false, bubbles: true }));
    expect(sentEvents).toHaveLength(1);
    expect(sentEvents[0].Text).toBe('Summarize open findings');
    expect(sentEvents[0].ClientSafeMode).toBe(true);
  });

  it('displays disabled state explanation and disables composer when DisabledReason is set', async () => {
    const fixture = TestBed.createComponent(CollabSpaceAssistantPanelComponent);
    fixture.componentRef.setInput('SpaceName', 'Acme Audit 2026');
    fixture.componentRef.setInput('SelectedSpaceId', 'sp-acme');
    fixture.componentRef.setInput('DisabledReason', 'Space Assistant is turned off by your organization administrator.');
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="ap-disabled-banner"]')?.textContent).toContain(
      'Space Assistant is turned off by your organization administrator.',
    );
    const input = host.querySelector<HTMLTextAreaElement>('[data-testid="ap-composer-input"]')!;
    const sendBtn = host.querySelector<HTMLButtonElement>('[data-testid="ap-send-btn"]')!;
    expect(input.disabled).toBe(true);
    expect(sendBtn.disabled).toBe(true);
  });

  it('omits Team band terminology from source summary when !showStaffControls (client or Client Preview)', async () => {
    for (const viewer of [
      { IsStaff: false, IsClientPreview: false },
      { IsStaff: true, IsClientPreview: true },
    ]) {
      TestBed.resetTestingModule();
      const fixture = TestBed.createComponent(CollabSpaceAssistantPanelComponent);
      fixture.componentRef.setInput('SpaceName', 'Acme Audit 2026');
      fixture.componentRef.setInput('SelectedSpaceId', 'sp-acme');
      fixture.componentRef.setInput('IsStaff', viewer.IsStaff);
      fixture.componentRef.setInput('IsClientPreview', viewer.IsClientPreview);
      fixture.componentRef.setInput('Messages', sampleMessages);
      fixture.detectChanges();
      await fixture.whenStable();

      const host = fixture.nativeElement as HTMLElement;
      const summary = host.querySelector('[data-testid="ap-receipts-summary-m-1"]')?.textContent?.trim() ?? '';
      expect(summary).toBe('Used 1 source · Inspect');
      expect(summary).not.toContain('Team');
    }
  });
});

describe('CollabChatBranchDialogComponent', () => {
  it('strictly prevents Team -> Shared widening both in UI and on submission', async () => {
    expect(resolveAllowedBranchBands('Team', true)).toEqual(['Team']);
    expect(resolveEffectiveBranchBand('Team', 'Shared', true)).toBe('Team');
    expect(resolveAllowedBranchBands('Shared', true)).toEqual(['Shared', 'Team']);
    expect(resolveAllowedBranchBands('Shared', false)).toEqual(['Shared']);

    const fixture = TestBed.createComponent(CollabChatBranchDialogComponent);
    fixture.componentRef.setInput('Visible', true);
    fixture.componentRef.setInput('SourceMessageId', 'msg-team-1');
    fixture.componentRef.setInput('SourceThreadTitle', 'Internal Audit Prep');
    fixture.componentRef.setInput('SourceMessageText', 'Confirm margin adjustments before sending draft.');
    fixture.componentRef.setInput('SourceBand', 'Team');
    fixture.componentRef.setInput('InitialTitle', 'Margin follow-up');
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="bd-quote-from"]')?.textContent).toContain('From Internal Audit Prep');
    expect(host.querySelector('[data-testid="bd-team-lock-notice"]')?.textContent).toContain(
      'Team-only messages cannot be branched into a Shared conversation.',
    );
    expect(host.querySelector('[data-testid="bd-option-shared"]')).toBeNull();

    const submitted: CollabChatBranchSubmitEvent[] = [];
    fixture.componentInstance.BranchSubmitted.subscribe((e) => submitted.push(e));

    // Attempt programmatic widening to Shared -> must still emit Team
    fixture.componentInstance.selectBand('Shared');
    fixture.componentInstance.onSubmit();
    expect(submitted).toHaveLength(1);
    expect(submitted[0].TargetBand).toBe('Team');
  });

  it('allows staff to keep Shared or narrow Shared -> Team when branching a Shared message', async () => {
    const fixture = TestBed.createComponent(CollabChatBranchDialogComponent);
    fixture.componentRef.setInput('Visible', true);
    fixture.componentRef.setInput('SourceMessageId', 'msg-shared-1');
    fixture.componentRef.setInput('SourceThreadTitle', 'General');
    fixture.componentRef.setInput('SourceMessageText', 'Can we schedule the Q4 walkthrough?');
    fixture.componentRef.setInput('SourceBand', 'Shared');
    fixture.componentRef.setInput('IsStaff', true);
    fixture.componentRef.setInput('CanSeeTeamSide', true);
    fixture.componentRef.setInput('InitialTitle', 'Walkthrough prep');
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="bd-option-shared"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="bd-option-team"]')).not.toBeNull();

    const submitted: CollabChatBranchSubmitEvent[] = [];
    fixture.componentInstance.BranchSubmitted.subscribe((e) => submitted.push(e));

    host.querySelector<HTMLButtonElement>('[data-testid="bd-option-team"]')?.click();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="bd-submit-btn"]')?.click();

    expect(submitted).toHaveLength(1);
    expect(submitted[0].TargetBand).toBe('Team');
  });
});

describe('CollabChatFilesScopePanelComponent & CollabChatReadonlyBarComponent', () => {
  const sampleFiles: CollabScopedFileItem[] = [
    { Id: 'f-1', Name: 'Engagement Letter.pdf', Kind: 'pdf', Band: 'Shared', UpdatedLabel: 'Today' },
    { Id: 'f-2', Name: 'Internal Workpaper.xlsx', Kind: 'xls', Band: 'Team', UpdatedLabel: 'Yesterday' },
  ];

  it('shows Shared files only in a Shared thread and strips Team files', async () => {
    const fixture = TestBed.createComponent(CollabChatFilesScopePanelComponent);
    fixture.componentRef.setInput('Files', sampleFiles);
    fixture.componentRef.setInput('ThreadBand', 'Shared');
    fixture.componentRef.setInput('IsStaff', true);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="fsp-title"]')?.textContent).toContain('Files in scope (1)');
    expect(host.querySelector('[data-testid="fsp-scope-label"]')?.textContent).toContain('Shared files only');
    expect(host.textContent).toContain('Engagement Letter.pdf');
    expect(host.textContent).not.toContain('Internal Workpaper.xlsx');
  });

  it('shows Team + Shared files in a Team thread for staff, emits FileSelected, and fails closed in Client Preview', async () => {
    const fixture = TestBed.createComponent(CollabChatFilesScopePanelComponent);
    fixture.componentRef.setInput('Files', sampleFiles);
    fixture.componentRef.setInput('ThreadBand', 'Team');
    fixture.componentRef.setInput('IsStaff', true);
    fixture.componentRef.setInput('IsClientPreview', false);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="fsp-title"]')?.textContent).toContain('Files in scope (2)');
    expect(host.querySelector('[data-testid="fsp-scope-label"]')?.textContent).toContain('Team + Shared files');

    const picked: CollabScopedFileItem[] = [];
    fixture.componentInstance.FileSelected.subscribe((f) => picked.push(f));
    host.querySelector<HTMLButtonElement>('[data-testid="fsp-file-f-2"]')?.click();
    expect(picked).toHaveLength(1);
    expect(picked[0].Id).toBe('f-2');

    // Switch to Client Preview -> Team files strictly stripped
    fixture.componentRef.setInput('IsClientPreview', true);
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="fsp-title"]')?.textContent).toContain('Files in scope (1)');
    expect(host.querySelector('[data-testid="fsp-scope-label"]')?.textContent).toContain('Shared files only');
    expect(host.textContent).not.toContain('Internal Workpaper.xlsx');
  });

  it('renders CollabChatReadonlyBarComponent for preview, paused, closed, and viewer states', async () => {
    const states: Array<'preview' | 'paused' | 'closed' | 'viewer'> = ['preview', 'paused', 'closed', 'viewer'];
    for (const state of states) {
      TestBed.resetTestingModule();
      const fixture = TestBed.createComponent(CollabChatReadonlyBarComponent);
      fixture.componentRef.setInput('State', state);
      fixture.componentRef.setInput('SpaceName', 'Acme Audit');
      fixture.componentRef.setInput('ActionLabel', state === 'preview' ? 'Exit preview' : '');
      fixture.detectChanges();
      await fixture.whenStable();

      const bar = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="chat-readonly-bar"]');
      expect(bar?.getAttribute('data-state')).toBe(state);
      if (state === 'preview') {
        const clicked = vi.fn();
        fixture.componentInstance.ActionClicked.subscribe(clicked);
        (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="ro-action-btn"]')?.click();
        expect(clicked).toHaveBeenCalledOnce();
      }
    }
  });
});

describe('CollabMeetingRailComponent & CollabSpaceMeetingDrawerComponent', () => {
  const sampleMeeting: CollabMeetingDrawerItem = {
    Id: 'mtg-1',
    Title: 'Q4 Controls Kickoff',
    IsUpcoming: true,
    IsStarred: true,
    LocationKind: 'Microsoft Teams',
    Band: 'Shared',
    WhenLabel: 'Thu Dec 17 · 10:00–11:00 AM',
    HostName: 'Dana Brooks',
    Agenda: [
      { Id: 'ag-1', Title: 'Review scope & timeline', DurationMinutes: 15, Completed: false },
      { Id: 'ag-2', Title: 'Confirm evidence owners', DurationMinutes: 20, Completed: true },
    ],
    PrepNotes: 'Bring latest SOC 2 control matrix.',
    Summary: 'Agreed on Dec 22 cutoff.',
    LinkedDocuments: [
      { Id: 'doc-shared', Title: 'Kickoff Deck.pptx', Kind: 'ppt', Band: 'Shared', UpdatedLabel: '2h ago' },
      { Id: 'doc-team', Title: 'Internal Risk Brief.pdf', Kind: 'pdf', Band: 'Team', UpdatedLabel: '1h ago' },
    ],
  };

  const teamMeeting: CollabMeetingDrawerItem = {
    Id: 'mtg-team',
    Title: 'Internal Partner Sync',
    IsUpcoming: false,
    IsStarred: false,
    LocationKind: 'Zoom',
    Band: 'Team',
    WhenLabel: 'Tue Dec 8 · 2:00–2:30 PM',
    HostName: 'Alex Morgan',
    Agenda: [],
  };

  it('renders live rail counts, integration status button, and client Ask in General bar', async () => {
    const fixture = TestBed.createComponent(CollabMeetingRailComponent);
    fixture.componentRef.setInput('Meetings', [sampleMeeting, teamMeeting]);
    fixture.componentRef.setInput('IsCalendarSynced', false);
    fixture.componentRef.setInput('IsStaff', false);
    fixture.componentRef.setInput('CanSeeTeamSide', false);
    fixture.componentRef.setInput('CanWrite', true);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    // Client sees only 1 Shared meeting (Team meeting stripped from counts)
    expect(host.querySelector('[data-testid="mr-count-all"]')?.textContent?.trim()).toBe('1');
    expect(host.querySelector('[data-testid="mr-count-starred"]')?.textContent?.trim()).toBe('1');
    expect(host.querySelector('[data-testid="mr-count-upcoming"]')?.textContent?.trim()).toBe('1');
    expect(host.querySelector('[data-testid="mr-count-past"]')?.textContent?.trim()).toBe('0');

    const openIntegrations = vi.fn();
    const askGeneral = vi.fn();
    fixture.componentInstance.OpenIntegrations.subscribe(openIntegrations);
    fixture.componentInstance.AskInGeneralRequested.subscribe(askGeneral);

    const intBtn = host.querySelector<HTMLButtonElement>('[data-testid="mr-integrations-btn"]')!;
    expect(intBtn.textContent).toContain('Connect Outlook / Teams');
    intBtn.click();
    expect(openIntegrations).toHaveBeenCalledOnce();

    // Client notice bar visible and emits AskInGeneralRequested
    const askBtn = host.querySelector<HTMLButtonElement>('[data-testid="mr-ask-in-general-btn"]')!;
    expect(askBtn.textContent).toContain('Ask in General');
    askBtn.click();
    expect(askGeneral).toHaveBeenCalledOnce();
  });

  it('toggles agenda items, shows Team docs to staff, and hides Team docs from clients and Client Preview', async () => {
    const fixture = TestBed.createComponent(CollabSpaceMeetingDrawerComponent);
    fixture.componentRef.setInput('Open', true);
    fixture.componentRef.setInput('Meeting', sampleMeeting);
    fixture.componentRef.setInput('IsStaff', true);
    fixture.componentRef.setInput('CanSeeTeamSide', true);
    fixture.componentRef.setInput('IsClientPreview', false);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="md-timeframe-badge"]')?.textContent?.trim()).toBe('Coming up');
    expect(host.querySelector('[data-testid="md-location-chip"]')?.textContent).toContain('Microsoft Teams');
    expect(host.querySelector('[data-testid="md-agenda-heading"]')?.textContent?.trim()).toBe('Agenda (2)');
    expect(host.textContent).toContain('Kickoff Deck.pptx');
    expect(host.textContent).toContain('Internal Risk Brief.pdf');

    const toggled: CollabMeetingAgendaToggleEvent[] = [];
    const docsClicked: CollabMeetingLinkedDocument[] = [];
    const discussed: CollabMeetingDrawerItem[] = [];
    fixture.componentInstance.AgendaItemToggled.subscribe((e) => toggled.push(e));
    fixture.componentInstance.DocumentClicked.subscribe((d) => docsClicked.push(d));
    fixture.componentInstance.DiscussRequested.subscribe((m) => discussed.push(m));

    host.querySelector<HTMLInputElement>('[data-testid="md-agenda-checkbox-ag-1"]')?.click();
    expect(toggled).toHaveLength(1);
    expect(toggled[0]).toMatchObject({ MeetingId: 'mtg-1', AgendaItemId: 'ag-1', Completed: true });

    host.querySelector<HTMLButtonElement>('[data-testid="md-doc-card-doc-shared"]')?.click();
    expect(docsClicked).toHaveLength(1);
    expect(docsClicked[0].Id).toBe('doc-shared');

    host.querySelector<HTMLButtonElement>('[data-testid="md-discuss-btn"]')?.click();
    expect(discussed).toHaveLength(1);
    expect(discussed[0].Id).toBe('mtg-1');

    // Client preview hides Team-band linked document while keeping Shared linked document
    fixture.componentRef.setInput('IsClientPreview', true);
    fixture.detectChanges();
    expect(host.textContent).toContain('Kickoff Deck.pptx');
    expect(host.textContent).not.toContain('Internal Risk Brief.pdf');
    expect(host.querySelector('[data-testid="md-doc-card-doc-team"]')).toBeNull();
  });
});

@Component({
  selector: 'mj-conversation-chat-area',
  standalone: true,
  imports: [NgTemplateOutlet],
  template: `
    <ng-container *ngTemplateOutlet="header"></ng-container>
    @for (m of DisplayMessages; track m.ID) {
      <ng-container *ngTemplateOutlet="messageExtra; context: { message: m }"></ng-container>
    }
  `,
  inputs: [
    'EnvironmentId', 'CurrentUser', 'ConversationId', 'ApplicationScope', 'ApplicationId',
    'LinkedEntityId', 'LinkedRecordId', 'DefaultAgentId', 'assistantDisplayName',
    'ReadOnly', 'ReadOnlyMessage', 'AllowMentions', 'AllowEntityMentions', 'AllowSkillCommands',
    'AllowAttachments', 'AllowRealtime', 'CollapseThreadReplies', 'ShowAgentCharacter',
    'AgentReplyMode', 'AllowedAgentIDs', 'EnableDecisionRouting', 'MentionPeople',
    'AgentHistoryFrom', 'AgentTurnHandler', 'AutoNameConversation', 'ComposerDraft',
    'PendingMessage', 'PendingMessageConversationId',
  ],
  outputs: [
    'BeforeAgentTurn', 'AfterAgentTurn', 'OpenEntityRecord',
    'BeforeArtifactPanelOpen', 'ComposerDraftConsumed', 'PendingMessageConsumed',
  ],
})
class TestChatAreaStub {
  @ContentChildren(ChatSlotDirective) public slots?: QueryList<ChatSlotDirective>;
  public get header(): TemplateRef<{ message?: ChatThreadMessageLike }> | null {
    return this.slots?.find((s) => s.SlotName === 'header')?.Template ?? null;
  }
  public get messageExtra(): TemplateRef<{ message?: ChatThreadMessageLike }> | null {
    return this.slots?.find((s) => s.SlotName === 'messageExtra')?.Template ?? null;
  }
  public DisplayMessages: ChatThreadMessageLike[] = [];
  public BeforeAgentTurn = new EventEmitter<BeforeAgentTurnEventArgs>();
  public AfterAgentTurn = new EventEmitter<AfterAgentTurnEventArgs>();
  public OpenEntityRecord = new EventEmitter<void>();
  public BeforeArtifactPanelOpen = new EventEmitter<void>();
  public ComposerDraftConsumed = new EventEmitter<void>();
  public PendingMessageConsumed = new EventEmitter<void>();
}

describe('CollabSpacePeopleComponent contact privacy', () => {
  it('hides opted-out email/phone and renders disabled contact buttons with tooltips while showing permitted contacts', async () => {
    const members: SpaceMemberModel[] = [
      {
        id: 'm-hidden',
        name: 'Pat Hidden',
        email: 'secret-pat@example.test',
        phone: '+1-555-0100',
        hideContactEmail: true,
        hideContactPhone: true,
        contactPrivacyTooltip: 'Hidden on client magic-link view',
        initials: 'PH',
        roleName: 'Member',
        roleCode: 'member',
        band: 'Shared',
        status: 'Active',
      },
      {
        id: 'm-visible',
        name: 'Chris Open',
        email: 'chris@example.test',
        phone: '+1-555-0200',
        hideContactEmail: false,
        hideContactPhone: false,
        initials: 'CO',
        roleName: 'Member',
        roleCode: 'member',
        band: 'Shared',
        status: 'Active',
      },
    ];

    const fixture = TestBed.createComponent(CollabSpacePeopleComponent);
    fixture.componentRef.setInput('Members', members);
    fixture.componentRef.setInput('CanSeeTeamSide', true);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).not.toContain('secret-pat@example.test');
    expect(host.textContent).not.toContain('+1-555-0100');
    expect(host.textContent).toContain('chris@example.test');
    expect(host.textContent).toContain('+1-555-0200');

    const hiddenEmailBtn = host.querySelector<HTMLButtonElement>('[data-testid="member-email-hidden-m-hidden"]')!;
    expect(hiddenEmailBtn.disabled).toBe(true);
    expect(hiddenEmailBtn.getAttribute('aria-disabled')).toBe('true');
    expect(hiddenEmailBtn.getAttribute('title')).toBe('Hidden on client magic-link view');

    const hiddenPhoneBtn = host.querySelector<HTMLButtonElement>('[data-testid="member-phone-hidden-m-hidden"]')!;
    expect(hiddenPhoneBtn.disabled).toBe(true);
    expect(hiddenPhoneBtn.getAttribute('aria-disabled')).toBe('true');
    expect(hiddenPhoneBtn.getAttribute('title')).toBe('Hidden on client magic-link view');
  });
});

describe('CollabSpaceChatComponent BranchFromMessage', () => {
  it('renders a per-message Branch button when editable, emits BranchFromMessage, and hides it when IsReadOnly', async () => {
    TestBed.overrideProvider(ConversationStreamingService, { useValue: { initialize: vi.fn() } });
    TestBed.overrideComponent(CollabSpaceChatComponent, {
      set: {
        imports: [
          CollabAvatarComponent,
          CollabBandChipComponent,
          CollabChatScopeBarComponent,
          CollabAnswerSourceReceiptsComponent,
          MJButtonDirective,
          MJMenuComponent,
          MJMenuItemComponent,
          MJMenuTriggerDirective,
          SharedGenericModule,
          ChatSlotDirective,
          TestChatAreaStub,
        ],
      },
    });

    const user = new UserInfo();
    user.ID = 'u-1';
    user.Name = 'Ada Lovelace';
    user.Email = 'ada@example.test';

    const fixture = TestBed.createComponent(CollabSpaceChatComponent);
    const branched: SpaceChatBranchRequest[] = [];
    fixture.componentInstance.BranchFromMessage.subscribe((ev) => branched.push(ev));
    fixture.componentRef.setInput('ConversationId', 'conv-main-1');
    fixture.componentRef.setInput('CurrentUser', user);
    fixture.componentRef.setInput('IsReadOnly', false);
    fixture.detectChanges();

    const chatStub = fixture.debugElement.query((node) => node.name === 'mj-conversation-chat-area').injector.get(TestChatAreaStub);
    const sampleMsg: ChatThreadMessageLike = {
      ID: 'msg-42',
      User: 'Dana Brooks',
      Message: 'Can we spin out an audit follow-up thread on Q4 inventory counts?',
    };
    chatStub.DisplayMessages = [sampleMsg];
    fixture.componentRef.setInput('ThreadMessages', [sampleMsg]);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    const branchBtn = host.querySelector<HTMLButtonElement>('[data-testid="message-branch-btn"]');
    expect(branchBtn).not.toBeNull();
    branchBtn!.click();

    expect(branched).toEqual([
      {
        conversationId: 'conv-main-1',
        messageId: 'msg-42',
        authorName: 'Dana Brooks',
        excerpt: 'Can we spin out an audit follow-up thread on Q4 inventory counts?',
      },
    ]);

    fixture.componentRef.setInput('IsReadOnly', true);
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="message-branch-btn"]')).toBeNull();
  });
});

describe('SpaceMeetingsTabComponent external rail and drawer integration', () => {
  it('filters by ExternalFilter and ExternalSearchQuery, emits MeetingsChanged, and routes drawer requests externally when UseExternalDrawer is true', async () => {
    const fixture = TestBed.createComponent(SpaceMeetingsTabComponent);
    const meetingsChanges: CollabMeetingDrawerItem[][] = [];
    const drawerRequests: CollabMeetingDrawerItem[] = [];
    fixture.componentInstance.MeetingsChanged.subscribe((items) => meetingsChanges.push(items));
    fixture.componentInstance.MeetingDrawerRequested.subscribe((item) => drawerRequests.push(item));

    fixture.componentRef.setInput('SpaceId', 'sp-1');
    fixture.componentRef.setInput('CanSeeTeamSide', true);
    fixture.componentRef.setInput('UseExternalDrawer', true);
    fixture.componentRef.setInput('Meetings', [
      {
        ID: 'mtg-upcoming',
        Name: 'Alpha Kickoff',
        StartsAt: '2099-01-10T15:00:00.000Z',
        EndsAt: '2099-01-10T16:00:00.000Z',
        Status: 'Scheduled',
        LocationType: 'Virtual',
        Visibility: 'Standard',
        OrganizerName: 'Dana',
        HasRecording: false,
        AgendaItems: [{ Id: 'ag-1', Title: 'Review charter', DurationMinutes: 15, Completed: false }],
      },
      {
        ID: 'mtg-recorded-past',
        Name: 'Beta Walkthrough Recording',
        StartsAt: '2020-01-10T15:00:00.000Z',
        EndsAt: '2020-01-10T16:00:00.000Z',
        Status: 'Completed',
        LocationType: 'Virtual',
        Visibility: 'Standard',
        OrganizerName: 'Sam',
        HasRecording: true,
        AgendaItems: [{ Id: 'ag-2', Title: 'Demo review', DurationMinutes: 30, Completed: true }],
      },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();

    // MeetingsChanged emitted mapped drawer items with agenda items
    expect(meetingsChanges).toHaveLength(1);
    expect(meetingsChanges[0].map((m) => m.Id)).toEqual(['mtg-upcoming', 'mtg-recorded-past']);
    expect(meetingsChanges[0][0].Agenda).toEqual([{ Id: 'ag-1', Title: 'Review charter', DurationMinutes: 15, Completed: false }]);

    // ExternalFilter='recording' surfaces past recorded meeting cleanly
    fixture.componentRef.setInput('ExternalFilter', 'recording');
    fixture.detectChanges();
    expect(fixture.componentInstance.FilteredMeetings.map((m) => m.ID)).toEqual(['mtg-recorded-past']);

    // ExternalSearchQuery filters meetings by query
    fixture.componentRef.setInput('ExternalFilter', 'all');
    fixture.componentRef.setInput('ExternalSearchQuery', 'kickoff');
    fixture.detectChanges();
    expect(fixture.componentInstance.FilteredMeetings.map((m) => m.ID)).toEqual(['mtg-upcoming']);

    // Clicking meeting opens external drawer without rendering internal drawer
    const host = fixture.nativeElement as HTMLElement;
    const row = host.querySelector<HTMLElement>('bizapps-meeting-list .row')!;
    row.click();
    fixture.detectChanges();
    expect(drawerRequests).toHaveLength(1);
    expect(drawerRequests[0]).toMatchObject({ Id: 'mtg-upcoming', Title: 'Alpha Kickoff' });
    expect(host.querySelector('[data-testid="meeting-drawer-sheet"]')).toBeNull();
  });

  it('calls refreshMeetingDetail in openMeetingDrawer even when AgendaCount === 0 under UseExternalDrawer', () => {
    const fixture = TestBed.createComponent(SpaceMeetingsTabComponent);
    const comp = fixture.componentInstance;
    comp.UseExternalDrawer = true;
    comp.CanSeeTeamSide = true;
    const meetingNoAgenda = {
      ID: '11111111-1111-4111-8111-111111111999',
      Name: 'Executive Prep Sync',
      StartsAt: '2099-01-10T15:00:00.000Z',
      EndsAt: '2099-01-10T16:00:00.000Z',
      Status: 'Scheduled' as const,
      LocationType: 'Virtual' as const,
      Visibility: 'Standard' as const,
      OrganizerName: 'Dana',
      HasRecording: false,
      AgendaCount: 0,
    };
    const refreshSpy = vi.spyOn(comp, 'refreshMeetingDetail').mockResolvedValue();
    const drawerRequests: CollabMeetingDrawerItem[] = [];
    comp.MeetingDrawerRequested.subscribe((item) => drawerRequests.push(item));

    comp.openMeetingDrawer(meetingNoAgenda);

    expect(drawerRequests).toHaveLength(1);
    expect(refreshSpy).toHaveBeenCalledWith(meetingNoAgenda, true);
  });
});
