import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    classifyScoreTone,
    computePercentProgress,
    computePriorityRollupPercent,
    filterPrioritiesAndMetricsForViewer,
    parseSpacePrioritiesFromConfiguration,
    parseSpacePrioritiesStore,
    PRIORITIES_OKRS_CONFIG_KEY,
    serializeSpacePrioritiesStore,
    summarizeSharedPrioritiesAndKpis,
    upsertSpacePriority,
    upsertSpacePriorityMetric,
    type SpacePrioritiesPayload,
} from './priorities-okrs.ts';

const TASK_SHARED_1 = '11111111-1111-4111-8111-111111111101';
const TASK_SHARED_2 = '11111111-1111-4111-8111-111111111102';
const TASK_TEAM_1 = '11111111-1111-4111-8111-111111111199';

describe('Priorities, OKRs & KPI Scorecard pure rules', () => {
    it('computes clamped percent progress and tone thresholds', () => {
        assert.equal(computePercentProgress(70, 100), 70);
        assert.equal(computePercentProgress(130, 100), 100);
        assert.equal(computePercentProgress(-10, 100), 0);
        assert.equal(computePercentProgress(10, 0), 0);
        assert.equal(computePercentProgress(Number.NaN, 100), 0);

        assert.equal(classifyScoreTone(100), 'ok');
        assert.equal(classifyScoreTone(70), 'ok');
        assert.equal(classifyScoreTone(69), 'warn');
        assert.equal(classifyScoreTone(40), 'warn');
        assert.equal(classifyScoreTone(39), 'danger');
        assert.equal(classifyScoreTone(0), 'danger');
        assert.equal(classifyScoreTone(Number.NaN), 'danger');
    });

    it('computes priority rollup from linked tasks or numeric metric', () => {
        const taskRollup = computePriorityRollupPercent(
            {
                rollupMode: 'tasks',
                current: 0,
                target: 100,
                linkedTaskIds: [TASK_SHARED_1.toUpperCase(), TASK_SHARED_2],
            },
            [
                { id: TASK_SHARED_1.toLowerCase(), completed: true },
                { id: TASK_SHARED_2, completed: false },
            ],
        );
        assert.equal(taskRollup, 50);

        const metricRollup = computePriorityRollupPercent({
            rollupMode: 'metric',
            current: 18,
            target: 20,
            linkedTaskIds: [],
        });
        assert.equal(metricRollup, 90);
    });

    it('strips Team-band metrics, priorities, and Team linked tasks for non-staff viewers', () => {
        const payload: SpacePrioritiesPayload = {
            metrics: [
                {
                    id: 'kpi-shared',
                    title: 'Onboarding Readiness',
                    group: 'Delivery',
                    current: 8,
                    target: 10,
                    prefix: '',
                    suffix: ' sites',
                    band: 'Shared',
                    updatedAtIso: '2026-12-11T12:00:00.000Z',
                },
                {
                    id: 'kpi-team',
                    title: 'Internal Margin',
                    group: 'Finance',
                    current: 44,
                    target: 40,
                    prefix: '',
                    suffix: '%',
                    band: 'Team',
                    updatedAtIso: '2026-12-11T12:00:00.000Z',
                },
            ],
            priorities: [
                {
                    id: 'okr-shared',
                    title: 'Go-live Readiness',
                    group: 'Q1',
                    band: 'Shared',
                    rollupMode: 'tasks',
                    current: 0,
                    target: 100,
                    unit: '%',
                    linkedTaskIds: [TASK_SHARED_1, TASK_TEAM_1.toUpperCase()],
                },
                {
                    id: 'okr-team',
                    title: 'Staffing Margin Target',
                    group: 'Internal',
                    band: 'Team',
                    rollupMode: 'metric',
                    current: 42,
                    target: 45,
                    unit: '%',
                    linkedTaskIds: [TASK_TEAM_1],
                },
            ],
        };

        const forClient = filterPrioritiesAndMetricsForViewer(payload, {
            canSeeTeamBand: false,
            teamTaskIds: [TASK_TEAM_1.toLowerCase()],
        });
        assert.equal(forClient.metrics.length, 1);
        assert.equal(forClient.metrics[0].id, 'kpi-shared');
        assert.equal(forClient.priorities.length, 1);
        assert.equal(forClient.priorities[0].id, 'okr-shared');
        assert.deepEqual(forClient.priorities[0].linkedTaskIds, [TASK_SHARED_1]);

        const forStaff = filterPrioritiesAndMetricsForViewer(payload, {
            canSeeTeamBand: true,
            teamTaskIds: [TASK_TEAM_1],
        });
        assert.equal(forStaff.metrics.length, 2);
        assert.equal(forStaff.priorities.length, 2);
        assert.deepEqual(forStaff.priorities[0].linkedTaskIds, [TASK_SHARED_1, TASK_TEAM_1.toUpperCase()]);

        // Summaries synced to Space row must exclude Team-band items so nothing leaks via Spaces table.
        const summaries = summarizeSharedPrioritiesAndKpis(payload);
        assert.equal(summaries.objectiveSummary, 'Go-live Readiness');
        assert.equal(summaries.kpiTargetSummary, 'Onboarding Readiness: 8 sites / 10 sites');

        // Parse from Space.Configuration JSON
        const parsed = parseSpacePrioritiesFromConfiguration(
            JSON.stringify({ [PRIORITIES_OKRS_CONFIG_KEY]: payload }),
        );
        assert.equal(parsed.metrics.length, 2);
        assert.equal(parsed.priorities.length, 2);
    });

    it('preserves optional metadata fields (description, ownerName, dueDate, metricPrefix) across normalize/parse/serialize/upsert', () => {
        const empty = parseSpacePrioritiesStore(null);
        assert.deepEqual(empty, { metrics: [], priorities: [] });

        const withPriority = upsertSpacePriority(empty, {
            id: 'okr-meta',
            title: 'Expand ARR',
            group: 'Growth',
            band: 'Shared',
            rollupMode: 'metric',
            current: 250000,
            target: 500000,
            unit: 'USD',
            linkedTaskIds: [],
            description: 'Close three mid-market renewals in Q1',
            ownerName: 'Jordan Lee',
            dueDate: '2026-03-31',
            metricPrefix: '$',
        });
        assert.equal(withPriority.priorities[0]?.description, 'Close three mid-market renewals in Q1');
        assert.equal(withPriority.priorities[0]?.ownerName, 'Jordan Lee');
        assert.equal(withPriority.priorities[0]?.dueDate, '2026-03-31');
        assert.equal(withPriority.priorities[0]?.metricPrefix, '$');

        const withMetric = upsertSpacePriorityMetric(withPriority, {
            id: 'kpi-rev',
            title: 'Net Retention',
            group: 'Growth',
            current: 112,
            target: 115,
            metricPrefix: '$',
            suffix: '%',
            band: 'Shared',
            updatedAtIso: '2026-12-13T10:00:00.000Z',
            description: 'Trailing 12-month net dollar retention',
            ownerName: 'Jordan Lee',
            dueDate: '2026-06-30',
        });
        assert.equal(withMetric.metrics[0]?.prefix, '$');
        assert.equal(withMetric.metrics[0]?.metricPrefix, '$');
        assert.equal(withMetric.metrics[0]?.description, 'Trailing 12-month net dollar retention');
        assert.equal(withMetric.metrics[0]?.ownerName, 'Jordan Lee');
        assert.equal(withMetric.metrics[0]?.dueDate, '2026-06-30');

        const serialized = serializeSpacePrioritiesStore(JSON.stringify({ StorageAccountID: 'keep-storage' }), withMetric);
        const rawObj = JSON.parse(serialized) as { StorageAccountID?: string };
        assert.equal(rawObj.StorageAccountID, 'keep-storage');

        const reparsed = parseSpacePrioritiesStore(serialized);
        assert.equal(reparsed.priorities[0]?.description, 'Close three mid-market renewals in Q1');
        assert.equal(reparsed.priorities[0]?.ownerName, 'Jordan Lee');
        assert.equal(reparsed.priorities[0]?.dueDate, '2026-03-31');
        assert.equal(reparsed.priorities[0]?.metricPrefix, '$');
        assert.equal(reparsed.metrics[0]?.metricPrefix, '$');
        assert.equal(reparsed.metrics[0]?.description, 'Trailing 12-month net dollar retention');
        assert.equal(reparsed.metrics[0]?.ownerName, 'Jordan Lee');
        assert.equal(reparsed.metrics[0]?.dueDate, '2026-06-30');

        const filtered = filterPrioritiesAndMetricsForViewer(reparsed, { canSeeTeamBand: false });
        assert.equal(filtered.metrics[0]?.description, 'Trailing 12-month net dollar retention');
        assert.equal(filtered.metrics[0]?.ownerName, 'Jordan Lee');
        assert.equal(filtered.metrics[0]?.dueDate, '2026-06-30');
    });
});
