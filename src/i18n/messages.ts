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
