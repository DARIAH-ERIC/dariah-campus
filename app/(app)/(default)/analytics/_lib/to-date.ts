/** A `YYYY-MM` month as the instant it starts at, in utc: format it in utc too, since it is a calendar month. */
export function toDate(month: string): Date {
	const [year = 0, monthIndex = 1] = month.split("-").map(Number);

	return new Date(Date.UTC(year, monthIndex - 1, 1));
}
