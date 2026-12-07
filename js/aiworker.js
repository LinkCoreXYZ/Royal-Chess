/* Royal Chess - AI web worker */
importScripts('engine.js', 'ai.js');
self.onmessage = function (e) {
  var d = e.data, move = null;
  try {
    var ch = new RC.Chess(d.fen);
    ch.keys = d.keys || [ch.key()];
    move = RC.AI.best(ch, d.level);
  } catch (err) { move = null; }
  self.postMessage({ id: d.id, move: move });
};
