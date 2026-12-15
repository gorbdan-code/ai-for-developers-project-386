const WEEKDAYS = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
const MONTHS_GENITIVE = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

function pluralize(value: number, forms: [string, string, string]): string {
  const mod100 = value % 100;
  if (mod100 >= 11 && mod100 <= 19) {
    return forms[2];
  }
  const mod10 = mod100 % 10;
  if (mod10 === 1) {
    return forms[0];
  }
  if (mod10 >= 2 && mod10 <= 4) {
    return forms[1];
  }
  return forms[2];
}

export function formatDurationWords(durationMinutes: number): string {
  const hours = Math.floor(durationMinutes / 60);
  const minutes = durationMinutes % 60;
  const parts: string[] = [];
  if (hours > 0) {
    parts.push(`${hours} ${pluralize(hours, ["час", "часа", "часов"])}`);
  }
  if (minutes > 0) {
    parts.push(`${minutes} ${pluralize(minutes, ["минута", "минуты", "минут"])}`);
  }
  return parts.join(" ");
}

function parseDate(date: string): { year: number; month: number; day: number } {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day };
}

export function formatDayButton(date: string): string {
  const { year, month, day } = parseDate(date);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${weekday}, ${day} ${MONTHS_GENITIVE[month - 1]}`;
}

export function formatDateLong(date: string): string {
  const { year, month, day } = parseDate(date);
  return `${day} ${MONTHS_GENITIVE[month - 1]} ${year}`;
}

export function formatTime(startsAt: string): string {
  return startsAt.slice(11, 16);
}

export const SLOT_TIMES: readonly string[] = Array.from({ length: 36 }, (_, index) => {
  const totalMinutes = 9 * 60 + index * 15;
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const minutes = String(totalMinutes % 60).padStart(2, "0");
  return `${hours}:${minutes}`;
});
