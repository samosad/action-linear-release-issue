# 🚢 action-linear-release-issue

Creates Linear issues for GitHub releases.

- This GitHub action can be used to create a Linear issue for each new release in a GitHub project.
- It will take the changelog from the GitHub release body and append it to the created Linear issue description.
- It will try to find related Linear issues in the release body and link them to the created Linear issue.
- It will attach a GitHub release link to the created Linear issue.
- For the best results, use [Linear issue templates](https://linear.app/docs/issue-templates). You can set the issue assignee, status, labels, etc., via the template.
- Optionally, it can add a specified label to a Linear issue as a part of a label group. By default, label group name is "tag".

## Prerequisites

- You need to get a [Linear API key](https://linear.app/settings/api) and save it to your GitHub project secrets.
- You need to get the `teamId` for a Linear team where issues will be created. You can get the list of teams for your workspace in the [Linear API GraphQL explorer](https://studio.apollographql.com/public/Linear-API/variant/current/explorer?explorerURLState=N4IgJg9gxgrgtgUwHYBcQC4QEcYIE4CeABACoICGcAzkcADpJFEoXW0NNNIRgI32NOTAJZgOQokkoJxTAL7iFSOSDlA). (Use the API key for the Authorization header)

## Example GitHub workflow

In your GitHub project, create a new workflow file, for example: `.github/workflows/linear_release.yml`

> [!IMPORTANT]
>
> - You **must** use [GitHub Actions secrets](https://docs.github.com/en/actions/security-guides/using-secrets-in-github-actions) to store `LINEAR_API_KEY`.
> - You can use [GitHub Actions variables](https://docs.github.com/en/actions/learn-github-actions/variables) to store `LINEAR_TEAM_ID`, `LINEAR_WORKSPACE`, `LINEAR_TEMPLATE_ID`. Or just hardcode values in the workflow file.

```yaml
name: Create Release issue in Linear

on:
  release:
    types: [created]

jobs:
  create_linear_release:
    runs-on: ubuntu-latest

    steps:
      - name: Create issue
        id: create_issue
        uses: samosad/action-linear-release-issue@v2
        with:
          linear-api-key: ${{ secrets.LINEAR_API_KEY }}
          linear-team-id: ${{ vars.LINEAR_TEAM_ID }}
          linear-workspace: ${{ vars.LINEAR_WORKSPACE }}
          linear-template-id: ${{ vars.LINEAR_TEMPLATE_ID }}
          linear-issue-title: 'Release ${{ github.event.release.tag_name }}'
          linear-issue-body: ${{ github.event.release.body }}
          linear-attachment-url: ${{ github.event.release.html_url }}
          linear-label-release-tag: ${{ github.event.release.tag_name }}
          linear-label-release-group: ${{ vars.LINEAR_RELEASE_GROUP }}
```

## Update an existing issue

If an issue in the team already has `linear-attachment-url` attached, the action updates it instead of creating a second one, so a failed run can be repeated.

To move an issue to a new URL, pass the one attached to it now as `linear-previous-attachment-url`. The run fails if no issue has either URL attached.

An existing issue gets the new title and link, and `linear-label-release-tag` replaces the label it had from the `linear-label-release-group` group. `linear-issue-body` is appended to the description, and the Linear issues it names are linked, unless the description already contains it.

For example, a release that is still being tested picks up more changes under a new tag:

```yaml
- uses: samosad/action-linear-release-issue@v2
  with:
    linear-api-key: ${{ secrets.LINEAR_API_KEY }}
    linear-team-id: ${{ vars.LINEAR_TEAM_ID }}
    linear-workspace: ${{ vars.LINEAR_WORKSPACE }}
    linear-issue-title: 'Release v1.2.1'
    linear-issue-body: ${{ steps.notes.outputs.body }}
    linear-attachment-url: https://github.com/owner/repo/releases/tag/v1.2.1
    linear-previous-attachment-url: https://github.com/owner/repo/releases/tag/v1.2.0
    linear-label-release-tag: v1.2.1
    linear-label-release-group: ${{ vars.LINEAR_RELEASE_GROUP }}
```

## Outputs

You can use outputs created by this action in other actions. For example, to send a Slack notification about the created Linear issue, you can use the following command:

```shell
curl -X POST -d '{"text": "Release task created: ${{ steps.create_issue.outputs.linear-release-issue-url }}"}' ${{ vars.SLACK_WEBHOOK_URL }}
```

Available outputs are defined in `action.yml` file.
