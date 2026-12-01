import type {
  AuthResult,
  ClockInRequest,
  ClockInResult,
  NotificationPermissionStatus,
  PlannerSummary,
  PmConfig,
  PunchLogState,
  PlannerAnchorsConfig,
  PlannerPayload,
  RecalculateRequest,
  ReminderSettings,
  ReminderStatus,
  UpdateResult,
  UpdateStatus,
} from '../types'
import {
  builtinPlannerAnchors,
} from '../util/plannerDefaults'
import { normalizeReminderSettings } from '../util/reminderSettings'
import { appLocale } from '../i18n'
import * as httpClient from './httpClient'
import type { IPLocation } from './httpClient'

export type { IPLocation }

interface GoPmApp {
  GetConfig(): Promise<PmConfig>
  SaveConfig(c: PmConfig): Promise<void>
  TestAuth(login: string, password: string): Promise<AuthResult>
  LoadPlanner(date: string): Promise<PlannerPayload>
  RecalculateDay(request: RecalculateRequest): Promise<PlannerSummary>
  GetReminderStatus(): Promise<ReminderStatus>
  SaveReminderSettings(settings: ReminderSettings): Promise<void>
  RequestNotificationPermission(): Promise<NotificationPermissionStatus>
  CheckForUpdate(): Promise<UpdateStatus>
  StartUpdate(): Promise<void>
  ConsumeUpdateResult(): Promise<UpdateResult | null>
  ClockIn(req: ClockInRequest): Promise<ClockInResult>
  GetPunchLog(date: string): Promise<PunchLogState>
  SyncPunches(): Promise<PunchLogState>
  IPLocate(): Promise<IPLocation>
}

function goApp(): GoPmApp | undefined {
  return (globalThis as unknown as { go?: { main?: { App: GoPmApp } } }).go
    ?.main?.App
}

export function hasWailsRuntime(): boolean {
  return !!goApp()
}

function requireRuntime(): GoPmApp {
  const app = goApp()
  if (!app) throw new Error('errors.desktopShellRequired')
  return app
}

function normalizePlanner(
  planner?: PlannerAnchorsConfig,
): PlannerAnchorsConfig | undefined {
  if (!planner) return undefined
  const builtins = builtinPlannerAnchors()
  return {
    in1: planner.in1?.trim() || builtins.in1,
    out1: planner.out1?.trim() || builtins.out1,
    in2: planner.in2?.trim() || builtins.in2,
    out2: planner.out2?.trim() || builtins.out2,
  }
}

export async function getConfig(): Promise<PmConfig> {
  if (!hasWailsRuntime()) {
    return httpClient.getConfig()
  }
  const config = await requireRuntime().GetConfig()
  return {
    ...config,
    planner: normalizePlanner(config.planner) ?? builtinPlannerAnchors(),
    reminders: normalizeReminderSettings(config.reminders),
  }
}

export async function saveConfig(config: PmConfig): Promise<void> {
  if (!hasWailsRuntime()) {
    return httpClient.saveConfig(config)
  }
  const payload: PmConfig = {
    login: config.login,
    password: config.password,
    locale: appLocale,
  }
  if (
    typeof config.balance_credit_multiplier === 'number' &&
    Number.isFinite(config.balance_credit_multiplier) &&
    config.balance_credit_multiplier > 0
  ) {
    payload.balance_credit_multiplier = config.balance_credit_multiplier
  }
  if (config.planner) {
    payload.planner = {
      in1: config.planner.in1,
      out1: config.planner.out1,
      in2: config.planner.in2,
      out2: config.planner.out2,
    }
  }
  if (config.reminders) {
    payload.reminders = normalizeReminderSettings(config.reminders)
  }
  if (config.theme && Object.keys(config.theme).length) {
    payload.theme = config.theme
  }
  if (config.default_theme) payload.default_theme = config.default_theme
  if (config.theme_name) payload.theme_name = config.theme_name
  if (config.themes && Object.keys(config.themes).length) payload.themes = config.themes
  if (config.hidden_themes && config.hidden_themes.length) payload.hidden_themes = config.hidden_themes
  return requireRuntime().SaveConfig(payload)
}

/** Merges patch into the on-disk config, then saves. */
export async function mergeAndSave(patch: Partial<PmConfig>): Promise<void> {
  const current = await getConfig()
  await saveConfig({ ...current, ...patch })
}

export async function testAuth(
  login: string,
  password: string,
): Promise<AuthResult> {
  if (!hasWailsRuntime()) {
    return httpClient.testAuth(login, password)
  }
  return requireRuntime().TestAuth(login, password)
}

export async function loadPlanner(date: string): Promise<PlannerPayload> {
  if (!hasWailsRuntime()) {
    return httpClient.loadPlanner(date)
  }
  return requireRuntime().LoadPlanner(date)
}

export async function recalculateDay(request: RecalculateRequest): Promise<PlannerSummary> {
  if (!hasWailsRuntime()) {
    return httpClient.recalculateDay(request)
  }
  return requireRuntime().RecalculateDay(request)
}

export async function getReminderStatus(): Promise<ReminderStatus> {
  if (!hasWailsRuntime()) {
    return httpClient.getReminderStatus()
  }
  const status = await requireRuntime().GetReminderStatus()
  return {
    ...status,
    settings: normalizeReminderSettings(status.settings),
  }
}

export async function saveReminderSettings(
  settings: ReminderSettings,
): Promise<void> {
  if (!hasWailsRuntime()) {
    return httpClient.saveReminderSettings(settings)
  }
  return requireRuntime().SaveReminderSettings(
    normalizeReminderSettings(settings),
  )
}

export async function requestNotificationPermission(): Promise<NotificationPermissionStatus> {
  if (!hasWailsRuntime()) {
    return httpClient.requestNotificationPermission()
  }
  return requireRuntime().RequestNotificationPermission()
}

export async function getReminderPlan(date: string) {
  if (!hasWailsRuntime()) {
    return httpClient.getReminderPlan(date)
  }
  throw new Error('errors.desktopShellRequired')
}

export async function clockIn(req: ClockInRequest): Promise<ClockInResult> {
  if (!hasWailsRuntime()) {
    return httpClient.clockIn(req)
  }
  return requireRuntime().ClockIn(req)
}

export async function getPunchLog(date: string): Promise<PunchLogState> {
  if (!hasWailsRuntime()) return httpClient.getPunchLog(date)
  return requireRuntime().GetPunchLog(date)
}

export async function syncPunches(): Promise<PunchLogState> {
  if (!hasWailsRuntime()) return httpClient.syncPunches()
  return requireRuntime().SyncPunches()
}

export async function ipLocate(): Promise<IPLocation> {
  if (!hasWailsRuntime()) return httpClient.ipLocate()
  return requireRuntime().IPLocate()
}

/** The desktop build never runs in test mode; only the dev server can. */
export async function getTestMode(): Promise<boolean> {
  if (!hasWailsRuntime()) {
    return httpClient.getTestMode()
  }
  return false
}

export async function checkForUpdate(): Promise<UpdateStatus> {
  if (!hasWailsRuntime()) {
    return httpClient.checkForUpdate()
  }
  const status = await requireRuntime().CheckForUpdate()
  // Go marshals an empty blocker slice as null.
  return { ...status, blockers: status.blockers ?? [] }
}

/** Closes the app: the update runs detached and reopens it when it finishes. */
export async function startUpdate(): Promise<void> {
  if (!hasWailsRuntime()) {
    return httpClient.startUpdate()
  }
  return requireRuntime().StartUpdate()
}

/** Returns the outcome of an update that ran while the app was closed, once. */
export async function consumeUpdateResult(): Promise<UpdateResult | null> {
  if (!hasWailsRuntime()) {
    return httpClient.consumeUpdateResult()
  }
  return (await requireRuntime().ConsumeUpdateResult()) ?? null
}

export function usesHttpTransport(): boolean {
  return !hasWailsRuntime()
}
