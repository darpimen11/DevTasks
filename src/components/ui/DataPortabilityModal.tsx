import React, { useRef, useState } from 'react'
import { Download, Upload, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { useCategoriesStore } from '../../store/categoriesStore'
import { useTasksStore } from '../../store/tasksStore'
import type { Category } from '../../features/categories/types'
import type { Task, Priority, Subtask } from '../../features/tasks/types'
import { Button } from './Button'
import { Modal } from './Modal'

interface DataPortabilityModalProps {
  isOpen: boolean
  onClose: () => void
}

interface DevTasksExport {
  app: 'devtasks-11'
  version: 1
  exportedAt: string
  tasks: Task[]
  categories: Category[]
}

const MAX_BACKUP_BYTES = 2 * 1024 * 1024
const MAX_TASKS = 5000
const MAX_CATEGORIES = 100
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
  typeof value.id === 'string' && value.id.trim().length > 0 &&
  typeof value.title === 'string' && value.title.trim().length > 0 &&
  value.title.length <= 500 &&
  typeof value.completed === 'boolean'

const isValidTask = (value: unknown): value is Task => {
  if (!isRecord(value)) return false
  const status = value.status === undefined ? (value.completed === true ? 'done' : 'todo') : value.status
  return (
    typeof value.id === 'string' && value.id.trim().length > 0 && value.id.length <= 128 &&
    typeof value.title === 'string' && value.title.trim().length > 0 && value.title.length <= 500 &&
    typeof value.description === 'string' && value.description.length <= 50000 &&
    typeof value.completed === 'boolean' &&
    isFiniteTimestamp(value.createdAt) &&
    typeof value.priority === 'string' && PRIORITIES.has(value.priority as Priority) &&
    (value.categoryId === undefined || (typeof value.categoryId === 'string' && value.categoryId.length <= 128)) &&
    Array.isArray(value.tags) && value.tags.length <= 50 &&
    value.tags.every((tag) => typeof tag === 'string' && tag.length <= 80) &&
    (value.subtasks === undefined || (
      Array.isArray(value.subtasks) && value.subtasks.length <= 100 && value.subtasks.every(isValidSubtask)
    )) &&
    isFiniteTimestamp(value.order) &&
    typeof status === 'string' && STATUSES.has(status) &&
    (value.githubUrl === undefined || isSafeHttpUrl(value.githubUrl)) &&
    (value.dueDate === undefined || isFiniteTimestamp(value.dueDate))
  )
}

const isValidCategory = (value: unknown): value is Category =>
  isRecord(value) &&
  typeof value.id === 'string' && value.id.trim().length > 0 && value.id.length <= 128 &&
  typeof value.name === 'string' && value.name.trim().length > 0 && value.name.length <= 100 &&
  typeof value.color === 'string' && /^#[0-9a-f]{6}$/i.test(value.color)

const parseExport = (value: unknown): DevTasksExport | null => {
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

  const categories = value.categories as Category[]
  const tasks = (value.tasks as Task[]).map((task) => {
    const status = task.completed ? 'done' : (task.status || 'todo')
    return {
      ...task,
      title: task.title.trim(),
      status: status as Task['status'],
      completed: status === 'done',
      tags: [...new Set(task.tags.map((tag) => tag.trim()).filter(Boolean))],
      subtasks: (task.subtasks || []).map((subtask) => ({
        ...subtask,
        title: subtask.title.trim(),
      })),
      githubUrl: isSafeHttpUrl(task.githubUrl) ? task.githubUrl : undefined,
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

export const DataPortabilityModal: React.FC<DataPortabilityModalProps> = ({ isOpen, onClose }) => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isImporting, setIsImporting] = useState(false)
  const { tasks, replaceTasks } = useTasksStore()
  const { categories, replaceCategories } = useCategoriesStore()

  const handleExport = () => {
    const payload: DevTasksExport = {
      app: 'devtasks-11',
      version: 1,
      exportedAt: new Date().toISOString(),
      tasks,
      categories,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'devtasks-backup-' + new Date().toISOString().slice(0, 10) + '.json'
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast.success('Backup exported')
  }

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (file.size > MAX_BACKUP_BYTES) {
      toast.error('Backup exceeds the 2 MB size limit')
      return
    }

    setIsImporting(true)
    try {
      const parsed = parseExport(JSON.parse(await file.text()) as unknown)
      if (!parsed) {
        toast.error('Invalid backup. Check its version, fields, and relationships.')
        return
      }

      const confirmed = window.confirm(
        'Import ' + parsed.tasks.length + ' task(s) and ' + parsed.categories.length +
        ' categor(ies)? Your current local data will be replaced.',
      )
      if (!confirmed) return

      replaceCategories(parsed.categories)
      replaceTasks(parsed.tasks)
      toast.success('Backup imported')
      onClose()
    } catch {
      toast.error('Could not read the file. Make sure it is valid JSON.')
    } finally {
      setIsImporting(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Data">
      <div className="space-y-4">
        <div className="rounded-lg border border-border bg-background/50 p-3">
          <div className="flex items-start gap-2 text-sm text-text-secondary">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-priority-medium" />
            <p>
              Importing replaces the tasks and categories saved in this browser. Export a backup
              first if you want to preserve the current state. Only valid DevTasks v1 backups up to 2 MB are accepted.
            </p>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <Button type="button" variant="secondary" onClick={handleExport} className="gap-2">
            <Download className="h-4 w-4" />
            Export JSON
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
            className="gap-2"
          >
            <Upload className="h-4 w-4" />
            {isImporting ? 'Validating...' : 'Import JSON'}
          </Button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleImportFile}
          className="hidden"
        />
      </div>
    </Modal>
  )
}
