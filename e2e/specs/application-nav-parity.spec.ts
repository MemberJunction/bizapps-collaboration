import { test, expect, Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../..');

interface NavItemSpec {
    Label: string;
    Icon: string;
    ResourceType: string;
    DriverClass: string;
    isDefault?: boolean;
}

async function assertCleanRuntime(page: Page, pageErrors: Error[], consoleErrors: string[]): Promise<void> {
    await page.waitForSelector('i[class*="fa-"]', { state: 'attached' });
    const imageAudit = await page.evaluate(async () => {
        await document.fonts.ready;
        const brokenImages: string[] = [];
        for (const img of document.querySelectorAll('img')) {
            if (img.complete && img.naturalWidth === 0) {
                brokenImages.push(img.getAttribute('src') ?? '(missing-src)');
            }
        }
        const textContent = document.body?.innerText ?? '';
        const hasRawMarkdownLeak = /(?:^|\n)#{1,6}\s+\S/.test(textContent) || /\*\*[^*\n]+\*\*/.test(textContent);
        const icons = document.querySelectorAll('i[class*="fa-"]');
        const emptyGlyphIcons: string[] = [];
        for (const icon of icons) {
            const content = window.getComputedStyle(icon, '::before').content;
            if (!content || content === 'none' || content === 'normal' || content === '""') {
                emptyGlyphIcons.push(icon.className);
            }
        }
        return {
            brokenImages,
            hasRawMarkdownLeak,
            iconCount: icons.length,
            emptyGlyphIcons,
            interLoaded: document.fonts.check('16px Inter'),
            faSolidLoaded: document.fonts.check('900 16px "Font Awesome 6 Free"'),
        };
    });

    expect(imageAudit.brokenImages).toEqual([]);
    expect(imageAudit.hasRawMarkdownLeak).toBe(false);
    expect(imageAudit.iconCount).toBeGreaterThan(0);
    expect(imageAudit.emptyGlyphIcons).toEqual([]);
    expect(imageAudit.interLoaded).toBe(true);
    expect(imageAudit.faSolidLoaded).toBe(true);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
}

test.describe('Collaboration Application Navigation Parity', () => {
    test('aligns metadata DefaultNavItems with UXGallery Collaboration shell and renders with zero runtime errors', async ({ page }) => {
        const pageErrors: Error[] = [];
        const consoleErrors: string[] = [];
        page.on('pageerror', (err) => pageErrors.push(err));
        page.on('console', (msg) => {
            if (msg.type() === 'error') {
                consoleErrors.push(msg.text());
            }
        });

        const appsJson = JSON.parse(
            readFileSync(resolve(repoRoot, 'metadata/applications/.applications.json'), 'utf8'),
        ) as Array<{
            fields: {
                Name: string;
                NavigationStyle?: string;
                Color?: string;
                DefaultNavItems: string;
            };
        }>;
        expect(appsJson).toHaveLength(1);
        const navItems = JSON.parse(appsJson[0].fields.DefaultNavItems) as NavItemSpec[];
        expect(navItems.length).toBeGreaterThan(0);
        expect(navItems.some((item) => item.DriverClass === 'CollaborationSectionResource' && item.isDefault === true)).toBe(true);

        await page.goto('/frame/02');
        await assertCleanRuntime(page, pageErrors, consoleErrors);

        await expect(page.locator('header.topbar .app-pill')).toContainText(appsJson[0].fields.Name);
        const rail = page.locator('mjc-space-rail nav.appnav');
        await expect(rail).toBeVisible();
        await expect(rail.locator('.nav-item').filter({ hasText: 'Home' })).toBeVisible();
        await expect(rail.locator('.nav-item').filter({ hasText: 'Inbox' })).toBeVisible();
        await expect(rail.locator('.nav-item').filter({ hasText: 'My tasks' })).toBeVisible();

        // Navigate across secondary frame to ensure zero runtime regressions
        await page.goto('/frame/03');
        await assertCleanRuntime(page, pageErrors, consoleErrors);
    });
});
