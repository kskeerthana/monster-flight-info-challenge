import { test, expect } from '@playwright/test';
import { endpoint, headers } from '../src/payload';

test('protects form, handles failure and confirms retry', async ({page}) => {
  const email = process.env['TEST_EMAIL'];
  const password = process.env['TEST_PASSWORD'];
  if (!email || !password) throw new Error('Set TEST_EMAIL and TEST_PASSWORD for Firebase Auth');
  let attempts = 0;
  await page.route(endpoint, async route => {
    const request = route.request();
    expect(request.headers()).toMatchObject(headers);
    expect(request.headers()["token"]).toBeTruthy();
    expect(request.method()).toBe('POST');
    expect(request.postDataJSON()).toEqual({
      airline:'Delta', flightNumber:'0012', arrivalDate:'2027-02-01',
      arrivalTime:'00:05', numOfGuests:2
    });
    await route.fulfill({status: ++attempts === 1 ? 500 : 200, body:'test'});
  });
  await page.goto('/flight');
  await expect(page).toHaveURL(/login$/);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', {exact:true}).fill(password);
  await page.getByRole('button', {name:/Sign in/}).click();
  const submit = page.getByRole('button', {name:/Submit flight/});
  await submit.click();
  await expect(page.getByRole('alert')).toContainText('correct');
  expect(attempts).toBe(0);
  await page.getByLabel('Airline').fill('Delta');
  await page.getByLabel('Flight number').fill('0012');
  await page.getByLabel('Arrival date').fill('2027-02-01');
  await page.locator('#time-picker').click();
  await page.getByRole('button', {name:'AM', exact:true}).click();
  await page.getByRole('button', {name:'Hour 12'}).click();
  await page.getByRole('button', {name:'Minute 05'}).click();
  await page.getByText('Done').click();
  await page.getByLabel('Number of guests').fill('2');
  await submit.click();
  await expect(page.getByRole('alert')).toContainText('couldn’t confirm');
  await expect(page.getByLabel('Flight number')).toHaveValue('0012');
  await submit.click();
  await expect(page.getByRole('status')).toContainText('Flight details received');
  expect(attempts).toBe(2);
  await page.getByText('Sign out').click();
  await expect(page).toHaveURL(/login$/);
});
