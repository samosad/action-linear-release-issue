import assert from 'node:assert/strict';
import { test } from 'node:test';

const URL = 'https://github.com/o/r/releases/tag/v1.2.0';

Object.assign(process.env, {
  LINEAR_TEAM_ID: 'team',
  LINEAR_WORKSPACE: 'acme',
  LINEAR_ISSUE_TITLE: 'Release v1.2.0',
  LINEAR_ISSUE_BODY: '* fix: one',
  LINEAR_ATTACHMENT_URL: URL,
});

const { upsertReleaseIssue } = await import('../src/upsertReleaseIssue');

function fakeClient(existing: any[], template = '- [ ] QA') {
  const calls: string[] = [];
  const created = { id: 'created', identifier: 'ABC-10', description: template };
  const client: any = {
    issues: async () => ({ nodes: existing }),
    createIssue: async () => (calls.push('create'), { issue: Promise.resolve(created) }),
    attachmentLinkURL: async (id: string, url: string) => calls.push(`attach ${id} ${url}`),
    updateIssue: async (id: string, input: any) => calls.push(`update ${id} ${JSON.stringify(input)}`),
  };
  return { client, calls };
}

test('creates an issue and attaches the link before the notes', async () => {
  const { client, calls } = fakeClient([]);
  await upsertReleaseIssue(client);

  assert.deepEqual(calls, [
    'create',
    `attach created ${URL}`,
    'update created {"description":"- [ ] QA\\n\\n* fix: one"}',
  ]);
});

test('does not create a second issue for the same link', async () => {
  const { client, calls } = fakeClient([{ id: 'old', identifier: 'ABC-9', description: '- [ ] QA\n\n* fix: one' }]);
  const { identifier } = await upsertReleaseIssue(client);

  assert.equal(identifier, 'ABC-9');
  assert.deepEqual(calls, [`attach old ${URL}`, 'update old {"title":"Release v1.2.0"}']);
});

test('adds the notes to a new issue even when its template has the same text', async () => {
  const { client, calls } = fakeClient([], '* fix: one');
  await upsertReleaseIssue(client);

  assert.equal(calls.at(-1), 'update created {"description":"* fix: one\\n\\n* fix: one"}');
});
