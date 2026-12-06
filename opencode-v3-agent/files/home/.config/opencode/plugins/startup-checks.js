export const StartupChecks = async ({ $ }) => {
  const run = async () => {
    let report = "[startup-checks] FAILED to run checks"
    try {
      // run-checks.sh writes ~/.config/sandbox-kit/startup-checks.report itself
      // (single source) and short-circuits when a recent report exists, so
      // repeated plugin invocations do not re-run the heavy checks.
      report = (await $`bash ~/.config/sandbox-kit/run-checks.sh`.text()).trim()
    } catch (e) {
      // report stays FAILED
    }
    return report
  }

  // Run checks immediately at startup so the report and TUI sidebar are
  // ready before the first user message (no lazy trigger needed).
  const reportPromise = run()

  return {
    "experimental.chat.system.transform": async (input, output) => {
      output.system.push(await reportPromise)
    },
  }
}
