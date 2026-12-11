export const studentNavigation = [
  { id: 'dashboard', label: 'Dashboard', icon: '⌂' },
  { id: 'games', label: 'Game', icon: '🎮' },
  { id: 'progress', label: 'Progress', icon: '▥' },
  { id: 'arenas', label: 'Arena', icon: '◉' },
  { id: 'history', label: 'Riwayat', icon: '▤' },
]

export const studentPageTitles = Object.fromEntries(
  studentNavigation.map(({ id, label }) => [id, label]),
)
