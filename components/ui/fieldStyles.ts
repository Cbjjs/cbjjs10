export const controlClass = 'w-full rounded-xl border border-gray-200 bg-gray-50 text-sm text-slate-800 outline-none transition focus:border-cbjjs-blue focus:ring-2 focus:ring-cbjjs-blue/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white';

export function controlSizeClass(size: 'sm' | 'md') {
  return size === 'sm' ? 'px-3 py-2.5' : 'px-4 py-3';
}

export const labelClass = 'mb-2 block text-xs font-bold text-gray-600 dark:text-gray-300';

export const labelClassCompact = 'block text-xs font-bold text-gray-700 dark:text-gray-300';

export const labelClassTiny = 'mb-1 block text-[11px] text-gray-500 dark:text-gray-400';
