const to = document.getElementById('to');
const subject = document.getElementById('subject');
const body = document.getElementById('body');
const status = document.getElementById('status');

async function initialize() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const title = tab?.title || 'Apartment inquiry';
    const url = tab?.url && /^https?:\/\//.test(tab.url) ? tab.url : '';
    document.getElementById('listing').textContent = title;
    const { draft } = await chrome.storage.local.get('draft');
    if (draft && draft.source === url) {
      to.value = draft.to || '';
      subject.value = draft.subject || '';
      body.value = draft.body || '';
    } else {
      subject.value = `Apartment inquiry: ${title}`.slice(0, 300);
      body.value = `Hello,\n\nI'm interested in this apartment${url ? `: ${url}` : '.'}\n\nCould you confirm current availability, lease terms, total monthly fees, pet policy and parking options?\n\nThank you!`;
    }
    document.getElementById('compose').addEventListener('submit', async event => {
      event.preventDefault();
      try {
        await chrome.storage.local.set({ draft: { source: url, to: to.value.trim(), subject: subject.value, body: body.value } });
        const params = new URLSearchParams({ view: 'cm', fs: '1', to: to.value.trim(), su: subject.value, body: body.value });
        await chrome.tabs.create({ url: `https://mail.google.com/mail/u/0/?${params}` });
        status.textContent = 'Draft opened in Gmail. Delivery is not confirmed.';
      } catch { status.textContent = 'Could not open Gmail. Please try again.'; }
    });
  } catch { status.textContent = 'Could not read the current tab. Reopen the extension on a listing page.'; }
}
initialize();