# DevTasks-11

Task manager built with the programmer's workflow in mind. Beyond the basics (create, organize, prioritize), it has some features that a generic to-do list doesn't: Markdown descriptions, code snippets with highlighting, task templates, and importing issues directly from GitHub.

**Demo:** [devtasks-11.vercel.app](https://devtasks-11.vercel.app/)

## Features

- Create, edit, complete, and delete tasks, with subtasks/checklists
- Categories and priorities, with combined filters, text search, and a focus overview for active, due-today, overdue, and completed tasks
- Free tags for additional organization
- List or wide Kanban view (To Do / Doing / Done) with drag-and-drop and clearer drop-stage feedback — Kanban available on desktop screens
- Dark mode with automatic detection of system preference
- Markdown descriptions, including code blocks with syntax highlighting
- Templates to create tasks faster (bug report, feature request, etc.)
- Import open GitHub Issues from public repositories as tasks (pull requests are excluded and already-imported issues are detected)
- Export and restore versioned JSON backups with schema, size, and relationship validation
- Backup imports replace current browser data only after validation and explicit confirmation
- Responsive task search and a keyboard-accessible Command Palette (`Cmd/Ctrl + K`) with arrow-key navigation
- Keyboard shortcuts (`N` new task, `/` search, `Esc` closes modals)

## Stack

- **Frontend:** React + TypeScript + Vite
- **Styling:** Tailwind CSS
- **State:** Zustand (with persistence in localStorage)
- **Animations:** Framer Motion
- **Drag and drop:** dnd-kit
- **Markdown:** react-markdown + remark-gfm + react-syntax-highlighter
- **Deployment:** Vercel

There is no backend behind it — the data is saved in the browser (localStorage). This is intentional at this stage of the project; a dedicated backend with cross-device synchronization is on the roadmap.

## Running locally

```bash
git clone https://github.com/darpimen11/DevTasks.git
cd DevTasks
npm install
npm run dev
```

Requires Node.js 20.19+ or 22.12+. To generate the production build: `npm run build`. To run the unit tests: `npm test`.

## Project Structure

```
src/
├── components/ # Generic UI components (Button, Modal, Checkbox...)
├── features/ # Domain logic (tasks, categories)
├── store/ # Global state (Zustand)
├── styles/ # Color tokens and global configuration
└── utils/

```

## Contributing

Pull requests are welcome. For larger changes, please open an issue first to discuss your ideas.

1. Fork the project
2. Create a branch (`git checkout -b feature/feature-name`)
3. Commit your changes
4. Open a PR

## License

MIT.
