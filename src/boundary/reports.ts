import { call } from "./account";
import { moderationAnswer, reportsAnswer } from "./api-contract";
import type { CloseReport } from "./api-contract";

const REPORTS_PATH = "/api/moderation";

/**
 * Read reports and publishing blocks for our setup owner.
 *
 * @param owner - Account that this window shows.
 * @returns Reports and blocks, or a request error.
 */
export const readReports = (owner: string) =>
  call(REPORTS_PATH, reportsAnswer, { owner });

/**
 * Apply a decision about one report.
 *
 * @param owner - Account that this window shows.
 * @param decision - Report ID, outcome and optional reason.
 * @returns Confirmation or a request error.
 */
export const decideReport = (owner: string, decision: CloseReport) =>
  call(REPORTS_PATH, moderationAnswer, {
    method: "POST",
    owner,
    body: JSON.stringify(decision),
  });

/**
 * Remove a person's publishing block.
 *
 * @param owner - Account that this window shows.
 * @param githubId - GitHub account number to unblock.
 * @returns Confirmation or a request error.
 */
export const unblockAccount = (owner: string, githubId: string) =>
  call(REPORTS_PATH, moderationAnswer, {
    method: "DELETE",
    owner,
    body: JSON.stringify({ githubId }),
  });
