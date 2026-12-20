import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Lang, Theme } from './types'

const ro = {
  appName: 'ELECTRICIAN PRO',
  nav_dashboard: 'Dashboard', nav_time: 'Pontaj', nav_materials: 'Materiale', nav_tools: 'Scule',
  nav_tomorrow: 'Pregătire mâine', nav_calc: 'Calculator tehnic', nav_history: 'Istoric și rapoarte', nav_settings: 'Setări',
  menu: 'Meniu', close: 'Închide', save: 'Salvează', cancel: 'Anulează', delete: 'Șterge', edit: 'Editează', add: 'Adaugă',
  today: 'Astăzi', status: 'Stare zi', chantier: 'Chantier', chantierToday: 'Chantier azi', noChantier: 'Niciun chantier început',
  hoursToday: 'Ore lucrate azi', running: 'în curs',
  ph_idle: 'Ziua nu a început', ph_atGreen: 'La Green (depozit)', ph_travelling: 'În drum spre chantier',
  ph_atChantier: 'La chantier', ph_returning: 'În drum de întoarcere', ph_done: 'Ziua încheiată',
  a_startGreen: 'START GREEN', a_leaveGreen: 'PLECARE GREEN', a_startChantier: 'START CHANTIER',
  a_finishChantier: 'FINISH CHANTIER', a_finishDay: 'FINISH ZI',
  chantierName: 'Nume chantier', chantierPh: 'Scrie numele chantierului…', recent: 'Recente',
  errAction: 'Această acțiune nu este disponibilă în starea curentă.', errNeedChantier: 'Introdu mai întâi numele chantierului.',
  errOrder: 'Orele nu sunt în ordine cronologică.', errNoTimes: 'Completează cel puțin o oră.', errBreak: 'Pauza este invalidă (negativă sau mai lungă decât ziua).',
  missingGreenDeparture: 'Lipsește ora de plecare din Green – timpul de drum nu poate fi calculat.',
  missingChantierDeparture: 'Lipsește ora de plecare de la chantier.',
  dashMaterials: 'Materiale de pregătit pentru mâine', dashTasks: 'Pregătiri nefinalizate', dashNotif: 'Notificări următoare',
  stage3: 'Se activează în Stage 3 (Materiale, Scule, Pregătire).', stage4: 'Se activează în Stage 4 (Notificări).',
  quickAccess: 'Acces rapid',
  soon: 'Modul în dezvoltare', soonText: (s: number) => `Acest modul va fi construit în Stage ${s}. Navigarea funcționează, dar modulul nu este încă implementat.`,
  greenArrival: 'Sosire Green', greenDeparture: 'Plecare Green', chantierArrival: 'Sosire chantier', chantierDeparture: 'Plecare chantier',
  endOfDay: 'Sfârșit zi', breakMin: 'Pauză (minute)', notes: 'Note', date: 'Dată',
  depot: 'Timp la depozit', travel: 'Timp de drum', atChantier: 'Timp la chantier', returnTravel: 'Drum întoarcere', total: 'Total lucrat',
  daily: 'Zi', weekly: 'Săptămână', monthly: 'Lună',
  newEntry: 'Intrare nouă', editEntry: 'Editează intrarea', addRetro: 'Adaugă intrare retroactivă', noEntries: 'Nicio intrare în această zi.',
  confirmDelete: 'Ștergi această intrare?', exportCsv: 'Export CSV', exportNote: 'PDF și Excel vor fi adăugate în Stage 6.',
  breakNote: 'Pauza se scade o singură dată din total; timpul de drum nu se numără de două ori.',
  prevMonth: 'Luna anterioară', nextMonth: 'Luna următoare', daysWorked: 'Zile lucrate', week: 'Săpt.', hours: 'Ore',
  byChantier: 'Pe chantiere', byWeek: 'Pe săptămâni', byDay: 'Pe zile', days: 'zile', empty: 'Nicio dată în această lună.',
  historyStage: 'Materialele și listele de pregătire vor apărea aici după Stage 3.',
  language: 'Limbă', theme: 'Temă', dark: 'Întunecat', light: 'Luminos',
  offlineNote: 'Datele sunt salvate local pe acest dispozitiv (IndexedDB) și funcționează offline. Sincronizarea Supabase vine în Stage 4.',
  overnightNote: 'Notă: o intrare trebuie să înceapă și să se încheie în aceeași zi calendaristică.',
  weekdays: ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D'], locale: 'ro-RO',
}
const fr: typeof ro = {
  appName: 'ELECTRICIAN PRO',
  nav_dashboard: 'Tableau de bord', nav_time: 'Pointage', nav_materials: 'Matériel', nav_tools: 'Outils',
  nav_tomorrow: 'Préparation demain', nav_calc: 'Calculateur technique', nav_history: 'Historique et rapports', nav_settings: 'Paramètres',
  menu: 'Menu', close: 'Fermer', save: 'Enregistrer', cancel: 'Annuler', delete: 'Supprimer', edit: 'Modifier', add: 'Ajouter',
  today: "Aujourd'hui", status: 'État de la journée', chantier: 'Chantier', chantierToday: "Chantier du jour", noChantier: 'Aucun chantier commencé',
  hoursToday: "Heures travaillées aujourd'hui", running: 'en cours',
  ph_idle: "La journée n'a pas commencé", ph_atGreen: 'Chez Green (dépôt)', ph_travelling: 'En route vers le chantier',
  ph_atChantier: 'Sur le chantier', ph_returning: 'Sur le retour', ph_done: 'Journée terminée',
  a_startGreen: 'DÉBUT GREEN', a_leaveGreen: 'DÉPART GREEN', a_startChantier: 'DÉBUT CHANTIER',
  a_finishChantier: 'FIN CHANTIER', a_finishDay: 'FIN DE JOURNÉE',
  chantierName: 'Nom du chantier', chantierPh: 'Saisir le nom du chantier…', recent: 'Récents',
  errAction: "Cette action n'est pas disponible dans l'état actuel.", errNeedChantier: "Saisissez d'abord le nom du chantier.",
  errOrder: "Les heures ne sont pas dans l'ordre chronologique.", errNoTimes: 'Renseignez au moins une heure.', errBreak: 'Pause invalide (négative ou plus longue que la journée).',
  missingGreenDeparture: "L'heure de départ de Green manque – le temps de trajet ne peut pas être calculé.",
  missingChantierDeparture: "L'heure de départ du chantier manque.",
  dashMaterials: 'Matériel à préparer pour demain', dashTasks: 'Préparations non terminées', dashNotif: 'Prochaines notifications',
  stage3: 'Sera activé à l’étape 3 (Matériel, Outils, Préparation).', stage4: 'Sera activé à l’étape 4 (Notifications).',
  quickAccess: 'Accès rapide',
  soon: 'Module en développement', soonText: (s: number) => `Ce module sera construit à l’étape ${s}. La navigation fonctionne, mais le module n’est pas encore implémenté.`,
  greenArrival: 'Arrivée Green', greenDeparture: 'Départ Green', chantierArrival: 'Arrivée chantier', chantierDeparture: 'Départ chantier',
  endOfDay: 'Fin de journée', breakMin: 'Pause (minutes)', notes: 'Notes', date: 'Date',
  depot: 'Temps au dépôt', travel: 'Temps de trajet', atChantier: 'Temps sur chantier', returnTravel: 'Trajet retour', total: 'Total travaillé',
  daily: 'Jour', weekly: 'Semaine', monthly: 'Mois',
  newEntry: 'Nouvelle entrée', editEntry: "Modifier l'entrée", addRetro: 'Ajouter une entrée rétroactive', noEntries: 'Aucune entrée ce jour.',
  confirmDelete: 'Supprimer cette entrée ?', exportCsv: 'Export CSV', exportNote: 'PDF et Excel seront ajoutés à l’étape 6.',
  breakNote: 'La pause est déduite une seule fois du total ; le trajet n’est pas compté deux fois.',
  prevMonth: 'Mois précédent', nextMonth: 'Mois suivant', daysWorked: 'Jours travaillés', week: 'Sem.', hours: 'Heures',
  byChantier: 'Par chantier', byWeek: 'Par semaine', byDay: 'Par jour', days: 'jours', empty: 'Aucune donnée ce mois-ci.',
  historyStage: 'Le matériel et les listes de préparation apparaîtront ici après l’étape 3.',
  language: 'Langue', theme: 'Thème', dark: 'Sombre', light: 'Clair',
  offlineNote: 'Les données sont enregistrées localement sur cet appareil (IndexedDB) et fonctionnent hors ligne. La synchronisation Supabase arrive à l’étape 4.',
  overnightNote: 'Remarque : une entrée doit commencer et finir le même jour calendaire.',
  weekdays: ['L', 'Ma', 'Me', 'J', 'V', 'S', 'D'], locale: 'fr-BE',
}
export const dict = { ro, fr }
export type Dict = typeof ro

interface Ctx { lang: Lang; setLang: (l: Lang) => void; theme: Theme; setTheme: (t: Theme) => void; t: Dict }
const C = createContext<Ctx>(null as unknown as Ctx)
export const useI18n = () => useContext(C)

const read = <T extends string>(k: string, def: T): T => { try { return (localStorage.getItem(k) as T) || def } catch { return def } }

export function Providers({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => read('ep.lang', 'ro'))
  const [theme, setTheme] = useState<Theme>(() => read('ep.theme', 'dark'))
  useEffect(() => { try { localStorage.setItem('ep.lang', lang) } catch { /* ignore */ } document.documentElement.lang = lang }, [lang])
  useEffect(() => {
    try { localStorage.setItem('ep.theme', theme) } catch { /* ignore */ }
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])
  return <C.Provider value={{ lang, setLang, theme, setTheme, t: dict[lang] }}>{children}</C.Provider>
}
