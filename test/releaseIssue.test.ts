import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

const OLD_URL = 'https://github.com/o/r/releases/tag/v1.2.0';
const NEW_URL = 'https://github.com/o/r/releases/tag/v1.2.1';

Object.assign(process.env, {
  LINEAR_TEAM_ID: 'team',
  LINEAR_WORKSPACE: 'acme',
  LINEAR_ISSUE_TITLE: 'Release v1.2.1',
  LINEAR_ISSUE_BODY: "## What's Changed v1.2.1\n* fix(ABC-1234): one\n* fix(ABC-1234): two",
  LINEAR_ATTACHMENT_URL: NEW_URL,
  LINEAR_PREVIOUS_ATTACHMENT_URL: OLD_URL,
  LINEAR_LABEL_RELEASE_TAG: 'v1.2.1',
  LINEAR_LABEL_RELEASE_GROUP: 'releases',
});

const { hasNotes } = await import('../src/hasNotes');
const { upsertReleaseIssue } = await import('../src/upsertReleaseIssue');

const labels = async () => ({
  nodes: [
    { id: 'label-old', parentId: 'group' },
    { id: 'label-other', parentId: undefined },
  ],
});

let calls: Record<string, any[]>;
let issues: any[];

function fakeClient(): any {
  const record =
    (name: string, result: unknown = {}) =>
    async (...args: any[]) => {
      (calls[name] ??= []).push(args);
      return result;
    };

  return {
    issues: record('issues', { nodes: issues }),
    createIssue: record('createIssue', {
      issue: Promise.resolve({ id: 'created', identifier: 'ABC-10', url: 'u', description: '- [ ] QA', labels }),
    }),
    updateIssue: record('updateIssue'),
    attachmentLinkURL: record('attachmentLinkURL'),
    createComment: record('createComment'),
    createIssueRelation: record('createIssueRelation'),
    createIssueLabel: record('createIssueLabel', { issueLabel: Promise.resolve({ id: 'label-new' }) }),
    issueLabels: async ({ filter }: any) => ({ nodes: filter.isGroup ? [{ id: 'group', name: 'releases' }] : [] }),
    client: { rawRequest: async () => ({ data: { issue: { id: 'ticket' } } }) },
  };
}

beforeEach(() => {
  calls = {};
  issues = [{ id: 'release', identifier: 'ABC-9', title: 'Release v1.2.0', url: 'u', description: '- [ ] QA', labels }];
});

test('moves the issue to the new tag and appends the new notes', async () => {
  const result = await upsertReleaseIssue(fakeClient());

  assert.deepEqual(calls.issues[0][0].filter.attachments.some.url.in, [OLD_URL, NEW_URL]);
  assert.equal(calls.createIssue, undefined);
  assert.equal(calls.attachmentLinkURL[0][1], NEW_URL);
  assert.deepEqual(calls.updateIssue, [
    ['release', { title: 'Release v1.2.1' }],
    ['release', { addedLabelIds: ['label-new'], removedLabelIds: ['label-old'] }],
    [
      'release',
      {
        description:
          "- [ ] QA\n\n## What's Changed v1.2.1\n" +
          '* fix([ABC-1234](https://linear.app/acme/issue/ABC-1234/)): one\n' +
          '* fix([ABC-1234](https://linear.app/acme/issue/ABC-1234/)): two',
      },
    ],
  ]);
  assert.equal(result.title, 'Release v1.2.1');
});

test('links a ticket named twice only once', async () => {
  await upsertReleaseIssue(fakeClient());

  assert.equal(calls.createIssueRelation.length, 1);
  assert.equal(calls.createComment.length, 1);
});

test('a re-run does not append the notes or link the tickets again', async () => {
  issues[0].description =
    "- [ ] QA\n\n## What's Changed v1.2.1\n\n* fix([ABC-1234](<https://linear.app/x>)): one\n* fix([ABC-1234](<https://linear.app/x>)): two";
  await upsertReleaseIssue(fakeClient());

  assert.ok(calls.updateIssue.every(([, input]) => !('description' in input)));
  assert.equal(calls.createIssueRelation, undefined);
});

test('fails without writing when no issue or several issues match', async () => {
  for (const found of [[], [issues[0], issues[0]]]) {
    issues = found;
    await assert.rejects(upsertReleaseIssue(fakeClient()), /No issue has|Several issues have/);
  }
  assert.equal(calls.updateIssue, undefined);
  assert.equal(calls.createIssue, undefined);
});

test('recognizes notes after Linear has rewritten their Markdown', () => {
  const notes =
    "## What's Changed\n* fix: a by @dependabot[bot] in https://github.com/o/r/pull/1\n\n\n**Full Changelog**: https://github.com/o/r/compare/v1...v2";
  const saved =
    "- [ ] QA\n\n## What's Changed\n\n* fix: a by @dependabot\\[bot\\] in [https://github.com/o/r/pull/1](<https://github.com/o/r/pull/1>)\n\n**Full Changelog**: [https://github.com/o/r/compare/v1...v2](<https://github.com/o/r/compare/v1...v2>)";

  assert.ok(hasNotes(saved, notes));
  assert.ok(!hasNotes(saved, notes.replace('pull/1', 'pull/2')));
});

test('does not take a longer issue identifier for a shorter one', () => {
  assert.ok(!hasNotes('* fix ABC-12345', '* fix ABC-1234'));
});
