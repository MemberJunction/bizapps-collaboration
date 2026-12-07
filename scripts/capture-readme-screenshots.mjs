#!/usr/bin/env node
/**
 * Deterministic Marketing Screenshot Capture for BizApps Collaboration (`README.md` & `docs/SHOWCASE_GUIDE.md`)
 *
 * Drives `playwright-cli` at 1440x900 HiDPI (@2x) against a live seeded More Cheese (ICF)
 * MJExplorer instance, asserts 0 console errors on every shot, optimizes PNGs (< 500KB),
 * and writes curated screenshots to `docs/images/readme/`.
 *
 * Usage:
 *   pnpm run screenshots:refresh
 *   node scripts/capture-readme-screenshots.mjs --url http://localhost:4205 --out docs/images/readme
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const argVal = (flag, fallback = null) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : fallback;
};

const BASE_URL = argVal('--url', 'http://localhost:4205').replace(/\/$/, '');
const OUT_DIR = resolve(argVal('--out', 'docs/images/readme'));
const MIRROR_DIR = argVal('--mirror') ? resolve(argVal('--mirror')) : null;
const SESSION = argVal('--session', 'pod1-pw');
const SKIP_CHAT_LLM = args.includes('--skip-chat') || args.includes('--skip-chat-llm');
const ONLY_SHOTS = argVal('--only')
    ? new Set(argVal('--only').split(',').map((s) => Number(s.trim())).filter(Boolean))
    : null;
const shouldRun = (n) => !ONLY_SHOTS || ONLY_SHOTS.has(n);
const WORK_DIR = join(tmpdir(), `pw-collab-work-${process.pid}`);

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(WORK_DIR, { recursive: true });
if (MIRROR_DIR) mkdirSync(MIRROR_DIR, { recursive: true });

function resolvePlaywrightCli() {
    const which = spawnSync('which', ['playwright-cli'], { encoding: 'utf8' });
    if (which.status === 0 && which.stdout.trim()) return which.stdout.trim();
    const nvmDir = join(homedir(), '.nvm', 'versions', 'node');
    if (existsSync(nvmDir)) {
        for (const ver of readdirSync(nvmDir).sort().reverse()) {
            const candidate = join(nvmDir, ver, 'bin', 'playwright-cli');
            if (existsSync(candidate)) return candidate;
        }
    }
    throw new Error('playwright-cli not found in PATH or ~/.nvm. Install via: npm i -g @playwright/cli');
}

const PW = resolvePlaywrightCli();

function pw(...cmdArgs) {
    return execFileSync(PW, [`-s=${SESSION}`, ...cmdArgs], {
        cwd: WORK_DIR,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 120_000,
    });
}

function assertZeroConsoleErrors(label) {
    const out = pw('console', 'error');
    const m = out.match(/Returning (\d+) messages for level "error"/);
    const count = m ? Number(m[1]) : 0;
    if (count > 0) throw new Error(`[${label}] Expected 0 console errors, found ${count}:\n${out}`);
}

async function optimizePng(filePath) {
    const maxBytes = 490 * 1024;
    let size = statSync(filePath).size;
    if (size <= maxBytes) return size;
    try {
        const req = createRequire(import.meta.url);
        let sharp;
        try { sharp = req('sharp'); } catch { sharp = req(resolve(process.cwd(), '../node_modules/sharp')); }
        const buf = await sharp(filePath).resize({ width: 2160, withoutEnlargement: true }).png({ compressionLevel: 9, palette: true, quality: 90, effort: 8 }).toBuffer();
        if (buf.length < size) { writeFileSync(filePath, buf); size = buf.length; }
        if (size > maxBytes) {
            const buf2 = await sharp(filePath).resize({ width: 1440, withoutEnlargement: true }).png({ compressionLevel: 9, palette: true, quality: 88, effort: 8 }).toBuffer();
            writeFileSync(filePath, buf2); size = buf2.length;
        }
    } catch {
        if (process.platform === 'darwin') {
            spawnSync('sips', ['--resampleWidth', '1440', filePath], { stdio: 'ignore' });
            size = statSync(filePath).size;
        }
    }
    return size;
}

const configPath = join(WORK_DIR, 'pw-config.json');
writeFileSync(configPath, JSON.stringify({ browser: { contextOptions: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 } } }));

const shots = [];
async function recordShot(filename, description) {
    const outPath = join(OUT_DIR, filename);
    const bytes = await optimizePng(outPath);
    if (MIRROR_DIR) copyFileSync(outPath, join(MIRROR_DIR, filename));
    const kb = Math.round(bytes / 1024);
    shots.push({ filename, description, kb });
    console.log(`  ✔ ${filename} (${kb} KB) — ${description}`);
}

async function main() {
    console.log(`\n=== BizApps Collaboration README Screenshot Capture (${BASE_URL}) ===`);
    console.log(`Output: ${OUT_DIR}${MIRROR_DIR ? `  (mirror: ${MIRROR_DIR})` : ''}\n`);

    try {
        try { pw('close'); } catch { /* ignore */ }

        // Open Collaboration app (/app/collaboration)
        pw('open', `${BASE_URL}/app/collaboration`, `--config=${configPath}`);

        // 1. Collaboration Spaces Home (click left sidebar "Home" so multi-space hub renders)
        if (shouldRun(1)) {
            pw('run-code', `async page => {
                await page.waitForFunction(() => {
                    const txt = document.body.innerText || '';
                    return !txt.includes('Loading workspace') && txt.includes('ICF Global Standards Hub');
                }, undefined, { timeout: 35000 }).catch(() => {});
                await page.waitForTimeout(2500);
                const homeNav = page.locator('aside button, nav button, aside a, nav a, [class*="sidebar"] button, [class*="sidebar"] a').filter({ hasText: /^Home$/i }).first();
                if (await homeNav.isVisible().catch(() => false)) {
                    await homeNav.click();
                    await page.waitForTimeout(3500);
                }
                await page.screenshot({ path: '${join(OUT_DIR, '01-collaboration-spaces-home.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('01-collaboration-spaces-home');
            await recordShot('01-collaboration-spaces-home.png', 'Collaboration Spaces Home — ICF Multi-Space Hubs, Counts & Recent Activity');
        } else {
            pw('run-code', `async page => {
                await page.waitForFunction(() => !(document.body.innerText || '').includes('Loading workspace'), undefined, { timeout: 35000 }).catch(() => {});
                await page.waitForTimeout(3000);
            }`);
        }

        // Open ICF Global Standards Hub for Shots 2–7
        if (shouldRun(2) || shouldRun(3) || shouldRun(4) || shouldRun(5) || shouldRun(6) || shouldRun(7)) {
            pw('run-code', `async page => {
                const hub = page.getByText('ICF Global Standards Hub', { exact: false }).first();
                if (await hub.isVisible().catch(() => false)) {
                    await hub.click();
                    await page.waitForTimeout(4000);
                }
                ${shouldRun(2) ? `await page.screenshot({ path: '${join(OUT_DIR, '02-space-overview-and-hierarchy.png')}', scale: 'device', type: 'png' });` : ''}
            }`);
            if (shouldRun(2)) {
                assertZeroConsoleErrors('02-space-overview-and-hierarchy');
                await recordShot('02-space-overview-and-hierarchy.png', 'Space Overview & Hierarchy — ICF Global Standards Hub with Sealed & Inheriting Sub-Spaces');
            }
        }

        // 3. Dual-Band Library & MJ Docs (Team vs Shared)
        if (shouldRun(3) || shouldRun(4)) {
            pw('run-code', `async page => {
                const tab = page.locator('mjc-space-tabs button[role="tab"]').filter({ hasText: /Files|Library|Documents/i }).first();
                if (await tab.isVisible().catch(() => false)) {
                    await tab.click();
                    await page.waitForTimeout(3000);
                }
                ${shouldRun(3) ? `await page.screenshot({ path: '${join(OUT_DIR, '03-dual-band-library-mj-docs.png')}', scale: 'device', type: 'png' });` : ''}
            }`);
            if (shouldRun(3)) {
                assertZeroConsoleErrors('03-dual-band-library-mj-docs');
                await recordShot('03-dual-band-library-mj-docs.png', 'Dual-Band Library & MJ Docs — Team Internal Drafts vs Shared Published Standards');
            }
        }

        // 4. Inline MJ Docs Reader / Studio (open ICF-STD-202 from Shared Files)
        if (shouldRun(4)) {
            pw('run-code', `async page => {
                const docRow = page.getByText('ICF-STD-202 Net-Weight & Cut-Wedge Labeling Guidance', { exact: false }).first();
                if (await docRow.isVisible().catch(() => false)) {
                    await docRow.click();
                    await page.waitForTimeout(3500);
                }
                await page.screenshot({ path: '${join(OUT_DIR, '04-mj-docs-document-viewer.png')}', scale: 'device', type: 'png' });
                // Close the slide-over MJ Docs drawer cleanly so subsequent tabs are clickable
                await page.keyboard.press('Escape').catch(() => {});
                await page.waitForTimeout(800);
                const closeBtn = page.locator('button[aria-label*="Close"], button[title*="Close"], button:has(i.fa-xmark), button:has(i.fa-times)').last();
                if (await closeBtn.isVisible().catch(() => false)) {
                    await closeBtn.click().catch(() => {});
                    await page.waitForTimeout(800);
                }
                // Click dimmed left backdrop if drawer still covers the viewport
                const drawerVisible = await page.getByText('Document Outline', { exact: false }).isVisible().catch(() => false);
                if (drawerVisible) {
                    await page.mouse.click(180, 400).catch(() => {});
                    await page.waitForTimeout(1000);
                }
            }`);
            assertZeroConsoleErrors('04-mj-docs-document-viewer');
            await recordShot('04-mj-docs-document-viewer.png', 'MJ Docs Inline Document Studio — Versioned ICF-STD-202 Standards Guidance');
        }

        // 5. Space Conversations & Chat (select populated Shared Review Discussion thread)
        if (shouldRun(5)) {
            pw('run-code', `async page => {
                const tab = page.locator('mjc-space-tabs button[role="tab"]').filter({ hasText: /Chat|Messages|Conversations/i }).first();
                if (await tab.isVisible().catch(() => false)) {
                    await tab.click();
                    await page.waitForTimeout(3500);
                }
                const thread = page.getByText('ICF-STD-202 Open Review Discussion', { exact: false }).first();
                if (await thread.isVisible().catch(() => false)) {
                    await thread.click();
                    await page.waitForTimeout(3500);
                }
                await page.screenshot({ path: '${join(OUT_DIR, '05-space-conversations-and-chat.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('05-space-conversations-and-chat');
            await recordShot('05-space-conversations-and-chat.png', 'Space Conversations — Audience-Scoped Shared Review & Team-Private Officer Threads');
        }

        // 6. Space Work Panel (WBS Tasks)
        if (shouldRun(6)) {
            pw('run-code', `async page => {
                const tab = page.locator('mjc-space-tabs button[role="tab"]').filter({ hasText: /Work|Tasks/i }).first();
                if (await tab.isVisible().catch(() => false)) {
                    await tab.click();
                    await page.waitForTimeout(3500);
                }
                await page.screenshot({ path: '${join(OUT_DIR, '06-space-work-wbs-tasks.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('06-space-work-wbs-tasks');
            await recordShot('06-space-work-wbs-tasks.png', 'Space Work Panel — BizApps Tasks Filed Directly Inside ICF Global Standards Hub');
        }

        // 7. Space Roster & Roles (Staff + Outside Participant)
        if (shouldRun(7)) {
            pw('run-code', `async page => {
                const tab = page.locator('mjc-space-tabs button[role="tab"]').filter({ hasText: /People|Members|Roster/i }).first();
                if (await tab.isVisible().catch(() => false)) {
                    await tab.click();
                    await page.waitForTimeout(3000);
                }
                await page.screenshot({ path: '${join(OUT_DIR, '07-space-roster-and-roles.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('07-space-roster-and-roles');
            await recordShot('07-space-roster-and-roles.png', 'Space Roster — Staff & External Participants Governed by Capability-Flag Roles');
        }

        // 8. Chief of Staff AI Collaboration Copilot (/app/chat)
        if (!SKIP_CHAT_LLM && shouldRun(8)) {
            pw('goto', `${BASE_URL}/app/chat`);
            pw('run-code', `async page => {
                await page.waitForFunction(() => !(document.body.innerText || '').includes('Loading workspace'), undefined, { timeout: 30000 }).catch(() => {});
                await page.waitForTimeout(4000);
                // Start a fresh conversation so the Collaboration prompt gets a clean frame
                const newBtn = page.locator('button[title*="New"], button:has-text("New Chat"), button:has(i.fa-plus)').first();
                if (await newBtn.isVisible().catch(() => false)) {
                    await newBtn.click().catch(() => {});
                    await page.waitForTimeout(1500);
                }
                const hasGrounded = () => {
                    const txt = document.body.innerText || '';
                    const working = txt.includes('The agent is working') || txt.includes('thinking through');
                    const facts = txt.includes('ICF Global Standards Hub') && (txt.includes('Raw-Milk') || txt.includes('ICF-STD-202'));
                    return !working && facts && txt.length > 400;
                };
                const textarea = page.locator('textarea, [contenteditable="true"]').first();
                if (await textarea.isVisible().catch(() => false)) {
                    await textarea.click();
                    await textarea.fill('Using the Collaboration Spaces skill, list my active ICF collaboration spaces and note which sub-space under ICF Global Standards Hub is sealed vs inheriting membership. Do not modify any records.');
                    await page.waitForTimeout(400);
                    await textarea.press('Control+Enter').catch(() => {});
                    await page.waitForTimeout(300);
                    const val = await textarea.inputValue().catch(() => '');
                    if (val.length > 10) await textarea.press('Enter');
                    await page.waitForTimeout(4000);
                    await page.waitForFunction(hasGrounded, undefined, { timeout: 110000 }).catch(() => {});
                    await page.waitForTimeout(2500);
                }
                await page.evaluate(() => {
                    document.querySelectorAll('.messages-container, .chat-messages, [class*="message-list"], main').forEach((el) => {
                        if (el.scrollHeight > el.clientHeight) el.scrollTop = 0;
                    });
                });
                await page.waitForTimeout(800);
                await page.screenshot({ path: '${join(OUT_DIR, '08-chief-of-staff-collaboration-copilot.png')}', scale: 'device', type: 'png' });
            }`);
            assertZeroConsoleErrors('08-chief-of-staff-collaboration-copilot');
            await recordShot('08-chief-of-staff-collaboration-copilot.png', 'Chief of Staff AI Collaboration Copilot — Live Grounded ICF Spaces Briefing');
        }

        console.log(`\nPASS — Captured ${shots.length} marketing screenshots (0 console errors).\n`);
    } finally {
        try { pw('close'); } catch { /* ignore */ }
    }
}

main().catch((err) => {
    console.error('\n[screenshots:refresh] FAILED:', err);
    process.exit(1);
});
