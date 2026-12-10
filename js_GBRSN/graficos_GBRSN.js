/* =====================================================================
 * graficos_GBRSN.js
 * Renderização das 5 visualizações com Chart.js (cópia local em
 * vendor_GBRSN/ + CDN como reserva) — GBRSN
 * ===================================================================== */
(function (raizGBRSN) {
  'use strict';

  /* Paleta categórica validada (ordem fixa): entidade → cor, nunca posição. */
  const CORES_GBRSN = {
    exportacao_GBRSN: '#257de0',
    importacao_GBRSN: '#f47230',
    saldo_GBRSN: '#00a383',
    real_GBRSN: '#257de0',
    previsto_GBRSN: '#f47230',
    destaque_GBRSN: '#c2410c',
    grade_GBRSN: 'rgba(25,25,25,0.07)',
    texto_GBRSN: '#3f3f3f',
    textoSec_GBRSN: '#6b6b6b',
    superficie_GBRSN: '#ffffff'
  };

  /* ---------- Formatação pt-BR ---------- */

  const nfInteiroGBRSN = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
  const nf1GBRSN = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const nf2GBRSN = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function compactoGBRSN(v) {
    const a = Math.abs(v), s = v < 0 ? '−' : '';
    if (a >= 1e9) return `${s}${nf1GBRSN.format(a / 1e9)} bi`;
    if (a >= 1e6) return `${s}${nf1GBRSN.format(a / 1e6)} mi`;
    if (a >= 1e3) return `${s}${nf1GBRSN.format(a / 1e3)} mil`;
    return `${s}${nfInteiroGBRSN.format(a)}`;
  }
  const FormatoGBRSN = {
    usdCompactoGBRSN: v => `US$ ${compactoGBRSN(v)}`,
    usdCheioGBRSN: v => `US$ ${nfInteiroGBRSN.format(v)}`,
    kgCompactoGBRSN: v => `${compactoGBRSN(v)} kg`,
    kgCheioGBRSN: v => `${nfInteiroGBRSN.format(v)} kg`,
    inteiroGBRSN: v => nfInteiroGBRSN.format(v),
    decimal1GBRSN: v => nf1GBRSN.format(v),
    decimal2GBRSN: v => nf2GBRSN.format(v),
    decimal3GBRSN: v => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(v),
    compactoGBRSN
  };

  /* ---------- Defaults do Chart.js ---------- */

  function configurarChartGBRSN() {
    if (!raizGBRSN.Chart) return false;
    const C = raizGBRSN.Chart;
    C.defaults.font.family = "'Inter', 'Segoe UI', system-ui, sans-serif";
    C.defaults.font.size = 12;
    C.defaults.color = CORES_GBRSN.textoSec_GBRSN;
    C.defaults.borderColor = CORES_GBRSN.grade_GBRSN;
    C.defaults.plugins.legend.labels.usePointStyle = true;
    C.defaults.plugins.legend.labels.boxWidth = 8;
    C.defaults.plugins.legend.labels.boxHeight = 8;
    C.defaults.plugins.legend.align = 'start';
    C.defaults.plugins.tooltip.backgroundColor = '#1f1f1f';
    C.defaults.plugins.tooltip.padding = 10;
    C.defaults.plugins.tooltip.cornerRadius = 6;
    C.defaults.plugins.tooltip.titleFont = { weight: '600' };
    C.defaults.maintainAspectRatio = false;
    C.defaults.animation.duration = 350;
    return true;
  }

  const instanciasGBRSN = {};
  function desenharGBRSN(idGBRSN, configGBRSN) {
    const canvas_GBRSN = document.getElementById(idGBRSN);
    if (!canvas_GBRSN) return null;
    if (instanciasGBRSN[idGBRSN]) instanciasGBRSN[idGBRSN].destroy();
    instanciasGBRSN[idGBRSN] = new raizGBRSN.Chart(canvas_GBRSN.getContext('2d'), configGBRSN);
    return instanciasGBRSN[idGBRSN];
  }

  const eixoUsdGBRSN = (extra = {}) => ({
    grid: { color: CORES_GBRSN.grade_GBRSN },
    border: { display: false },
    ticks: { callback: v => FormatoGBRSN.usdCompactoGBRSN(v), maxTicksLimit: 6 },
    ...extra
  });
  const eixoCategoriaGBRSN = (extra = {}) => ({ grid: { display: false }, border: { color: '#cfcfcf' }, ...extra });

  /* ---------- V1: série temporal exp × imp ---------- */

  function renderizarSerieTemporalGBRSN(analisadorGBRSN, modoGBRSN = 'serie') {
    if (modoGBRSN === 'sazonal') {
      const perfil_GBRSN = analisadorGBRSN.perfilSazonalGBRSN();
      return desenharGBRSN('grafico_serie_GBRSN', {
        type: 'bar',
        data: {
          labels: perfil_GBRSN.map(p => p.mes_GBRSN),
          datasets: [{
            label: 'Média mensal (exp. + imp.)', data: perfil_GBRSN.map(p => p.media_GBRSN),
            backgroundColor: CORES_GBRSN.exportacao_GBRSN, borderRadius: 4, borderSkipped: 'start', maxBarThickness: 36
          }]
        },
        options: {
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: c => `Média: ${FormatoGBRSN.usdCheioGBRSN(c.parsed.y)}` } }
          },
          scales: { x: eixoCategoriaGBRSN(), y: eixoUsdGBRSN({ beginAtZero: true }) }
        }
      });
    }
    const s_GBRSN = analisadorGBRSN.serieMensalGBRSN();
    const fluxo_GBRSN = analisadorGBRSN.filtros_GBRSN.fluxo_GBRSN;
    const datasets_GBRSN = [];
    if (fluxo_GBRSN !== 'Importação') datasets_GBRSN.push({
      label: 'Exportação', data: s_GBRSN.exp_GBRSN, borderColor: CORES_GBRSN.exportacao_GBRSN,
      backgroundColor: 'rgba(37,125,224,0.10)', fill: 'origin', borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, tension: 0.25
    });
    if (fluxo_GBRSN !== 'Exportação') datasets_GBRSN.push({
      label: 'Importação', data: s_GBRSN.imp_GBRSN, borderColor: CORES_GBRSN.importacao_GBRSN,
      backgroundColor: 'rgba(244,114,48,0.12)', fill: 'origin', borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, tension: 0.25
    });
    return desenharGBRSN('grafico_serie_GBRSN', {
      type: 'line',
      data: { labels: s_GBRSN.meses_GBRSN.map(m => m.rotulo_GBRSN), datasets: datasets_GBRSN },
      options: {
        interaction: { mode: 'index', intersect: false },
        plugins: {
          tooltip: {
            callbacks: {
              title: it => `${it[0].label} · mes_GBRSN = ${s_GBRSN.meses_GBRSN[it[0].dataIndex].mes_GBRSN}`,
              label: c => `${c.dataset.label}: ${FormatoGBRSN.usdCheioGBRSN(c.parsed.y)}`
            }
          }
        },
        scales: {
          x: eixoCategoriaGBRSN({ ticks: { maxTicksLimit: 12, autoSkip: true, maxRotation: 0 } }),
          y: eixoUsdGBRSN({ beginAtZero: true })
        }
      }
    });
  }

  /* ---------- V2: ranking ---------- */

  function quebrarTextoGBRSN(t, max = 46) {
    return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
  }

  function renderizarRankingGBRSN(analisadorGBRSN, nivelGBRSN = 'sh4', topGBRSN = 12) {
    const { itens_GBRSN, totalItens_GBRSN } = analisadorGBRSN.rankingGBRSN(nivelGBRSN, topGBRSN);
    const fluxo_GBRSN = analisadorGBRSN.filtros_GBRSN.fluxo_GBRSN;
    const datasets_GBRSN = [];
    const comum_GBRSN = { borderRadius: 4, borderSkipped: false, borderColor: CORES_GBRSN.superficie_GBRSN, borderWidth: { right: 2 }, maxBarThickness: 22 };
    if (fluxo_GBRSN !== 'Importação') datasets_GBRSN.push({ label: 'Exportação', data: itens_GBRSN.map(i => i.exp_GBRSN), backgroundColor: CORES_GBRSN.exportacao_GBRSN, ...comum_GBRSN });
    if (fluxo_GBRSN !== 'Exportação') datasets_GBRSN.push({ label: 'Importação', data: itens_GBRSN.map(i => i.imp_GBRSN), backgroundColor: CORES_GBRSN.importacao_GBRSN, ...comum_GBRSN });

    const altura_GBRSN = Math.max(260, itens_GBRSN.length * 30 + 70);
    const caixa_GBRSN = document.getElementById('grafico_ranking_GBRSN').parentElement;
    caixa_GBRSN.style.height = altura_GBRSN + 'px';

    desenharGBRSN('grafico_ranking_GBRSN', {
      type: 'bar',
      data: { labels: itens_GBRSN.map(i => `${i.codigo_GBRSN} · ${quebrarTextoGBRSN(i.descricao_GBRSN)}`), datasets: datasets_GBRSN },
      options: {
        indexAxis: 'y',
        interaction: { mode: 'index', intersect: false, axis: 'y' },
        plugins: {
          tooltip: {
            callbacks: {
              title: it => {
                const i = itens_GBRSN[it[0].dataIndex];
                return [`${nivelGBRSN.toUpperCase()} ${i.codigo_GBRSN}`, ...quebrarLinhasGBRSN(i.descricao_GBRSN, 60)];
              },
              label: c => `${c.dataset.label}: ${FormatoGBRSN.usdCheioGBRSN(c.parsed.x)}`,
              footer: it => {
                const i = itens_GBRSN[it[0].dataIndex];
                return `Total: ${FormatoGBRSN.usdCompactoGBRSN(i.total_GBRSN)} · ${FormatoGBRSN.decimal1GBRSN(i.participacao_GBRSN * 100)}% do recorte`;
              }
            }
          }
        },
        scales: {
          x: eixoUsdGBRSN({ stacked: true, beginAtZero: true }),
          y: { stacked: true, grid: { display: false }, border: { display: false }, ticks: { color: CORES_GBRSN.texto_GBRSN, font: { size: 11.5 } } }
        }
      }
    });
    return { itens_GBRSN, totalItens_GBRSN };
  }

  function quebrarLinhasGBRSN(t, max) {
    const palavras_GBRSN = t.split(' '), linhas_GBRSN = [];
    let atual_GBRSN = '';
    palavras_GBRSN.forEach(p => {
      if ((atual_GBRSN + ' ' + p).trim().length > max) { linhas_GBRSN.push(atual_GBRSN.trim()); atual_GBRSN = p; }
      else atual_GBRSN += ' ' + p;
    });
    if (atual_GBRSN.trim()) linhas_GBRSN.push(atual_GBRSN.trim());
    return linhas_GBRSN.slice(0, 4);
  }

  /* ---------- V3: dispersão kg × FOB ---------- */

  function renderizarMatrizValorGBRSN(analisadorGBRSN) {
    const { pontos_GBRSN, semPeso_GBRSN } = analisadorGBRSN.matrizValorAgregadoGBRSN();
    const grupos_GBRSN = [
      { label: 'Exportação', cor_GBRSN: CORES_GBRSN.exportacao_GBRSN, estilo_GBRSN: 'circle' },
      { label: 'Importação', cor_GBRSN: CORES_GBRSN.importacao_GBRSN, estilo_GBRSN: 'rectRot' }
    ];
    const datasets_GBRSN = grupos_GBRSN.map(g => {
      const pts_GBRSN = pontos_GBRSN.filter(p => p.fluxo_GBRSN === g.label);
      return {
        label: g.label,
        data: pts_GBRSN.map(p => ({ x: p.kg_GBRSN, y: p.fob_GBRSN, meta_GBRSN: p })),
        backgroundColor: g.cor_GBRSN + 'cc', borderColor: CORES_GBRSN.superficie_GBRSN, borderWidth: 1.5,
        pointStyle: g.estilo_GBRSN, pointRadius: 6, pointHoverRadius: 9, pointHitRadius: 8
      };
    }).filter(d => d.data.length);

    const kgs_GBRSN = pontos_GBRSN.map(p => p.kg_GBRSN), fobs_GBRSN = pontos_GBRSN.map(p => p.fob_GBRSN);
    /* Linhas de referência de valor unitário (US$/kg) — mesma escala, sem eixo duplo. */
    const referencias_GBRSN = [1, 10, 100].map(v => {
      if (!kgs_GBRSN.length) return null;
      const xMin = Math.min(...kgs_GBRSN), xMax = Math.max(...kgs_GBRSN);
      return {
        label: `US$ ${v}/kg`, type: 'line', data: [{ x: xMin, y: xMin * v }, { x: xMax, y: xMax * v }],
        borderColor: 'rgba(60,60,60,0.28)', borderDash: [4, 4], borderWidth: 1, pointRadius: 0, fill: false,
        _referencia_GBRSN: true
      };
    }).filter(Boolean);
    const yMin_GBRSN = fobs_GBRSN.length ? Math.min(...fobs_GBRSN) / 2 : 1;
    const yMax_GBRSN = fobs_GBRSN.length ? Math.max(...fobs_GBRSN) * 2 : 10;

    desenharGBRSN('grafico_matriz_GBRSN', {
      type: 'scatter',
      data: { datasets: [...datasets_GBRSN, ...referencias_GBRSN] },
      options: {
        plugins: {
          legend: { labels: { filter: (item, data) => !data.datasets[item.datasetIndex]._referencia_GBRSN } },
          tooltip: {
            filter: it => !it.dataset._referencia_GBRSN,
            callbacks: {
              title: it => {
                const p = it[0].raw.meta_GBRSN;
                return [`SH4 ${p.codigo_GBRSN} · ${p.fluxo_GBRSN}`, ...quebrarLinhasGBRSN(p.descricao_GBRSN, 58)];
              },
              label: it => {
                const p = it.raw.meta_GBRSN;
                return [
                  `Faturamento: ${FormatoGBRSN.usdCheioGBRSN(p.fob_GBRSN)}`,
                  `Peso líquido: ${FormatoGBRSN.kgCheioGBRSN(p.kg_GBRSN)}`,
                  `Valor unitário: US$ ${FormatoGBRSN.decimal2GBRSN(p.usd_kg_GBRSN)}/kg`,
                  `Seção: ${quebrarTextoGBRSN(p.secao_GBRSN, 52)}`
                ];
              }
            }
          }
        },
        scales: {
          x: {
            type: 'logarithmic', title: { display: true, text: 'Peso líquido acumulado — quilograma_liquido_GBRSN (escala log)' },
            grid: { color: CORES_GBRSN.grade_GBRSN }, border: { display: false },
            ticks: { callback: v => (Math.log10(v) % 1 === 0 ? FormatoGBRSN.kgCompactoGBRSN(v) : ''), maxRotation: 0 }
          },
          y: {
            type: 'logarithmic', min: yMin_GBRSN, max: yMax_GBRSN,
            title: { display: true, text: 'Faturamento — valor_fob_GBRSN (escala log)' },
            grid: { color: CORES_GBRSN.grade_GBRSN }, border: { display: false },
            ticks: { callback: v => (Math.log10(v) % 1 === 0 ? FormatoGBRSN.usdCompactoGBRSN(v) : '') }
          }
        }
      }
    });
    return { pontos_GBRSN, semPeso_GBRSN };
  }

  /* ---------- V4: evolução anual e saldo ---------- */

  function renderizarBalancaAnualGBRSN(analisadorGBRSN) {
    const anos_GBRSN = analisadorGBRSN.evolucaoAnualGBRSN();
    const fluxo_GBRSN = analisadorGBRSN.filtros_GBRSN.fluxo_GBRSN;
    const comum_GBRSN = { borderRadius: 4, borderSkipped: 'start', borderColor: CORES_GBRSN.superficie_GBRSN, borderWidth: 1, maxBarThickness: 26 };
    const datasets_GBRSN = [];
    if (fluxo_GBRSN !== 'Importação') datasets_GBRSN.push({ label: 'Exportação', data: anos_GBRSN.map(a => a.exp_GBRSN), backgroundColor: CORES_GBRSN.exportacao_GBRSN, ...comum_GBRSN });
    if (fluxo_GBRSN !== 'Exportação') datasets_GBRSN.push({ label: 'Importação', data: anos_GBRSN.map(a => a.imp_GBRSN), backgroundColor: CORES_GBRSN.importacao_GBRSN, ...comum_GBRSN });
    datasets_GBRSN.push({ label: 'Saldo (exp. − imp.)', data: anos_GBRSN.map(a => a.saldo_GBRSN), backgroundColor: CORES_GBRSN.saldo_GBRSN, ...comum_GBRSN });

    desenharGBRSN('grafico_balanca_GBRSN', {
      type: 'bar',
      data: { labels: anos_GBRSN.map(a => (a.meses_GBRSN < 12 ? `${a.ano_GBRSN}*` : String(a.ano_GBRSN))), datasets: datasets_GBRSN },
      options: {
        interaction: { mode: 'index', intersect: false },
        plugins: {
          tooltip: {
            callbacks: {
              title: it => {
                const a = anos_GBRSN[it[0].dataIndex];
                return a.meses_GBRSN < 12 ? `${a.ano_GBRSN} (parcial: ${a.meses_GBRSN} meses)` : String(a.ano_GBRSN);
              },
              label: c => `${c.dataset.label}: ${FormatoGBRSN.usdCheioGBRSN(c.parsed.y)}`,
              footer: it => {
                const a = anos_GBRSN[it[0].dataIndex];
                return a.saldo_GBRSN >= 0 ? '▲ Superávit' : '▼ Déficit';
              }
            }
          }
        },
        scales: { x: eixoCategoriaGBRSN(), y: eixoUsdGBRSN() }
      }
    });
    return anos_GBRSN;
  }

  /* ---------- V5: regressão real × previsto ---------- */

  function renderizarRegressaoGBRSN(mensalGBRSN, modeloGBRSN, previsaoGBRSN) {
    const reais_GBRSN = mensalGBRSN.map(r => ({ x: r.mes_GBRSN, y: r.valor_fob_GBRSN, meta_GBRSN: r }));
    const ajustados_GBRSN = mensalGBRSN.map(r => ({ x: r.mes_GBRSN, y: modeloGBRSN.preverValorFobGBRSN(r) }));
    const ultimoMes_GBRSN = mensalGBRSN[mensalGBRSN.length - 1].mes_GBRSN;
    const datasets_GBRSN = [
      {
        label: 'Real (valor_fob_GBRSN)', type: 'scatter', data: reais_GBRSN, order: 3,
        backgroundColor: CORES_GBRSN.real_GBRSN + 'b3', borderColor: CORES_GBRSN.superficie_GBRSN, borderWidth: 1,
        pointRadius: 4, pointHoverRadius: 7
      },
      {
        label: `Previsto — grau ${modeloGBRSN.grau_GBRSN}`, type: 'line', data: ajustados_GBRSN, order: 2,
        borderColor: CORES_GBRSN.previsto_GBRSN, borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0, fill: false
      }
    ];
    /* No modo simples a curva é estendida até o mês futuro (tracejada). */
    if (modeloGBRSN.modo_GBRSN === 'simples' && previsaoGBRSN.mes_GBRSN > ultimoMes_GBRSN) {
      const ext_GBRSN = [];
      for (let m = ultimoMes_GBRSN; m <= previsaoGBRSN.mes_GBRSN; m++) {
        ext_GBRSN.push({ x: m, y: modeloGBRSN.preverValorFobGBRSN({ mes_GBRSN: m }) });
      }
      datasets_GBRSN.push({
        label: 'Projeção fora da amostra', type: 'line', data: ext_GBRSN, order: 2,
        borderColor: CORES_GBRSN.previsto_GBRSN, borderDash: [6, 5], borderWidth: 2, pointRadius: 0, fill: false
      });
    }
    datasets_GBRSN.push({
      label: `Previsão mes_GBRSN = ${previsaoGBRSN.mes_GBRSN}`, type: 'scatter', order: 1,
      data: [{ x: previsaoGBRSN.mes_GBRSN, y: previsaoGBRSN.valor_GBRSN }],
      backgroundColor: CORES_GBRSN.destaque_GBRSN, borderColor: CORES_GBRSN.superficie_GBRSN, borderWidth: 3,
      pointStyle: 'circle', pointRadius: 10, pointHoverRadius: 12
    });

    const todosY_GBRSN = [...reais_GBRSN.map(p => p.y), previsaoGBRSN.valor_GBRSN];
    const yMax_GBRSN = Math.max(...todosY_GBRSN) * 1.12;
    const yMin_GBRSN = Math.min(0, Math.min(...todosY_GBRSN) * 1.12);

    desenharGBRSN('grafico_regressao_GBRSN', {
      type: 'scatter',
      data: { datasets: datasets_GBRSN },
      options: {
        interaction: { mode: 'nearest', intersect: false },
        plugins: {
          tooltip: {
            callbacks: {
              title: it => `mes_GBRSN = ${it[0].parsed.x}`,
              label: c => `${c.dataset.label}: ${FormatoGBRSN.usdCheioGBRSN(c.parsed.y)}`,
              afterLabel: c => {
                const r = c.raw.meta_GBRSN;
                return r ? `${r.mes_rotulo_GBRSN} de ${r.ano_GBRSN} · ${FormatoGBRSN.kgCompactoGBRSN(r.quilograma_liquido_GBRSN)} · ${r.qtd_produtos_sh4_GBRSN} SH4` : '';
              }
            }
          }
        },
        scales: {
          x: {
            type: 'linear', min: 1, max: Math.max(ultimoMes_GBRSN, previsaoGBRSN.mes_GBRSN) + 2,
            title: { display: true, text: 'mes_GBRSN (1 = jan/2018 · 107 = nov/2026)' },
            grid: { display: false }, border: { color: '#cfcfcf' }, ticks: { stepSize: 12 }
          },
          y: eixoUsdGBRSN({ min: yMin_GBRSN, max: yMax_GBRSN })
        }
      }
    });
  }

  raizGBRSN.GraficosGBRSN = {
    CORES_GBRSN,
    FormatoGBRSN,
    configurarChartGBRSN,
    renderizarSerieTemporalGBRSN,
    renderizarRankingGBRSN,
    renderizarMatrizValorGBRSN,
    renderizarBalancaAnualGBRSN,
    renderizarRegressaoGBRSN
  };
})(typeof window !== 'undefined' ? window : globalThis);
