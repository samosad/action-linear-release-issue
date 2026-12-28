import { LinearClient } from '@linear/sdk';
import { applyReleaseLabel } from './applyReleaseLabel';
import { hasNotes } from './hasNotes';
import { linkIssues } from './linkIssues';
import { linkifyIssues } from './linkifyIssues';
import {
  LINEAR_ATTACHMENT_URL,
  LINEAR_ISSUE_BODY,
  LINEAR_ISSUE_TITLE,
  LINEAR_PREVIOUS_ATTACHMENT_URL,
  LINEAR_TEAM_ID,
  LINEAR_TEMPLATE_ID,
} from './config';

/**
 * Find the issue by the URL attached to it, because people rename release issues. The current URL
 * counts together with the previous one: a re-run may find it already attached.
 */
async function findReleaseIssue(linearClient: LinearClient) {
  const urls = [LINEAR_PREVIOUS_ATTACHMENT_URL, LINEAR_ATTACHMENT_URL].filter(Boolean);

  if (!urls.length) {
    return undefined;
  }

  const { nodes } = await linearClient.issues({
    filter: {
      team: { id: { eq: LINEAR_TEAM_ID } },
      attachments: { some: { url: { in: urls } } },
    },
    first: 2,
  });

  if (nodes.length > 1) {
    throw new Error(`Several issues have ${urls.join(' or ')} attached`);
  }

  if (!nodes.length && LINEAR_PREVIOUS_ATTACHMENT_URL) {
    throw new Error(`No issue has ${urls.join(' or ')} attached`);
  }

  return nodes[0];
}

async function createReleaseIssue(linearClient: LinearClient) {
  const response = await linearClient.createIssue({
    teamId: LINEAR_TEAM_ID,
    title: LINEAR_ISSUE_TITLE,
    templateId: LINEAR_TEMPLATE_ID,
  });

  const releaseIssue = await response.issue;

  if (!releaseIssue) {
    throw new Error('Issue not found');
  }

  return releaseIssue;
}

export async function upsertReleaseIssue(linearClient: LinearClient) {
  const existingIssue = await findReleaseIssue(linearClient);
  const releaseIssue = existingIssue ?? (await createReleaseIssue(linearClient));

  console.log(`\n🚢 ${existingIssue ? 'Found' : 'Created'} release issue:`);
  console.log(releaseIssue.identifier);
  console.log(releaseIssue.title);
  console.log(releaseIssue.url);

  // The link goes first: a re-run after a partial failure finds the issue by it.
  if (LINEAR_ATTACHMENT_URL) {
    await linearClient.attachmentLinkURL(releaseIssue.id, LINEAR_ATTACHMENT_URL, {
      title: LINEAR_ISSUE_TITLE,
    });
  }

  if (existingIssue) {
    await linearClient.updateIssue(releaseIssue.id, { title: LINEAR_ISSUE_TITLE });
  }

  await applyReleaseLabel(linearClient, releaseIssue);

  const description = releaseIssue.description ?? '';

  if (existingIssue && hasNotes(description, LINEAR_ISSUE_BODY)) {
    console.log('\n🚢 The issue already has these notes');
  } else if (LINEAR_ISSUE_BODY) {
    await linearClient.updateIssue(releaseIssue.id, {
      description: `${description.trimEnd()}\n\n${linkifyIssues(LINEAR_ISSUE_BODY)}`,
    });
    await linkIssues(linearClient, releaseIssue);
  }

  return { url: releaseIssue.url, identifier: releaseIssue.identifier, title: LINEAR_ISSUE_TITLE };
}
