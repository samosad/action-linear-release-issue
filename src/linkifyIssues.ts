import { LINEAR_ISSUE_REGEX, LINEAR_WORKSPACE } from './config';

export function linkifyIssues(text: string) {
  return text.replace(LINEAR_ISSUE_REGEX, `[$1](https://linear.app/${LINEAR_WORKSPACE}/issue/$1/)`);
}
