const empty = () => ({schema: 1, current: null, conversations: []});
const validMessage = m => m && ['user','assistant'].includes(m.role) &&
  typeof m.content === 'string' && m.content.length <= 20000;

function decode(raw) {
  if (raw === null) return empty();
  const state = JSON.parse(raw);
  if (state?.schema !== 1 || !Array.isArray(state.conversations) ||
      !state.conversations.every(c => c && typeof c.id === 'string' &&
        typeof c.title === 'string' && Number.isFinite(c.updated) &&
        Array.isArray(c.messages) && c.messages.every(validMessage))) {
    throw Error('unreadable history');
  }
  return state;
}

export function createConversationStore(storage, scope, {persistent = true, locks = globalThis.navigator?.locks} = {}) {
  const key = 'wq-public-conversations-v1:' + scope;
  let saving = persistent && !!locks;
  let temporary = empty();
  let current = null;
  let error = persistent && !locks ? 'unavailable' : null;
  let pending = Promise.resolve();

  function read() {
    try {
      const state = decode(storage.getItem(key));
      error = null;
      return state;
    } catch {
      error = 'unavailable';
      throw Error('unavailable');
    }
  }

  function run(action) {
    const result = pending.then(() => action());
    pending = result.catch(() => {});
    return result;
  }

  function mutate(change, write = true) {
    return run(async () => {
      if (!saving) return change(temporary);
      return locks.request(key, () => {
        const state = read();
        const result = change(state);
        try {
          if (write) storage.setItem(key, JSON.stringify(state));
        } catch {
          error = 'unavailable';
          throw Error('unavailable');
        }
        return result;
      });
    });
  }

  function create(state, messages = []) {
    if (state.conversations.length >= 50) throw Error('limit');
    const id = globalThis.crypto.randomUUID();
    state.conversations.unshift({
      id, title: messages[0]?.content.slice(0, 60) || 'محادثة جديدة',
      updated: Date.now(), messages
    });
    state.current = id;
    return id;
  }

  return {
    key,
    get saving() { return saving; },
    get error() { return error; },
    snapshot() {
      const state = saving ? read() : temporary;
      if (current === null) current = state.current ?? '';
      const selection = current;
      return structuredClone({
        ...state,
        current: state.conversations.some(c => c.id === selection) ? selection : null
      });
    },
    setSaving(enabled) {
      return run(() => {
        if (enabled === saving) return;
        if (enabled) {
          if (!locks) throw Error('unavailable');
          read();
        }
        temporary = empty();
        current = null;
        saving = enabled;
        error = null;
      });
    },
    select(id) {
      return mutate(state => {
        if (id !== null && !state.conversations.some(c => c.id === id)) throw Error('missing');
        current = id ?? '';
      }, false);
    },
    saveTurn(id, revision, user, assistant) {
      const turn = [{role:'user', content:user}, {role:'assistant', content:assistant}];
      if (!turn.every(validMessage)) return Promise.reject(Error('invalid message'));
      return mutate(state => {
        if (!id) return create(state, turn);
        const chat = state.conversations.find(c => c.id === id);
        if (!chat) throw Error('missing');
        if ((chat.revision ?? 0) !== revision) throw Error('conflict');
        if (chat.messages.length >= 100) throw Error('full');
        chat.messages.push(...turn);
        chat.revision = revision + 1;
        chat.updated = Date.now();
        chat.title = chat.messages[0].content.slice(0, 60);
        state.current = id;
        return id;
      });
    },
    remove(id) {
      return mutate(state => {
        state.conversations = state.conversations.filter(c => c.id !== id);
        if (state.current === id) state.current = null;
      });
    },
    discardTemporary() {
      return run(() => {
        temporary = empty();
        if (!saving) current = null;
      });
    },
    clear() {
      return run(async () => {
        if (saving) {
          await locks.request(key, () => {
            try { storage.removeItem(key); }
            catch { error = 'unavailable'; throw Error('unavailable'); }
          });
        }
        temporary = empty();
        current = null;
        error = null;
      });
    }
  };
}
