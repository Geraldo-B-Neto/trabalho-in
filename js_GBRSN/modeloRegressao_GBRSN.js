/* =====================================================================
 * modeloRegressao_GBRSN.js
 * Regressão polinomial (simples e múltipla) por Mínimos Quadrados
 * Autor: Geraldo Bruno Reis de Siqueira Neto (GBRSN) — IFTM Patrocínio
 *
 * Modo "simples"  : f(mes) = b0 + b1·mes + b2·mes² + ... + bg·mes^g
 * Modo "multipla" : f(mes,kg,qtd) = b0 + Σ_i [ a_i·mes^i + c_i·kg^i + d_i·qtd^i ]
 *                   (polinômio aditivo por variável, sem termos de interação:
 *                    grau 3 → 9 preditores, coerente com R²aj = 0,652 em n = 107)
 *
 * Internamente cada variável é padronizada (z = (x − μ)/σ) e o sistema é
 * resolvido por decomposição QR de Householder, o que evita a instabilidade
 * numérica das equações normais em graus altos (8–10). Os coeficientes são
 * depois convertidos de volta para a escala original para exibir a fórmula.
 * ===================================================================== */
(function (raizGBRSN) {
  'use strict';

  const VARIAVEIS_MULTIPLA_GBRSN = ['mes_GBRSN', 'quilograma_liquido_GBRSN', 'qtd_produtos_sh4_GBRSN'];
  const VARIAVEIS_SIMPLES_GBRSN = ['mes_GBRSN'];

  /* Coeficientes de referência publicados no relatório (grau 2, simples). */
  const REFERENCIA_SIMPLES_G2_GBRSN = {
    coeficientes_GBRSN: [17849000, 171810, 1906.1], // b0, b1, b2
    r2_GBRSN: 0.544, r2_ajustado_GBRSN: 0.535, mape_GBRSN: 28.8
  };
  const REFERENCIA_MULTIPLA_G3_GBRSN = { r2_GBRSN: 0.681, r2_ajustado_GBRSN: 0.652, mape_GBRSN: 20.6 };

  /* ---------- Álgebra linear mínima ---------- */

  /** Resolve min ||A·x − b|| via Householder QR. A: m×n (m ≥ n). */
  function resolverMinimosQuadradosGBRSN(A_GBRSN, b_GBRSN) {
    const m_GBRSN = A_GBRSN.length;
    const n_GBRSN = A_GBRSN[0].length;
    const R_GBRSN = A_GBRSN.map(linha => linha.slice());
    const y_GBRSN = b_GBRSN.slice();

    for (let k = 0; k < n_GBRSN; k++) {
      let norma_GBRSN = 0;
      for (let i = k; i < m_GBRSN; i++) norma_GBRSN += R_GBRSN[i][k] * R_GBRSN[i][k];
      norma_GBRSN = Math.sqrt(norma_GBRSN);
      if (norma_GBRSN === 0) continue;
      const alfa_GBRSN = R_GBRSN[k][k] > 0 ? -norma_GBRSN : norma_GBRSN;
      const v_GBRSN = new Array(m_GBRSN).fill(0);
      v_GBRSN[k] = R_GBRSN[k][k] - alfa_GBRSN;
      for (let i = k + 1; i < m_GBRSN; i++) v_GBRSN[i] = R_GBRSN[i][k];
      let vtv_GBRSN = 0;
      for (let i = k; i < m_GBRSN; i++) vtv_GBRSN += v_GBRSN[i] * v_GBRSN[i];
      if (vtv_GBRSN === 0) continue;
      for (let j = k; j < n_GBRSN; j++) {
        let s_GBRSN = 0;
        for (let i = k; i < m_GBRSN; i++) s_GBRSN += v_GBRSN[i] * R_GBRSN[i][j];
        const f_GBRSN = (2 * s_GBRSN) / vtv_GBRSN;
        for (let i = k; i < m_GBRSN; i++) R_GBRSN[i][j] -= f_GBRSN * v_GBRSN[i];
      }
      let s_GBRSN = 0;
      for (let i = k; i < m_GBRSN; i++) s_GBRSN += v_GBRSN[i] * y_GBRSN[i];
      const f_GBRSN = (2 * s_GBRSN) / vtv_GBRSN;
      for (let i = k; i < m_GBRSN; i++) y_GBRSN[i] -= f_GBRSN * v_GBRSN[i];
    }

    const x_GBRSN = new Array(n_GBRSN).fill(0);
    for (let i = n_GBRSN - 1; i >= 0; i--) {
      let s_GBRSN = y_GBRSN[i];
      for (let j = i + 1; j < n_GBRSN; j++) s_GBRSN -= R_GBRSN[i][j] * x_GBRSN[j];
      x_GBRSN[i] = Math.abs(R_GBRSN[i][i]) < 1e-12 ? 0 : s_GBRSN / R_GBRSN[i][i];
    }
    return x_GBRSN;
  }

  function binomialGBRSN(n, k) {
    let r = 1;
    for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
    return r;
  }

  function mediaGBRSN(v) { return v.reduce((a, b) => a + b, 0) / v.length; }
  function desvioGBRSN(v, mu) {
    const s = Math.sqrt(v.reduce((a, b) => a + (b - mu) * (b - mu), 0) / v.length);
    return s || 1;
  }

  /* ---------- Modelo ---------- */

  class ModeloRegressaoGBRSN {
    /**
     * @param {{modo_GBRSN:'simples'|'multipla', grau_GBRSN:number}} cfgGBRSN
     */
    constructor(cfgGBRSN) {
      this.modo_GBRSN = cfgGBRSN.modo_GBRSN || 'simples';
      this.grau_GBRSN = Math.max(1, Math.min(10, cfgGBRSN.grau_GBRSN || 2));
      this.variaveis_GBRSN = this.modo_GBRSN === 'multipla' ? VARIAVEIS_MULTIPLA_GBRSN : VARIAVEIS_SIMPLES_GBRSN;
      this.escalas_GBRSN = null;
      this.coef_padronizados_GBRSN = null;
      this.metricas_GBRSN = null;
    }

    /** Número de preditores p (sem o intercepto). */
    get numPreditoresGBRSN() { return this.variaveis_GBRSN.length * this.grau_GBRSN; }

    montarLinhaGBRSN(registroGBRSN) {
      const linha_GBRSN = [1];
      this.variaveis_GBRSN.forEach((nome_GBRSN, idx_GBRSN) => {
        const esc_GBRSN = this.escalas_GBRSN[idx_GBRSN];
        const z_GBRSN = (Number(registroGBRSN[nome_GBRSN]) - esc_GBRSN.mu_GBRSN) / esc_GBRSN.sigma_GBRSN;
        for (let p = 1; p <= this.grau_GBRSN; p++) linha_GBRSN.push(Math.pow(z_GBRSN, p));
      });
      return linha_GBRSN;
    }

    /** Ajusta o modelo nos registros mensais. Retorna this. */
    ajustarGBRSN(registrosGBRSN) {
      this.escalas_GBRSN = this.variaveis_GBRSN.map(nome_GBRSN => {
        const v_GBRSN = registrosGBRSN.map(r => Number(r[nome_GBRSN]));
        const mu_GBRSN = mediaGBRSN(v_GBRSN);
        return { nome_GBRSN, mu_GBRSN, sigma_GBRSN: desvioGBRSN(v_GBRSN, mu_GBRSN) };
      });
      const X_GBRSN = registrosGBRSN.map(r => this.montarLinhaGBRSN(r));
      const y_GBRSN = registrosGBRSN.map(r => Number(r.valor_fob_GBRSN));
      this.coef_padronizados_GBRSN = resolverMinimosQuadradosGBRSN(X_GBRSN, y_GBRSN);
      this.metricas_GBRSN = this.avaliarGBRSN(registrosGBRSN);
      return this;
    }

    /** Previsão de valor_fob_GBRSN para um registro {mes_GBRSN, quilograma_liquido_GBRSN, qtd_produtos_sh4_GBRSN}. */
    preverValorFobGBRSN(registroGBRSN) {
      const linha_GBRSN = this.montarLinhaGBRSN(registroGBRSN);
      return linha_GBRSN.reduce((s, x, i) => s + x * this.coef_padronizados_GBRSN[i], 0);
    }

    avaliarGBRSN(registrosGBRSN) {
      const y_GBRSN = registrosGBRSN.map(r => Number(r.valor_fob_GBRSN));
      const prev_GBRSN = registrosGBRSN.map(r => this.preverValorFobGBRSN(r));
      const n_GBRSN = y_GBRSN.length;
      const mu_GBRSN = mediaGBRSN(y_GBRSN);
      let sqr_GBRSN = 0, sqt_GBRSN = 0, ape_GBRSN = 0;
      y_GBRSN.forEach((y, i) => {
        sqr_GBRSN += (y - prev_GBRSN[i]) ** 2;
        sqt_GBRSN += (y - mu_GBRSN) ** 2;
        ape_GBRSN += Math.abs((y - prev_GBRSN[i]) / y);
      });
      const p_GBRSN = this.numPreditoresGBRSN;
      const r2_GBRSN = 1 - sqr_GBRSN / sqt_GBRSN;
      return {
        n_GBRSN,
        p_GBRSN,
        r2_GBRSN,
        r2_ajustado_GBRSN: 1 - (1 - r2_GBRSN) * (n_GBRSN - 1) / (n_GBRSN - p_GBRSN - 1),
        mape_GBRSN: (ape_GBRSN / n_GBRSN) * 100,
        rmse_GBRSN: Math.sqrt(sqr_GBRSN / n_GBRSN)
      };
    }

    /**
     * Coeficientes na escala original, por variável:
     * { intercepto_GBRSN, termos_GBRSN: [{variavel_GBRSN, potencia_GBRSN, coef_GBRSN}] }
     */
    coeficientesOriginaisGBRSN() {
      let intercepto_GBRSN = this.coef_padronizados_GBRSN[0];
      const termos_GBRSN = [];
      this.variaveis_GBRSN.forEach((nome_GBRSN, idx_GBRSN) => {
        const { mu_GBRSN, sigma_GBRSN } = this.escalas_GBRSN[idx_GBRSN];
        const raw_GBRSN = new Array(this.grau_GBRSN + 1).fill(0);
        for (let i = 1; i <= this.grau_GBRSN; i++) {
          const b_GBRSN = this.coef_padronizados_GBRSN[1 + idx_GBRSN * this.grau_GBRSN + (i - 1)];
          // z^i = Σ_k C(i,k) x^k (−μ)^(i−k) / σ^i
          for (let k = 0; k <= i; k++) {
            raw_GBRSN[k] += b_GBRSN * binomialGBRSN(i, k) * Math.pow(-mu_GBRSN, i - k) / Math.pow(sigma_GBRSN, i);
          }
        }
        intercepto_GBRSN += raw_GBRSN[0];
        for (let k = 1; k <= this.grau_GBRSN; k++) {
          termos_GBRSN.push({ variavel_GBRSN: nome_GBRSN, potencia_GBRSN: k, coef_GBRSN: raw_GBRSN[k] });
        }
      });
      return { intercepto_GBRSN, termos_GBRSN };
    }

    /** Diagnóstico qualitativo: underfitting / equilíbrio / overfitting. */
    diagnosticoGBRSN() {
      const g = this.grau_GBRSN;
      if (this.modo_GBRSN === 'simples') {
        if (g === 1) return { nivel_GBRSN: 'under', titulo_GBRSN: 'Underfitting', texto_GBRSN: 'Reta rígida demais: ignora a aceleração recente do faturamento e subestima os meses finais.' };
        if (g === 2) return { nivel_GBRSN: 'ok', titulo_GBRSN: 'Recomendado para projeção', texto_GBRSN: 'Captura a tendência de crescimento acelerado com apenas 2 preditores; extrapola de forma suave e interpretável.' };
        if (g <= 4) return { nivel_GBRSN: 'atencao', titulo_GBRSN: 'Ganho marginal', texto_GBRSN: 'R² ajustado quase não melhora em relação ao grau 2, mas as pontas da curva já começam a curvar sem justificativa econômica.' };
        if (g <= 7) return { nivel_GBRSN: 'over', titulo_GBRSN: 'Risco de overfitting', texto_GBRSN: 'A curva começa a seguir oscilações aleatórias; fora da amostra (meses 108+) a projeção fica instável.' };
        return { nivel_GBRSN: 'over', titulo_GBRSN: 'Overfitting severo', texto_GBRSN: 'Graus 8–10 memorizam o ruído mensal. Fora do intervalo observado a curva explode (para cima ou para baixo) — não usar para previsão.' };
      }
      if (g === 1) return { nivel_GBRSN: 'under', titulo_GBRSN: 'Underfitting', texto_GBRSN: 'Relações lineares não capturam a não linearidade entre peso embarcado, mix de produtos e faturamento.' };
      if (g === 2) return { nivel_GBRSN: 'atencao', titulo_GBRSN: 'Bom, ainda rígido', texto_GBRSN: 'Melhora sobre o grau 1, mas o grau 3 ainda reduz o MAPE de forma relevante.' };
      if (g === 3) return { nivel_GBRSN: 'ok', titulo_GBRSN: 'Recomendado para simulação', texto_GBRSN: 'Melhor equilíbrio entre ajuste (R²aj ≈ 0,65) e parcimônia (9 preditores para 107 meses).' };
      if (g <= 5) return { nivel_GBRSN: 'atencao', titulo_GBRSN: 'Complexidade crescente', texto_GBRSN: 'O R² ainda sobe, mas cada grau adiciona 3 parâmetros e o erro na validação fora da amostra (últimos 12 meses) piora — sinal de que o ganho é ajuste ao ruído.' };
      if (g <= 7) return { nivel_GBRSN: 'over', titulo_GBRSN: 'Risco de overfitting', texto_GBRSN: 'Com 18–21 preditores o modelo passa a ajustar picos isolados; simulações fora da faixa histórica tornam-se pouco confiáveis.' };
      return { nivel_GBRSN: 'over', titulo_GBRSN: 'Overfitting severo', texto_GBRSN: 'Graus 8–10 (24–30 preditores) memorizam ruído; pequenas mudanças em kg ou nº de produtos geram previsões absurdas.' };
    }

    /** Validação temporal: treina nos primeiros meses e mede o MAPE nos últimos. */
    static validacaoTemporalGBRSN(registrosGBRSN, cfgGBRSN, mesesTesteGBRSN = 12) {
      const corte_GBRSN = registrosGBRSN.length - mesesTesteGBRSN;
      const treino_GBRSN = registrosGBRSN.slice(0, corte_GBRSN);
      const teste_GBRSN = registrosGBRSN.slice(corte_GBRSN);
      const modelo_GBRSN = new ModeloRegressaoGBRSN(cfgGBRSN).ajustarGBRSN(treino_GBRSN);
      return modelo_GBRSN.avaliarGBRSN(teste_GBRSN).mape_GBRSN;
    }
  }

  ModeloRegressaoGBRSN.REFERENCIA_SIMPLES_G2_GBRSN = REFERENCIA_SIMPLES_G2_GBRSN;
  ModeloRegressaoGBRSN.REFERENCIA_MULTIPLA_G3_GBRSN = REFERENCIA_MULTIPLA_G3_GBRSN;

  raizGBRSN.ModeloRegressaoGBRSN = ModeloRegressaoGBRSN;
  if (typeof module !== 'undefined' && module.exports) module.exports = { ModeloRegressaoGBRSN };
})(typeof window !== 'undefined' ? window : globalThis);
