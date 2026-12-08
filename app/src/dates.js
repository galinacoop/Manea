// Dates : toujours de vraies dates (AAAA-MM-JJ) stockées en base, affichées en heure locale.

export function isoLocal(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function aujourdhui() { return isoLocal(); }

export function decaler(iso, n) {
  const [a, m, j] = iso.split("-").map(Number);
  return isoLocal(new Date(a, m - 1, j + n));
}

// Nombre de jours entre deux dates ISO (b - a)
export function ecartJours(a, b) {
  const [a1, m1, j1] = a.split("-").map(Number);
  const [a2, m2, j2] = b.split("-").map(Number);
  return Math.round((Date.UTC(a2, m2 - 1, j2) - Date.UTC(a1, m1 - 1, j1)) / 864e5);
}

const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function dateLongue(iso, options = { weekday: "long", day: "numeric", month: "long" }) {
  const [a, m, j] = iso.split("-").map(Number);
  return new Date(a, m - 1, j).toLocaleDateString("fr-FR", options);
}

// « Aujourd'hui », « Demain », « Hier », sinon « Jeudi 10 décembre »
export function libelleJour(iso) {
  if (!iso) return "À planifier";
  const n = ecartJours(aujourdhui(), iso);
  if (n === 0) return "Aujourd'hui";
  if (n === 1) return "Demain";
  if (n === -1) return "Hier";
  return majuscule(dateLongue(iso));
}

export const heureCourte = (h) => (h ? h.slice(0, 5) : null);

export function heureDe(ts) {
  const d = new Date(ts);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// Salutation selon le moment de la journée
export function salutation(prenom) {
  const h = new Date().getHours();
  const debut = h < 5 ? "Bonsoir" : h < 7 ? "Bon début de journée" : h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir";
  return prenom ? `${debut}, ${prenom}` : debut;
}

export { majuscule };
