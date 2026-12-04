<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import type { PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import Dialog from '#lib/components/ui/Dialog.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import PreviewNotice from '#lib/components/ui/PreviewNotice.svelte';
	import StatusMessage from '#lib/components/ui/StatusMessage.svelte';
	import { buttonClass } from '#lib/components/ui/button-styles';
	import TaskCard from '#lib/components/tasks/TaskCard.svelte';
	import TaskFilterBar from '#lib/components/tasks/TaskFilterBar.svelte';
	import AddTaskForm from '#lib/components/tasks/AddTaskForm.svelte';
	import NoHousehold from '#lib/components/shell/NoHousehold.svelte';
	import type { TaskDraft } from '#lib/domain/drafts';
	import { householdErrorMessage } from '#lib/domain/household';
	import { canCompleteTask, canManageTasks, filterTasks, type TaskFilter } from '#lib/domain/tasks';
	import type { Task } from '#lib/domain/types';

	let { data }: PageProps = $props();

	let filter = $state<TaskFilter>('all');
	let busy = $state(false);
	let notice = $state<string | null>(null);
	let actionError = $state<string | null>(null);
	let editing = $state<Task | null>(null);
	let archiving = $state<Task | null>(null);
	let showArchived = $state(false);

	const list = $derived(data.list.status === 'ok' ? data.list.data : null);
	const memberId = $derived(data.currentUser.id);
	const isAdmin = $derived(canManageTasks(list?.myRole));
	const memberById = $derived(new Map((list?.members ?? []).map((member) => [member.id, member])));
	const visibleTasks = $derived(list ? filterTasks(list.tasks, filter, memberId, list.today) : []);
	const counts = $derived({
		all: list ? filterTasks(list.tasks, 'all', memberId, list.today).length : 0,
		mine: list ? filterTasks(list.tasks, 'mine', memberId, list.today).length : 0,
		upcoming: list ? filterTasks(list.tasks, 'upcoming', memberId, list.today).length : 0,
		completed: list ? filterTasks(list.tasks, 'completed', memberId, list.today).length : 0
	} satisfies Record<TaskFilter, number>);

	const emptyCopy: Record<TaskFilter, { title: string; description: string }> = {
		all: {
			title: 'No tasks yet',
			description: 'Add the first chore to get the household started.'
		},
		mine: {
			title: 'Nothing assigned to you',
			description: 'Tasks assigned to you will appear here.'
		},
		upcoming: { title: 'No upcoming tasks', description: 'Everything open has been handled.' },
		completed: {
			title: 'No completed tasks',
			description: 'Completed tasks appear here once they are checked off.'
		}
	};

	/** Why this person cannot tick a task, or `null` when the rules allow it. */
	function blockerFor(task: Task): string | null {
		if (!list || canCompleteTask(task, list.myRole, memberId)) return null;
		const assignee = task.assigneeId ? memberById.get(task.assigneeId)?.displayName : null;
		return assignee
			? `Only ${assignee} or an admin can mark this task.`
			: 'Only an admin can mark an unassigned task.';
	}

	/** Runs a change, then reloads every load function so the dashboard and leaderboard follow. */
	async function perform(action: () => Promise<string | null>): Promise<boolean> {
		busy = true;
		actionError = null;
		try {
			const message = await action();
			await invalidateAll();
			notice = message;
			return true;
		} catch (error) {
			actionError = householdErrorMessage(error);
			return false;
		} finally {
			busy = false;
		}
	}

	function toggleTask(taskId: string) {
		if (!list) return;
		const householdId = list.household.id;
		const task = list.tasks.find((candidate) => candidate.id === taskId);
		if (!task) return;
		void perform(async () => {
			if (task.completed) {
				const { pointsReversed } = await data.sources.task.reopenTask(
					householdId,
					taskId,
					memberId
				);
				return pointsReversed > 0
					? `Reopened “${task.title}”. ${pointsReversed} points were given back.`
					: `Reopened “${task.title}”.`;
			}
			const result = await data.sources.task.completeTask(householdId, taskId, memberId);
			const earner = result.awardedToId ? memberById.get(result.awardedToId)?.displayName : null;
			return result.pointsAwarded > 0 && earner
				? `Completed “${task.title}”. ${earner} earned ${result.pointsAwarded} points.`
				: `Completed “${task.title}”. No points, because it is unassigned or worth none.`;
		});
	}

	function addTask(draft: TaskDraft): Promise<boolean> {
		if (!list) return Promise.resolve(false);
		const householdId = list.household.id;
		return perform(async () => {
			const task = await data.sources.task.createTask(householdId, draft, memberId);
			return `Added “${task.title}”.`;
		});
	}

	function saveEdit(draft: TaskDraft): Promise<boolean> {
		if (!list || !editing) return Promise.resolve(false);
		const householdId = list.household.id;
		const taskId = editing.id;
		return perform(async () => {
			const task = await data.sources.task.updateTask(householdId, taskId, draft, memberId);
			editing = null;
			return `Updated “${task.title}”.`;
		});
	}

	function confirmArchive() {
		if (!list || !archiving) return;
		const householdId = list.household.id;
		const task = archiving;
		void perform(async () => {
			await data.sources.task.archiveTask(householdId, task.id, memberId);
			archiving = null;
			return `Archived “${task.title}”. Its completions and points are kept.`;
		});
	}

	function draftOf(task: Task): TaskDraft {
		return {
			title: task.title,
			description: task.description,
			assigneeId: task.assigneeId,
			priority: task.priority,
			pointsValue: task.pointsValue,
			dueDate: task.dueDate,
			recurrence: task.recurrence
		};
	}
</script>

<svelte:head>
	<title>Tasks &amp; Chores · HomeBase</title>
</svelte:head>

<PageHeader
	title="Tasks &amp; Chores"
	description="Assign chores, set due dates, and track points. Completing an assigned task earns its points once per occurrence."
	breadcrumbs={[{ label: 'Home', href: '/(app)/dashboard' }, { label: 'Tasks & Chores' }]}
/>

<div class="mb-6 flex flex-col gap-3">
	<PreviewNotice
		message="This is sample data for the interface preview. Changes update the dashboard and leaderboard in this session, but nothing is saved."
	/>
	{#if notice}
		<StatusMessage>{notice}</StatusMessage>
	{/if}
	{#if actionError && !editing && !archiving}
		<ErrorState title="That change was not applied" description={actionError} />
	{/if}
</div>

{#if data.needsHousehold}
	<NoHousehold feature="tasks and chores" />
{:else if data.list.status === 'error'}
	<ErrorState title="The task list could not be loaded" description={data.list.message}>
		<button
			type="button"
			class={buttonClass('primary')}
			disabled={busy}
			onclick={() => perform(() => Promise.resolve(null))}
		>
			{busy ? 'Trying again…' : 'Try again'}
		</button>
	</ErrorState>
{:else if list}
	<div class="grid gap-6 lg:grid-cols-5">
		<section aria-labelledby="task-list-heading" class="flex flex-col gap-4 lg:col-span-3">
			<div class="flex flex-col gap-3">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h2 id="task-list-heading" class="text-lg font-semibold text-stone-900">
						{list.household.name} tasks
					</h2>
					{#if !isAdmin}
						<p class="text-sm text-stone-600">You can mark the tasks assigned to you.</p>
					{/if}
				</div>
				<TaskFilterBar {filter} {counts} onChange={(next: TaskFilter) => (filter = next)} />
			</div>

			{#if visibleTasks.length === 0}
				<EmptyState title={emptyCopy[filter].title} description={emptyCopy[filter].description} />
			{:else}
				<ul class="flex flex-col gap-3" aria-label="Tasks, sorted by due date" aria-busy={busy}>
					{#each visibleTasks as task (task.id)}
						<li>
							<TaskCard
								{task}
								assignee={memberById.get(task.assigneeId ?? '')}
								today={list.today}
								onToggle={toggleTask}
								toggleBlocker={blockerFor(task)}
								{busy}
								onEdit={isAdmin ? (target: Task) => (editing = target) : undefined}
								onArchive={isAdmin ? (target: Task) => (archiving = target) : undefined}
							/>
						</li>
					{/each}
				</ul>
			{/if}

			{#if list.archivedTasks.length > 0}
				<div class="flex flex-col gap-3">
					<button
						type="button"
						aria-expanded={showArchived}
						aria-controls="archived-tasks"
						onclick={() => (showArchived = !showArchived)}
						class={buttonClass('ghost', 'self-start')}
					>
						{showArchived ? 'Hide' : 'Show'}
						{list.archivedTasks.length} archived
						{list.archivedTasks.length === 1 ? 'task' : 'tasks'}
					</button>
					{#if showArchived}
						<ul id="archived-tasks" class="flex flex-col gap-3" aria-label="Archived tasks">
							{#each list.archivedTasks as task (task.id)}
								<li>
									<TaskCard
										{task}
										assignee={memberById.get(task.assigneeId ?? '')}
										today={list.today}
										onToggle={() => {}}
									/>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			{/if}
		</section>

		<Card id="add-task" class="lg:col-span-2" labelledBy="add-task-heading">
			<h2 id="add-task-heading" class="text-lg font-semibold text-stone-900">Add a task</h2>
			{#if isAdmin}
				<p class="mt-1 mb-5 text-sm text-stone-600">
					Choose who it is for, when it is due, and how many points it is worth.
				</p>
				<AddTaskForm members={list.members} onAdd={addTask} {busy} />
			{:else}
				<p class="mt-1 text-sm text-stone-600">
					Only household admins can add, edit, assign, or archive tasks. Ask an admin of {list
						.household.name} to add one.
				</p>
			{/if}
		</Card>
	</div>

	<Dialog
		id="edit-task"
		open={editing !== null}
		title="Edit task"
		description={editing ? `Changes to “${editing.title}” apply to every member.` : undefined}
		onClose={() => {
			if (!busy) editing = null;
		}}
	>
		{#if actionError && editing}
			<p role="alert" class="mb-4 text-sm font-medium text-apricot-800">{actionError}</p>
		{/if}
		{#if editing}
			{#key editing.id}
				<AddTaskForm
					idPrefix="edit-task"
					members={list.members}
					initial={draftOf(editing)}
					submitLabel="Save changes"
					onAdd={saveEdit}
					onCancel={() => (editing = null)}
					{busy}
				/>
			{/key}
		{/if}
	</Dialog>

	<ConfirmDialog
		id="archive-task"
		open={archiving !== null}
		title={archiving ? `Archive “${archiving.title}”?` : 'Archive task?'}
		description="The task leaves the list and no longer counts in the statistics. Its completions and the points already earned are kept."
		confirmLabel="Archive task"
		tone="danger"
		{busy}
		error={archiving ? actionError : null}
		onConfirm={confirmArchive}
		onCancel={() => {
			if (!busy) archiving = null;
		}}
	/>
{/if}
