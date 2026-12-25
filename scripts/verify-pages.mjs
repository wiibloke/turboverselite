const url = process.env.PAGE_URL;
if (!url) throw new Error('PAGE_URL is required.');

const delay = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

async function fetchPage(address) {
  for (let attempt = 0; attempt < 12; attempt++) {
    try {
      const response = await fetch(address, { redirect: 'follow' });
      if (response.ok) return response;
      if (attempt === 11)
        throw new Error(`${address}: HTTP ${response.status}`);
    } catch (error) {
      if (attempt === 11) throw error;
    }
    await delay(5000);
  }
  throw new Error(`Could not fetch ${address}`);
}

const page = await fetchPage(url);
const html = await page.text();
if (!html.includes('TURBO VERSE LITE')) {
  throw new Error('The deployed page does not contain the game title.');
}
const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
  .map((match) => match[1])
  .filter((value) => value && value.includes('/assets/'));
if (!assets.length)
  throw new Error('No built assets were found in the deployed page.');
for (const asset of new Set(assets)) {
  const address = new URL(asset, page.url);
  const response = await fetchPage(address);
  if (!response.headers.get('content-type')) {
    throw new Error(`${address}: missing content type`);
  }
  await response.body?.cancel();
}
console.log(`Verified ${page.url} and ${new Set(assets).size} built assets.`);
