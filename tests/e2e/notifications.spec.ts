import { test, expect } from '@playwright/test';
import copy from '../../src/assets/i18n/en.json';

test.describe('Web reminder manager', () => {
    test.beforeEach(async ({ page }) => {
        await page.addInitScript(() => {
            localStorage.setItem('hasSeenTour', 'true');
            localStorage.setItem('quran_language_selected', 'true');
            localStorage.setItem('quran_last_page', '4');
            localStorage.setItem('quran_app_settings', JSON.stringify({ language: 'en', theme: 'classic-mushaf' }));
            localStorage.setItem('mushaf_measurement_choice_v1', JSON.stringify({ version: 1, age: 'unknown', allowed: false }));
        });
        await page.route(/^https?:\/\//, route => new URL(route.request().url()).hostname === '127.0.0.1'
            ? route.continue() : route.abort());
        await page.goto('/');
        const settings = page.locator('[data-shelf-category="settings"]');
        if (await settings.getAttribute('aria-expanded') !== 'true') await settings.click();
        await page.locator('[data-shelf-panel] [data-shelf-action="reminders"]').click();
        await expect(page.getByRole('heading', { name: copy.notificationManagerTitle, exact: true })).toBeVisible();
    });

    test('keeps spaces typed into the reminder name', async ({ page }) => {
        await page.getByRole('button', { name: copy.addNotification, exact: true }).first().click();
        const name = page.getByPlaceholder(copy.notificationNamePlaceholder);
        await name.fill('Daily Reading');
        await name.press('Space');
        await name.pressSequentially('Test');
        await expect(name).toHaveValue('Daily Reading Test');
    });

    test('returns to the reader when dismissed with Escape', async ({ page }) => {
        const currentPage = page.locator('.swiper-slide-active .mushaf-page-qpc');
        await page.keyboard.press('Escape');
        await expect(page.getByRole('heading', { name: copy.notificationManagerTitle, exact: true })).toHaveCount(0);
        await expect(currentPage).toBeVisible();
    });
});
