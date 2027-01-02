// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import {
    CollabGovernedApprovalCardComponent,
    type GovernedApprovalCardModel,
} from './governed-approval-card.component.ts';

beforeAll(() => {
    getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
});

afterEach(() => {
    TestBed.resetTestingModule();
    document.body.innerHTML = '';
});

const SAMPLE_APPROVAL: GovernedApprovalCardModel = {
    taskId: 'task-gov-1',
    title: 'Reclaim 4 inactive Microsoft 365 E3 licenses',
    flowName: 'ReclaimInactiveLicenses',
    targetSystemName: 'Acme Corp M365',
    riskClass: 'ElevatedWrite',
    audienceBand: 'Shared',
    blastRadiusCount: 4,
    maxBlastRadiusCount: 10,
    monthlySpendDeltaUsd: -144,
    beforeStateSummary: '4 users inactive > 60 days assigned M365 E3 ($36/mo each)',
    intendedDiffSummary: 'Remove E3 license SKU from 4 non-privileged accounts',
    rollbackRecipe: 'Reassign Microsoft 365 E3 SKU via Graph subscribedSkus API',
    requestedByName: 'Northstar License Optimizer',
};

describe('CollabGovernedApprovalCardComponent', () => {
    it('renders blast radius, monthly spend delta, rollback recipe, and emits Approved/Rejected when CanApprove is true', () => {
        const fixture = TestBed.createComponent(CollabGovernedApprovalCardComponent);
        fixture.componentInstance.Item = SAMPLE_APPROVAL;
        fixture.componentInstance.CanApprove = true;
        const decisionSpy = vi.fn();
        fixture.componentInstance.DecisionRequested.subscribe(decisionSpy);
        fixture.detectChanges();

        const host: HTMLElement = fixture.nativeElement;
        expect(host.textContent).toContain('Reclaim 4 inactive Microsoft 365 E3 licenses');
        expect(host.textContent).toContain('4 / 10 max');
        expect(host.textContent).toContain('-$144.00/mo');
        expect(host.textContent).toContain('Rollback recipe');

        const buttons = Array.from(host.querySelectorAll('button'));
        expect(buttons.length).toBe(2);
        buttons[0].click();
        buttons[1].click();
        expect(decisionSpy).toHaveBeenNthCalledWith(1, { taskId: 'task-gov-1', outcome: 'Approved' });
        expect(decisionSpy).toHaveBeenNthCalledWith(2, { taskId: 'task-gov-1', outcome: 'Rejected' });
    });

    it('hides action buttons and displays signatory notice when CanApprove is false', () => {
        const fixture = TestBed.createComponent(CollabGovernedApprovalCardComponent);
        fixture.componentInstance.Item = SAMPLE_APPROVAL;
        fixture.componentInstance.CanApprove = false;
        fixture.detectChanges();

        const host: HTMLElement = fixture.nativeElement;
        expect(host.querySelectorAll('button').length).toBe(0);
        expect(host.textContent).toContain('Authorized signatory required');
    });
});
