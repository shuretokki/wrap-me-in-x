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
 * Keep one Studio panel up to date with our report queue.
 *
 * @param getOwner - Reads this window's setup owner ID, if present.
 * @returns Current queue, status and actions for review.
 */
export function createReports(getOwner: () => string | undefined) {
  let data = $state.raw<ReportsAnswer>();
  let status = $state("");
  let problem = $state("");
  let busy = $state(false);
  let loading = $state(false);
  let loadId = 0;

  async function load(owner: string) {
    const id = ++loadId;
    loading = true;
    const res = await readReports(owner);
    if (id !== loadId || owner !== getOwner()) {
      return;
    }
    loading = false;
    if (res.isErr()) {
      problem = res.error.message;
    } else {
      data = res.value;
      problem = "";
    }
  }

  $effect(() => {
    const owner = getOwner();
    data = undefined;
    status = "";
    problem = "";
    busy = false;
    loading = false;
    if (owner !== undefined) {
      void load(owner);
    }
  });

  async function act(task: CloseReport | { githubId: string }) {
    const owner = getOwner();
    if (owner === undefined || busy) {
      return false;
    }
    busy = true;
    status = "";
    problem = "";
    const decision = "outcome" in task;
    const res = decision
      ? await decideReport(owner, task)
      : await unblockAccount(owner, task.githubId);
    if (owner !== getOwner()) {
      return false;
    }
    if (res.isOk()) {
      status = decision
        ? OUTCOME_MESSAGES[task.outcome]
        : "Account unblocked.";
      await load(owner);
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
    reload() {
      const owner = getOwner();
      if (owner !== undefined) {
        void load(owner);
      }
    },
  };
}

export type Reports = ReturnType<typeof createReports>;
