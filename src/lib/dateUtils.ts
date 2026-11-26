export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthIso(): string {
  return getTodayIso().slice(0, 7);
}

export function getDaysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getMonthStartIso(monthIso = getCurrentMonthIso()): string {
  return `${monthIso}-01`;
}

export function getFormattedToday(): string {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getMonthLabel(monthIso: string): string {
  const [year, month] = monthIso.split('-').map(Number);
  if (!year || !month) return monthIso;
  const d = new Date(year, month - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function getRecentMonthOptions(count = 6): { value: string; label: string }[] {
  const options: { value: string; label: string }[] = [];
  const now = new Date();
  for (let offset = -1; offset < count - 1; offset++) {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    options.push({ value: val, label: getMonthLabel(val) });
  }
  return options.sort((a, b) => a.value.localeCompare(b.value));
}

export function getDaysInMonth(monthIso: string): { date: string; day: number }[] {
  const [year, month] = monthIso.split('-').map(Number);
  if (!year || !month) return [];
  const totalDays = new Date(year, month, 0).getDate();
  const res: { date: string; day: number }[] = [];
  for (let day = 1; day <= totalDays; day++) {
    res.push({
      date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      day,
    });
  }
  return res;
}
