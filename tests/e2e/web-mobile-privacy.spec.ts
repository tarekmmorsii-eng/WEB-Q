import { devices, expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: devices['Pixel 7'].userAgent });

test('mobile reading starts without a choice and feedback prompts inline before sending', async ({ page, baseURL }) => {
    const posts: unknown[] = [];
    await page.route(/^https?:\/\//, route => {
        const target = new URL(route.request().url());
        if (target.origin === new URL(baseURL!).origin) return route.continue();
        if (target.hostname === 'script.google.com' && route.request().method() === 'POST') {
            posts.push(JSON.parse(route.request().postData()!));
            return route.fulfill({ status: 200, body: '{}' });
        }
        return route.abort();
    });
    await page.addInitScript(() => {
        localStorage.setItem('quran_language_selected', 'true');
        localStorage.setItem('hasSeenTour', 'true');
        localStorage.setItem('quran_last_page', '4');
        localStorage.setItem('quran_app_settings', JSON.stringify({ language: 'ar', theme: 'classic-mushaf' }));
    });
    await page.goto('/');
    await expect(page.locator('main .swiper-slide-active [data-word-surah]').first()).toBeVisible();
    await expect(page.locator('#measurement-title')).toHaveCount(0);

    const menu = page.locator('[data-mobile-shelf-trigger]');
    await menu.tap();
    await page.locator('[data-shelf-category="settings"]').tap();
    const shelf = page.locator('[data-shelf-panel="settings"]');
    await shelf.locator('[data-shelf-action="about"]').tap();
    const about = page.locator('[data-settings-section="about"]');
    await expect(about.locator('a[href="/privacy.html"]')).toBeVisible();
    await expect(about.getByText('الخصوصية والمساهمة في تطوير المصحف')).toHaveCount(0);
    await page.evaluate(() => window.dispatchEvent(new Event('open-measurement-choice')));
    await expect(page.locator('#measurement-title')).toHaveCount(0);

    await page.getByRole('dialog', { name: 'عن التطبيق' }).getByRole('button', { name: 'إغلاق', exact: true }).tap();
    await menu.tap();
    await shelf.locator('[data-shelf-action="help"]').tap();
    await page.locator('[data-settings-section="help"]').getByRole('button', { name: 'إرسال ملاحظة' }).tap();
    const feedback = page.getByRole('dialog', { name: 'إرسال ملاحظة' });
    const draft = feedback.getByRole('textbox', { name: 'تفاصيل الملاحظة' });
    const send = feedback.getByRole('button', { name: 'إرسال ملاحظة', exact: true });
    const age = feedback.getByRole('group', { name: 'اختر فئتك العمرية' });
    await draft.fill('مسودة اختبار ويب الموبايل');
    await send.tap();
    await expect(age).toBeVisible();
    await expect(page.locator('#measurement-title')).toHaveCount(0);
    await age.getByRole('button', { name: 'أقل من ١٨ عامًا' }).tap();
    await expect(age.getByRole('alert')).toBeVisible();
    await send.tap();
    expect(posts).toHaveLength(0);

    await age.getByRole('button', { name: '١٨ عامًا فأكثر' }).tap();
    await expect(age).toHaveCount(0);
    await expect(draft).toHaveValue('مسودة اختبار ويب الموبايل');
    expect(posts).toHaveLength(0);
    expect(await page.evaluate(() => localStorage.getItem('mushaf_measurement_choice_v1'))).toBeNull();

    await send.tap();
    await expect(feedback.getByText('تم إرسال طلب الملاحظة')).toBeVisible();
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ message: 'مسودة اختبار ويب الموبايل' });

    await page.setViewportSize({ width: 844, height: 390 });
    await page.reload();
    await expect(page.locator('main .swiper-slide-active [data-word-surah]').first()).toBeVisible();
    await expect(page.locator('#measurement-title')).toHaveCount(0);
});
