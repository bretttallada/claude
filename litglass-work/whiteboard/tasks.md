# Tasks

One table of tasks as a list, a board or a Gantt chart.

```js
LitquidGlass.tasks(host, { tableId: 'work', view: 'list', me: 'Alex' });
```

Columns are matched by name: Title, Done, List, Section, Due, Start, Days, Priority, Flagged, Assigned, Tags, Progress, Repeat, After, Parent, Baseline start, Baseline finish, Notes. A new table has them all; with your own `table` or `source`, only the ones it has are used.

- **Like Reminders:** smart lists (Today, Scheduled, All, Flagged, Completed, Assigned to me), your lists, sections, subtasks, priority, flags, tags, notes, repeat, search.
- **Like Planner:** boards grouped by section (bucket), list, priority or person, with drag between columns, progress and checklists as subtasks.
- **Like Project:** working-day durations, finish-to-start, start-to-start, finish-to-finish and start-to-finish links with lag, automatic scheduling, summary tasks, milestones (0 days), critical path, slack and a baseline. Drag a bar to move it or its right end to change its length. `workdays` (0 is Sunday) and `holidays` set the calendar.

A task with a predecessor or subtasks is dated by them.

**Not included:** reminders by time or place, notifications, Siri, sharing, comments, attachments, resources and levelling, costs, constraints and deadlines, task calendars, several projects at once, and Project file import. In a SharePoint or other source, link tasks only after they have saved, because new rows get new ids.

**Timeline view:** milestones and events on a date strip, then a dated log with appointments, meetings and completed tasks, with a line at today. Add entries with date, text and type. An *event*, *appointment* or *meeting* is something that happens on a date: it is not ticked off and stays out of the list, board and Gantt. A *milestone* is a zero-day task (or Type = Milestone) and shows in both. Needs columns named Type and, for times and completion dates, Time and Completed.
