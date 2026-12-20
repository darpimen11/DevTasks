import React, { useRef, useState } from 'react'
import { Download, Upload, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { useCategoriesStore } from '../../store/categoriesStore'
import { useTasksStore } from '../../store/tasksStore'
import { createBackupExport, MAX_BACKUP_BYTES, parseExport } from '../../utils/backup'
import { Button } from './Button'
import { Modal } from './Modal'

interface DataPortabilityModalProps {
  isOpen: boolean
  onClose: () => void
}

export const DataPortabilityModal: React.FC<DataPortabilityModalProps> = ({ isOpen, onClose }) => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isImporting, setIsImporting] = useState(false)
  const { tasks, replaceTasks } = useTasksStore()
  const { categories, replaceCategories } = useCategoriesStore()

  const handleExport = () => {
    const result = createBackupExport(tasks, categories)
    if (!result.ok) {
      toast.error(result.error)
      return
    }

    const blob = new Blob([result.json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = result.filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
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
