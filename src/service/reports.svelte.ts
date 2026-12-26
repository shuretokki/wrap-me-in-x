import type {
  CloseReport,
  ReportsAnswer,
} from "#boundary/api-contract.ts";
import {
  decideReport,
  readReports,
  unblockAccount,
} from "#boundary/reports.ts";

const OUTCOME_MESSAGES = {
  dismissed: "Report dismissed.",
  "taken-down": "Page taken down.",
  blocked: "Account blocked.",
};

/**
 * Keep our admin page up to date with reports and blocks.
 *
 * @param owner - Account that this window shows.
 * @returns Current queue, status and actions for review.
 */
export function createReports(owner: string) {
  let data = $state.raw<ReportsAnswer>();
  let status = $state("");
  let problem = $state("");
  let busy = $state(false);
  let loading = $state(false);

  async function load() {
    loading = true;
    const res = await readReports(owner);
    loading = false;
    if (res.isErr()) {
      problem = res.error.message;
    } else {
      data = res.value;
      problem = "";
    }
  }

  async function act(task: CloseReport | { githubId: string }) {
    if (busy) {
      return false;
    }
    busy = true;
    status = "";
    problem = "";
    const decision = "outcome" in task;
    const res = decision
      ? await decideReport(owner, task)
      : await unblockAccount(owner, task.githubId);
    if (res.isOk()) {
      status = decision
        ? OUTCOME_MESSAGES[task.outcome]
        : "Account unblocked.";
      await load();
    } else {
      problem = res.error.message;
    }
    busy = false;
    return res.isOk();
  }

  return {
    get data() {
      return data;
    },
    get status() {
      return status;
    },
    get problem() {
      return problem;
    },
    get busy() {
      return busy;
    },
    get loading() {
      return loading;
    },
    act,
    load,
  };
}

export type Reports = ReturnType<typeof createReports>;
