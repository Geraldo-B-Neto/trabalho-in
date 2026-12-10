/* =====================================================================
 * analisadorComex_GBRSN.js
 * Filtros e agregações da base detalhada (835 registros) — GBRSN
 * ===================================================================== */
(function (raizGBRSN) {
  'use strict';

  const ROTULOS_MES_GBRSN = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

  function codigoSh4FormatadoGBRSN(c) { return String(c).padStart(4, '0'); }
  function codigoSh2FormatadoGBRSN(c) { return String(c).padStart(2, '0'); }

  class AnalisadorComexGBRSN {
    /**
     * @param {object[]} detalhadaGBRSN registros da base detalhada
     * @param {object[]} mensalGBRSN    registros da base mensal
     */
    constructor(detalhadaGBRSN, mensalGBRSN) {
      this.detalhada_GBRSN = detalhadaGBRSN;
      this.mensal_GBRSN = mensalGBRSN.slice().sort((a, b) => a.mes_GBRSN - b.mes_GBRSN);
      this.filtros_GBRSN = { anoIni_GBRSN: null, anoFim_GBRSN: null, fluxo_GBRSN: 'Todos', secao_GBRSN: 'Todas', sh2_GBRSN: 'Todos' };
      this.filtrada_GBRSN = detalhadaGBRSN;

      const anos_GBRSN = [...new Set(mensalGBRSN.map(r => r.ano_GBRSN))].sort();
      this.anos_GBRSN = anos_GBRSN;
      this.filtros_GBRSN.anoIni_GBRSN = anos_GBRSN[0];
      this.filtros_GBRSN.anoFim_GBRSN = anos_GBRSN[anos_GBRSN.length - 1];

      /* Linha do tempo completa (todos os meses da base mensal), para não
         "pular" meses sem registros após filtragem. */
      this.linhaTempo_GBRSN = this.mensal_GBRSN.map(r => ({
        mes_GBRSN: r.mes_GBRSN, ano_GBRSN: r.ano_GBRSN, mes_num_GBRSN: r.mes_num_GBRSN,
        rotulo_GBRSN: `${ROTULOS_MES_GBRSN[r.mes_num_GBRSN - 1]}/${String(r.ano_GBRSN).slice(2)}`
      }));
    }

    /* ---------- Opções dos filtros ---------- */

    secoesGBRSN() {
      const mapa_GBRSN = new Map();
      this.detalhada_GBRSN.forEach(r => mapa_GBRSN.set(r.descricao_secao_GBRSN, r.codigo_secao_GBRSN));
      return [...mapa_GBRSN.entries()]
        .map(([descricao_GBRSN, codigo_GBRSN]) => ({ descricao_GBRSN, codigo_GBRSN }))
        .sort((a, b) => a.descricao_GBRSN.localeCompare(b.descricao_GBRSN, 'pt-BR'));
    }

    capitulosSh2GBRSN(secaoGBRSN) {
      const mapa_GBRSN = new Map();
      this.detalhada_GBRSN
        .filter(r => secaoGBRSN === 'Todas' || r.descricao_secao_GBRSN === secaoGBRSN)
        .forEach(r => mapa_GBRSN.set(r.codigo_sh2_GBRSN, r.descricao_sh2_GBRSN));
      return [...mapa_GBRSN.entries()]
        .map(([codigo_GBRSN, descricao_GBRSN]) => ({ codigo_GBRSN, descricao_GBRSN }))
        .sort((a, b) => a.codigo_GBRSN - b.codigo_GBRSN);
    }

    /* ---------- Filtros ---------- */

    aplicarFiltrosGBRSN(novosFiltrosGBRSN = {}) {
      Object.assign(this.filtros_GBRSN, novosFiltrosGBRSN);
      const f = this.filtros_GBRSN;
      if (f.anoIni_GBRSN > f.anoFim_GBRSN) [f.anoIni_GBRSN, f.anoFim_GBRSN] = [f.anoFim_GBRSN, f.anoIni_GBRSN];
      this.filtrada_GBRSN = this.detalhada_GBRSN.filter(r =>
        r.ano_GBRSN >= f.anoIni_GBRSN && r.ano_GBRSN <= f.anoFim_GBRSN &&
        (f.fluxo_GBRSN === 'Todos' || r.fluxo_GBRSN === f.fluxo_GBRSN) &&
        (f.secao_GBRSN === 'Todas' || r.descricao_secao_GBRSN === f.secao_GBRSN) &&
        (f.sh2_GBRSN === 'Todos' || String(r.codigo_sh2_GBRSN) === String(f.sh2_GBRSN))
      );
      return this.filtrada_GBRSN;
    }

    /* ---------- KPIs ---------- */

    kpisGBRSN() {
      let fob_GBRSN = 0, kg_GBRSN = 0, exp_GBRSN = 0, imp_GBRSN = 0;
      const sh4_GBRSN = new Set();
      this.filtrada_GBRSN.forEach(r => {
        fob_GBRSN += r.valor_fob_GBRSN;
        kg_GBRSN += r.quilograma_liquido_GBRSN;
        exp_GBRSN += r.valor_fob_exp_GBRSN;
        imp_GBRSN += r.valor_fob_imp_GBRSN;
        sh4_GBRSN.add(r.codigo_sh4_GBRSN);
      });
      return {
        total_fob_GBRSN: fob_GBRSN, peso_kg_GBRSN: kg_GBRSN,
        posicoes_sh4_GBRSN: sh4_GBRSN.size, saldo_GBRSN: exp_GBRSN - imp_GBRSN,
        exp_GBRSN, imp_GBRSN, registros_GBRSN: this.filtrada_GBRSN.length
      };
    }

    /* ---------- V1: série mensal exp × imp ---------- */

    serieMensalGBRSN() {
      const f = this.filtros_GBRSN;
      const meses_GBRSN = this.linhaTempo_GBRSN.filter(m => m.ano_GBRSN >= f.anoIni_GBRSN && m.ano_GBRSN <= f.anoFim_GBRSN);
      const idx_GBRSN = new Map(meses_GBRSN.map((m, i) => [m.mes_GBRSN, i]));
      const exp_GBRSN = new Array(meses_GBRSN.length).fill(0);
      const imp_GBRSN = new Array(meses_GBRSN.length).fill(0);
      this.filtrada_GBRSN.forEach(r => {
        const i = idx_GBRSN.get(r.mes_GBRSN);
        if (i === undefined) return;
        exp_GBRSN[i] += r.valor_fob_exp_GBRSN;
        imp_GBRSN[i] += r.valor_fob_imp_GBRSN;
      });
      return { meses_GBRSN, exp_GBRSN, imp_GBRSN };
    }

    /** Perfil sazonal: média por mês do calendário (exportação + importação). */
    perfilSazonalGBRSN() {
      const serie_GBRSN = this.serieMensalGBRSN();
      const soma_GBRSN = new Array(12).fill(0), cont_GBRSN = new Array(12).fill(0);
      serie_GBRSN.meses_GBRSN.forEach((m, i) => {
        soma_GBRSN[m.mes_num_GBRSN - 1] += serie_GBRSN.exp_GBRSN[i] + serie_GBRSN.imp_GBRSN[i];
        cont_GBRSN[m.mes_num_GBRSN - 1]++;
      });
      return soma_GBRSN.map((s, i) => ({ mes_GBRSN: ROTULOS_MES_GBRSN[i], media_GBRSN: cont_GBRSN[i] ? s / cont_GBRSN[i] : 0 }));
    }

    /* ---------- V2: ranking SH2/SH4 ---------- */

    rankingGBRSN(nivelGBRSN = 'sh4', topGBRSN = 12) {
      const mapa_GBRSN = new Map();
      this.filtrada_GBRSN.forEach(r => {
        const chave_GBRSN = nivelGBRSN === 'sh2' ? r.codigo_sh2_GBRSN : r.codigo_sh4_GBRSN;
        if (!mapa_GBRSN.has(chave_GBRSN)) {
          mapa_GBRSN.set(chave_GBRSN, {
            codigo_GBRSN: nivelGBRSN === 'sh2' ? codigoSh2FormatadoGBRSN(chave_GBRSN) : codigoSh4FormatadoGBRSN(chave_GBRSN),
            descricao_GBRSN: nivelGBRSN === 'sh2' ? r.descricao_sh2_GBRSN : r.descricao_sh4_GBRSN,
            exp_GBRSN: 0, imp_GBRSN: 0, total_GBRSN: 0
          });
        }
        const item_GBRSN = mapa_GBRSN.get(chave_GBRSN);
        item_GBRSN.exp_GBRSN += r.valor_fob_exp_GBRSN;
        item_GBRSN.imp_GBRSN += r.valor_fob_imp_GBRSN;
        item_GBRSN.total_GBRSN += r.valor_fob_GBRSN;
      });
      const todos_GBRSN = [...mapa_GBRSN.values()].sort((a, b) => b.total_GBRSN - a.total_GBRSN);
      const totalGeral_GBRSN = todos_GBRSN.reduce((s, x) => s + x.total_GBRSN, 0);
      todos_GBRSN.forEach(x => { x.participacao_GBRSN = totalGeral_GBRSN ? x.total_GBRSN / totalGeral_GBRSN : 0; });
      return { itens_GBRSN: todos_GBRSN.slice(0, topGBRSN), totalItens_GBRSN: todos_GBRSN.length };
    }

    /* ---------- V3: matriz de valor agregado (por SH4 × fluxo) ---------- */

    matrizValorAgregadoGBRSN() {
      const mapa_GBRSN = new Map();
      this.filtrada_GBRSN.forEach(r => {
        const chave_GBRSN = `${r.codigo_sh4_GBRSN}|${r.fluxo_GBRSN}`;
        if (!mapa_GBRSN.has(chave_GBRSN)) {
          mapa_GBRSN.set(chave_GBRSN, {
            codigo_GBRSN: codigoSh4FormatadoGBRSN(r.codigo_sh4_GBRSN),
            descricao_GBRSN: r.descricao_sh4_GBRSN,
            secao_GBRSN: r.descricao_secao_GBRSN,
            fluxo_GBRSN: r.fluxo_GBRSN, fob_GBRSN: 0, kg_GBRSN: 0
          });
        }
        const p_GBRSN = mapa_GBRSN.get(chave_GBRSN);
        p_GBRSN.fob_GBRSN += r.valor_fob_GBRSN;
        p_GBRSN.kg_GBRSN += r.quilograma_liquido_GBRSN;
      });
      const pontos_GBRSN = [...mapa_GBRSN.values()];
      const validos_GBRSN = pontos_GBRSN.filter(p => p.kg_GBRSN > 0 && p.fob_GBRSN > 0);
      validos_GBRSN.forEach(p => { p.usd_kg_GBRSN = p.fob_GBRSN / p.kg_GBRSN; });
      return { pontos_GBRSN: validos_GBRSN, semPeso_GBRSN: pontos_GBRSN.length - validos_GBRSN.length };
    }

    /* ---------- V4: evolução anual e saldo ---------- */

    evolucaoAnualGBRSN() {
      const f = this.filtros_GBRSN;
      const anos_GBRSN = this.anos_GBRSN.filter(a => a >= f.anoIni_GBRSN && a <= f.anoFim_GBRSN);
      const mapa_GBRSN = new Map(anos_GBRSN.map(a => [a, { ano_GBRSN: a, exp_GBRSN: 0, imp_GBRSN: 0 }]));
      this.filtrada_GBRSN.forEach(r => {
        const a_GBRSN = mapa_GBRSN.get(r.ano_GBRSN);
        if (!a_GBRSN) return;
        a_GBRSN.exp_GBRSN += r.valor_fob_exp_GBRSN;
        a_GBRSN.imp_GBRSN += r.valor_fob_imp_GBRSN;
      });
      const mesesPorAno_GBRSN = new Map();
      this.linhaTempo_GBRSN.forEach(m => mesesPorAno_GBRSN.set(m.ano_GBRSN, (mesesPorAno_GBRSN.get(m.ano_GBRSN) || 0) + 1));
      return [...mapa_GBRSN.values()].map(a => ({
        ...a, saldo_GBRSN: a.exp_GBRSN - a.imp_GBRSN, meses_GBRSN: mesesPorAno_GBRSN.get(a.ano_GBRSN) || 0
      }));
    }
  }

  AnalisadorComexGBRSN.codigoSh4FormatadoGBRSN = codigoSh4FormatadoGBRSN;
  AnalisadorComexGBRSN.codigoSh2FormatadoGBRSN = codigoSh2FormatadoGBRSN;
  AnalisadorComexGBRSN.ROTULOS_MES_GBRSN = ROTULOS_MES_GBRSN;

  raizGBRSN.AnalisadorComexGBRSN = AnalisadorComexGBRSN;
  if (typeof module !== 'undefined' && module.exports) module.exports = { AnalisadorComexGBRSN };
})(typeof window !== 'undefined' ? window : globalThis);
