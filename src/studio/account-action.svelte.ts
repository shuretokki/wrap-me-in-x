/**
 * Prevent concurrent actions across account controls.
 *
 * If an action returns true, controls stay busy during navigation.
 *
 * @param onStart - Callback that clears feedback before each action.
 * @returns Status text and a function that skips calls while busy.
 */
export function createAccountAction(onStart: () => void) {
  let working = $state<string>();

  async function run(
    text: string,
    task: () => Promise<boolean | void>,
  ) {
    if (working !== undefined) {
      return;
    }
    working = text;
    let leave = false;
    try {
      onStart();
      leave = (await task()) === true;
    } finally {
      if (!leave) {
        working = undefined;
      }
    }
  }

  return {
    get working() {
      return working;
    },
    run,
  };
}
