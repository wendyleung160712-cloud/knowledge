import type { Child, Report, Store, WordGate, WrongItem } from '../types';

const KEY = 'study-hub.v1';

function emptyChild(id: string, name: string): Child {
  return { id, name, note: '' };
}

export function freshStore(): Store {
  const child = emptyChild('child', '孩子');
  return {
    version: 1,
    children: [child],
    activeChildId: child.id,
    diagnoses: { [child.id]: [] },
    wrongs: { [child.id]: [] },
    vocab: { [child.id]: {} },
    customBooks: [],
  };
}

function ensureChild(store: Store, id: string): Store {
  return {
    ...store,
    diagnoses: { ...store.diagnoses, [id]: store.diagnoses[id] || [] },
    wrongs: { ...store.wrongs, [id]: store.wrongs[id] || [] },
    vocab: { ...store.vocab, [id]: store.vocab[id] || {} },
  };
}

export function loadStore(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshStore();
    const parsed = JSON.parse(raw) as Store;
    if (parsed.version !== 1 || !Array.isArray(parsed.children) || !parsed.children.length) return freshStore();
    return ensureChild(parsed, parsed.activeChildId || parsed.children[0].id);
  } catch {
    return freshStore();
  }
}

export function saveStore(store: Store) {
  localStorage.setItem(KEY, JSON.stringify(store));
}

export function activeChild(store: Store): Child {
  return store.children.find((child) => child.id === store.activeChildId) || store.children[0];
}

export function addChild(store: Store, name: string): Store {
  const id = `c${Date.now().toString(36)}`;
  const next = ensureChild(
    { ...store, children: [...store.children, emptyChild(id, name.trim() || '孩子')], activeChildId: id },
    id,
  );
  return next;
}

export function renameChild(store: Store, id: string, name: string, note: string): Store {
  return {
    ...store,
    children: store.children.map((child) => (child.id === id ? { ...child, name: name.trim() || child.name, note } : child)),
  };
}

export function rememberReport(store: Store, report: Report): Store {
  const id = store.activeChildId;
  const prev = store.diagnoses[id] || [];
  if (prev.some((item) => item.id === report.id)) return store;
  return ensureChild({ ...store, diagnoses: { ...store.diagnoses, [id]: [report, ...prev].slice(0, 30) } }, id);
}

export function addWrong(store: Store, item: WrongItem): Store {
  const id = store.activeChildId;
  const prev = store.wrongs[id] || [];
  return ensureChild({ ...store, wrongs: { ...store.wrongs, [id]: [item, ...prev].slice(0, 200) } }, id);
}

export function patchWord(store: Store, key: string, gate: WordGate): Store {
  const id = store.activeChildId;
  const vocab = { ...(store.vocab[id] || {}), [key]: gate };
  return ensureChild({ ...store, vocab: { ...store.vocab, [id]: vocab } }, id);
}

export function childWrongs(store: Store): WrongItem[] {
  return store.wrongs[store.activeChildId] || [];
}

export function childVocab(store: Store): Record<string, WordGate> {
  return store.vocab[store.activeChildId] || {};
}

export function childReports(store: Store): Report[] {
  return store.diagnoses[store.activeChildId] || [];
}
