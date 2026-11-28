const { test, expect } = require('@playwright/test');

async function openMobileNavigation(page) {
  const toggle = page.locator('#mobileNavigationToggle');
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') !== 'true') {
    await toggle.click();
  }
}

test('homepage has its own title and renders the legacy landing area', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/');
  await openMobileNavigation(page);
  await expect(page).toHaveTitle('BLOCK16 — Home');
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await expect(page.locator('.legacy-games')).toBeVisible();
  await expect(page.locator('#logo img')).toHaveAttribute('alt', 'BLOCK16');
  expect(pageErrors).toEqual([]);
});

test('More navigation opens, closes, and supports Escape', async ({ page, isMobile }) => {
  await page.goto('/');
  const mobileToggle = page.getByRole('button', { name: /navigation/ });
  if (isMobile) {
    await expect(mobileToggle).toBeVisible();
  } else {
    await expect(mobileToggle).toBeHidden();
  }
  await openMobileNavigation(page);

  const toggle = page.getByRole('button', { name: 'More' });
  const menu = page.locator('#legacyMoreMenu');

  await expect(menu).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(menu).toBeVisible();

  await page.keyboard.press('Tab');
  await expect(menu.getByRole('link', { name: 'Browse games' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  if (isMobile) {
    await expect(mobileToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(mobileToggle).toBeFocused();
    await expect(toggle).toBeHidden();
    await openMobileNavigation(page);
  } else {
    await expect(toggle).toBeFocused();
  }

  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(menu).toBeHidden();
});

test('Escape leaves keyboard focus alone when navigation is closed', async ({ page }) => {
  await page.goto('/');
  const logo = page.getByRole('link', { name: 'BLOCK16 home' });
  await page.keyboard.press('Tab');
  await expect(logo).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(logo).toBeFocused();
});

test('Games page loads its catalogue and local search works', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/games.html');
  await expect(page).toHaveTitle('BLOCK16 — Games');
  await expect(page.getByRole('heading', { name: 'Games', exact: true })).toBeVisible();
  await expect(page.locator('.legacy-game-card')).toHaveCount(2);
  await expect(page.locator('#catalogueResultsStatus')).toHaveText('2 games shown');

  await page.getByRole('searchbox', { name: 'Search games' }).fill('cross');
  await expect(page.locator('.legacy-game-card')).toHaveCount(1);
  await expect(page.locator('.legacy-game-card h2')).toHaveText(['Crossroads']);
  await expect(page.locator('#catalogueResultsStatus')).toHaveText('1 game shown');

  await page.getByRole('searchbox', { name: 'Search games' }).fill('no matching title');
  await expect(page.locator('.legacy-game-card')).toHaveCount(0);
  await expect(page.locator('#catalogueEmptyState')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('genre selection, sorting, and reset stay in sync', async ({ page }) => {
  await page.goto('/games.html');

  await page.locator('#genreFilter').selectOption('Classic');
  await expect(page.locator('.legacy-game-card')).toHaveCount(2);
  await expect(page.locator('.legacy-genre-button[data-genre="Classic"]'))
    .toHaveAttribute('aria-pressed', 'true');

  await page.locator('#sortFilter').selectOption('za');
  await expect(page.locator('.legacy-game-card h2')).toHaveText(['Swordfight', 'Crossroads']);

  await page.locator('#genreFilter').selectOption('Adventure');
  await expect(page.locator('.legacy-game-card')).toHaveCount(0);
  await expect(page.locator('#catalogueEmptyState')).toBeVisible();

  await page.locator('#resetGameFilters').click();
  await expect(page.locator('.legacy-game-card')).toHaveCount(2);
  await expect(page.locator('#genreFilter')).toHaveValue('');
  await expect(page.locator('#sortFilter')).toHaveValue('az');
  await expect(page.locator('#gameSearch')).toHaveValue('');
  await expect(page.locator('.legacy-genre-button[data-genre="Classic"]'))
    .toHaveAttribute('aria-pressed', 'false');
});

test('Catalog page renders legacy categories and local category selection works', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/catalog.html');
  await expect(page).toHaveTitle('BLOCK16 — Catalog');
  await expect(page.getByRole('heading', { name: 'Catalog', exact: true })).toBeVisible();
  await expect(page.locator('.catalog-category')).toHaveCount(9);
  await expect(page.getByRole('heading', { name: 'Avatar Items' })).toBeVisible();

  await page.getByRole('button', { name: 'Hat' }).click();
  await expect(page.locator('#selectedCategoryTitle')).toHaveText('Hat');
  await expect(page.locator('#catalogStatus')).toContainText('Hat selected');

  await page.getByRole('searchbox', { name: 'Find a category' }).fill('shirt');
  await expect(page.locator('.catalog-category')).toHaveCount(2);
  await expect(page.locator('#catalogEmpty')).toBeHidden();

  await page.locator('#catalogReset').click();
  await expect(page.locator('.catalog-category')).toHaveCount(9);
  await expect(page.locator('#catalogSelection')).toBeHidden();
  expect(pageErrors).toEqual([]);
});

test('Catalog navigation is linked from the homepage and Games page', async ({ page }) => {
  for (const path of ['/', '/games.html', '/catalog.html']) {
    await page.goto(path);
    await openMobileNavigation(page);
    await page.getByRole('link', { name: 'Catalog' }).click();
    await expect(page).toHaveURL(/\/catalog\.html$/);
    await expect(page).toHaveTitle('BLOCK16 — Catalog');
  }
});

test('archive gallery renders all three source-labelled images', async ({ page }) => {
  await page.goto('/games.html');

  const archive = page.locator('#legacyArchiveGrid');
  await expect(archive.locator('.legacy-archive-card')).toHaveCount(3);
  await expect(archive.locator('img')).toHaveCount(3);
  await expect(archive.locator('code')).toHaveCount(3);

  const imageSources = await archive.locator('img').evaluateAll(images =>
    images.map(image => image.getAttribute('src'))
  );
  expect(imageSources.every(source =>
    source && source.startsWith('https://raw.githubusercontent.com/stagekaden54-cloud/roblox-website/2016/')
  )).toBe(true);
});

test('mobile and desktop layouts do not create page-level horizontal overflow', async ({ page }) => {
  for (const path of ['/', '/games.html']) {
    await page.goto(path);
    await expect.poll(() => page.evaluate(() =>
      document.documentElement.scrollWidth <= document.documentElement.clientWidth
    )).toBe(true);
  }
});

test('Membership page uses modified legacy artwork and clearly disables purchases', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/membership.html');
  await openMobileNavigation(page);
  await expect(page).toHaveTitle('BLOCK16 — Membership');
  await expect(page.getByRole('heading', { name: 'BLOCK16 Membership' })).toBeVisible();
  await expect(page.locator('.membership-art-card')).toHaveCount(3);
  await expect(page.locator('.membership-art-card img')).toHaveCount(3);
  await expect(page.locator('.membership-notice')).toContainText('not active');
  await expect(page.getByRole('link', { name: 'Membership' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('button', { name: /purchase|subscribe|buy/i })).toHaveCount(0);

  const imageSources = await page.locator('.membership-art-card img').evaluateAll(images =>
    images.map(image => image.getAttribute('src'))
  );
  expect(imageSources).toEqual([
    '/assets/membership-artwork-blue.svg',
    '/assets/membership-artwork-silver.svg',
    '/assets/membership-artwork-gold.svg'
  ]);
  expect(pageErrors).toEqual([]);
});

test('Membership navigation is linked from all existing static pages', async ({ page }) => {
  for (const path of ['/', '/games.html', '/catalog.html', '/membership.html']) {
    await page.goto(path);
    await openMobileNavigation(page);
    await page.getByRole('link', { name: 'Membership' }).click();
    await expect(page).toHaveURL(/\/membership\.html$/);
    await expect(page).toHaveTitle('BLOCK16 — Membership');
  }
});

test('Membership layout does not overflow at desktop and mobile sizes', async ({ page }) => {
  await page.goto('/membership.html');
  await expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth <= document.documentElement.clientWidth
  )).toBe(true);
});

test('Original BLOCK16 artwork preview renders three independent SVG assets', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/brand-artwork.html');
  await expect(page).toHaveTitle('BLOCK16 — Original Artwork');
  await expect(page.getByRole('heading', { name: 'BLOCK16 Original Artwork' })).toBeVisible();
  await expect(page.locator('.brand-card')).toHaveCount(3);
  await expect(page.locator('.brand-status')).toContainText('No AI-generated images');

  const sources = await page.locator('.brand-card img').evaluateAll(images =>
    images.map(image => image.getAttribute('src'))
  );
  expect(sources).toEqual([
    '/assets/block16-original-mark.svg',
    '/assets/block16-original-icon.svg',
    '/assets/block16-original-builder-badge.svg'
  ]);

  for (const image of await page.locator('.brand-card img').all()) {
    await expect(image).toHaveJSProperty('complete', true);
    await expect.poll(() => image.evaluate(node => node.naturalWidth)).toBeGreaterThan(0);
  }
  expect(pageErrors).toEqual([]);
});

test('Original artwork preview stays within the viewport on desktop and mobile', async ({ page }) => {
  await page.goto('/brand-artwork.html');
  await expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth <= document.documentElement.clientWidth
  )).toBe(true);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth <= document.documentElement.clientWidth
  )).toBe(true);
});


test('email confirmation hash is exchanged for a BLOCK16 session and removed from the URL', async ({ page }) => {
  let confirmationPayload;
  await page.route('**/api/v1/auth/confirm', async route => {
    confirmationPayload = route.request().postDataJSON();
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
      user: { id: 'verified-user', email: 'verified@example.com' }
    }) });
  });
  await page.route('**/api/v1/me', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      user: { id: 'verified-user', email: 'verified@example.com' },
      profile: { username: 'verified_player', display_name: 'Verified Player', bio: '' }
    })
  }));

  await page.goto('/account.html#access_token=test-access-token-value&refresh_token=test-refresh-token-value&type=signup');
  await expect(page.locator('#profile')).toBeVisible();
  await expect(page.locator('#notice')).toHaveText('Email confirmed — you are now signed in.');
  await expect(page.locator('#profileEmail')).toHaveText('verified@example.com');
  await expect(page).toHaveURL(/\/account\.html$/);
  expect(confirmationPayload).toEqual({
    access_token: 'test-access-token-value',
    refresh_token: 'test-refresh-token-value'
  });
});

test('account page does not send incomplete confirmation fragments to the API', async ({ page }) => {
  let confirmationRequests = 0;
  await page.route('**/api/v1/auth/confirm', route => {
    confirmationRequests += 1;
    return route.fulfill({ status: 400, contentType: 'application/json', body: '{}' });
  });
  await page.goto('/account.html#access_token=only-an-access-token&type=signup');
  await expect(page.locator('#login')).toBeVisible();
  await expect(page.locator('#notice')).toContainText('incomplete or unsupported');
  await expect(page).toHaveURL(/\/account\.html$/);
  expect(confirmationRequests).toBe(0);
});
