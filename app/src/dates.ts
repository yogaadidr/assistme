const format = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });

/** The day something happened, by the calendar of this device. */
export const day = (time: number) => format.format(time);
