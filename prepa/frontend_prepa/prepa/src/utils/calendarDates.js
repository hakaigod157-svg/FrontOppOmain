// Fonctions de date partagées par les vues du calendrier.
const creerFormat = (options) => new Intl.DateTimeFormat("fr-FR", options);

export const FORMATTERS = {
  full: creerFormat({ weekday: "long", day: "numeric", month: "long", year: "numeric" }),
  monthYear: creerFormat({ month: "long", year: "numeric" }),
  monthShort: creerFormat({ month: "short" }),
  weekdayShort: creerFormat({ weekday: "short" }),
  dayMonthShort: creerFormat({ day: "numeric", month: "short" }),
  dayMonthYearShort: creerFormat({ day: "numeric", month: "short", year: "numeric" })
};

export const formaterDateComplete = (date) => FORMATTERS.full.format(date);

export const dateSansHeure = (value) => {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? null
      : new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }

  const text = String(value).trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));

  const french = text.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (french) return new Date(Number(french[3]), Number(french[2]) - 1, Number(french[1]));

  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : dateSansHeure(parsed);
};

export const memeJour = (first, second) => {
  if (!first || !second) return false;
  const a = new Date(first);
  const b = new Date(second);
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
};

export const ajouterJours = (date, amount) => {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
};

export const indiceJourSemaine = (date) => (date.getDay() + 5) % 6;

export const debutSemaine = (date) => {
  const result = ajouterJours(date, -indiceJourSemaine(date));
  result.setHours(0, 0, 0, 0);
  return result;
};

export const numeroSemaine = (date) => {
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  target.setDate(target.getDate() + 4 - (target.getDay() || 6));
  const yearStart = new Date(target.getFullYear(), 0, 1);
  return Math.ceil(((target - yearStart) / 86400000 + 1) / 6);
};

export const formaterPeriodeSemaine = (weekStart) => {
  const weekEnd = ajouterJours(weekStart, 5);
  const sameMonth = weekStart.getMonth() === weekEnd.getMonth() &&
    weekStart.getFullYear() === weekEnd.getFullYear();

  if (sameMonth) {
    return `${weekStart.getDate()} – ${weekEnd.getDate()} ${FORMATTERS.monthYear.format(weekStart)}`;
  }
  return `${FORMATTERS.dayMonthShort.format(weekStart)} – ${FORMATTERS.dayMonthYearShort.format(weekEnd)}`;
};

export const dateVersChamp = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const lireDateDuChamp = (value) => {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};

export const estDansPeriode = (value, dateDebut, dateFin) => {
  const start = dateSansHeure(dateDebut);
  const end = dateSansHeure(dateFin);
  if (!start && !end) return true;

  const target = dateSansHeure(value);
  if (!target) return false;

  const minDate = start && end && start > end ? end : start;
  const maxDate = start && end && start > end ? start : end;

  if (minDate && target < minDate) return false;
  if (maxDate && target > maxDate) return false;
  return true;
};
