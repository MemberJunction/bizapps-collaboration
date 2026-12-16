/**
 * Pure Share Check redaction detector and replacement engine for Space MJ Docs.
 *
 * Strictly linear-time scanning (zero backtracking / polynomial regexes) so arbitrary
 * document sizes execute safely without ReDoS risk in browser, server, and `node:test`.
 */

export type ShareCheckCategory =
    | 'pricing'
    | 'internal-note'
    | 'pii'
    | 'confidential-ref'
    | 'draft-marker';

export type ShareCheckSeverity = 'high' | 'medium';

export interface ShareCheckFinding {
    id: string;
    saysNow: string;
    becomes: string;
    reason: string;
    category: ShareCheckCategory;
    severity: ShareCheckSeverity;
    selectedByDefault: boolean;
}

export interface ShareCheckRecipientSummary {
    internalCount: number;
    externalCount: number;
    totalCount: number;
    label: string;
}

export interface ShareCheckScanResult {
    spaceItemId: string;
    artifactId: string;
    versionNumber: number;
    findings: ShareCheckFinding[];
    recipientSummary: ShareCheckRecipientSummary;
    scannerMode: 'heuristic' | 'ai-assisted';
}

export interface DocVersionSummary {
    versionId: string;
    versionNumber: number;
    createdAtIso: string;
    authorName: string;
    changeNote: string | null;
    isLatest: boolean;
    isActiveForAi: boolean;
}

export interface ShareCheckRedactionInstruction {
    saysNow: string;
    becomes: string;
    apply: boolean;
}

export interface ShareCheckRedactionOutcome {
    redactedContent: string;
    appliedCount: number;
}

const INTERNAL_NOTE_MARKERS: readonly string[] = [
    '[internal]',
    '[team only]',
    '[do not share]',
    'team only:',
    'internal note:',
    'internal:',
];

const DRAFT_MARKERS: readonly string[] = [
    '[draft only]',
    '[draft]',
    '[wip]',
    'draft only:',
    'draft only',
    'todo:',
    'fixme:',
    'tbd:',
];

const PRICING_KEYWORDS: readonly string[] = [
    'margin',
    'rate card',
    'cost basis',
    'billable rate',
    'hourly rate',
    'internal cost',
    'markup',
    'gross profit',
    'discount floor',
    'floor price',
    'wholesale',
    'blended rate',
];

const CONFIDENTIAL_REF_PHRASES: readonly string[] = [
    'other client',
    'another client',
    'comparable client',
    'prior client',
    'strictly confidential',
    'internal eyes only',
    'not for client',
    'do not distribute',
    'under nda with',
    'confidential benchmark',
];

function isAsciiLetter(code: number): boolean {
    return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isAsciiDigit(code: number): boolean {
    return code >= 48 && code <= 57;
}

function isEmailLocalChar(ch: string): boolean {
    const code = ch.charCodeAt(0);
    return (
        isAsciiLetter(code) ||
        isAsciiDigit(code) ||
        ch === '.' ||
        ch === '_' ||
        ch === '%' ||
        ch === '+' ||
        ch === '-'
    );
}

function isEmailDomainChar(ch: string): boolean {
    const code = ch.charCodeAt(0);
    return isAsciiLetter(code) || isAsciiDigit(code) || ch === '.' || ch === '-';
}

/** Linear-time email extractor scanning outward from each `@` index. */
function extractEmailsLinear(line: string): string[] {
    const emails: string[] = [];
    let searchFrom = 0;
    while (searchFrom < line.length) {
        const atIndex = line.indexOf('@', searchFrom);
        if (atIndex === -1) {
            break;
        }
        searchFrom = atIndex + 1;

        let left = atIndex - 1;
        while (left >= 0 && isEmailLocalChar(line[left])) {
            left -= 1;
        }
        const localStart = left + 1;

        let right = atIndex + 1;
        while (right < line.length && isEmailDomainChar(line[right])) {
            right += 1;
        }
        let domainEnd = right;
        while (domainEnd > atIndex + 1 && (line[domainEnd - 1] === '.' || line[domainEnd - 1] === '-')) {
            domainEnd -= 1;
        }

        const local = line.slice(localStart, atIndex);
        const domain = line.slice(atIndex + 1, domainEnd);
        const lastDot = domain.lastIndexOf('.');
        const tld = lastDot > 0 ? domain.slice(lastDot + 1) : '';
        if (
            local.length > 0 &&
            !local.startsWith('.') &&
            !local.endsWith('.') &&
            domain.length >= 4 &&
            lastDot > 0 &&
            tld.length >= 2 &&
            tld.length <= 24
        ) {
            emails.push(`${local}@${domain}`);
            searchFrom = domainEnd;
        }
    }
    return emails;
}

function isPhoneChar(ch: string): boolean {
    const code = ch.charCodeAt(0);
    return isAsciiDigit(code) || ch === '+' || ch === '-' || ch === '(' || ch === ')' || ch === ' ' || ch === '.';
}

function isBoundaryWordChar(ch: string | undefined): boolean {
    if (!ch) return false;
    const code = ch.charCodeAt(0);
    return isAsciiLetter(code) || isAsciiDigit(code);
}

/** Linear-time phone number extractor avoiding ISO dates and UUID substrings. */
function extractPhonesLinear(line: string): string[] {
    const phones: string[] = [];
    let i = 0;
    while (i < line.length) {
        const ch = line[i];
        const code = ch.charCodeAt(0);
        const startsCandidate = isAsciiDigit(code) || ch === '+' || ch === '(';
        if (!startsCandidate || (i > 0 && isBoundaryWordChar(line[i - 1]))) {
            i += 1;
            continue;
        }

        let end = i;
        let digitCount = 0;
        let separatorCount = 0;
        let dashCount = 0;
        let dotCount = 0;
        let hasParen = false;
        while (end < line.length && isPhoneChar(line[end]) && end - i < 24) {
            const c = line[end];
            if (isAsciiDigit(c.charCodeAt(0))) {
                digitCount += 1;
            } else if (c === '-') {
                separatorCount += 1;
                dashCount += 1;
            } else if (c === '.') {
                separatorCount += 1;
                dotCount += 1;
            } else if (c === '(' || c === ')') {
                separatorCount += 1;
                hasParen = true;
            } else if (c === ' ') {
                separatorCount += 1;
            }
            end += 1;
        }

        let trimmedEnd = end;
        while (
            trimmedEnd > i &&
            (line[trimmedEnd - 1] === ' ' ||
                line[trimmedEnd - 1] === '-' ||
                line[trimmedEnd - 1] === '.' ||
                line[trimmedEnd - 1] === '(')
        ) {
            trimmedEnd -= 1;
        }

        const candidate = line.slice(i, trimmedEnd);
        let finalDigits = 0;
        for (let k = 0; k < candidate.length; k += 1) {
            if (isAsciiDigit(candidate.charCodeAt(k))) {
                finalDigits += 1;
            }
        }

        const trailingChar = line[trimmedEnd];
        const looksLikeDate = candidate.length === 10 && dashCount === 2 && candidate[4] === '-' && candidate[7] === '-';
        const looksLikeIp = dotCount >= 3;
        const hasValidLength = finalDigits === 10 || (finalDigits === 11 && (candidate.startsWith('1') || candidate.startsWith('+1')));
        const hasPhoneFormatting = separatorCount >= 1 && (dashCount >= 1 || hasParen || dotCount === 2 || candidate.startsWith('+'));

        if (
            hasValidLength &&
            hasPhoneFormatting &&
            !looksLikeDate &&
            !looksLikeIp &&
            !isBoundaryWordChar(trailingChar)
        ) {
            phones.push(candidate);
            i = trimmedEnd;
            continue;
        }

        i += 1;
    }
    return phones;
}

function lineContainsCurrencyOrPercent(line: string): boolean {
    for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === '$' && i + 1 < line.length && isAsciiDigit(line.charCodeAt(i + 1))) {
            return true;
        }
        if (ch === '%' && i > 0 && isAsciiDigit(line.charCodeAt(i - 1))) {
            return true;
        }
    }
    return false;
}

function containsAnyPhrase(lowerLine: string, phrases: readonly string[]): string | null {
    for (const phrase of phrases) {
        if (lowerLine.includes(phrase)) {
            return phrase;
        }
    }
    return null;
}

/**
 * Deterministic, linear-time Share Check detector scanning document content for:
 * - Internal notes & team-only callouts (`[INTERNAL]`, `Team only:`, etc.)
 * - Draft markers (`TODO:`, `DRAFT ONLY`, `[WIP]`, etc.)
 * - Internal pricing / margin / rate-card figures
 * - Confidential cross-client references
 * - Direct PII (email addresses and phone numbers)
 */
export function scanTextForShareCheckFindings(content: string): ShareCheckFinding[] {
    if (typeof content !== 'string' || content.length === 0) {
        return [];
    }

    const findings: ShareCheckFinding[] = [];
    const seenKeys = new Set<string>();

    const addFinding = (entry: Omit<ShareCheckFinding, 'id'>): void => {
        if (!entry.saysNow) {
            return;
        }
        const key = `${entry.category}:${entry.saysNow}`;
        if (seenKeys.has(key)) {
            return;
        }
        seenKeys.add(key);
        findings.push({
            id: `finding-${findings.length + 1}`,
            ...entry,
        });
    };

    const lines = content.split('\n');
    for (const rawLine of lines) {
        const trimmed = rawLine.trim();
        if (trimmed.length === 0) {
            continue;
        }
        const lower = trimmed.toLowerCase();

        // 1. Internal notes / team-only callouts
        const internalHit = containsAnyPhrase(lower, INTERNAL_NOTE_MARKERS);
        if (internalHit !== null) {
            addFinding({
                saysNow: trimmed,
                becomes: '',
                reason: `Internal team-only callout (${internalHit}) should be removed before sharing externally.`,
                category: 'internal-note',
                severity: 'high',
                selectedByDefault: true,
            });
            continue;
        }

        // 2. Draft markers (continue scanning the line so co-located pricing/confidential/PII findings are still emitted)
        const draftHit = containsAnyPhrase(lower, DRAFT_MARKERS);
        if (draftHit !== null) {
            addFinding({
                saysNow: trimmed,
                becomes: '',
                reason: `Unfinished draft marker (${draftHit}) detected in document body.`,
                category: 'draft-marker',
                severity: 'medium',
                selectedByDefault: true,
            });
        }

        // 3. Confidential cross-client references
        const confidentialHit = containsAnyPhrase(lower, CONFIDENTIAL_REF_PHRASES);
        if (confidentialHit !== null) {
            addFinding({
                saysNow: trimmed,
                becomes: '[REDACTED: confidential internal reference]',
                reason: `Potential cross-client or confidential reference ("${confidentialHit}") detected.`,
                category: 'confidential-ref',
                severity: 'high',
                selectedByDefault: true,
            });
        }

        // 4. Internal pricing / margin / rate cards
        const pricingHit = containsAnyPhrase(lower, PRICING_KEYWORDS);
        if (pricingHit !== null && lineContainsCurrencyOrPercent(trimmed)) {
            addFinding({
                saysNow: trimmed,
                becomes: '[REDACTED: internal pricing/margin detail]',
                reason: `Internal pricing or margin metric ("${pricingHit}") detected with numerical figure.`,
                category: 'pricing',
                severity: 'high',
                selectedByDefault: true,
            });
        }

        // 5. Direct PII (emails & phone numbers)
        for (const email of extractEmailsLinear(trimmed)) {
            addFinding({
                saysNow: email,
                becomes: '[REDACTED EMAIL]',
                reason: 'Direct email address detected in document body.',
                category: 'pii',
                severity: 'high',
                selectedByDefault: true,
            });
        }

        for (const phone of extractPhonesLinear(trimmed)) {
            addFinding({
                saysNow: phone,
                becomes: '[REDACTED PHONE]',
                reason: 'Direct phone number detected in document body.',
                category: 'pii',
                severity: 'high',
                selectedByDefault: true,
            });
        }
    }

    return findings;
}

/** Collapses runs of 3+ consecutive newlines to 2 newlines in linear time. */
function collapseExcessBlankLines(text: string): string {
    let out = '';
    let consecutiveNewlines = 0;
    for (let i = 0; i < text.length; i += 1) {
        const ch = text[i];
        if (ch === '\n') {
            consecutiveNewlines += 1;
            if (consecutiveNewlines <= 2) {
                out += ch;
            }
        } else {
            consecutiveNewlines = 0;
            out += ch;
        }
    }
    return out;
}

/**
 * Applies selected `saysNow -> becomes` redactions literally (zero regex interpretation)
 * and reports how many instructions modified the document.
 */
export function applyShareCheckRedactions(
    content: string,
    findings: ReadonlyArray<ShareCheckRedactionInstruction>,
): ShareCheckRedactionOutcome {
    if (typeof content !== 'string') {
        return { redactedContent: '', appliedCount: 0 };
    }
    let next = content;
    let appliedCount = 0;

    const orderedFindings = [...findings].sort((a, b) => {
        const lenA = typeof a.saysNow === 'string' ? a.saysNow.length : 0;
        const lenB = typeof b.saysNow === 'string' ? b.saysNow.length : 0;
        return lenB - lenA;
    });

    for (const finding of orderedFindings) {
        if (
            !finding.apply ||
            typeof finding.saysNow !== 'string' ||
            finding.saysNow.length === 0 ||
            typeof finding.becomes !== 'string'
        ) {
            continue;
        }
        if (next.includes(finding.saysNow)) {
            next = next.split(finding.saysNow).join(finding.becomes);
            appliedCount += 1;
        }
    }

    if (appliedCount > 0) {
        next = collapseExcessBlankLines(next).trim();
    }

    return {
        redactedContent: next,
        appliedCount,
    };
}
