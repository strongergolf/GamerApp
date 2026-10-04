// course-refs.mjs — add a course's surveyed YARDAGE MARKERS (sprinkler heads, plates) to the
// shipped course data, so every device picks them up on its next load.
//
//   node course-refs.mjs <course-id> <markers.csv> [--replace]
//
// <course-id>  a course in public/preset-courses.json (preset-ugc, preset-shaughnessy,
//              preset-vancouvergc ...)
// <markers.csv> one marker a line:  hole,label,lat,lon
//              e.g.  4,150,49.25412,-123.19876      (a header line is fine; it is skipped)
//              label is what prints beside it (S1, 150, "fwy sprinkler") — up to 12 characters
// --replace    drop the course's existing markers first (otherwise they are added to)
//
// Markers are kept as lat/lon on the hole (hole.refs), so they survive any redraw of the hole
// and an "Update from map". The course's rev goes up by one: on load, every device with the
// course refreshes it from this file (course-sync.js csPresetSync), keeping everything the golfer
// added. Then build and deploy as usual.
import fs from 'node:fs';

const [id, csvPath, ...flags] = process.argv.slice(2);
if(!id || !csvPath){ console.error('usage: node course-refs.mjs <course-id> <markers.csv> [--replace]'); process.exit(1); }
const FILE = 'public/preset-courses.json';
const list = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const course = list.find(c => c.id === id);
if(!course){ console.error(`no course "${id}" in ${FILE}: ${list.map(c=>c.id).join(', ')}`); process.exit(1); }

const rows = fs.readFileSync(csvPath, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  .map(l => l.split(',').map(x => x.trim().replace(/^"|"$/g, '')))
  .filter(r => r.length >= 4 && !isNaN(parseFloat(r[2])) && !isNaN(parseFloat(r[3])));
if(!rows.length){ console.error('no markers found (expected: hole,label,lat,lon)'); process.exit(1); }

const replace = flags.includes('--replace');
if(replace) course.holes.forEach(h => { delete h.refs; });
let added = 0; const missing = new Set(), done = new Set();
rows.forEach(([hole, label, lat, lon]) => {
  const h = course.holes.find(x => x.num === parseInt(hole));
  if(!h){ missing.add(hole); return; }
  if(!h.geo){ console.warn(`hole ${hole} is not georeferenced; re-import the course first`); return; }
  (h.refs = h.refs || []).push({ lat:+parseFloat(lat).toFixed(7), lon:+parseFloat(lon).toFixed(7), s:String(label||'').slice(0,12), src:'survey' });
  added++; done.add(h.num);
});
course.rev = (course.rev || 0) + 1;
fs.writeFileSync(FILE, JSON.stringify(list));
console.log(`${course.name}: ${added} marker${added===1?'':'s'} ${replace?'set':'added'} on ${done.size} hole${done.size===1?'':'s'}; rev now ${course.rev}.`
  + (missing.size ? ` No hole ${[...missing].join(', ')} on this course.` : '') + ' Build and deploy to ship it.');
