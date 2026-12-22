// championship.js — cup points, race standings and the four-race Grand Prix.

export const CUP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
export const CUP_TRACK_ORDER = [0, 1, 2, 3];

export function sortRaceStandings(racers) {
  return [...racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });
}

export function assignRacePlaces(racers) {
  const standings = sortRaceStandings(racers);
  standings.forEach((racer, i) => { racer.place = i + 1; });
  return standings;
}

export function newCupState() {
  return { raceIndex: 0, points: new Map(), wins: new Map(), finished: false };
}

export function recordCupRace(cup, standings) {
  standings.forEach((racer, i) => {
    cup.points.set(racer.def.id, (cup.points.get(racer.def.id) || 0) + CUP_POINTS[i]);
    if (i === 0) cup.wins.set(racer.def.id, (cup.wins.get(racer.def.id) || 0) + 1);
  });
  cup.raceIndex += 1;
  cup.finished = cup.raceIndex >= CUP_TRACK_ORDER.length;
}

export function cupStandings(cup, roster) {
  return roster
    .map((def) => ({ def, points: cup.points.get(def.id) || 0, wins: cup.wins.get(def.id) || 0 }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins || a.def.name.localeCompare(b.def.name));
}

export function trophyForPlace(place) {
  if (place === 1) return "Gold Comet Trophy";
  if (place === 2) return "Silver Comet Trophy";
  if (place === 3) return "Bronze Comet Trophy";
  return "Carnival Finisher Ribbon";
}
