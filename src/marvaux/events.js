// A tiny event emitter. The level says what happens (a footstep, the lamp going green, the canopy opening); nothing
// listens yet. Sound is attached later by subscribing here, without touching the scenes:
//
//   events.on('footstep', ({ who, surface }) => ...)      events.on('*', (name, data) => ...)
//
// Events emitted today:
//   sandbox:enter { id }                 footstep { who, surface: 'grass' | 'wet' | 'road' | 'earth' | 'cabin' | 'crop' ... }
//   cabin:start                          cabin:flak { near }            cabin:stand        cabin:hook
//   cabin:lamp { colour }                cabin:exit { who }             jump
//   canopy:open                          descent:holed                  descent:light { on }
//   landing { hard, marsh }              chute:cut                      click { answered }
//   found { who }                        container:down                 reply:open { id }   reply:choose { id, key }
//   line { speaker, kind }               fade
export function createEvents() {
  const subs = {};
  const log = [];
  return {
    log,
    on(name, fn) {
      (subs[name] ||= []).push(fn);
      return () => subs[name].splice(subs[name].indexOf(fn), 1);
    },
    emit(name, data = {}) {
      log.push(name);
      if (log.length > 400) log.shift();
      for (const fn of subs[name] || []) fn(data);
      for (const fn of subs['*'] || []) fn(name, data);
    },
  };
}
