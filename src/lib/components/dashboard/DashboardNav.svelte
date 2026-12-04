<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { NAV_ITEMS } from '#lib/navigation';

	/** Short descriptions for the "Explore" grid. Keys match `AppRoute` IDs. */
	const DESCRIPTIONS: Partial<Record<(typeof NAV_ITEMS)[number]['route'], string>> = {
		'/(app)/tasks': 'Assign chores, set due dates, and track points.',
		'/(app)/groceries': 'Keep one shared shopping list for the household.',
		'/(app)/calendar': 'See appointments and events on a monthly view.',
		'/(app)/expenses': 'Log spending and watch the monthly breakdown.',
		'/(app)/leaderboard': 'See who has earned the most points.',
		'/(app)/household': 'Manage members, roles, and invitations.',
		'/(app)/profile': 'Update your name, time zone, and password.'
	};

	const items = NAV_ITEMS.filter((item) => item.route !== '/(app)/dashboard');
</script>

<nav aria-labelledby="explore-heading" class="mt-6">
	<h2 id="explore-heading" class="mb-3 text-lg font-semibold text-stone-900">Explore HomeBase</h2>
	<ul class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
		{#each items as item (item.route)}
			<li>
				<a
					href={resolve(item.route)}
					class="group flex h-full items-start gap-3 rounded-2xl border border-sage-100 bg-white p-4 shadow-sm transition-colors hover:border-sage-300 hover:bg-sage-50"
				>
					<span
						class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700 group-hover:bg-sage-100 group-hover:text-sage-800"
					>
						<item.icon class="h-5 w-5" aria-hidden="true" />
					</span>
					<span class="min-w-0 flex-1">
						<span class="flex items-center gap-1 text-sm font-semibold text-stone-900">
							{item.label}
							<ArrowRight
								class="h-4 w-4 text-stone-400 transition-transform group-hover:translate-x-0.5 group-hover:text-sage-700"
								aria-hidden="true"
							/>
						</span>
						{#if DESCRIPTIONS[item.route]}
							<span class="mt-0.5 block text-xs text-stone-600">{DESCRIPTIONS[item.route]}</span>
						{/if}
					</span>
				</a>
			</li>
		{/each}
	</ul>
</nav>
