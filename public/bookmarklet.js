/**
 * Poke'Catch Box Exporter (read-only bookmarklet)
 * Runs on https://pokecatch-online.app, reads localStorage["gachamon-save-v1"],
 * unpacks SaveWire (fmt: 2) if packed, collects owned Pokémon from Box/Team,
 * Day Care (pension), and Underground (excluding lent mons), and downloads
 * pokecatch-box.json in pcsim-box v1 format. Never modifies the save.
 */
(function () {
  var SAVE_KEY = "gachamon-save-v1";
  var FORMAT = "pcsim-box";
  var VERSION = 1;

  function notify(msg) {
    try {
      window.alert("[Poke'Catch Box Export] " + msg);
    } catch (_) {}
  }

  function unpackSaveWire(raw) {
    if (!raw || typeof raw !== "object") return null;
    if (raw.fmt !== 2 || !raw.mz || !Array.isArray(raw.mz.m)) return raw;
    var mz = raw.mz;
    var regs = Array.isArray(mz.r) ? mz.r : [];
    var wheres = Array.isArray(mz.w) ? mz.w : [];
    var mons = mz.m.map(function (entry) {
      if (!Array.isArray(entry)) return entry;
      var m = { shiny: false };
      if (entry[0] != null) m.uid = entry[0];
      if (entry[1] != null) m.id = entry[1];
      if (entry[2] != null) m.level = entry[2];
      if (entry[3] != null) m.xp = entry[3];
      if (entry[4] != null && regs[entry[4]] !== undefined) m.reg = regs[entry[4]];
      if (entry[5] != null && wheres[entry[5]] !== undefined) m.where = wheres[entry[5]];
      if (entry[7] && typeof entry[7] === "object" && !Array.isArray(entry[7])) {
        var extra = entry[7];
        for (var k in extra) {
          if (Object.prototype.hasOwnProperty.call(extra, k) && k !== "__proto__" && k !== "constructor" && k !== "prototype") {
            m[k] = extra[k];
          }
        }
      }
      return m;
    });
    return Object.assign({}, raw, { mons: mons });
  }

  function pickMon(m, source) {
    if (!m || typeof m !== "object" || m.lent) return null;
    var id = Number(m.id);
    if (!Number.isInteger(id) || id <= 0) return null;
    var out = {
      uid: typeof m.uid === "string" && m.uid ? m.uid : String(id) + "-" + Math.random().toString(36).slice(2, 8),
      id: id,
      level: Math.max(1, Math.min(100, Math.floor(Number(m.level) || 1))),
      rank: Math.max(0, Math.min(5, Math.floor(Number(m.rank) || 0))),
      shiny: Boolean(m.shiny),
      source: source
    };
    if (m.taste && typeof m.taste === "object" && typeof m.taste.h === "string") {
      var up = {};
      if (m.taste.up && typeof m.taste.up === "object") {
        for (var k in m.taste.up) {
          if (Object.prototype.hasOwnProperty.call(m.taste.up, k) && Number(m.taste.up[k]) > 0) {
            up[k] = Number(m.taste.up[k]);
          }
        }
      }
      out.taste = { h: m.taste.h, up: up };
    }
    if (Array.isArray(m.ban) && m.ban.length > 0) {
      out.ban = m.ban.filter(function (x) { return typeof x === "string" && x.length > 0; });
    }
    if (typeof m.sb === "number" && m.sb >= 0) {
      out.shinyBonus = m.sb;
    }
    return out;
  }

  function extractFromSave(raw) {
    var save = unpackSaveWire(raw);
    if (!save || typeof save !== "object") throw new Error("Invalid save data");
    var teamSet = new Set(Array.isArray(save.team) ? save.team : []);
    var seen = new Set();
    var mons = [];

    function add(m, source) {
      var item = pickMon(m, source);
      if (!item || seen.has(item.uid)) return;
      seen.add(item.uid);
      mons.push(item);
    }

    if (Array.isArray(save.mons)) {
      for (var i = 0; i < save.mons.length; i++) {
        var m = save.mons[i];
        add(m, m && teamSet.has(m.uid) ? "team" : "box");
      }
    }
    if (save.pension && Array.isArray(save.pension.mons)) {
      for (var j = 0; j < save.pension.mons.length; j++) {
        var p = save.pension.mons[j];
        if (p && p.mon) add(p.mon, "pension");
      }
    }
    if (save.under && Array.isArray(save.under.slots)) {
      for (var u = 0; u < save.under.slots.length; u++) {
        var slot = save.under.slots[u];
        if (slot && Array.isArray(slot.mons)) {
          for (var k = 0; k < slot.mons.length; k++) {
            add(slot.mons[k], "under");
          }
        }
      }
    }

    return {
      format: FORMAT,
      version: VERSION,
      game: "0.6.41",
      exportedAt: new Date().toISOString(),
      count: mons.length,
      mons: mons
    };
  }

  try {
    var rawText = window.localStorage.getItem(SAVE_KEY);
    if (!rawText) {
      notify("No Poke'Catch save found on this page. Open https://pokecatch-online.app first.");
      return;
    }
    var payload = extractFromSave(JSON.parse(rawText));
    var json = JSON.stringify(payload);
    var blob = new Blob([json], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "pokecatch-box.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  } catch (err) {
    notify("Export failed: " + (err && err.message ? err.message : String(err)));
  }
})();
