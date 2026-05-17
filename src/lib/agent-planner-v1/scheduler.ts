import {
  agentPlannerV1InputSchema,
  agentPlannerV1OutputSchema,
  type AgentPlannerV1Input,
  type AgentPlannerV1Output,
  type HardConstraintResults,
  type PlannerTaskInput,
  type RankingVector,
  type ScheduledEntry,
  type TaskTrace,
  type TradeoffDecision,
} from "./schema.ts";

type NormalizedBlock = {
  id: string;
  label: string;
  startMs: number;
  endMs: number;
};

type Candidate = {
  task: PlannerTaskInput;
  ranking: RankingVector;
};

const RECOMPUTE_TRIGGERS: AgentPlannerV1Output["recompute_triggers"] = [
  "new_task_added",
  "task_completed",
  "task_skipped",
  "task_failed",
  "deadline_changed",
  "manual_recompute",
  "user_state_updated",
];

const URGENT_DEADLINE_THRESHOLD_MINUTES = 180;
const WEAK_STATE_MATCH_THRESHOLD = 3;

function invariant(condition: boolean, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function parseMs(value: string): number {
  const parsed = new Date(value).getTime();
  invariant(!Number.isNaN(parsed), `Invalid datetime "${value}".`);
  return parsed;
}

function isoDay(value: string): string {
  return value.slice(0, 10);
}

function minutesBetween(startMs: number, endMs: number): number {
  return Math.floor((endMs - startMs) / 60000);
}

function addMinutes(startMs: number, minutes: number): number {
  return startMs + minutes * 60000;
}

function toIso(ms: number): string {
  return new Date(ms).toISOString();
}

function normalizeBlocks(input: AgentPlannerV1Input): NormalizedBlock[] {
  const blocks = input.time_blocks
    .map((block) => ({
      id: block.id,
      label: block.label,
      startMs: parseMs(block.start),
      endMs: parseMs(block.end),
      startIsoDay: isoDay(block.start),
      endIsoDay: isoDay(block.end),
    }))
    .sort((left, right) => left.startMs - right.startMs || left.id.localeCompare(right.id));

  const seen = new Set<string>();
  blocks.forEach((block, index) => {
    invariant(!seen.has(block.id), `Duplicate time block id "${block.id}".`);
    seen.add(block.id);
    invariant(block.startMs < block.endMs, `Time block "${block.id}" must end after it starts.`);
    invariant(block.startIsoDay === input.date, `Time block "${block.id}" start must stay on ${input.date}.`);
    invariant(block.endIsoDay === input.date, `Time block "${block.id}" end must stay on ${input.date}.`);

    const previous = blocks[index - 1];
    if (previous) {
      invariant(previous.endMs <= block.startMs, `Time block "${block.id}" overlaps time block "${previous.id}".`);
    }
  });

  return blocks.map(({ startIsoDay: _startIsoDay, endIsoDay: _endIsoDay, ...rest }) => rest);
}

function buildDescendantCounts(taskMap: Map<string, PlannerTaskInput>): Map<string, number> {
  const dependents = new Map<string, string[]>();
  taskMap.forEach((task) => {
    task.dependency.forEach((dependencyId) => {
      const list = dependents.get(dependencyId) ?? [];
      list.push(task.id);
      dependents.set(dependencyId, list);
    });
  });

  const visiting = new Set<string>();
  const descendants = new Map<string, Set<string>>();

  function visit(taskId: string): Set<string> {
    if (descendants.has(taskId)) {
      return descendants.get(taskId) as Set<string>;
    }

    invariant(!visiting.has(taskId), `Cyclic dependency detected at task "${taskId}".`);
    visiting.add(taskId);

    const result = new Set<string>();
    for (const dependentId of dependents.get(taskId) ?? []) {
      result.add(dependentId);
      visit(dependentId).forEach((descendantId) => result.add(descendantId));
    }

    visiting.delete(taskId);
    descendants.set(taskId, result);
    return result;
  }

  Array.from(taskMap.keys()).sort().forEach((taskId) => {
    visit(taskId);
  });

  return new Map(Array.from(taskMap.keys()).map((taskId) => [taskId, descendants.get(taskId)?.size ?? 0]));
}

export function assertPlannerTaskDependencies(tasks: PlannerTaskInput[]): void {
  const taskMap = new Map<string, PlannerTaskInput>();
  tasks.forEach((task) => {
    invariant(!taskMap.has(task.id), `Duplicate task id "${task.id}".`);
    taskMap.set(task.id, { ...task, dependency: [...task.dependency] });
  });

  taskMap.forEach((task) => {
    task.dependency.forEach((dependencyId) => {
      invariant(taskMap.has(dependencyId), `Task "${task.id}" depends on unknown task "${dependencyId}".`);
      invariant(dependencyId !== task.id, `Task "${task.id}" cannot depend on itself.`);
    });
  });

  buildDescendantCounts(taskMap);
}

function validateInput(input: AgentPlannerV1Input): {
  nowMs: number;
  blocks: NormalizedBlock[];
  descendantCounts: Map<string, number>;
} {
  const parsed = agentPlannerV1InputSchema.parse(input);
  const nowMs = parseMs(parsed.now);
  invariant(isoDay(parsed.now) === parsed.date, `now must stay on ${parsed.date}.`);

  const blocks = normalizeBlocks(parsed);
  assertPlannerTaskDependencies(parsed.tasks);
  const taskMap = new Map<string, PlannerTaskInput>(parsed.tasks.map((task) => [task.id, { ...task, dependency: [...task.dependency] }]));

  parsed.completed_task_ids.forEach((taskId) => {
    invariant(taskMap.has(taskId), `completed_task_ids contains unknown task "${taskId}".`);
  });

  return {
    nowMs,
    blocks,
    descendantCounts: buildDescendantCounts(taskMap),
  };
}

function buildHardConstraintResults(
  task: PlannerTaskInput,
  input: AgentPlannerV1Input,
  satisfiedTaskIds: Set<string>,
  blocks: NormalizedBlock[],
  nowMs: number,
): HardConstraintResults {
  return {
    dependencies_completed: task.dependency.every((dependencyId) => satisfiedTaskIds.has(dependencyId)),
    duration_fits_available_time_block: blocks.some(
      (block) => Math.max(0, minutesBetween(Math.max(block.startMs, nowMs), block.endMs)) >= task.duration,
    ),
    focus_rule_passed: task.focus_requirement <= input.user_state.current_focus_capacity,
    reasoning_rule_passed: task.reasoning_requirement <= input.user_state.current_reasoning_capacity,
    neural_arousal_rule_passed: task.neural_arousal_requirement <= input.user_state.current_neural_arousal,
  };
}

function stateMatchGap(task: PlannerTaskInput, input: AgentPlannerV1Input): number {
  return (
    input.user_state.current_focus_capacity -
    task.focus_requirement +
    (input.user_state.current_reasoning_capacity - task.reasoning_requirement) +
    (input.user_state.current_neural_arousal - task.neural_arousal_requirement)
  );
}

function buildRankingVector(
  task: PlannerTaskInput,
  input: AgentPlannerV1Input,
  descendantCounts: Map<string, number>,
  block: NormalizedBlock,
  cursorMs: number,
): RankingVector {
  return {
    deadline_pressure: Math.max(0, minutesBetween(cursorMs, parseMs(task.deadline))),
    dependency_unlocking_priority: descendantCounts.get(task.id) ?? 0,
    state_match_quality: stateMatchGap(task, input),
    duration_fit: Math.max(0, minutesBetween(cursorMs, block.endMs) - task.duration),
    stable_tiebreaker: task.id,
  };
}

function compareCandidates(left: Candidate, right: Candidate): number {
  return (
    left.ranking.deadline_pressure - right.ranking.deadline_pressure ||
    right.ranking.dependency_unlocking_priority - left.ranking.dependency_unlocking_priority ||
    left.ranking.state_match_quality - right.ranking.state_match_quality ||
    left.ranking.duration_fit - right.ranking.duration_fit ||
    left.ranking.stable_tiebreaker.localeCompare(right.ranking.stable_tiebreaker)
  );
}

function buildConflict(
  type: TradeoffDecision["type"],
  task: PlannerTaskInput,
  competingTask: PlannerTaskInput | null,
  explanation: string,
): TradeoffDecision {
  const options: Record<TradeoffDecision["type"], string[]> = {
    deadline_vs_state_match: ["deadline_first", "state_first", "update_state"],
    dependency_vs_state_match: ["unlock_first", "state_first", "update_state"],
    duration_vs_deadline: ["split_task_manually", "do_smaller_complete_task", "extend_time_block"],
  };

  return {
    type,
    task_id: task.id,
    competing_task_id: competingTask?.id ?? null,
    options: options[type],
    explanation,
  };
}

function buildTrace(
  task: PlannerTaskInput,
  outcome: TaskTrace["outcome"],
  hard: HardConstraintResults,
  explanation: string,
  ranking: RankingVector | null = null,
  failureReasons: string[] = [],
): TaskTrace {
  return {
    task_id: task.id,
    outcome,
    hard_constraint_results: hard,
    failure_reasons: failureReasons,
    ranking_vector: ranking,
    explanation,
  };
}

function appendTrace(traceMap: Map<string, TaskTrace>, trace: TaskTrace): void {
  traceMap.set(trace.task_id, trace);
}

function buildDurationConflict(
  tasks: PlannerTaskInput[],
  input: AgentPlannerV1Input,
  satisfiedTaskIds: Set<string>,
  blocks: NormalizedBlock[],
  currentBlock: NormalizedBlock,
  cursorMs: number,
): { conflict: TradeoffDecision; traces: TaskTrace[] } | null {
  const remainingMinutes = Math.max(0, minutesBetween(cursorMs, currentBlock.endMs));
  const eligible = tasks
    .map((task) => ({
      task,
      hard: buildHardConstraintResults(task, input, satisfiedTaskIds, blocks, cursorMs),
      deadlinePressure: Math.max(0, minutesBetween(cursorMs, parseMs(task.deadline))),
    }))
    .filter(
      ({ hard }) =>
        hard.dependencies_completed &&
        hard.focus_rule_passed &&
        hard.reasoning_rule_passed &&
        hard.neural_arousal_rule_passed,
    )
    .filter(({ task }) => task.duration > remainingMinutes)
    .sort((left, right) => left.deadlinePressure - right.deadlinePressure || left.task.id.localeCompare(right.task.id));

  const urgent = eligible[0];
  if (!urgent || urgent.deadlinePressure > URGENT_DEADLINE_THRESHOLD_MINUTES) {
    return null;
  }

  const smallerAlternative =
    tasks
      .filter((task) => task.id !== urgent.task.id && task.duration <= remainingMinutes)
      .sort((left, right) => left.id.localeCompare(right.id))[0] ?? null;

  const explanation = `Urgent task "${urgent.task.title}" cannot fit the current time block without a user tradeoff.`;
  return {
    conflict: buildConflict("duration_vs_deadline", urgent.task, smallerAlternative, explanation),
    traces: [
      buildTrace(urgent.task, "conflict", urgent.hard, explanation),
      ...(smallerAlternative
        ? [
            buildTrace(
              smallerAlternative,
              "deferred",
              buildHardConstraintResults(smallerAlternative, input, satisfiedTaskIds, blocks, cursorMs),
              "Deferred until the urgent duration tradeoff is resolved.",
            ),
          ]
        : []),
    ],
  };
}

function buildRankingConflict(
  top: Candidate,
  others: Candidate[],
  input: AgentPlannerV1Input,
  satisfiedTaskIds: Set<string>,
  blocks: NormalizedBlock[],
  nowMs: number,
): { conflict: TradeoffDecision; traces: TaskTrace[] } | null {
  const topHard = buildHardConstraintResults(top.task, input, satisfiedTaskIds, blocks, nowMs);

  const perfectStateMatch = others.find((candidate) => candidate.ranking.state_match_quality === 0);
  if (
    top.ranking.deadline_pressure <= URGENT_DEADLINE_THRESHOLD_MINUTES &&
    top.ranking.state_match_quality >= WEAK_STATE_MATCH_THRESHOLD &&
    perfectStateMatch &&
    perfectStateMatch.ranking.deadline_pressure > URGENT_DEADLINE_THRESHOLD_MINUTES
  ) {
    const explanation = `Urgent task "${top.task.title}" has weaker state match than "${perfectStateMatch.task.title}".`;
    return {
      conflict: buildConflict("deadline_vs_state_match", top.task, perfectStateMatch.task, explanation),
      traces: [
        buildTrace(top.task, "conflict", topHard, explanation, top.ranking),
        buildTrace(
          perfectStateMatch.task,
          "conflict",
          buildHardConstraintResults(perfectStateMatch.task, input, satisfiedTaskIds, blocks, nowMs),
          "Competing excellent state-match task requires user tradeoff.",
          perfectStateMatch.ranking,
        ),
      ],
    };
  }

  const betterStateMatch = others.find(
    (candidate) =>
      top.ranking.dependency_unlocking_priority > candidate.ranking.dependency_unlocking_priority &&
      candidate.ranking.state_match_quality < top.ranking.state_match_quality,
  );
  if (betterStateMatch) {
    const explanation = `Dependency-unlocking task "${top.task.title}" conflicts with better state match task "${betterStateMatch.task.title}".`;
    return {
      conflict: buildConflict("dependency_vs_state_match", top.task, betterStateMatch.task, explanation),
      traces: [
        buildTrace(top.task, "conflict", topHard, explanation, top.ranking),
        buildTrace(
          betterStateMatch.task,
          "conflict",
          buildHardConstraintResults(betterStateMatch.task, input, satisfiedTaskIds, blocks, nowMs),
          "Better state-match alternative requires user tradeoff.",
          betterStateMatch.ranking,
        ),
      ],
    };
  }

  return null;
}

export function runAgentPlannerV1(input: AgentPlannerV1Input): AgentPlannerV1Output {
  const parsed = agentPlannerV1InputSchema.parse(input);
  const { nowMs, blocks, descendantCounts } = validateInput(parsed);
  const satisfiedTaskIds = new Set(parsed.completed_task_ids);
  const scheduled = new Map<string, ScheduledEntry>();
  const traceMap = new Map<string, TaskTrace>();
  const conflicts: TradeoffDecision[] = [];
  const unschedulableTaskIds = new Set<string>();

  const remainingTasks = (): PlannerTaskInput[] =>
    parsed.tasks.filter((task) => !satisfiedTaskIds.has(task.id) && !scheduled.has(task.id));

  for (const block of blocks) {
    let cursorMs = Math.max(block.startMs, nowMs);
    if (cursorMs >= block.endMs) {
      continue;
    }

    while (cursorMs < block.endMs) {
      const unscheduledTasks = remainingTasks();
      if (unscheduledTasks.length === 0) {
        break;
      }

      const durationConflict = buildDurationConflict(
        unscheduledTasks,
        parsed,
        satisfiedTaskIds,
        blocks,
        block,
        cursorMs,
      );
      if (durationConflict) {
        conflicts.push(durationConflict.conflict);
        durationConflict.traces.forEach((trace) => appendTrace(traceMap, trace));
        break;
      }

      const candidates: Candidate[] = [];
      for (const task of unscheduledTasks) {
        const hard = buildHardConstraintResults(task, parsed, satisfiedTaskIds, blocks, cursorMs);
        const failureReasons: string[] = [];
        if (!hard.duration_fits_available_time_block) {
          failureReasons.push("duration_does_not_fit_available_block");
        }
        if (!hard.focus_rule_passed) {
          failureReasons.push("focus_requirement_exceeds_current_capacity");
        }
        if (!hard.reasoning_rule_passed) {
          failureReasons.push("reasoning_requirement_exceeds_current_capacity");
        }
        if (!hard.neural_arousal_rule_passed) {
          failureReasons.push("neural_arousal_requirement_exceeds_current_capacity");
        }

        if (failureReasons.length > 0) {
          if (!traceMap.has(task.id)) {
            appendTrace(traceMap, buildTrace(task, "unschedulable", hard, "Rejected by hard constraints before ranking.", null, failureReasons));
            unschedulableTaskIds.add(task.id);
          }
          continue;
        }

        if (!hard.dependencies_completed) {
          continue;
        }

        if (minutesBetween(cursorMs, block.endMs) < task.duration) {
          continue;
        }

        candidates.push({
          task,
          ranking: buildRankingVector(task, parsed, descendantCounts, block, cursorMs),
        });
      }

      candidates.sort(compareCandidates);
      if (candidates.length === 0) {
        break;
      }

      const [top, ...others] = candidates;
      const rankingConflict = buildRankingConflict(top, others, parsed, satisfiedTaskIds, blocks, cursorMs);
      if (rankingConflict) {
        conflicts.push(rankingConflict.conflict);
        rankingConflict.traces.forEach((trace) => appendTrace(traceMap, trace));
        break;
      }

      const hard = buildHardConstraintResults(top.task, parsed, satisfiedTaskIds, blocks, cursorMs);
      const entry: ScheduledEntry = {
        task_id: top.task.id,
        title: top.task.title,
        block_id: block.id,
        start: toIso(cursorMs),
        end: toIso(addMinutes(cursorMs, top.task.duration)),
        queue_position: scheduled.size + 1,
        explanation: `Scheduled in ${block.label} after passing hard constraints and winning the explicit ranking pipeline.`,
      };

      scheduled.set(top.task.id, entry);
      satisfiedTaskIds.add(top.task.id);
      appendTrace(
        traceMap,
        buildTrace(
          top.task,
          "scheduled",
          hard,
          "Scheduled after passing hard constraints and winning the explicit ranking pipeline.",
          top.ranking,
        ),
      );
      cursorMs = addMinutes(cursorMs, top.task.duration);
    }

    if (conflicts.length > 0) {
      break;
    }
  }

  for (const task of parsed.tasks) {
    if (scheduled.has(task.id) || traceMap.has(task.id) || parsed.completed_task_ids.includes(task.id)) {
      continue;
    }

    const hard = buildHardConstraintResults(task, parsed, satisfiedTaskIds, blocks, nowMs);
    const ranking =
      hard.dependencies_completed &&
      hard.duration_fits_available_time_block &&
      hard.focus_rule_passed &&
      hard.reasoning_rule_passed &&
      hard.neural_arousal_rule_passed
        ? buildRankingVector(task, parsed, descendantCounts, blocks[0], Math.max(blocks[0].startMs, nowMs))
        : null;

    appendTrace(
      traceMap,
      buildTrace(
        task,
        "deferred",
        hard,
        conflicts.length > 0
          ? "Deferred because a tradeoff must be resolved before scheduling continues."
          : "Deferred because no remaining block was available after higher-ranked tasks were placed.",
        ranking,
      ),
    );
  }

  const output: AgentPlannerV1Output = {
    schedule_format: "hybrid_timeblock_queue",
    generated_at: parsed.now,
    date: parsed.date,
    timezone: parsed.timezone,
    recompute_triggers: RECOMPUTE_TRIGGERS,
    scheduled: Array.from(scheduled.values()).sort(
      (left, right) => parseMs(left.start) - parseMs(right.start) || left.task_id.localeCompare(right.task_id),
    ),
    unschedulable_task_ids: Array.from(unschedulableTaskIds).sort((left, right) => left.localeCompare(right)),
    conflicts,
    decision_trace: parsed.tasks
      .map((task) => traceMap.get(task.id))
      .filter((trace): trace is TaskTrace => trace !== undefined),
  };

  return agentPlannerV1OutputSchema.parse(output);
}
