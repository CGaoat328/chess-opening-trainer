import play from './play.js';
import local from './local.js';
import checkers from './checkers.js';

export default [
  { id: '01', key: 'play', title: 'Play a game against a bot', run: play },
  { id: '02', key: 'local', title: 'Local two-player chess', run: local },
  { id: '03', key: 'checkers', title: 'English checkers', run: checkers },
];
