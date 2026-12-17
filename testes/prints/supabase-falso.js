// Cliente falso do Supabase, usado SÓ no build de prints (CICLO_PRINTS=1).
// Lê os dados de exemplo de globalThis.__DADOS (injetados pelo Playwright antes do app abrir).
// Nada sai do navegador: insert/update/delete mudam só a memória desta aba.

const dados = () => globalThis.__DADOS;
const copia = (x) => JSON.parse(JSON.stringify(x));
const usuario = () => dados().usuario;
const sessao = () => ({
  access_token: 'falso',
  token_type: 'bearer',
  expires_in: 99999,
  expires_at: Math.floor(Date.now() / 1000) + 99999,
  refresh_token: 'falso',
  user: usuario(),
});

// Relações que o app pede com select("alias:tabela(...)"): coluna da chave estrangeira e tabela de destino.
const RELACOES = {
  exercicio: { coluna: 'exercicio_id', tabela: 'exercicios' },
  exercicios: { coluna: 'exercicio_id', tabela: 'exercicios' },
  alt: { coluna: 'alternativa_id', tabela: 'exercicios' },
  treinos: { coluna: 'treino_id', tabela: 'treinos' },
  sessoes: { coluna: 'sessao_id', tabela: 'sessoes' },
};

// Divide "a, b(c, d), e:f(g)" respeitando parênteses.
function partes(texto) {
  const saida = [];
  let nivel = 0, atual = '';
  for (const ch of texto) {
    if (ch === '(') nivel++;
    if (ch === ')') nivel--;
    if (ch === ',' && nivel === 0) { saida.push(atual.trim()); atual = ''; } else atual += ch;
  }
  if (atual.trim()) saida.push(atual.trim());
  return saida;
}

function projeta(linha, colunas) {
  if (colunas === '*') return linha;
  const saida = {};
  for (const p of partes(colunas)) {
    if (p.includes('(')) continue;
    if (linha[p] !== undefined) saida[p] = linha[p];
  }
  return saida;
}

class Consulta {
  constructor(tabela) {
    this.tabela = tabela;
    this.operacao = 'select';
    this.colunas = '*';
    this.filtros = [];
    this.ordem = [];
    this.limite = null;
    this.unico = null;
    this.corpo = null;
  }
  select(colunas = '*') { this.colunas = colunas; return this; }
  insert(corpo) { this.operacao = 'insert'; this.corpo = corpo; return this; }
  upsert(corpo) { this.operacao = 'upsert'; this.corpo = corpo; return this; }
  update(corpo) { this.operacao = 'update'; this.corpo = corpo; return this; }
  delete() { this.operacao = 'delete'; return this; }
  eq(c, v) { this.filtros.push((r) => r[c] === v); return this; }
  neq(c, v) { this.filtros.push((r) => r[c] !== v); return this; }
  gt(c, v) { this.filtros.push((r) => r[c] > v); return this; }
  gte(c, v) { this.filtros.push((r) => r[c] >= v); return this; }
  lt(c, v) { this.filtros.push((r) => r[c] < v); return this; }
  lte(c, v) { this.filtros.push((r) => r[c] <= v); return this; }
  in(c, lista) { this.filtros.push((r) => lista.includes(r[c])); return this; }
  is(c, v) { this.filtros.push((r) => (v === null ? r[c] == null : r[c] === v)); return this; }
  not(c, op, v) {
    if (op === 'is' && v === null) this.filtros.push((r) => r[c] != null);
    else this.filtros.push((r) => r[c] !== v);
    return this;
  }
  order(c, { ascending = true } = {}) { this.ordem.push({ c, ascending }); return this; }
  limit(n) { this.limite = n; return this; }
  single() { this.unico = 'single'; return this; }
  maybeSingle() { this.unico = 'maybe'; return this; }

  linhasFiltradas() {
    let linhas = copia(dados()[this.tabela] ?? []).filter((r) => this.filtros.every((f) => f(r)));
    for (const { c, ascending } of [...this.ordem].reverse()) {
      linhas.sort((a, b) => {
        const x = a[c], y = b[c];
        if (x === y) return 0;
        if (x == null) return 1;
        if (y == null) return -1;
        return (x > y ? 1 : -1) * (ascending ? 1 : -1);
      });
    }
    if (this.limite != null) linhas = linhas.slice(0, this.limite);
    return linhas;
  }

  aplicaRelacoes(linha) {
    let saida = { ...linha };
    for (const p of partes(this.colunas)) {
      const m = p.match(/^(?:(\w+):)?(\w+)(!inner)?\((.*)\)$/);
      if (!m) continue;
      const alias = m[1] ?? m[2];
      const relacao = RELACOES[alias] ?? RELACOES[m[2]];
      if (!relacao) continue;
      const alvo = (dados()[relacao.tabela] ?? []).find((x) => x.id === linha[relacao.coluna]) ?? null;
      if (!alvo && m[3]) return null; // !inner: descarta a linha sem par
      saida[alias] = alvo ? projeta(alvo, m[4].trim()) : null;
    }
    return saida;
  }

  resultado(linhas) {
    const comRelacoes = linhas.map((l) => this.aplicaRelacoes(l)).filter((l) => l !== null);
    const chaves = partes(this.colunas).map((p) => {
      const m = p.match(/^(?:(\w+):)?(\w+)/);
      return m ? (m[1] ?? m[2]) : p;
    });
    const projetadas = this.colunas === '*'
      ? comRelacoes
      : comRelacoes.map((l) => Object.fromEntries(chaves.filter((k) => k in l).map((k) => [k, l[k]])));
    if (this.unico === 'single') {
      if (projetadas.length !== 1) return { data: null, error: { message: 'Nenhuma linha (ou mais de uma)', code: 'PGRST116' } };
      return { data: projetadas[0], error: null };
    }
    if (this.unico === 'maybe') return { data: projetadas[0] ?? null, error: null };
    return { data: projetadas, error: null };
  }

  executa() {
    const tabela = dados()[this.tabela] ?? (dados()[this.tabela] = []);
    if (this.operacao === 'select') return this.resultado(this.linhasFiltradas());

    if (this.operacao === 'insert' || this.operacao === 'upsert') {
      const novos = (Array.isArray(this.corpo) ? this.corpo : [this.corpo]).map((r) => ({
        id: r.id ?? crypto.randomUUID(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...r,
      }));
      novos.forEach((r) => {
        const existente = this.operacao === 'upsert' ? tabela.find((x) => x.id === r.id) : null;
        if (existente) Object.assign(existente, r); else tabela.push(r);
      });
      return this.resultado(novos);
    }

    const alvo = tabela.filter((r) => this.filtros.every((f) => f(r)));
    if (this.operacao === 'update') {
      alvo.forEach((r) => Object.assign(r, this.corpo, { updated_at: new Date().toISOString() }));
      return this.resultado(alvo);
    }
    if (this.operacao === 'delete') {
      dados()[this.tabela] = tabela.filter((r) => !alvo.includes(r));
      return this.resultado(alvo);
    }
    return { data: null, error: null };
  }

  then(ok, erro) { return Promise.resolve().then(() => this.executa()).then(ok, erro); }
}

export function createClient() {
  const ouvintes = new Set();
  const auth = {
    getSession: async () => ({ data: { session: sessao() }, error: null }),
    getUser: async () => ({ data: { user: usuario() }, error: null }),
    onAuthStateChange(cb) {
      ouvintes.add(cb);
      setTimeout(() => cb('INITIAL_SESSION', sessao()), 0);
      return { data: { subscription: { unsubscribe: () => ouvintes.delete(cb) } } };
    },
    signInWithPassword: async () => ({ data: { session: sessao(), user: usuario() }, error: null }),
    signUp: async () => ({ data: { session: sessao(), user: usuario() }, error: null }),
    signOut: async () => { ouvintes.forEach((cb) => cb('SIGNED_OUT', null)); return { error: null }; },
    updateUser: async () => ({ data: { user: usuario() }, error: null }),
    resetPasswordForEmail: async () => ({ data: {}, error: null }),
    startAutoRefresh() {},
    stopAutoRefresh() {},
  };
  return {
    auth,
    from: (tabela) => new Consulta(tabela),
    rpc: async () => ({ data: null, error: null }),
    functions: { invoke: async () => ({ data: null, error: null }) },
    channel: () => ({ on() { return this; }, subscribe() { return this; } }),
    removeChannel() {},
    storage: { from: () => ({ upload: async () => ({ data: {}, error: null }), getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
  };
}
