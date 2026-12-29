import { expect, test } from '@playwright/test';

test.describe('StayFinder End-to-End Browser Verification (1440px & 375px)', () => {
  test('Desktop 1440px: homepage discovery, zero 404/401 console errors, floating AI Concierge, /stays filtering, dynamic SEO PDP, proxy guard, auth persistence, booking, listing create/edit, AI Lab & admin moderation', async ({
    page,
  }) => {
    const loggedOutAuthErrors: string[] = [];
    const notFoundErrors: string[] = [];
    page.on('response', (res) => {
      const url = res.url();
      if (res.status() === 404) {
        notFoundErrors.push(url);
      }
      if (
        res.status() === 401 &&
        (url.includes('/api/v1/auth/me') || url.includes('/api/v1/auth/refresh'))
      ) {
        loggedOutAuthErrors.push(`${res.status()} ${url}`);
      }
    });

    // 1. Homepage renders live seeded Pakistan stays in PKR with ZERO 404/401 errors
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /anywhere across Pakistan/i })).toBeVisible();
    await expect(page.getByText(/Browse all 50 stays/i)).toBeVisible();

    // Verify new public pages: About Us, FAQ, and Contact Us (with real MongoDB submission)
    await page.goto('/about');
    await expect(page.getByRole('heading', { name: /anywhere across Pakistan/i })).toBeVisible();

    await page.goto('/faq');
    await expect(page.getByRole('heading', { name: /Clear answers for/i })).toBeVisible();
    await page.getByLabel('Search FAQ').fill('cancel');
    await expect(page.getByText(/How can I cancel my booking/i)).toBeVisible();

    await page.goto('/contact');
    await expect(page.getByRole('heading', { name: /How can we/i })).toBeVisible();
    await page.getByLabel(/Full name/i).fill('E2E Visitor');
    await page.getByLabel(/Email address/i).fill('e2e.contact@example.com');
    await page.getByLabel(/Subject/i).fill('Question about Pakistan stays');
    await page.getByLabel(/^Message$/i).fill('Testing the live MongoDB Contact Us submission flow from E2E.');
    await page.getByRole('button', { name: /Send Message/i }).click();
    await expect(page.getByText(/Your message has been received/i)).toBeVisible();
    await expect(page.getByText(/^SF-[A-F0-9]{6}$/)).toBeVisible();

    await page.goto('/');

    // Verify /favicon.ico returns 200 (no browser 404)
    const favStatus = await page.evaluate(async () => (await fetch('/favicon.ico')).status);
    expect(favStatus).toBe(200);

    // Verify floating StayFinder AI Concierge opens, shows 4 categories, and processes a suggested question
    await page.getByTestId('concierge-launcher').click();
    await expect(page.getByTestId('concierge-panel')).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Discover stays' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Booking help' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Property information' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Account and hosting' })).toBeVisible();

    await page.getByRole('button', { name: 'Find affordable stays in Lahore.' }).click();
    await expect(page.getByTestId('concierge-panel').getByText(/Lahore/i).first()).toBeVisible();
    await expect(page.getByTestId('concierge-panel').locator('a[href^="/stays/"]').first()).toBeVisible();
    await page.getByRole('button', { name: /Close StayFinder AI Concierge/i }).click();

    // 2. Search & Filters on /stays
    await page.goto('/stays?city=Lahore');
    await expect(page.getByText(/12 approved stays found in Lahore/i)).toBeVisible();

    // 3. Open first Lahore listing detail page and verify SSR dynamic SEO <title>
    const firstCard = page.locator('article a').first();
    await firstCard.click();
    await expect(page).toHaveURL(/\/stays\//);
    await expect(page.getByRole('heading', { name: /About this stay/i })).toBeVisible();
    await expect(page).toHaveTitle(/Lahore.*StayFinder/);

    // Logged-out browsing across /, /stays, /stays/[slug] must trigger ZERO 404s and ZERO auth/me or auth/refresh 401s
    expect(notFoundErrors).toEqual([]);
    expect(loggedOutAuthErrors).toEqual([]);

    // 4. Verify Next.js proxy.ts redirects unauthenticated /dashboard -> /login?next=/dashboard
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);

    // 5. Register a new account and verify cookie persistence across full page reload
    await page.goto('/register');
    const uniqueEmail = `e2e.user.${Date.now()}@example.com`;
    await page.getByLabel(/Full name/i).fill('Zainab Traveler');
    await page.getByLabel(/Email address/i).fill(uniqueEmail);
    await page.getByLabel(/Password/i).fill('StayFinder2026!');
    await page.getByRole('button', { name: /Create account/i }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('heading', { name: /Welcome back, Zainab Traveler/i })).toBeVisible();

    // Full reload proves httpOnly sf_access/sf_refresh cookies survived Next.js /api/* rewrite
    await page.reload();
    await expect(page.getByRole('heading', { name: /Welcome back, Zainab Traveler/i })).toBeVisible();

    // 6. Submit a real booking request on a seeded stay
    await page.goto('/stays?city=Islamabad');
    await page.locator('article a').first().click();
    await expect(page.getByRole('button', { name: /Request Booking/i })).toBeVisible();
    await page.getByRole('button', { name: /Request Booking/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/bookings/);
    await expect(page.getByText(/requested/i).first()).toBeVisible();

    // 7. Create a new stay using AI Listing Writer + edit it on /dashboard/listings/[id]/edit
    await page.goto('/dashboard/listings/new');
    await page.getByPlaceholder(/Street 12, Sector F-7/i).fill('Street 8, Sector F-7/2, Islamabad');
    await page.getByRole('button', { name: /Generate Editable Draft/i }).click();
    await expect(page.getByPlaceholder(/Sunlit 2-Bedroom Apartment/i)).not.toHaveValue('');
    await page.getByRole('button', { name: /Submit Listing for Review/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/listings$/);
    await expect(page.getByText(/pending/i).first()).toBeVisible();

    // Open Edit page and save a title change
    await page.getByRole('button', { name: /^Edit$/i }).first().click();
    await expect(page).toHaveURL(/\/dashboard\/listings\/.+\/edit/);
    const titleInput = page.getByPlaceholder(/Sunlit 2-Bedroom Apartment/i);
    await titleInput.fill('Updated E2E Courtyard Suite Lahore');
    await page.getByRole('button', { name: /Save Listing Changes/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/listings$/);
    await expect(page.getByText('Updated E2E Courtyard Suite Lahore')).toBeVisible();

    // 8. Run live AI Lab Search Concierge & RAG Help Assistant
    await page.goto('/ai-lab');
    await page.getByRole('button', { name: /Run Concierge/i }).click();
    await expect(page.getByText(/Live Backend Trace/i)).toBeVisible();

    await page.getByRole('button', { name: /2\. RAG Help Assistant/i }).click();
    await page.getByRole('button', { name: /Ask RAG/i }).click();
    await expect(page.getByText(/booking-policy/i).first()).toBeVisible();

    // Verify normal user sees RBAC lock on Moderation Assistant tab
    await page.getByRole('button', { name: /4\. Moderation Assistant/i }).click();
    await expect(page.getByText(/Administrator Access Only/i)).toBeVisible();

    // 9. Logout and sign in as Admin to moderate pending listing
    await page.getByRole('button', { name: /Sign out/i }).click();
    await expect(page).toHaveURL('/');

    await page.goto('/login');
    await page.getByLabel(/Email address/i).fill('admin@stayfinder.local');
    await page.getByLabel(/Password/i).fill('AdminPassword123!');
    await page.getByRole('button', { name: /Sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto('/admin/listings');
    await expect(page.getByText('Updated E2E Courtyard Suite Lahore')).toBeVisible();
    await page.getByRole('button', { name: /AI Risk Scan/i }).first().click();
    await expect(page.getByText(/Human approval required/i)).toBeVisible();
    await page.getByRole('button', { name: /^Approve$/i }).first().click();
  });

  test('Mobile 375x812: responsive layout, zero horizontal overflow, floating Show Map toggle & sticky PDP bar', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 375, height: 812 },
    });
    const page = await context.newPage();

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /anywhere across Pakistan/i })).toBeVisible();
    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 2
    );
    expect(homeOverflow).toBe(true);

    await page.goto('/stays?city=Hunza');
    await expect(page.getByText(/4 approved stays found in Hunza/i)).toBeVisible();

    // Verify mobile floating Show Map -> Show List toggle works
    const showMapBtn = page.getByRole('button', { name: /Show Map/i });
    await expect(showMapBtn).toBeVisible();
    await showMapBtn.click();
    await expect(page.getByRole('button', { name: /Show List/i })).toBeVisible();
    await page.getByRole('button', { name: /Show List/i }).click();

    // Open PDP and verify mobile sticky bottom booking bar + floating Concierge launcher
    await page.locator('article a').first().click();
    await expect(page).toHaveURL(/\/stays\//);
    await expect(page.getByRole('link', { name: /Request Booking/i })).toBeVisible();
    await page.getByTestId('concierge-launcher').click();
    await expect(page.getByTestId('concierge-panel')).toBeVisible();
    await page.getByRole('button', { name: /Close StayFinder AI Concierge/i }).click();

    await context.close();
  });
});
