const INDIA_TIME_ZONE = 'Asia/Kolkata';

/** Format timestamps in the Import log style: Indian date and 24-hour time. */
export const getIndianDateTimeParts = (value, { seconds = true } = {}) => {
    if (!value) return '-';

    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return null;

    const dateParts = new Intl.DateTimeFormat('en-GB', {
        timeZone: INDIA_TIME_ZONE,
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).format(date);

    const timeParts = new Intl.DateTimeFormat('en-GB', {
        timeZone: INDIA_TIME_ZONE,
        hour: '2-digit',
        minute: '2-digit',
        ...(seconds ? { second: '2-digit' } : {}),
        hourCycle: 'h23',
    }).format(date);

    return { date: dateParts, time: timeParts };
};

/** Single-line variant for compact cells, retaining the same Indian format. */
export const formatIndianDateTime = (value, options = {}) => {
    const parts = getIndianDateTimeParts(value, options);
    return typeof parts === 'string' ? parts : parts ? `${parts.date}, ${parts.time}` : '-';
};

export default formatIndianDateTime;
