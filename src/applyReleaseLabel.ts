import { Issue, LinearClient } from '@linear/sdk';
import { getOrCreateReleaseTagLabel } from './labelManager';
import { LINEAR_LABEL_RELEASE_GROUP, LINEAR_LABEL_RELEASE_TAG, LINEAR_TEAM_ID } from './config';

/**
 * Put the release tag label on the issue, replacing the label of an earlier tag from the same group.
 * A failure is logged and does not fail the run.
 */
export async function applyReleaseLabel(linearClient: LinearClient, releaseIssue: Issue) {
  if (!LINEAR_LABEL_RELEASE_TAG) {
    return;
  }

  try {
    console.log(`🏷️  Processing release tag: ${LINEAR_LABEL_RELEASE_TAG}`);
    const label = await getOrCreateReleaseTagLabel(
      linearClient,
      LINEAR_TEAM_ID,
      LINEAR_LABEL_RELEASE_TAG,
      LINEAR_LABEL_RELEASE_GROUP,
    );

    const currentLabels = (await releaseIssue.labels()).nodes;

    await linearClient.updateIssue(releaseIssue.id, {
      addedLabelIds: [label.id],
      removedLabelIds: currentLabels
        .filter((current) => current.parentId === label.groupId && current.id !== label.id)
        .map((current) => current.id),
    });

    console.log(`✅ Added release tag label "${LINEAR_LABEL_RELEASE_TAG}" to issue ${releaseIssue.identifier}`);
  } catch (error) {
    console.error(`❌ Failed to add release tag label: ${error}`);
  }
}
