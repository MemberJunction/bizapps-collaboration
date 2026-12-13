import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    applyShareCheckRedactions,
    scanTextForShareCheckFindings,
} from './share-check.ts';

describe('Share Check linear-time detector & redaction engine', () => {
    it('detects internal notes, draft markers, pricing/margin figures, confidential refs, and PII', () => {
        const doc = [
            '# Q4 Client Roadmap',
            '[INTERNAL] Confirm partner staffing before kickoff.',
            'TODO: finalize appendix figures before Friday.',
            'Target gross margin is 42% using our $275/hr blended rate card.',
            'Benchmark copied from another client engagement in Q3.',
            'Primary contact: alex.morgan@meridian-internal.com or (312) 555-0192.',
            'Scheduled review date: 2026-12-15.',
        ].join('\n');

        const findings = scanTextForShareCheckFindings(doc);
        const categories = new Set(findings.map((f) => f.category));

        assert.ok(categories.has('internal-note'));
        assert.ok(categories.has('draft-marker'));
        assert.ok(categories.has('pricing'));
        assert.ok(categories.has('confidential-ref'));
        assert.ok(categories.has('pii'));

        assert.ok(findings.some((f) => f.saysNow === 'alex.morgan@meridian-internal.com' && f.becomes === '[REDACTED EMAIL]'));
        assert.ok(findings.some((f) => f.saysNow === '(312) 555-0192' && f.becomes === '[REDACTED PHONE]'));
        // ISO date should NOT be mistaken for a phone number
        assert.equal(findings.some((f) => f.saysNow.includes('2026-12-15')), false);
    });

    it('applies only selected redactions and reports exact appliedCount', () => {
        const doc = [
            'Executive Summary',
            '[INTERNAL] Do not mention internal discount floor.',
            'Contact: partner@meridian.com',
            'Public milestone: Launch on Jan 15.',
        ].join('\n');

        const findings = scanTextForShareCheckFindings(doc);
        assert.equal(findings.length, 2);

        const partial = applyShareCheckRedactions(doc, [
            { saysNow: findings[0].saysNow, becomes: findings[0].becomes, apply: true },
            { saysNow: findings[1].saysNow, becomes: findings[1].becomes, apply: false },
        ]);

        assert.equal(partial.appliedCount, 1);
        assert.equal(partial.redactedContent.includes('[INTERNAL]'), false);
        assert.equal(partial.redactedContent.includes('partner@meridian.com'), true);
        assert.equal(partial.redactedContent.includes('Public milestone: Launch on Jan 15.'), true);
    });

    it('completes in linear time on large adversarial inputs without ReDoS', () => {
        const repeated = `${'a'.repeat(50_000)} ${'@'.repeat(500)} ${'('.repeat(500)}12345`;
        const startMs = Date.now();
        const findings = scanTextForShareCheckFindings(repeated);
        const elapsedMs = Date.now() - startMs;
        assert.ok(Array.isArray(findings));
        assert.ok(elapsedMs < 200, `Expected linear scan < 200ms, got ${elapsedMs}ms`);
    });
});
