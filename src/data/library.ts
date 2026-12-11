/** Übungsbibliothek: gängige Kraftübungen nach Muskelgruppe und Gerät. */
export const GROUPS = ['Brust', 'Rücken', 'Schultern', 'Bizeps', 'Trizeps', 'Unterarme', 'Beine', 'Beinbeuger', 'Gesäß', 'Waden', 'Bauch', 'Ganzkörper'] as const;
export type Group = typeof GROUPS[number];
export type Equip = 'Langhantel' | 'Kurzhantel' | 'Maschine' | 'Kabelzug' | 'Körpergewicht' | 'SZ-Stange' | 'Kettlebell' | 'Multipresse' | 'Band';
export interface LibExercise { name: string; group: Group; equip: Equip; repMin: number; repMax: number; step: number }

type Row = [name: string, equip: Equip];
const STEP: Record<Equip, number> = { Langhantel: 2.5, Kurzhantel: 2, Maschine: 5, Kabelzug: 2.5, Körpergewicht: 2.5, 'SZ-Stange': 2.5, Kettlebell: 4, Multipresse: 2.5, Band: 1 };
/** Wiederholungsbereich nach Art: schwere Grundübungen 6–10, sonst 8–12, Isolation/Waden/Bauch 10–15. */
const g = (group: Group, rows: Row[], rep: [number, number] = [8, 12], heavy: string[] = []): LibExercise[] =>
  rows.map(([name, equip]) => { const h = heavy.includes(name); return { name, group, equip, repMin: h ? 6 : rep[0], repMax: h ? 10 : rep[1], step: STEP[equip] }; });

export const LIBRARY: LibExercise[] = [
  ...g('Brust', [
    ['Bankdrücken', 'Langhantel'], ['Schrägbankdrücken', 'Langhantel'], ['Negativbankdrücken', 'Langhantel'], ['Enges Bankdrücken', 'Langhantel'],
    ['Kurzhantel-Bankdrücken', 'Kurzhantel'], ['Kurzhantel-Schrägbankdrücken', 'Kurzhantel'], ['Kurzhantel-Negativbankdrücken', 'Kurzhantel'], ['Fliegende (Kurzhantel)', 'Kurzhantel'], ['Schrägbank-Fliegende', 'Kurzhantel'], ['Überzüge (Pullover)', 'Kurzhantel'],
    ['Brustpresse', 'Maschine'], ['Schrägbankpresse (Maschine)', 'Maschine'], ['Butterfly', 'Maschine'], ['Hammer-Strength-Brustpresse', 'Maschine'],
    ['Kabel-Crossover', 'Kabelzug'], ['Kabel-Fliegende tief nach hoch', 'Kabelzug'], ['Kabel-Fliegende hoch nach tief', 'Kabelzug'], ['Kabel-Brustpresse', 'Kabelzug'],
    ['Bankdrücken an der Multipresse', 'Multipresse'], ['Schrägbankdrücken an der Multipresse', 'Multipresse'],
    ['Liegestütze', 'Körpergewicht'], ['Dips (Brust)', 'Körpergewicht'],
  ], [8, 12], ['Bankdrücken', 'Schrägbankdrücken', 'Kurzhantel-Bankdrücken']),
  ...g('Rücken', [
    ['Kreuzheben', 'Langhantel'], ['Langhantelrudern', 'Langhantel'], ['Pendlay-Rudern', 'Langhantel'], ['T-Bar-Rudern', 'Langhantel'], ['Rack Pulls', 'Langhantel'],
    ['Einarmiges Kurzhantelrudern', 'Kurzhantel'], ['Kurzhantelrudern auf der Schrägbank', 'Kurzhantel'], ['Kurzhantel-Shrugs', 'Kurzhantel'],
    ['Latzug breit', 'Kabelzug'], ['Latzug eng', 'Kabelzug'], ['Latzug Untergriff', 'Kabelzug'], ['Einarmiger Latzug', 'Kabelzug'], ['Rudern am Kabel sitzend', 'Kabelzug'], ['Einarmiges Kabelrudern', 'Kabelzug'], ['Straight-Arm Pulldown', 'Kabelzug'], ['Face Pulls', 'Kabelzug'],
    ['Rudermaschine', 'Maschine'], ['Latzugmaschine', 'Maschine'], ['Brustgestütztes Rudern (Maschine)', 'Maschine'], ['Klimmzugmaschine (unterstützt)', 'Maschine'], ['Rückenstrecker (Maschine)', 'Maschine'], ['Langhantel-Shrugs', 'Langhantel'],
    ['Klimmzüge', 'Körpergewicht'], ['Chin-ups (Untergriff)', 'Körpergewicht'], ['Australian Pull-ups', 'Körpergewicht'], ['Hyperextensions', 'Körpergewicht'],
  ], [8, 12], ['Kreuzheben', 'Langhantelrudern', 'Pendlay-Rudern', 'Rack Pulls', 'T-Bar-Rudern', 'Klimmzüge']),
  ...g('Schultern', [
    ['Schulterdrücken stehend (Military Press)', 'Langhantel'], ['Schulterdrücken sitzend', 'Langhantel'], ['Push Press', 'Langhantel'], ['Aufrechtes Rudern', 'Langhantel'],
    ['Kurzhantel-Schulterdrücken', 'Kurzhantel'], ['Arnold Press', 'Kurzhantel'], ['Seitheben', 'Kurzhantel'], ['Frontheben', 'Kurzhantel'], ['Vorgebeugtes Seitheben', 'Kurzhantel'], ['Seitheben auf der Schrägbank', 'Kurzhantel'],
    ['Schulterpresse', 'Maschine'], ['Seitheben-Maschine', 'Maschine'], ['Reverse Butterfly', 'Maschine'],
    ['Seitheben am Kabel', 'Kabelzug'], ['Frontheben am Kabel', 'Kabelzug'], ['Reverse Fliegende am Kabel', 'Kabelzug'],
    ['Schulterdrücken an der Multipresse', 'Multipresse'], ['Pike Push-ups', 'Körpergewicht'], ['Band Pull-Aparts', 'Band'],
  ], [8, 12], ['Schulterdrücken stehend (Military Press)', 'Schulterdrücken sitzend', 'Push Press']),
  ...g('Bizeps', [
    ['Langhantel-Curls', 'Langhantel'], ['SZ-Curls', 'SZ-Stange'], ['Scott-Curls (SZ)', 'SZ-Stange'], ['Reverse Curls', 'SZ-Stange'],
    ['Kurzhantel-Curls', 'Kurzhantel'], ['Hammer Curls', 'Kurzhantel'], ['Schrägbank-Curls', 'Kurzhantel'], ['Konzentrationscurls', 'Kurzhantel'], ['Spider Curls', 'Kurzhantel'], ['Zottman Curls', 'Kurzhantel'],
    ['Kabel-Curls', 'Kabelzug'], ['Bayesian Curls (Kabel)', 'Kabelzug'], ['Seil-Hammer-Curls', 'Kabelzug'], ['Bizepsmaschine', 'Maschine'],
  ], [8, 12]),
  ...g('Trizeps', [
    ['French Press (SZ)', 'SZ-Stange'], ['Stirndrücken (Langhantel)', 'Langhantel'], ['Kurzhantel-Trizepsdrücken über Kopf', 'Kurzhantel'], ['Kickbacks', 'Kurzhantel'], ['Kurzhantel-French-Press', 'Kurzhantel'],
    ['Trizepsdrücken am Seil', 'Kabelzug'], ['Trizepsdrücken mit Stange', 'Kabelzug'], ['Überkopf-Trizepsdrücken am Kabel', 'Kabelzug'], ['Einarmiges Trizepsdrücken am Kabel', 'Kabelzug'],
    ['Trizepsmaschine', 'Maschine'], ['Dips-Maschine', 'Maschine'], ['Dips (Trizeps)', 'Körpergewicht'], ['Bankdips', 'Körpergewicht'], ['Diamant-Liegestütze', 'Körpergewicht'],
  ], [8, 12]),
  ...g('Unterarme', [
    ['Handgelenk-Curls', 'Langhantel'], ['Reverse Handgelenk-Curls', 'Langhantel'], ['Kurzhantel-Handgelenk-Curls', 'Kurzhantel'], ["Farmer's Walk", 'Kurzhantel'], ['Dead Hang', 'Körpergewicht'],
  ], [12, 15]),
  ...g('Beine', [
    ['Kniebeugen', 'Langhantel'], ['Frontkniebeugen', 'Langhantel'], ['Low-Bar-Kniebeugen', 'Langhantel'], ['Ausfallschritte (Langhantel)', 'Langhantel'], ['Box Squats', 'Langhantel'],
    ['Goblet Squats', 'Kurzhantel'], ['Bulgarische Split Squats', 'Kurzhantel'], ['Ausfallschritte gehend', 'Kurzhantel'], ['Step-ups', 'Kurzhantel'],
    ['Beinpresse', 'Maschine'], ['Hackenschmidt-Kniebeugen', 'Maschine'], ['Beinstrecker', 'Maschine'], ['Pendulum Squat', 'Maschine'], ['Belt Squat', 'Maschine'], ['Adduktorenmaschine', 'Maschine'],
    ['Kniebeugen an der Multipresse', 'Multipresse'], ['Kniebeugen ohne Gewicht', 'Körpergewicht'], ['Sissy Squats', 'Körpergewicht'],
  ], [8, 12], ['Kniebeugen', 'Frontkniebeugen', 'Low-Bar-Kniebeugen', 'Box Squats']),
  ...g('Beinbeuger', [
    ['Rumänisches Kreuzheben', 'Langhantel'], ['Kreuzheben mit gestreckten Beinen', 'Langhantel'], ['Good Mornings', 'Langhantel'], ['Kurzhantel-Rumänisches-Kreuzheben', 'Kurzhantel'],
    ['Beinbeuger liegend', 'Maschine'], ['Beinbeuger sitzend', 'Maschine'], ['Beinbeuger stehend', 'Maschine'], ['Nordic Curls', 'Körpergewicht'], ['Kabel-Beinbeuger', 'Kabelzug'],
  ], [8, 12], ['Rumänisches Kreuzheben', 'Kreuzheben mit gestreckten Beinen']),
  ...g('Gesäß', [
    ['Hip Thrusts', 'Langhantel'], ['Glute Bridge (Langhantel)', 'Langhantel'], ['Sumo-Kreuzheben', 'Langhantel'], ['Hip-Thrust-Maschine', 'Maschine'], ['Abduktorenmaschine', 'Maschine'], ['Glute-Kickback-Maschine', 'Maschine'],
    ['Kabel-Kickbacks', 'Kabelzug'], ['Kabel-Abduktion', 'Kabelzug'], ['Kettlebell Swings', 'Kettlebell'], ['Glute Bridge', 'Körpergewicht'], ['Frog Pumps', 'Körpergewicht'],
  ], [8, 12], ['Hip Thrusts', 'Sumo-Kreuzheben']),
  ...g('Waden', [
    ['Wadenheben stehend (Maschine)', 'Maschine'], ['Wadenheben sitzend', 'Maschine'], ['Wadenheben an der Beinpresse', 'Maschine'], ['Wadenheben an der Multipresse', 'Multipresse'], ['Einbeiniges Wadenheben', 'Kurzhantel'], ['Wadenheben ohne Gewicht', 'Körpergewicht'],
  ], [10, 15]),
  ...g('Bauch', [
    ['Crunches', 'Körpergewicht'], ['Beinheben hängend', 'Körpergewicht'], ['Knieheben hängend', 'Körpergewicht'], ['Plank (Sekunden)', 'Körpergewicht'], ['Seitstütz (Sekunden)', 'Körpergewicht'], ['Ab Wheel Rollout', 'Körpergewicht'], ['Russian Twists', 'Kurzhantel'], ['Dead Bug', 'Körpergewicht'],
    ['Kabel-Crunches', 'Kabelzug'], ['Pallof Press', 'Kabelzug'], ['Holzhacker am Kabel', 'Kabelzug'], ['Bauchmaschine', 'Maschine'], ['Rumpfrotation (Maschine)', 'Maschine'],
  ], [10, 15]),
  ...g('Ganzkörper', [
    ['Power Clean', 'Langhantel'], ['Thrusters', 'Langhantel'], ['Kettlebell Goblet Squat', 'Kettlebell'], ['Turkish Get-up', 'Kettlebell'], ['Kettlebell Clean & Press', 'Kettlebell'], ['Burpees', 'Körpergewicht'], ['Schlittenschieben', 'Maschine'],
  ], [6, 10]),
];

export const searchLibrary = (q: string, group?: Group | null) => {
  const n = q.trim().toLowerCase();
  return LIBRARY.filter(e => (!group || e.group === group) && (!n || e.name.toLowerCase().includes(n) || e.equip.toLowerCase().includes(n) || e.group.toLowerCase().includes(n)));
};
