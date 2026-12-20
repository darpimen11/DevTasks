import type { Category } from '../features/categories/types'
import type { Priority, Subtask, Task } from '../features/tasks/types'

export interface DevTasksExport {
  app: 'devtasks-11'
  version: 1
  exportedAt: string
  tasks: Task[]
  categories: Category[]
}

export const MAX_BACKUP_BYTES = 2 * 1024 * 1024
export const MAX_TASKS = 5000
export const MAX_CATEGORIES = 100
export const MAX_ID_LENGTH = 128
export const MAX_TASK_TITLE_LENGTH = 500
export const MAX_TASK_DESCRIPTION_LENGTH = 50000
export const MAX_TAGS = 50
export const MAX_TAG_LENGTH = 80
export const MAX_SUBTASKS = 100
export const MAX_SUBTASK_TITLE_LENGTH = 500
export const MAX_CATEGORY_NAME_LENGTH = 100

const PRIORITIES = new Set<Priority>(['low', 'medium', 'high', 'urgent'])
const STATUSES = new Set(['todo', 'doing', 'done'])

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isSafeHttpUrl = (value: unknown): value is string => {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname)
  } catch {
    return false
  }
}

const isFiniteTimestamp = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

const isValidSubtask = (value: unknown): value is Subtask =>
  isRecord(value) &&
  typeof value.id === 'string' && value.id.trim().length > 0 && value.id.length <= MAX_ID_LENGTH &&
  typeof value.title === 'string' && value.title.trim().length > 0 &&
  value.title.length <= MAX_SUBTASK_TITLE_LENGTH &&
  typeof value.completed === 'boolean'

const isValidTask = (value: unknown): value is Task => {
  if (!isRecord(value)) return false
  const status = value.status === undefined ? (value.completed === true ? 'done' : 'todo') : value.status
  return (
    typeof value.id === 'string' && value.id.trim().length > 0 && value.id.length <= MAX_ID_LENGTH &&
    typeof value.title === 'string' && value.title.trim().length > 0 && value.title.length <= MAX_TASK_TITLE_LENGTH &&
    typeof value.description === 'string' && value.description.length <= MAX_TASK_DESCRIPTION_LENGTH &&
    typeof value.completed === 'boolean' &&
    isFiniteTimestamp(value.createdAt) &&
    typeof value.priority === 'string' && PRIORITIES.has(value.priority as Priority) &&
    (value.categoryId === undefined || (typeof value.categoryId === 'string' && value.categoryId.length <= MAX_ID_LENGTH)) &&
    Array.isArray(value.tags) && value.tags.length <= MAX_TAGS &&
    value.tags.every((tag) => typeof tag === 'string' && tag.length <= MAX_TAG_LENGTH) &&
    (value.subtasks === undefined || (
      Array.isArray(value.subtasks) && value.subtasks.length <= MAX_SUBTASKS && value.subtasks.every(isValidSubtask)
    )) &&
    isFiniteTimestamp(value.order) &&
    typeof status === 'string' && STATUSES.has(status) &&
    (value.githubUrl === undefined || isSafeHttpUrl(value.githubUrl)) &&
    (value.dueDate === undefined || isFiniteTimestamp(value.dueDate))
  )
}

const isValidCategory = (value: unknown): value is Category =>
  isRecord(value) &&
  typeof value.id === 'string' && value.id.trim().length > 0 && value.id.length <= MAX_ID_LENGTH &&
  typeof value.name === 'string' && value.name.trim().length > 0 && value.name.length <= MAX_CATEGORY_NAME_LENGTH &&
  typeof value.color === 'string' && /^#[0-9a-f]{6}$/i.test(value.color)

const normalizeTags = (tags: string[]) => {
  const seen = new Set<string>()
  const normalized: string[] = []
  for (const rawTag of tags) {
    const tag = rawTag.trim()
    if (!tag) continue
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    normalized.push(tag)
  }
  return normalized
}

export const parseExport = (value: unknown): DevTasksExport | null => {
  if (!isRecord(value) || value.app !== 'devtasks-11' || value.version !== 1) return null
  if (!Array.isArray(value.tasks) || value.tasks.length > MAX_TASKS) return null
  if (!Array.isArray(value.categories) || value.categories.length > MAX_CATEGORIES) return null
  if (!value.tasks.every(isValidTask) || !value.categories.every(isValidCategory)) return null

  const taskIds = value.tasks.map((task) => (task as Task).id)
  const categoryIds = value.categories.map((category) => (category as Category).id)
  if (new Set(taskIds).size !== taskIds.length || new Set(categoryIds).size !== categoryIds.length) return null

  const knownCategories = new Set(categoryIds)
  const allSubtaskIds = new Set<string>()
  for (const task of value.tasks as Task[]) {
    if (task.categoryId && !knownCategories.has(task.categoryId)) return null
    for (const subtask of task.subtasks || []) {
      if (allSubtaskIds.has(subtask.id)) return null
      allSubtaskIds.add(subtask.id)
    }
  }

  const categories = (value.categories as Category[]).map((category) => ({
    id: category.id,
    name: category.name.trim(),
    color: category.color,
  }))

  const tasks = (value.tasks as Task[]).map((task) => {
    const status = (task.completed ? 'done' : (task.status || 'todo')) as NonNullable<Task['status']>
    const rawCategoryId = task.categoryId === '' ? undefined : task.categoryId

    return {
      id: task.id,
      title: task.title.trim(),
      description: task.description,
      completed: status === 'done',
      createdAt: task.createdAt,
      priority: task.priority,
      ...(rawCategoryId !== undefined ? { categoryId: rawCategoryId } : {}),
      tags: normalizeTags(task.tags),
      subtasks: (task.subtasks || []).map((subtask) => ({
        id: subtask.id,
        title: subtask.title.trim(),
        completed: subtask.completed,
      })),
      order: task.order,
      status,
      ...(task.githubUrl !== undefined ? { githubUrl: task.githubUrl } : {}),
      ...(task.dueDate !== undefined ? { dueDate: task.dueDate } : {}),
    }
  })

  return {
    app: 'devtasks-11',
    version: 1,
    exportedAt: typeof value.exportedAt === 'string' && !Number.isNaN(Date.parse(value.exportedAt))
      ? value.exportedAt
      : new Date().toISOString(),
    tasks,
    categories,
  }
}

export type BackupExportResult =
  | { ok: true; filename: string; json: string; bytes: number }
  | { ok: false; error: string }

export const createBackupExport = (
  tasks: Task[],
  categories: Category[],
  now: Date = new Date(),
): BackupExportResult => {
  const payload: DevTasksExport = {
    app: 'devtasks-11',
    version: 1,
    exportedAt: now.toISOString(),
    tasks,
    categories,
  }
  const parsed = parseExport(payload)
  if (!parsed) {
    return {
      ok: false,
      error: 'Current data cannot be exported: it does not match the backup schema or limits.',
    }
  }

  const json = JSON.stringify(parsed, null, 2)
  const bytes = new TextEncoder().encode(json).length
  if (bytes > MAX_BACKUP_BYTES) {
    return {
      ok: false,
      error: 'Backup exceeds the 2 MB size limit. Reduce large task descriptions before exporting.',
    }
  }

  return {
    ok: true,
    filename: 'devtasks-backup-' + now.toISOString().slice(0, 10) + '.json',
    json,
    bytes,
  }
}
