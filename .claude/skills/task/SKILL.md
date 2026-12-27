---
name: task
description: Take a business task from analysis to pull request
disable-model-invocation: true
---
Task: $ARGUMENTS

1. Analyze: restate the request as "You want: 1, 2, 3".
   List gaps, edge cases and your assumptions.
   Ask only about what would change the solution.
2. Plan: send the task and my answers to the `planner` agent.
   Show me its FULL plan, including all code. Do not summarize.
   STOP and wait for my approval. If I ask for changes,
   send them with the current plan back to `planner`.
3. Implement: if there are uncommitted changes, stop and ask.
   Otherwise, update `develop` and create a new branch from it:
   `feature/<short-task-name>`.
   Then give the approved plan to the `implementer` agent.
4. Review: give the plan to the `reviewer` agent.
   Send findings back to `implementer` (max 2 rounds).
5. Finalize: run tests and build. If they fail, stop and report.
   Commit, push the feature branch and open a PR with
   `gh pr create --base develop`. Give me the PR link.
   Never merge. Never push to `develop` or `main`.

Talk to me in Egyptian Arabic. Write code, commits and PRs in English.
