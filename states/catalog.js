import clear from './clear.js';
import day from './day.js';
import night from './night.js';
import sunrise from './sunrise.js';
import sunset from './sunset.js';
import rain from './rain.js';
import storm from './storm.js';
import overcast from './overcast.js';

export const BUILT_IN_STATES = Object.freeze(Object.fromEntries(
    [clear, day, night, sunrise, sunset, rain, storm, overcast].map(state => [state.id, Object.freeze(state)]),
));
