import type { EnergyLevel, TaskStatus } from "@/lib/schema";
import type { StructuredTask } from "@/lib/conversational/schema";

export type Language = "en" | "zh";

export const DEFAULT_LANGUAGE: Language = "en";
export const LANGUAGE_STORAGE_KEY = "daily-planner-v1.language";

export function isLanguage(value: string | null): value is Language {
  return value === "en" || value === "zh";
}

export type MessageCatalog = {
  pageTitle: string;
  language: string;
  languageEnglish: string;
  languageChinese: string;
  plannerEyebrow: string;
  plannerHeroTitle: string;
  plannerHeroDescription: string;
  structuredTasksMetric: (count: number) => string;
  queuedTasksMetric: (count: number) => string;
  taskCreationViewEyebrow: string;
  createStructuredTask: string;
  updateStructuredTask: string;
  taskFormDescription: string;
  titleLabel: string;
  deadlineLabel: string;
  durationMinutesLabel: string;
  dependenciesLabel: string;
  noDependencyCandidatesYet: string;
  focusRequirementLabel: string;
  focusRequirementHint: string;
  reasoningRequirementLabel: string;
  reasoningRequirementHint: string;
  neuralArousalRequirementLabel: string;
  neuralArousalRequirementHint: string;
  createTaskAction: string;
  updateTaskAction: string;
  cancelEditing: string;
  editAction: string;
  deleteAction: string;
  taskSummary: (duration: number, deadline: string) => string;
  dailyStateEyebrow: string;
  sustainableCapacityTitle: string;
  sustainableCapacityDescription: string;
  currentFocusCapacityLabel: string;
  currentFocusCapacityHint: string;
  currentReasoningCapacityLabel: string;
  currentReasoningCapacityHint: string;
  currentNeuralArousalLabel: string;
  currentNeuralArousalHint: string;
  saveDailyStateAction: string;
  savingExplicitPlannerState: string;
  plannerRejectedRequest: string;
  requestFailedBeforeSafeSnapshot: string;
  taskUpdatedAndScheduleRefreshed: string;
  taskCreatedAndExplicitStateSaved: string;
  taskRemovedAndScheduleRefreshed: string;
  dailyStateSavedAndScheduleRecomputed: string;
  schedulePreviewRefreshed: string;
  tradeoffAppliedForReplan: string;
  scheduleViewEyebrow: string;
  hybridTimeblockQueue: string;
  recomputing: string;
  recomputeSchedule: string;
  currentAction: string;
  plannerContext: string;
  timezone: string;
  anchorTime: string;
  currentTime: string;
  notSet: string;
  resolveConflict: string;
  tradeoffVisible: string;
  flexibleBlock: string;
  noTaskPlacedInBlockYet: string;
  orderedQueue: string;
  queueWillAppearAfterPreviewGeneration: string;
  noScheduledTaskYetPlanner: string;
  currentActionRunning: (start: string, end: string, queuePosition: number) => string;
  currentActionUpNext: (start: string, end: string, queuePosition: number) => string;
  queuePositionLabel: (queuePosition: number) => string;
  conflictResolutionEyebrow: string;
  chooseTradeoffForReplan: string;
  primaryTask: string;
  competingTask: string;
  applyingChoice: string;
  applyChoice: string;
  close: string;
  conflictOptionLabels: Record<string, string>;
  actionCreateTaskTitle: string;
  actionCreateTaskDetail: string;
  actionSetDailyStateTitle: string;
  actionSetDailyStateDetail: string;
  actionUpdateStateTitle: string;
  actionUpdateStateDetail: string;
  actionSplitTaskTitle: string;
  actionSplitTaskDetail: string;
  actionResolveConflictTitle: string;
  actionGenerateScheduleTitle: string;
  actionGenerateScheduleDetail: string;
  actionFollowScheduleTitle: string;
  actionFollowScheduleDetail: string;
  appEyebrow: string;
  heroTitle: string;
  heroDescription: string;
  date: string;
  currentEnergy: string;
  openTasks: string;
  noDayYet: string;
  nextTaskMode: string;
  globalDayMode: string;
  reloadJson: string;
  regenerate: string;
  addTasks: string;
  createDayHeading: string;
  createDayDescription: string;
  todaysTasks: string;
  rawInputPlaceholder: string;
  createDay: string;
  creatingDay: string;
  chatPanelEyebrow: string;
  chatPanelTitle: string;
  chatPanelDescription: string;
  chatTranscriptLabel: string;
  chatEmptyState: string;
  chatInputLabel: string;
  chatInputPlaceholder: string;
  sendMessage: string;
  sendingMessage: string;
  finishPlanningHint: string;
  priorityLabel: string;
  noScheduledTaskYet: string;
  currentFocus: string;
  whyPlannerChoseThis: string;
  startFreshHint: string;
  startFocus: string;
  starting: string;
  actualMinutes: string;
  energyScale: string;
  anxietyScale: string;
  feedbackNote: string;
  feedbackNotePlaceholder: string;
  saving: string;
  globalDay: string;
  fullPlannedSchedule: string;
  selectTaskToInspect: string;
  taskDetail: string;
  status: string;
  energyRequired: string;
  plannedStart: string;
  plannedEnd: string;
  estimatedMinutes: string;
  actualMinutesDetail: string;
  noneYet: string;
  hiddenAiReason: string;
  feedbackHistory: string;
  noFeedbackSubmitted: string;
  loadingPlannerState: string;
  plannerLoaded: string;
  failedLoadPlannerState: string;
  addAtLeastOneTask: string;
  failedCreatePlannerDay: string;
  createdFreshDay: string;
  failedRegenerateSchedule: string;
  remainingTasksRescheduled: string;
  failedStartTask: string;
  currentTaskStarted: string;
  noCurrentTaskToUpdate: string;
  failedSubmitFeedback: string;
  failedChatRequest: string;
  failedPlanCurrentTask: string;
  conversationPlanReady: string;
  chatStructuredTasksReady: (count: number) => string;
  estimateChip: (minutes: number) => string;
  energyChip: (energy: string) => string;
  statusChip: (status: string) => string;
  feedbackEntryTitle: (status: string, createdAt: string) => string;
  feedbackEntrySummary: (actual: string, energy: string, anxiety: string) => string;
  taskMarkedAs: (status: string) => string;
  taskStatuses: Record<TaskStatus, string>;
  taskPriorities: Record<StructuredTask["priority"], string>;
  energyLevels: Record<EnergyLevel, string>;
};

export const messages: Record<Language, MessageCatalog> = {
  en: {
    pageTitle: "Daily Planner",
    language: "Language",
    languageEnglish: "English",
    languageChinese: "中文",
    plannerEyebrow: "Planner Frontend Integration V1",
    plannerHeroTitle: "A calm single-day planner on top of the audited scheduler",
    plannerHeroDescription:
      "Tasks, state, previews, and conflict choices stay explicit. The scheduler remains the only place where ordering and constraint decisions are made.",
    structuredTasksMetric: (count) => `${count} structured tasks`,
    queuedTasksMetric: (count) => `${count} queued tasks`,
    taskCreationViewEyebrow: "Task Creation View",
    createStructuredTask: "Create a structured task",
    updateStructuredTask: "Update a structured task",
    taskFormDescription: "All fields are explicit. Dependency is optional, but every other scheduler dimension is required.",
    titleLabel: "Title",
    deadlineLabel: "Deadline",
    durationMinutesLabel: "Duration (minutes)",
    dependenciesLabel: "Dependencies",
    noDependencyCandidatesYet: "No dependency candidates yet.",
    focusRequirementLabel: "Focus requirement",
    focusRequirementHint: "1 means almost no sustained attention. 5 means deep sustained focus.",
    reasoningRequirementLabel: "Reasoning requirement",
    reasoningRequirementHint: "1 means mechanical execution. 5 means high abstract reasoning.",
    neuralArousalRequirementLabel: "Neural arousal requirement",
    neuralArousalRequirementHint: "1 means very low activation. 5 means very high activation.",
    createTaskAction: "Create task",
    updateTaskAction: "Update task",
    cancelEditing: "Cancel editing",
    editAction: "Edit",
    deleteAction: "Delete",
    taskSummary: (duration, deadline) => `${duration} minutes, deadline ${deadline}`,
    dailyStateEyebrow: "Daily State Input View",
    sustainableCapacityTitle: "Set sustainable capacity for today",
    sustainableCapacityDescription:
      "Rate what is sustainable now, not your theoretical maximum and not your worst-case crash state.",
    currentFocusCapacityLabel: "Current focus capacity",
    currentFocusCapacityHint: "Stable sustainable focus only.",
    currentReasoningCapacityLabel: "Current reasoning capacity",
    currentReasoningCapacityHint: "Pick what you can sustain without forcing overload.",
    currentNeuralArousalLabel: "Current neural arousal",
    currentNeuralArousalHint: "This is your current sustainable activation level.",
    saveDailyStateAction: "Save daily state",
    savingExplicitPlannerState: "Saving your explicit planner state...",
    plannerRejectedRequest: "The planner rejected that request.",
    requestFailedBeforeSafeSnapshot: "The request failed before the planner could return a safe snapshot.",
    taskUpdatedAndScheduleRefreshed: "Task updated and schedule refreshed.",
    taskCreatedAndExplicitStateSaved: "Task created and explicit state saved.",
    taskRemovedAndScheduleRefreshed: "Task removed and schedule refreshed.",
    dailyStateSavedAndScheduleRecomputed: "Daily state saved and schedule recomputed.",
    schedulePreviewRefreshed: "Schedule preview refreshed.",
    tradeoffAppliedForReplan: "Tradeoff applied for this replan.",
    scheduleViewEyebrow: "Schedule View",
    hybridTimeblockQueue: "Hybrid timeblock queue",
    recomputing: "Recomputing...",
    recomputeSchedule: "Recompute schedule",
    currentAction: "Current Action",
    plannerContext: "Planner Context",
    timezone: "Timezone",
    anchorTime: "Anchor time",
    currentTime: "Current time",
    notSet: "Not set",
    resolveConflict: "Resolve conflict",
    tradeoffVisible: "Tradeoff visible",
    flexibleBlock: "Flexible block",
    noTaskPlacedInBlockYet: "No task is placed in this block yet.",
    orderedQueue: "Ordered Queue",
    queueWillAppearAfterPreviewGeneration: "The queue will appear here after preview generation.",
    noScheduledTaskYetPlanner: "No scheduled task yet. Create tasks, set state, and generate a preview to populate the queue.",
    currentActionRunning: (start, end, queuePosition) => `${start} to ${end} in queue position ${queuePosition}.`,
    currentActionUpNext: (start, end, queuePosition) => `Next up: ${start} to ${end} in queue position ${queuePosition}.`,
    queuePositionLabel: (queuePosition) => `Queue ${queuePosition}`,
    conflictResolutionEyebrow: "Conflict Resolution",
    chooseTradeoffForReplan: "Choose the tradeoff for this replan",
    primaryTask: "Primary task",
    competingTask: "Competing task",
    applyingChoice: "Applying...",
    applyChoice: "Apply choice",
    close: "Close",
    conflictOptionLabels: {
      deadline_first: "Do deadline-first task",
      unlock_first: "Do dependency-unlock task",
      state_first: "Do state-matched task",
      do_smaller_complete_task: "Do smaller complete task",
      extend_time_block: "Extend current time block",
      update_state: "Update daily state first",
      split_task_manually: "Split task manually",
    },
    actionCreateTaskTitle: "Create your first task",
    actionCreateTaskDetail: "Add at least one structured task before asking the scheduler to build today’s queue.",
    actionSetDailyStateTitle: "Set today’s sustainable capacity",
    actionSetDailyStateDetail: "Enter your current focus, reasoning, and activation capacity before scheduling.",
    actionUpdateStateTitle: "Update your daily state",
    actionUpdateStateDetail: "This tradeoff needs an explicit state update before the scheduler can continue.",
    actionSplitTaskTitle: "Split or shorten the task",
    actionSplitTaskDetail: "This tradeoff requires a manual task update before the scheduler can continue.",
    actionResolveConflictTitle: "Resolve the current tradeoff",
    actionGenerateScheduleTitle: "Generate today’s schedule",
    actionGenerateScheduleDetail: "The scheduler has enough explicit input. Run a preview to build the hybrid timeblock queue.",
    actionFollowScheduleTitle: "Follow the current queue",
    actionFollowScheduleDetail: "The first scheduled task is your current action. Recompute whenever tasks or state change.",
    appEyebrow: "Local-First Daily Planner",
    heroTitle: "What should I do next?",
    heroDescription:
      "One loop only: natural language tasks in, structured day plan out, feedback back into local JSON. The planner uses a real OpenAI-compatible call only when OPENAI_API_KEY is present.",
    date: "Date",
    currentEnergy: "Current Energy",
    openTasks: "Open Tasks",
    noDayYet: "No day yet",
    nextTaskMode: "Next Task Mode",
    globalDayMode: "Global Day Mode",
    reloadJson: "Reload JSON",
    regenerate: "Regenerate",
    addTasks: "Add Tasks",
    createDayHeading: "Plan the day from natural language",
    createDayDescription:
      "One task per line works best. Durations like 45m or 2h are parsed into estimates.",
    todaysTasks: "Today's tasks",
    rawInputPlaceholder: "Write planner schema 60m\nReply to investor emails 30m\nDebug event route 90m",
    createDay: "Create Day",
    creatingDay: "Creating day...",
    chatPanelEyebrow: "Conversational Planning",
    chatPanelTitle: "Clarify tasks before scheduling",
    chatPanelDescription:
      "Chat on the right, then finish with the exact phrase and the planner will schedule from the server's current time.",
    chatTranscriptLabel: "Planning chat",
    chatEmptyState: "Tell me what you need to do. I will ask short follow-up questions before planning.",
    chatInputLabel: "Message",
    chatInputPlaceholder: "Example: Write planner schema, about 60 minutes, high priority",
    sendMessage: "Send",
    sendingMessage: "Sending...",
    finishPlanningHint: "When the task list feels complete, use the finish button to send the exact planning phrase.",
    priorityLabel: "Priority",
    noScheduledTaskYet: "No scheduled task yet. Use the chat panel on the right to clarify tasks and start planning.",
    currentFocus: "Current Focus",
    whyPlannerChoseThis: "Why the planner chose this",
    startFreshHint: "If you are starting fresh, switch the task into an active state first.",
    startFocus: "Start Focus",
    starting: "Starting...",
    actualMinutes: "Actual minutes",
    energyScale: "Energy (1-5)",
    anxietyScale: "Anxiety (1-5)",
    feedbackNote: "Feedback note",
    feedbackNotePlaceholder: "What happened?",
    saving: "Saving...",
    globalDay: "Global Day",
    fullPlannedSchedule: "Full planned schedule",
    selectTaskToInspect: "Select a task to inspect its detail view.",
    taskDetail: "Task Detail",
    status: "Status",
    energyRequired: "Energy Required",
    plannedStart: "Planned Start",
    plannedEnd: "Planned End",
    estimatedMinutes: "Estimated Minutes",
    actualMinutesDetail: "Actual Minutes",
    noneYet: "None yet",
    hiddenAiReason: "Hidden AI reason",
    feedbackHistory: "Feedback history",
    noFeedbackSubmitted: "No feedback submitted yet.",
    loadingPlannerState: "Loading local planner state...",
    plannerLoaded: "Planner state loaded from local JSON.",
    failedLoadPlannerState: "Failed to load local planner state.",
    addAtLeastOneTask: "Add at least one task before creating the day.",
    failedCreatePlannerDay: "Failed to create planner day.",
    createdFreshDay: "Created a fresh day from natural language input.",
    failedRegenerateSchedule: "Failed to regenerate schedule.",
    remainingTasksRescheduled: "Remaining tasks were rescheduled.",
    failedStartTask: "Failed to start task.",
    currentTaskStarted: "Current task started.",
    noCurrentTaskToUpdate: "There is no current task to update.",
    failedSubmitFeedback: "Failed to submit feedback.",
    failedChatRequest: "Failed to send the chat request.",
    failedPlanCurrentTask: "Failed to schedule the current task from the structured task list.",
    conversationPlanReady: "Conversational planning is ready and the first scheduled task is now the current task.",
    chatStructuredTasksReady: (count) => `${count} structured task${count === 1 ? "" : "s"} ready for planning.`,
    estimateChip: (minutes) => `${minutes} min estimate`,
    energyChip: (energy) => `Energy: ${energy}`,
    statusChip: (status) => `Status: ${status}`,
    feedbackEntryTitle: (status, createdAt) => `${status} at ${createdAt}`,
    feedbackEntrySummary: (actual, energy, anxiety) => `actual=${actual}m, energy=${energy}, anxiety=${anxiety}`,
    taskMarkedAs: (status) => `Task marked as ${status}.`,
    taskStatuses: {
      pending: "Pending",
      doing: "In Progress",
      done: "Done",
      blocked: "Blocked",
      skipped: "Skipped",
      not_done: "Not Done",
      rescheduled: "Rescheduled",
    },
    taskPriorities: {
      high: "High",
      medium: "Medium",
      low: "Low",
    },
    energyLevels: {
      low: "Low",
      normal: "Normal",
      high: "High",
    },
  },
  zh: {
    pageTitle: "每日计划",
    language: "语言",
    languageEnglish: "English",
    languageChinese: "中文",
    plannerEyebrow: "计划前端集成 V1",
    plannerHeroTitle: "构建在审计调度器之上的平静单日规划器",
    plannerHeroDescription: "任务、状态、预览和冲突选择都保持显式。调度器仍然是唯一负责排序与约束决策的地方。",
    structuredTasksMetric: (count) => `${count} 个结构化任务`,
    queuedTasksMetric: (count) => `${count} 个队列任务`,
    taskCreationViewEyebrow: "任务创建视图",
    createStructuredTask: "创建结构化任务",
    updateStructuredTask: "更新结构化任务",
    taskFormDescription: "所有字段都保持显式。依赖项可选，但其他调度维度都是必填项。",
    titleLabel: "标题",
    deadlineLabel: "截止时间",
    durationMinutesLabel: "时长（分钟）",
    dependenciesLabel: "依赖项",
    noDependencyCandidatesYet: "还没有可选依赖项。",
    focusRequirementLabel: "专注需求",
    focusRequirementHint: "1 表示几乎不需要持续注意力，5 表示需要深度持续专注。",
    reasoningRequirementLabel: "推理需求",
    reasoningRequirementHint: "1 表示机械执行，5 表示需要高强度抽象推理。",
    neuralArousalRequirementLabel: "神经唤醒需求",
    neuralArousalRequirementHint: "1 表示非常低的激活水平，5 表示非常高的激活水平。",
    createTaskAction: "创建任务",
    updateTaskAction: "更新任务",
    cancelEditing: "取消编辑",
    editAction: "编辑",
    deleteAction: "删除",
    taskSummary: (duration, deadline) => `${duration} 分钟，截止时间 ${deadline}`,
    dailyStateEyebrow: "每日状态输入视图",
    sustainableCapacityTitle: "设置今天可持续的能力状态",
    sustainableCapacityDescription: "请按你此刻真正可持续的状态评分，而不是理论上的上限，也不是最差时的崩溃状态。",
    currentFocusCapacityLabel: "当前专注能力",
    currentFocusCapacityHint: "只评估稳定可持续的专注力。",
    currentReasoningCapacityLabel: "当前推理能力",
    currentReasoningCapacityHint: "选择你无需强撑也能持续维持的水平。",
    currentNeuralArousalLabel: "当前神经唤醒水平",
    currentNeuralArousalHint: "这里表示你当前可持续维持的激活水平。",
    saveDailyStateAction: "保存今日状态",
    savingExplicitPlannerState: "正在保存你的显式计划状态...",
    plannerRejectedRequest: "规划器拒绝了该请求。",
    requestFailedBeforeSafeSnapshot: "请求在规划器返回安全快照前就失败了。",
    taskUpdatedAndScheduleRefreshed: "任务已更新，日程也已刷新。",
    taskCreatedAndExplicitStateSaved: "任务已创建，显式状态已保存。",
    taskRemovedAndScheduleRefreshed: "任务已删除，日程也已刷新。",
    dailyStateSavedAndScheduleRecomputed: "今日状态已保存，日程已重新计算。",
    schedulePreviewRefreshed: "日程预览已刷新。",
    tradeoffAppliedForReplan: "本次重排已应用权衡选择。",
    scheduleViewEyebrow: "日程视图",
    hybridTimeblockQueue: "混合时间块队列",
    recomputing: "正在重新计算...",
    recomputeSchedule: "重新计算日程",
    currentAction: "当前动作",
    plannerContext: "规划上下文",
    timezone: "时区",
    anchorTime: "锚点时间",
    currentTime: "当前时间",
    notSet: "未设置",
    resolveConflict: "解决冲突",
    tradeoffVisible: "可见权衡",
    flexibleBlock: "弹性时间块",
    noTaskPlacedInBlockYet: "这个时间块里还没有安排任务。",
    orderedQueue: "有序队列",
    queueWillAppearAfterPreviewGeneration: "生成预览后，队列会显示在这里。",
    noScheduledTaskYetPlanner: "还没有已安排的任务。请先创建任务、设置状态，并生成预览来填充队列。",
    currentActionRunning: (start, end, queuePosition) => `${start} 到 ${end}，队列位置 ${queuePosition}。`,
    currentActionUpNext: (start, end, queuePosition) => `接下来：${start} 到 ${end}，队列位置 ${queuePosition}。`,
    queuePositionLabel: (queuePosition) => `队列 ${queuePosition}`,
    conflictResolutionEyebrow: "冲突处理",
    chooseTradeoffForReplan: "为这次重排选择权衡方式",
    primaryTask: "主任务",
    competingTask: "竞争任务",
    applyingChoice: "正在应用...",
    applyChoice: "应用选择",
    close: "关闭",
    conflictOptionLabels: {
      deadline_first: "优先处理截止更紧的任务",
      unlock_first: "优先处理可解锁依赖的任务",
      state_first: "优先处理更匹配当前状态的任务",
      do_smaller_complete_task: "先做更小且可完整完成的任务",
      extend_time_block: "延长当前时间块",
      update_state: "先更新今日状态",
      split_task_manually: "手动拆分任务",
    },
    actionCreateTaskTitle: "先创建你的第一个任务",
    actionCreateTaskDetail: "至少先添加一个结构化任务，再让调度器构建今天的队列。",
    actionSetDailyStateTitle: "设置今天可持续的能力状态",
    actionSetDailyStateDetail: "在开始排程前，请先输入当前的专注、推理和激活能力。",
    actionUpdateStateTitle: "更新你的每日状态",
    actionUpdateStateDetail: "这个权衡需要你先显式更新状态，调度器才能继续。",
    actionSplitTaskTitle: "拆分或缩短任务",
    actionSplitTaskDetail: "这个权衡需要你先手动更新任务，调度器才能继续。",
    actionResolveConflictTitle: "解决当前权衡冲突",
    actionGenerateScheduleTitle: "生成今天的日程",
    actionGenerateScheduleDetail: "调度器已经拿到足够的显式输入。运行预览来构建混合时间块队列。",
    actionFollowScheduleTitle: "按当前队列执行",
    actionFollowScheduleDetail: "队列中的第一个已安排任务就是当前动作。任务或状态变化后，请重新计算。",
    appEyebrow: "本地优先每日计划",
    heroTitle: "我接下来该做什么？",
    heroDescription:
      "一个闭环：输入自然语言任务，输出结构化日程，再把反馈写回本地 JSON。只有在存在 OPENAI_API_KEY 时，规划器才会调用真实的 OpenAI 兼容接口。",
    date: "日期",
    currentEnergy: "当前精力",
    openTasks: "未完成任务",
    noDayYet: "还没有计划",
    nextTaskMode: "下一任务模式",
    globalDayMode: "全天模式",
    reloadJson: "重新加载 JSON",
    regenerate: "重新生成",
    addTasks: "添加任务",
    createDayHeading: "用自然语言规划今天",
    createDayDescription: "每行一个任务效果最好。像 45m 或 2h 这样的时长会被解析为预估时间。",
    todaysTasks: "今天的任务",
    rawInputPlaceholder: "编写 planner schema 60m\n回复投资人邮件 30m\n调试 event route 90m",
    createDay: "创建今日计划",
    creatingDay: "正在创建今日计划...",
    chatPanelEyebrow: "对话式规划",
    chatPanelTitle: "先澄清任务，再开始排程",
    chatPanelDescription: "在右侧聊天补全任务信息，完成后发送固定短语，系统会按服务器当前时间开始安排。",
    chatTranscriptLabel: "规划对话",
    chatEmptyState: "先告诉我你今天要做什么。我会在真正开始排程前，先问几个简短但有用的问题。",
    chatInputLabel: "消息",
    chatInputPlaceholder: "例如：编写 planner schema，大约 60 分钟，高优先级",
    sendMessage: "发送",
    sendingMessage: "发送中...",
    finishPlanningHint: "当任务信息已经补全时，使用完成按钮发送固定规划短语。",
    priorityLabel: "优先级",
    noScheduledTaskYet: "还没有已安排的任务。请先在右侧聊天面板澄清任务并开始规划。",
    currentFocus: "当前重点",
    whyPlannerChoseThis: "规划器为何选择这个任务",
    startFreshHint: "如果你现在刚开始，请先把这个任务切换为进行中状态。",
    startFocus: "开始专注",
    starting: "正在开始...",
    actualMinutes: "实际耗时（分钟）",
    energyScale: "精力（1-5）",
    anxietyScale: "焦虑（1-5）",
    feedbackNote: "反馈备注",
    feedbackNotePlaceholder: "发生了什么？",
    saving: "正在保存...",
    globalDay: "全天视图",
    fullPlannedSchedule: "完整计划日程",
    selectTaskToInspect: "选择一个任务查看详情。",
    taskDetail: "任务详情",
    status: "状态",
    energyRequired: "所需精力",
    plannedStart: "计划开始",
    plannedEnd: "计划结束",
    estimatedMinutes: "预估分钟数",
    actualMinutesDetail: "实际分钟数",
    noneYet: "暂无",
    hiddenAiReason: "隐藏的 AI 原因",
    feedbackHistory: "反馈历史",
    noFeedbackSubmitted: "还没有提交反馈。",
    loadingPlannerState: "正在加载本地计划状态...",
    plannerLoaded: "已从本地 JSON 加载计划状态。",
    failedLoadPlannerState: "加载本地计划状态失败。",
    addAtLeastOneTask: "请至少添加一个任务后再创建今日计划。",
    failedCreatePlannerDay: "创建今日计划失败。",
    createdFreshDay: "已根据自然语言输入创建新的今日计划。",
    failedRegenerateSchedule: "重新生成日程失败。",
    remainingTasksRescheduled: "剩余任务已重新安排。",
    failedStartTask: "开始任务失败。",
    currentTaskStarted: "当前任务已开始。",
    noCurrentTaskToUpdate: "当前没有可更新的任务。",
    failedSubmitFeedback: "提交反馈失败。",
    failedChatRequest: "发送对话请求失败。",
    failedPlanCurrentTask: "根据结构化任务安排当前任务失败。",
    conversationPlanReady: "对话式规划已完成，第一个已安排任务现在就是当前任务。",
    chatStructuredTasksReady: (count) => `已生成 ${count} 个结构化任务，可继续排程。`,
    estimateChip: (minutes) => `预估 ${minutes} 分钟`,
    energyChip: (energy) => `精力：${energy}`,
    statusChip: (status) => `状态：${status}`,
    feedbackEntryTitle: (status, createdAt) => `${status} 于 ${createdAt}`,
    feedbackEntrySummary: (actual, energy, anxiety) => `实际=${actual} 分钟，精力=${energy}，焦虑=${anxiety}`,
    taskMarkedAs: (status) => `任务已标记为${status}。`,
    taskStatuses: {
      pending: "待处理",
      doing: "进行中",
      done: "完成",
      blocked: "受阻",
      skipped: "跳过",
      not_done: "未完成",
      rescheduled: "已重排",
    },
    taskPriorities: {
      high: "高",
      medium: "中",
      low: "低",
    },
    energyLevels: {
      low: "低",
      normal: "中",
      high: "高",
    },
  },
};
