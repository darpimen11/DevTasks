import { describe, expect, it } from 'vitest'
import type { Category } from '../features/categories/types'
import type { Task } from '../features/tasks/types'
import {
  createBackupExport,
  MAX_BACKUP_BYTES,
  MAX_CATEGORIES,
  MAX_TASK_DESCRIPTION_LENGTH,
  MAX_TASKS,
  parseExport,
} from './backup'

const category: Category = { id: 'cat-1', name: 'Work', color: '#6366F1' }

const task: Task = {
  id: 'task-1',
  title: '  Write tests  ',
  description: 'Description',
  completed: false,
  createdAt: 1000,
  priority: 'high',
  categoryId: 'cat-1',
  tags: [' React ', 'react', ''],
  subtasks: [{ id: 'sub-1', title: '  Add parser test  ', completed: false }],
  order: 1,
  status: 'todo',
}

const validExport = (overrides: Record<string, unknown> = {}) => ({
  app: 'devtasks-11',
  version: 1,
  exportedAt: '2026-12-20T10:00:00.000Z',
  tasks: [task],
  categories: [category],
  ...overrides,
})

describe('parseExport', () => {
  it('normalizes valid backups and removes unknown fields', () => {
    const parsed = parseExport(validExport({
      tasks: [{ ...task, extra: 'ignored', unknown: true }],
    }))

    expect(parsed).not.toBeNull()
    expect(parsed?.tasks[0].title).toBe('Write tests')
    expect(parsed?.tasks[0].tags).toEqual(['React'])
    expect(parsed?.tasks[0].subtasks?.[0].title).toBe('Add parser test')
    expect(parsed?.tasks[0]).not.toHaveProperty('extra')
  })

  it('reconciles completed and status values', () => {
    const parsed = parseExport(validExport({
      tasks: [
        { ...task, completed: true, status: 'todo' },
        { ...task, id: 'task-2', completed: false, status: 'done', subtasks: [] },
        { ...task, id: 'task-3', completed: false, status: 'doing', subtasks: [] },
      ],
    }))

    expect(parsed?.tasks[0]).toMatchObject({ completed: true, status: 'done' })
    expect(parsed?.tasks[1]).toMatchObject({ completed: true, status: 'done' })
    expect(parsed?.tasks[2]).toMatchObject({ completed: false, status: 'doing' })
  })

  it('rejects invalid schemas, duplicate IDs, and broken relationships', () => {
    expect(parseExport(validExport({ version: 2 }))).toBeNull()
    expect(parseExport(validExport({ app: 'other' }))).toBeNull()
    expect(parseExport(validExport({ tasks: [task, { ...task }] }))).toBeNull()
    expect(parseExport(validExport({ tasks: [{ ...task, categoryId: 'missing' }] }))).toBeNull()
    expect(parseExport(validExport({ tasks: [{ ...task, githubUrl: 'javascript:alert(1)' }] }))).toBeNull()
    expect(parseExport(validExport({ tasks: [{ ...task, priority: 'unknown' }] }))).toBeNull()
  })

  it('enforces task and category count limits', () => {
    const tooManyCategories = Array.from({ length: MAX_CATEGORIES + 1 }, (_, index) => ({
      id: 'cat-' + index,
      name: 'Category ' + index,
      color: '#6366F1',
    }))
    expect(parseExport(validExport({ categories: tooManyCategories }))).toBeNull()

    const tooManyTasks = Array.from({ length: MAX_TASKS + 1 }, (_, index) => ({
      ...task,
      id: 'task-' + index,
      categoryId: undefined,
      subtasks: [],
    }))
    expect(parseExport(validExport({ tasks: tooManyTasks }))).toBeNull()
  })
})

describe('createBackupExport', () => {
  it('creates an importable backup and filename', () => {
    const now = new Date('2026-12-20T12:00:00.000Z')
    const result = createBackupExport([task], [category], now)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.filename).toBe('devtasks-backup-2026-12-20.json')
    expect(result.bytes).toBeLessThanOrEqual(MAX_BACKUP_BYTES)
    expect(parseExport(JSON.parse(result.json))).not.toBeNull()
  })

  it('refuses to export data that import would reject', () => {
    const oversizedTask: Task = {
      ...task,
      description: 'x'.repeat(MAX_TASK_DESCRIPTION_LENGTH + 1),
    }
    const result = createBackupExport([oversizedTask], [category])
    expect(result.ok).toBe(false)
  })

  it('refuses to export backups larger than the import byte limit', () => {
    const largeTasks = Array.from({ length: 60 }, (_, index) => ({
      ...task,
      id: 'task-' + index,
      description: 'x'.repeat(MAX_TASK_DESCRIPTION_LENGTH),
      subtasks: [],
    }))
    const result = createBackupExport(largeTasks, [category])
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/2 MB/)
  })
})
