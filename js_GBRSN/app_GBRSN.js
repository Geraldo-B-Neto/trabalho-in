/* =====================================================================
 * app_GBRSN.js
 * Orquestração do painel: carga das bases, filtros, KPIs, abas,
 * visualizações, simulador de regressão e tabela de dados — GBRSN
 * ===================================================================== */
(function (raizGBRSN) {
  'use strict';

  const L_GBRSN = raizGBRSN.LeitorCsvGBRSN;
  const G_GBRSN = raizGBRSN.GraficosGBRSN;
  const F_GBRSN = G_GBRSN.FormatoGBRSN;
  const ModeloRegressaoGBRSN = raizGBRSN.ModeloRegressaoGBRSN;
  const AnalisadorComexGBRSN = raizGBRSN.AnalisadorComexGBRSN;

  const $GBRSN = id => document.getElementById(id);
  const MESES_ABREV_GBRSN = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const LINHAS_POR_PAGINA_GBRSN = 25;
  const NOMES_VARIAVEL_GBRSN = { mes_GBRSN: 'mes', quilograma_liquido_GBRSN: 'kg', qtd_produtos_sh4_GBRSN: 'qtd' };

  function rotuloMesGBRSN(mesGBRSN) {
    const ano_GBRSN = 2018 + Math.floor((mesGBRSN - 1) / 12);
    return `${MESES_ABREV_GBRSN[(mesGBRSN - 1) % 12]}/${ano_GBRSN}`;
  }

  function escaparHtmlGBRSN(t) {
    return String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /** Coeficiente legível: decimal quando razoável, notação científica quando muito pequeno/grande. */
  function formatarCoefGBRSN(c) {
    const a = Math.abs(c);
    if (a === 0) return '0';
    if (a >= 0.01 && a < 1e9) {
      const casas_GBRSN = a >= 1e5 ? 0 : a >= 1 ? 2 : 4;
      return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: casas_GBRSN }).format(a);
    }
    const exp_GBRSN = Math.floor(Math.log10(a));
    const mant_GBRSN = a / Math.pow(10, exp_GBRSN);
    return `${F_GBRSN.decimal2GBRSN(mant_GBRSN)}×10<sup>${exp_GBRSN}</sup>`;
  }

  class AppComexGBRSN {
    constructor() {
      this.mensal_GBRSN = null;
      this.detalhada_GBRSN = null;
      this.analisador_GBRSN = null;
      this.graficosOk_GBRSN = false;
      this.estado_GBRSN = {
        modoSerie_GBRSN: 'serie', nivelRanking_GBRSN: 'sh4', topRanking_GBRSN: 12,
        modoModelo_GBRSN: 'simples', grau_GBRSN: 2,
        baseTabela_GBRSN: 'detalhada', busca_GBRSN: '', pagina_GBRSN: 1
      };
      this.cacheGraus_GBRSN = {};
    }

    /* ================= CARGA ================= */

    async carregarBasesGBRSN() {
      this.definirStatusCargaGBRSN('carregando', 'Lendo as bases CSV da pasta do projeto…');
      const tarefas_GBRSN = [
        ['mensal', L_GBRSN.ARQUIVO_MENSAL_GBRSN],
        ['detalhada', L_GBRSN.ARQUIVO_DETALHADO_GBRSN]
      ].map(async ([tipo_GBRSN, arquivo_GBRSN]) => {
        try {
          const r_GBRSN = await L_GBRSN.buscarCsvGBRSN(arquivo_GBRSN);
          this.registrarBaseGBRSN(tipo_GBRSN, r_GBRSN);
        } catch (e) {
          this.marcarChipGBRSN(tipo_GBRSN, 'erro');
          console.warn(`[GBRSN] Falha ao ler ${arquivo_GBRSN}:`, e);
        }
      });
      await Promise.all(tarefas_GBRSN);
      this.verificarProntoGBRSN();
    }

    registrarBaseGBRSN(tipoGBRSN, resultadoGBRSN) {
      const tipoDetectado_GBRSN = L_GBRSN.identificarBaseGBRSN(resultadoGBRSN.colunas_GBRSN);
      const tipo_GBRSN = tipoDetectado_GBRSN || tipoGBRSN;
      if (tipo_GBRSN === 'mensal') this.mensal_GBRSN = resultadoGBRSN.registros_GBRSN;
      else this.detalhada_GBRSN = resultadoGBRSN.registros_GBRSN;
      this.marcarChipGBRSN(tipo_GBRSN, 'ok', resultadoGBRSN.registros_GBRSN.length);
    }

    marcarChipGBRSN(tipoGBRSN, estadoGBRSN, nGBRSN) {
      const chip_GBRSN = $GBRSN(tipoGBRSN === 'mensal' ? 'chip_mensal_GBRSN' : 'chip_detalhada_GBRSN');
      const nome_GBRSN = tipoGBRSN === 'mensal' ? L_GBRSN.ARQUIVO_MENSAL_GBRSN : L_GBRSN.ARQUIVO_DETALHADO_GBRSN;
      chip_GBRSN.dataset.estado = estadoGBRSN;
      chip_GBRSN.textContent = estadoGBRSN === 'ok'
        ? `✓ ${nome_GBRSN} · ${F_GBRSN.inteiroGBRSN(nGBRSN)} ${tipoGBRSN === 'mensal' ? 'meses' : 'registros'}`
        : estadoGBRSN === 'erro' ? `✕ ${nome_GBRSN} · não lido` : nome_GBRSN;
    }

    definirStatusCargaGBRSN(estadoGBRSN, msgGBRSN) {
      $GBRSN('painel_carga_GBRSN').dataset.estado = estadoGBRSN;
      $GBRSN('mensagem_carga_GBRSN').innerHTML = msgGBRSN;
    }

    verificarProntoGBRSN() {
      if (this.mensal_GBRSN && this.detalhada_GBRSN) {
        this.definirStatusCargaGBRSN('ok', `Bases carregadas: <strong>${this.mensal_GBRSN.length}</strong> meses e <strong>${this.detalhada_GBRSN.length}</strong> registros detalhados.`);
        $GBRSN('upload_GBRSN').hidden = true;
        if (!this.analisador_GBRSN) this.inicializarPainelGBRSN();
        return;
      }
      const faltando_GBRSN = [
        !this.mensal_GBRSN && `<code>${L_GBRSN.ARQUIVO_MENSAL_GBRSN}</code>`,
        !this.detalhada_GBRSN && `<code>${L_GBRSN.ARQUIVO_DETALHADO_GBRSN}</code>`
      ].filter(Boolean).join(' e ');
      const viaArquivo_GBRSN = location.protocol === 'file:';
      this.definirStatusCargaGBRSN('erro', viaArquivo_GBRSN
        ? `Leitura automática bloqueada pelo navegador (página aberta via <code>file://</code>). Falta: ${faltando_GBRSN}.`
        : `Não foi possível ler ${faltando_GBRSN}. Confirme que o(s) arquivo(s) estão na mesma pasta de <code>index_GBRSN.html</code>.`);
      $GBRSN('upload_GBRSN').hidden = false;
    }

    configurarUploadGBRSN() {
      const input_GBRSN = $GBRSN('upload_input_GBRSN');
      const zona_GBRSN = $GBRSN('upload_zona_GBRSN');
      const processar_GBRSN = async arquivosGBRSN => {
        for (const arq_GBRSN of arquivosGBRSN) {
          try {
            const r_GBRSN = await L_GBRSN.lerArquivoLocalGBRSN(arq_GBRSN);
            const tipo_GBRSN = L_GBRSN.identificarBaseGBRSN(r_GBRSN.colunas_GBRSN);
            if (!tipo_GBRSN) { alert(`"${arq_GBRSN.name}" não tem as colunas GBRSN esperadas.`); continue; }
            this.registrarBaseGBRSN(tipo_GBRSN, r_GBRSN);
          } catch (e) { alert(`Erro ao ler "${arq_GBRSN.name}": ${e.message}`); }
        }
        this.verificarProntoGBRSN();
      };
      input_GBRSN.addEventListener('change', () => processar_GBRSN([...input_GBRSN.files]));
      ['dragenter', 'dragover'].forEach(ev => zona_GBRSN.addEventListener(ev, e => { e.preventDefault(); zona_GBRSN.classList.add('arrastando_GBRSN'); }));
      ['dragleave', 'drop'].forEach(ev => zona_GBRSN.addEventListener(ev, e => { e.preventDefault(); zona_GBRSN.classList.remove('arrastando_GBRSN'); }));
      zona_GBRSN.addEventListener('drop', e => processar_GBRSN([...e.dataTransfer.files]));
    }

    /* ================= INICIALIZAÇÃO ================= */

    inicializarPainelGBRSN() {
      this.analisador_GBRSN = new AnalisadorComexGBRSN(this.detalhada_GBRSN, this.mensal_GBRSN);
      this.graficosOk_GBRSN = G_GBRSN.configurarChartGBRSN();
      if (!this.graficosOk_GBRSN) {
        document.querySelectorAll('.grafico_caixa_GBRSN').forEach(c => {
          c.innerHTML = '<p class="sem_grafico_GBRSN">Biblioteca de gráficos indisponível (arquivo <code>vendor_GBRSN/chart_GBRSN.umd.min.js</code> ausente e sem internet). KPIs, simulador e tabelas continuam funcionando.</p>';
        });
      }
      $GBRSN('principal_GBRSN').hidden = false;
      this.montarFiltrosGBRSN();
      this.configurarAbasGBRSN();
      this.configurarControlesCartoesGBRSN();
      this.configurarSimuladorGBRSN();
      this.configurarTabelaGBRSN();
      this.aplicarFiltrosGBRSN();
      this.atualizarRegressaoGBRSN();
    }

    /* ================= FILTROS ================= */

    montarFiltrosGBRSN() {
      const a_GBRSN = this.analisador_GBRSN;
      const opcoesAno_GBRSN = a_GBRSN.anos_GBRSN.map(ano => `<option value="${ano}">${ano}</option>`).join('');
      $GBRSN('filtro_ano_ini_GBRSN').innerHTML = opcoesAno_GBRSN;
      $GBRSN('filtro_ano_fim_GBRSN').innerHTML = opcoesAno_GBRSN;
      $GBRSN('filtro_ano_ini_GBRSN').value = a_GBRSN.anos_GBRSN[0];
      $GBRSN('filtro_ano_fim_GBRSN').value = a_GBRSN.anos_GBRSN[a_GBRSN.anos_GBRSN.length - 1];
      $GBRSN('filtro_secao_GBRSN').innerHTML = '<option value="Todas">Todas as seções</option>' +
        a_GBRSN.secoesGBRSN().map(s => `<option value="${escaparHtmlGBRSN(s.descricao_GBRSN)}">${escaparHtmlGBRSN(s.codigo_GBRSN)} · ${escaparHtmlGBRSN(s.descricao_GBRSN)}</option>`).join('');
      this.preencherSh2GBRSN();

      $GBRSN('filtro_ano_ini_GBRSN').addEventListener('change', () => this.aplicarFiltrosGBRSN());
      $GBRSN('filtro_ano_fim_GBRSN').addEventListener('change', () => this.aplicarFiltrosGBRSN());
      $GBRSN('filtro_secao_GBRSN').addEventListener('change', () => { this.preencherSh2GBRSN(); this.aplicarFiltrosGBRSN(); });
      $GBRSN('filtro_sh2_GBRSN').addEventListener('change', () => this.aplicarFiltrosGBRSN());
      this.ligarSegmentadoGBRSN('filtro_fluxo_GBRSN', () => this.aplicarFiltrosGBRSN());
      $GBRSN('botao_limpar_GBRSN').addEventListener('click', () => {
        $GBRSN('filtro_ano_ini_GBRSN').value = a_GBRSN.anos_GBRSN[0];
        $GBRSN('filtro_ano_fim_GBRSN').value = a_GBRSN.anos_GBRSN[a_GBRSN.anos_GBRSN.length - 1];
        $GBRSN('filtro_secao_GBRSN').value = 'Todas';
        this.preencherSh2GBRSN();
        this.definirSegmentadoGBRSN('filtro_fluxo_GBRSN', 'Todos');
        this.aplicarFiltrosGBRSN();
      });
    }

    preencherSh2GBRSN() {
      const secao_GBRSN = $GBRSN('filtro_secao_GBRSN').value || 'Todas';
      const caps_GBRSN = this.analisador_GBRSN.capitulosSh2GBRSN(secao_GBRSN);
      $GBRSN('filtro_sh2_GBRSN').innerHTML = '<option value="Todos">Todos os capítulos</option>' +
        caps_GBRSN.map(c => `<option value="${c.codigo_GBRSN}">${AnalisadorComexGBRSN.codigoSh2FormatadoGBRSN(c.codigo_GBRSN)} · ${escaparHtmlGBRSN(c.descricao_GBRSN)}</option>`).join('');
    }

    valorSegmentadoGBRSN(idGBRSN) {
      const b = $GBRSN(idGBRSN).querySelector('[aria-checked="true"]');
      return b ? b.dataset.valor : null;
    }
    definirSegmentadoGBRSN(idGBRSN, valorGBRSN) {
      $GBRSN(idGBRSN).querySelectorAll('[role="radio"]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.valor === valorGBRSN)));
    }
    ligarSegmentadoGBRSN(idGBRSN, aoMudarGBRSN) {
      $GBRSN(idGBRSN).addEventListener('click', e => {
        const b = e.target.closest('[role="radio"]');
        if (!b || b.getAttribute('aria-checked') === 'true') return;
        this.definirSegmentadoGBRSN(idGBRSN, b.dataset.valor);
        aoMudarGBRSN(b.dataset.valor);
      });
    }

    aplicarFiltrosGBRSN() {
      this.analisador_GBRSN.aplicarFiltrosGBRSN({
        anoIni_GBRSN: Number($GBRSN('filtro_ano_ini_GBRSN').value),
        anoFim_GBRSN: Number($GBRSN('filtro_ano_fim_GBRSN').value),
        fluxo_GBRSN: this.valorSegmentadoGBRSN('filtro_fluxo_GBRSN'),
        secao_GBRSN: $GBRSN('filtro_secao_GBRSN').value,
        sh2_GBRSN: $GBRSN('filtro_sh2_GBRSN').value
      });
      const f_GBRSN = this.analisador_GBRSN.filtros_GBRSN;
      $GBRSN('filtro_ano_ini_GBRSN').value = f_GBRSN.anoIni_GBRSN;
      $GBRSN('filtro_ano_fim_GBRSN').value = f_GBRSN.anoFim_GBRSN;
      this.estado_GBRSN.pagina_GBRSN = 1;
      this.atualizarKpisGBRSN();
      this.renderizarVisualizacoesGBRSN();
      this.renderizarTabelaGBRSN();
    }

    /* ================= KPIs ================= */

    atualizarKpisGBRSN() {
      const k = this.analisador_GBRSN.kpisGBRSN();
      const f = this.analisador_GBRSN.filtros_GBRSN;
      const periodo_GBRSN = f.anoIni_GBRSN === f.anoFim_GBRSN ? `${f.anoIni_GBRSN}` : `${f.anoIni_GBRSN}–${f.anoFim_GBRSN}`;
      $GBRSN('kpi_fob_GBRSN').textContent = F_GBRSN.usdCompactoGBRSN(k.total_fob_GBRSN);
      $GBRSN('kpi_fob_nota_GBRSN').textContent = `${F_GBRSN.usdCheioGBRSN(k.total_fob_GBRSN)} · ${periodo_GBRSN}`;
      $GBRSN('kpi_kg_GBRSN').textContent = F_GBRSN.kgCompactoGBRSN(k.peso_kg_GBRSN);
      $GBRSN('kpi_kg_nota_GBRSN').textContent = k.peso_kg_GBRSN > 0
        ? `≈ ${F_GBRSN.inteiroGBRSN(k.peso_kg_GBRSN / 1000)} t · US$ ${F_GBRSN.decimal2GBRSN(k.total_fob_GBRSN / k.peso_kg_GBRSN)}/kg médio` : '';
      $GBRSN('kpi_sh4_GBRSN').textContent = F_GBRSN.inteiroGBRSN(k.posicoes_sh4_GBRSN);
      $GBRSN('kpi_sh4_nota_GBRSN').textContent = `${F_GBRSN.inteiroGBRSN(k.registros_GBRSN)} registros no recorte`;
      const saldo_GBRSN = $GBRSN('kpi_saldo_GBRSN');
      saldo_GBRSN.textContent = F_GBRSN.usdCompactoGBRSN(k.saldo_GBRSN);
      saldo_GBRSN.dataset.sinal = k.saldo_GBRSN >= 0 ? 'positivo' : 'negativo';
      $GBRSN('kpi_saldo_nota_GBRSN').textContent = `${k.saldo_GBRSN >= 0 ? '▲ Superávit' : '▼ Déficit'} · exp. ${F_GBRSN.usdCompactoGBRSN(k.exp_GBRSN)} / imp. ${F_GBRSN.usdCompactoGBRSN(k.imp_GBRSN)}`;
    }

    /* ================= VISUALIZAÇÕES V1–V4 ================= */

    configurarControlesCartoesGBRSN() {
      this.ligarSegmentadoGBRSN('modo_serie_GBRSN', v => { this.estado_GBRSN.modoSerie_GBRSN = v; this.renderizarV1GBRSN(); });
      this.ligarSegmentadoGBRSN('nivel_ranking_GBRSN', v => { this.estado_GBRSN.nivelRanking_GBRSN = v; this.renderizarV2GBRSN(); });
      $GBRSN('top_ranking_GBRSN').addEventListener('change', e => { this.estado_GBRSN.topRanking_GBRSN = Number(e.target.value); this.renderizarV2GBRSN(); });
    }

    renderizarVisualizacoesGBRSN() {
      this.renderizarV1GBRSN();
      this.renderizarV2GBRSN();
      this.renderizarV3GBRSN();
      this.renderizarV4GBRSN();
    }

    renderizarV1GBRSN() {
      const a = this.analisador_GBRSN;
      if (this.graficosOk_GBRSN) G_GBRSN.renderizarSerieTemporalGBRSN(a, this.estado_GBRSN.modoSerie_GBRSN);
      const s = a.serieMensalGBRSN();
      const total_GBRSN = s.meses_GBRSN.map((_, i) => s.exp_GBRSN[i] + s.imp_GBRSN[i]);
      if (!total_GBRSN.some(v => v > 0)) { $GBRSN('leitura_v1_GBRSN').textContent = 'Sem movimentação no recorte selecionado.'; return; }
      const iMax_GBRSN = total_GBRSN.indexOf(Math.max(...total_GBRSN));
      const perfil_GBRSN = a.perfilSazonalGBRSN().map((p, i) => ({ ...p, i })).sort((x, y) => y.media_GBRSN - x.media_GBRSN);
      let tendencia_GBRSN = '';
      if (total_GBRSN.length >= 24) {
        const ini_GBRSN = total_GBRSN.slice(0, 12).reduce((x, y) => x + y, 0);
        const fim_GBRSN = total_GBRSN.slice(-12).reduce((x, y) => x + y, 0);
        if (ini_GBRSN > 0) {
          const var_GBRSN = (fim_GBRSN / ini_GBRSN - 1) * 100;
          tendencia_GBRSN = ` Os últimos 12 meses somam ${F_GBRSN.usdCompactoGBRSN(fim_GBRSN)}, <strong>${var_GBRSN >= 0 ? '+' : ''}${F_GBRSN.decimal1GBRSN(var_GBRSN)}%</strong> frente aos 12 primeiros do recorte.`;
        }
      }
      $GBRSN('leitura_v1_GBRSN').innerHTML =
        `<strong>Leitura:</strong> pico em <strong>${s.meses_GBRSN[iMax_GBRSN].rotulo_GBRSN}</strong> (${F_GBRSN.usdCompactoGBRSN(total_GBRSN[iMax_GBRSN])}).${tendencia_GBRSN} ` +
        `Meses historicamente mais fortes: <strong>${perfil_GBRSN.slice(0, 3).map(p => p.mes_GBRSN).join(', ')}</strong>; mais fracos: ${perfil_GBRSN.slice(-2).map(p => p.mes_GBRSN).join(' e ')}.` +
        (a.filtros_GBRSN.fluxo_GBRSN === 'Todos' && s.imp_GBRSN.some(v => v > 0)
          ? ` As importações respondem por apenas ${F_GBRSN.decimal1GBRSN(s.imp_GBRSN.reduce((x, y) => x + y, 0) / total_GBRSN.reduce((x, y) => x + y, 0) * 100)}% do fluxo — filtre “Importação” para ver sua própria escala.`
          : '');
    }

    renderizarV2GBRSN() {
      const a = this.analisador_GBRSN;
      const { nivelRanking_GBRSN: nivel, topRanking_GBRSN: top } = this.estado_GBRSN;
      let r_GBRSN;
      if (this.graficosOk_GBRSN) r_GBRSN = G_GBRSN.renderizarRankingGBRSN(a, nivel, top);
      else r_GBRSN = a.rankingGBRSN(nivel, top);
      const itens_GBRSN = r_GBRSN.itens_GBRSN;
      if (!itens_GBRSN.length) { $GBRSN('leitura_v2_GBRSN').textContent = 'Sem itens no recorte selecionado.'; return; }
      const top3_GBRSN = itens_GBRSN.slice(0, 3).reduce((s, i) => s + i.participacao_GBRSN, 0);
      $GBRSN('leitura_v2_GBRSN').innerHTML =
        `<strong>Leitura:</strong> “${escaparHtmlGBRSN(itens_GBRSN[0].descricao_GBRSN.slice(0, 70))}${itens_GBRSN[0].descricao_GBRSN.length > 70 ? '…' : ''}” lidera com ` +
        `<strong>${F_GBRSN.decimal1GBRSN(itens_GBRSN[0].participacao_GBRSN * 100)}%</strong> do valor; os 3 primeiros concentram ` +
        `<strong>${F_GBRSN.decimal1GBRSN(top3_GBRSN * 100)}%</strong> entre ${r_GBRSN.totalItens_GBRSN} ${nivel === 'sh2' ? 'capítulos' : 'produtos'} ativos — ` +
        (top3_GBRSN > 0.8 ? 'alta concentração: choques de preço nesses itens afetam quase toda a receita.' : 'concentração moderada.');
    }

    renderizarV3GBRSN() {
      const a = this.analisador_GBRSN;
      const r_GBRSN = this.graficosOk_GBRSN ? G_GBRSN.renderizarMatrizValorGBRSN(a) : a.matrizValorAgregadoGBRSN();
      const pts_GBRSN = r_GBRSN.pontos_GBRSN;
      if (!pts_GBRSN.length) { $GBRSN('leitura_v3_GBRSN').textContent = 'Sem itens com peso informado no recorte.'; return; }
      const relevantes_GBRSN = pts_GBRSN.filter(p => p.fob_GBRSN >= 100000);
      const base_GBRSN = relevantes_GBRSN.length >= 2 ? relevantes_GBRSN : pts_GBRSN;
      const ord_GBRSN = base_GBRSN.slice().sort((x, y) => y.usd_kg_GBRSN - x.usd_kg_GBRSN);
      const maior_GBRSN = ord_GBRSN[0], menor_GBRSN = ord_GBRSN[ord_GBRSN.length - 1];
      const curto_GBRSN = t => escaparHtmlGBRSN(t.length > 48 ? t.slice(0, 47) + '…' : t);
      $GBRSN('leitura_v3_GBRSN').innerHTML =
        `<strong>Leitura:</strong> maior valor por kg: <strong>${curto_GBRSN(maior_GBRSN.descricao_GBRSN)}</strong> (US$ ${F_GBRSN.decimal2GBRSN(maior_GBRSN.usd_kg_GBRSN)}/kg); ` +
        `menor: <strong>${curto_GBRSN(menor_GBRSN.descricao_GBRSN)}</strong> (US$ ${F_GBRSN.decimal2GBRSN(menor_GBRSN.usd_kg_GBRSN)}/kg) — ` +
        `uma diferença de ${F_GBRSN.inteiroGBRSN(maior_GBRSN.usd_kg_GBRSN / menor_GBRSN.usd_kg_GBRSN)}×. ` +
        `Pontos acima da linha de US$ 10/kg são candidatos a agregação de valor; abaixo de US$ 1/kg, a logística domina o custo.` +
        (r_GBRSN.semPeso_GBRSN ? ` <span class="nota_GBRSN">(${r_GBRSN.semPeso_GBRSN} item(ns) sem peso informado omitido(s) da escala log.)</span>` : '');
    }

    renderizarV4GBRSN() {
      const a = this.analisador_GBRSN;
      const anos_GBRSN = this.graficosOk_GBRSN ? G_GBRSN.renderizarBalancaAnualGBRSN(a) : a.evolucaoAnualGBRSN();
      if (!anos_GBRSN.length) return;
      const sup_GBRSN = anos_GBRSN.filter(x => x.saldo_GBRSN >= 0).length;
      const melhor_GBRSN = anos_GBRSN.reduce((m, x) => (x.saldo_GBRSN > m.saldo_GBRSN ? x : m));
      const completos_GBRSN = anos_GBRSN.filter(x => x.meses_GBRSN === 12);
      let crescimento_GBRSN = '';
      if (completos_GBRSN.length >= 2 && completos_GBRSN[0].saldo_GBRSN > 0) {
        const p_GBRSN = completos_GBRSN[0], u_GBRSN = completos_GBRSN[completos_GBRSN.length - 1];
        const anosN_GBRSN = u_GBRSN.ano_GBRSN - p_GBRSN.ano_GBRSN;
        if (u_GBRSN.saldo_GBRSN > 0) {
          const cagr_GBRSN = (Math.pow(u_GBRSN.saldo_GBRSN / p_GBRSN.saldo_GBRSN, 1 / anosN_GBRSN) - 1) * 100;
          crescimento_GBRSN = ` Entre ${p_GBRSN.ano_GBRSN} e ${u_GBRSN.ano_GBRSN} o saldo cresceu em média <strong>${F_GBRSN.decimal1GBRSN(cagr_GBRSN)}% ao ano</strong>.`;
        }
      }
      $GBRSN('leitura_v4_GBRSN').innerHTML =
        `<strong>Leitura:</strong> superávit em <strong>${sup_GBRSN} de ${anos_GBRSN.length}</strong> anos do recorte; ` +
        `melhor saldo em ${melhor_GBRSN.ano_GBRSN} (${F_GBRSN.usdCompactoGBRSN(melhor_GBRSN.saldo_GBRSN)}).${crescimento_GBRSN}`;
    }

    /* ================= ABAS ================= */

    configurarAbasGBRSN() {
      const abas_GBRSN = [...document.querySelectorAll('.abas_GBRSN [role="tab"]')];
      const ativar_GBRSN = aba => {
        abas_GBRSN.forEach(t => {
          const sel = t === aba;
          t.setAttribute('aria-selected', String(sel));
          t.tabIndex = sel ? 0 : -1;
          $GBRSN(t.getAttribute('aria-controls')).hidden = !sel;
        });
        // Chart.js precisa recalcular tamanho de canvas que estavam ocultos.
        if (this.graficosOk_GBRSN) Object.values(raizGBRSN.Chart.instances || {}).forEach(c => c.resize());
      };
      abas_GBRSN.forEach((t, i) => {
        t.addEventListener('click', () => ativar_GBRSN(t));
        t.addEventListener('keydown', e => {
          if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
          const prox = abas_GBRSN[(i + (e.key === 'ArrowRight' ? 1 : abas_GBRSN.length - 1)) % abas_GBRSN.length];
          prox.focus(); ativar_GBRSN(prox);
        });
      });
      // Atalho por URL: index_GBRSN.html#regressao ou #dados abre a aba direto.
      const alvo_GBRSN = abas_GBRSN.find(t => location.hash && t.id === `aba_${location.hash.slice(1)}_GBRSN`);
      if (alvo_GBRSN) ativar_GBRSN(alvo_GBRSN);
    }

    /* ================= REGRESSÃO / SIMULADOR ================= */

    configurarSimuladorGBRSN() {
      const ult12_GBRSN = this.mensal_GBRSN.slice(-12);
      const media_GBRSN = campo => ult12_GBRSN.reduce((s, r) => s + r[campo], 0) / ult12_GBRSN.length;
      const faixa_GBRSN = campo => {
        const v = this.mensal_GBRSN.map(r => r[campo]);
        return [Math.min(...v), Math.max(...v)];
      };
      this.faixaKg_GBRSN = faixa_GBRSN('quilograma_liquido_GBRSN');
      this.faixaQtd_GBRSN = faixa_GBRSN('qtd_produtos_sh4_GBRSN');
      $GBRSN('kg_prev_GBRSN').value = Math.round(media_GBRSN('quilograma_liquido_GBRSN'));
      $GBRSN('qtd_prev_GBRSN').value = Math.round(media_GBRSN('qtd_produtos_sh4_GBRSN'));
      $GBRSN('kg_ajuda_GBRSN').textContent = `Padrão: média dos últimos 12 meses. Faixa histórica: ${F_GBRSN.kgCompactoGBRSN(this.faixaKg_GBRSN[0])} a ${F_GBRSN.kgCompactoGBRSN(this.faixaKg_GBRSN[1])}.`;
      $GBRSN('qtd_ajuda_GBRSN').textContent = `Padrão: média dos últimos 12 meses. Faixa histórica: ${this.faixaQtd_GBRSN[0]} a ${this.faixaQtd_GBRSN[1]}.`;

      this.ligarSegmentadoGBRSN('modo_modelo_GBRSN', modo => {
        this.estado_GBRSN.modoModelo_GBRSN = modo;
        this.estado_GBRSN.grau_GBRSN = modo === 'simples' ? 2 : 3;
        $GBRSN('grau_modelo_GBRSN').value = this.estado_GBRSN.grau_GBRSN;
        $GBRSN('campos_multipla_GBRSN').hidden = modo !== 'multipla';
        this.atualizarRegressaoGBRSN();
      });
      $GBRSN('grau_modelo_GBRSN').addEventListener('input', e => {
        this.estado_GBRSN.grau_GBRSN = Number(e.target.value);
        this.atualizarRegressaoGBRSN();
      });
      ['mes_prev_GBRSN', 'kg_prev_GBRSN', 'qtd_prev_GBRSN'].forEach(id => $GBRSN(id).addEventListener('input', () => this.atualizarRegressaoGBRSN()));
      $GBRSN('atalhos_mes_GBRSN').addEventListener('click', e => {
        const b = e.target.closest('button[data-mes]');
        if (!b) return;
        $GBRSN('mes_prev_GBRSN').value = b.dataset.mes;
        this.atualizarRegressaoGBRSN();
      });
      $GBRSN('tabela_graus_GBRSN').addEventListener('click', e => {
        const tr = e.target.closest('tr[data-grau]');
        if (!tr) return;
        this.estado_GBRSN.grau_GBRSN = Number(tr.dataset.grau);
        $GBRSN('grau_modelo_GBRSN').value = tr.dataset.grau;
        this.atualizarRegressaoGBRSN();
      });
    }

    /** Ajusta (e guarda em cache) os 10 graus do modo atual. */
    modelosDoModoGBRSN(modoGBRSN) {
      if (!this.cacheGraus_GBRSN[modoGBRSN]) {
        this.cacheGraus_GBRSN[modoGBRSN] = Array.from({ length: 10 }, (_, i) => {
          const cfg_GBRSN = { modo_GBRSN: modoGBRSN, grau_GBRSN: i + 1 };
          const modelo_GBRSN = new ModeloRegressaoGBRSN(cfg_GBRSN).ajustarGBRSN(this.mensal_GBRSN);
          modelo_GBRSN.mapeValidacao_GBRSN = ModeloRegressaoGBRSN.validacaoTemporalGBRSN(this.mensal_GBRSN, cfg_GBRSN, 12);
          return modelo_GBRSN;
        });
      }
      return this.cacheGraus_GBRSN[modoGBRSN];
    }

    formulaHtmlGBRSN(modeloGBRSN) {
      const { intercepto_GBRSN, termos_GBRSN } = modeloGBRSN.coeficientesOriginaisGBRSN();
      const partes_GBRSN = termos_GBRSN.slice().reverse().map(t => {
        const nome_GBRSN = NOMES_VARIAVEL_GBRSN[t.variavel_GBRSN];
        const pot_GBRSN = t.potencia_GBRSN > 1 ? `<sup>${t.potencia_GBRSN}</sup>` : '';
        return { sinal_GBRSN: t.coef_GBRSN < 0 ? '−' : '+', corpo_GBRSN: `${formatarCoefGBRSN(t.coef_GBRSN)}·${nome_GBRSN}${pot_GBRSN}` };
      });
      if (modeloGBRSN.modo_GBRSN === 'multipla') {
        // agrupa por variável na ordem mes → kg → qtd, maior potência primeiro
        const ordem_GBRSN = ['mes_GBRSN', 'quilograma_liquido_GBRSN', 'qtd_produtos_sh4_GBRSN'];
        partes_GBRSN.length = 0;
        ordem_GBRSN.forEach(v => termos_GBRSN.filter(t => t.variavel_GBRSN === v).reverse().forEach(t => {
          const pot_GBRSN = t.potencia_GBRSN > 1 ? `<sup>${t.potencia_GBRSN}</sup>` : '';
          partes_GBRSN.push({ sinal_GBRSN: t.coef_GBRSN < 0 ? '−' : '+', corpo_GBRSN: `${formatarCoefGBRSN(t.coef_GBRSN)}·${NOMES_VARIAVEL_GBRSN[v]}${pot_GBRSN}` });
        }));
      }
      const lhs_GBRSN = modeloGBRSN.modo_GBRSN === 'simples' ? 'f(mes)' : 'f(mes, kg, qtd)';
      let html_GBRSN = `${lhs_GBRSN} = `;
      partes_GBRSN.forEach((p, i) => {
        html_GBRSN += i === 0 ? (p.sinal_GBRSN === '−' ? '−' : '') + p.corpo_GBRSN : ` ${p.sinal_GBRSN} ${p.corpo_GBRSN}`;
      });
      html_GBRSN += ` ${intercepto_GBRSN < 0 ? '−' : '+'} ${formatarCoefGBRSN(intercepto_GBRSN)}`;
      if (modeloGBRSN.modo_GBRSN === 'simples' && modeloGBRSN.grau_GBRSN === 2) {
        html_GBRSN += '<span class="formula_ref_GBRSN">Forma publicada no relatório: f(mes) = 1906,1·mes² + 171810·mes + 17849000</span>';
      }
      if (modeloGBRSN.modo_GBRSN === 'multipla') {
        html_GBRSN += '<span class="formula_ref_GBRSN">kg = quilograma_liquido_GBRSN · qtd = qtd_produtos_sh4_GBRSN · polinômio aditivo por variável, sem termos de interação (3 × grau preditores). Coeficientes estimados por mínimos quadrados sobre variáveis padronizadas e convertidos para a escala original.</span>';
      }
      return html_GBRSN;
    }

    atualizarRegressaoGBRSN() {
      const { modoModelo_GBRSN: modo, grau_GBRSN: grau } = this.estado_GBRSN;
      const modelos_GBRSN = this.modelosDoModoGBRSN(modo);
      const modelo_GBRSN = modelos_GBRSN[grau - 1];
      const m_GBRSN = modelo_GBRSN.metricas_GBRSN;
      $GBRSN('grau_saida_GBRSN').textContent = grau;

      let mes_GBRSN = Math.round(Number($GBRSN('mes_prev_GBRSN').value) || 108);
      mes_GBRSN = Math.max(1, Math.min(160, mes_GBRSN));
      $GBRSN('rotulo_mes_prev_GBRSN').textContent = rotuloMesGBRSN(mes_GBRSN);
      const entrada_GBRSN = {
        mes_GBRSN,
        quilograma_liquido_GBRSN: Number($GBRSN('kg_prev_GBRSN').value) || 0,
        qtd_produtos_sh4_GBRSN: Number($GBRSN('qtd_prev_GBRSN').value) || 0
      };
      const valor_GBRSN = modelo_GBRSN.preverValorFobGBRSN(entrada_GBRSN);
      const valor_fob_previsto_GBRSN = valor_GBRSN;

      $GBRSN('previsao_valor_GBRSN').textContent = F_GBRSN.usdCheioGBRSN(valor_fob_previsto_GBRSN);
      const mape_GBRSN = m_GBRSN.mape_GBRSN;
      const avisos_GBRSN = [];
      if (valor_fob_previsto_GBRSN < 0) avisos_GBRSN.push('valor negativo — extrapolação sem sentido econômico');
      if (modo === 'multipla') {
        const kg_GBRSN = entrada_GBRSN.quilograma_liquido_GBRSN, q_GBRSN = entrada_GBRSN.qtd_produtos_sh4_GBRSN;
        if (kg_GBRSN < this.faixaKg_GBRSN[0] || kg_GBRSN > this.faixaKg_GBRSN[1]) avisos_GBRSN.push('peso fora da faixa histórica');
        if (q_GBRSN < this.faixaQtd_GBRSN[0] || q_GBRSN > this.faixaQtd_GBRSN[1]) avisos_GBRSN.push('nº de produtos fora da faixa histórica');
      }
      if (mes_GBRSN > 119) avisos_GBRSN.push('horizonte > 12 meses além da amostra');
      $GBRSN('previsao_faixa_GBRSN').innerHTML =
        `${rotuloMesGBRSN(mes_GBRSN)} · faixa típica pelo MAPE (±${F_GBRSN.decimal1GBRSN(mape_GBRSN)}%): ` +
        `<strong>${F_GBRSN.usdCompactoGBRSN(valor_fob_previsto_GBRSN * (1 - mape_GBRSN / 100))}</strong> a <strong>${F_GBRSN.usdCompactoGBRSN(valor_fob_previsto_GBRSN * (1 + mape_GBRSN / 100))}</strong>` +
        (avisos_GBRSN.length ? `<span class="alerta_inline_GBRSN">⚠ ${avisos_GBRSN.join(' · ')}</span>` : '');

      const d_GBRSN = modelo_GBRSN.diagnosticoGBRSN();
      $GBRSN('diagnostico_GBRSN').dataset.nivel = d_GBRSN.nivel_GBRSN;
      $GBRSN('diagnostico_titulo_GBRSN').textContent = d_GBRSN.titulo_GBRSN;
      $GBRSN('diagnostico_texto_GBRSN').textContent = d_GBRSN.texto_GBRSN;

      $GBRSN('metrica_r2_GBRSN').textContent = F_GBRSN.decimal3GBRSN(m_GBRSN.r2_GBRSN);
      $GBRSN('metrica_r2aj_GBRSN').textContent = F_GBRSN.decimal3GBRSN(m_GBRSN.r2_ajustado_GBRSN);
      $GBRSN('metrica_mape_GBRSN').textContent = `${F_GBRSN.decimal1GBRSN(m_GBRSN.mape_GBRSN)}%`;
      $GBRSN('metrica_val_GBRSN').textContent = `${F_GBRSN.decimal1GBRSN(modelo_GBRSN.mapeValidacao_GBRSN)}%`;
      $GBRSN('formula_texto_GBRSN').innerHTML = this.formulaHtmlGBRSN(modelo_GBRSN);

      $GBRSN('aviso_erro_GBRSN').innerHTML =
        `<strong>Margem de erro:</strong> os modelos recomendados erram em média <strong>≈ 20–29%</strong> por mês (MAPE de 20,6% no múltiplo grau 3 e 28,8% no simples grau 2). ` +
        `Use a previsão como ordem de grandeza para planejamento — não como valor exato. Graus 8–10 parecem melhores no histórico, mas explodem fora da amostra.`;

      this.renderizarTabelaGrausGBRSN(modelos_GBRSN, grau, modo);
      if (this.graficosOk_GBRSN) G_GBRSN.renderizarRegressaoGBRSN(this.mensal_GBRSN, modelo_GBRSN, { mes_GBRSN, valor_GBRSN: valor_fob_previsto_GBRSN });
    }

    renderizarTabelaGrausGBRSN(modelosGBRSN, grauAtualGBRSN, modoGBRSN) {
      const recomendado_GBRSN = modoGBRSN === 'simples' ? 2 : 3;
      $GBRSN('tabela_graus_GBRSN').querySelector('tbody').innerHTML = modelosGBRSN.map(md => {
        const m = md.metricas_GBRSN, d = md.diagnosticoGBRSN();
        const classes_GBRSN = [md.grau_GBRSN === grauAtualGBRSN ? 'linha_ativa_GBRSN' : '', md.grau_GBRSN === recomendado_GBRSN ? 'linha_recomendada_GBRSN' : ''].join(' ');
        return `<tr data-grau="${md.grau_GBRSN}" class="${classes_GBRSN}" tabindex="0">
          <td><strong>${md.grau_GBRSN}</strong>${md.grau_GBRSN === recomendado_GBRSN ? ' <span class="selo_GBRSN">recomendado</span>' : ''}</td>
          <td>${m.p_GBRSN}</td>
          <td>${F_GBRSN.decimal3GBRSN(m.r2_GBRSN)}</td>
          <td>${F_GBRSN.decimal3GBRSN(m.r2_ajustado_GBRSN)}</td>
          <td>${F_GBRSN.decimal1GBRSN(m.mape_GBRSN)}%</td>
          <td>${F_GBRSN.decimal1GBRSN(md.mapeValidacao_GBRSN)}%</td>
          <td><span class="diag_tag_GBRSN" data-nivel="${d.nivel_GBRSN}">${d.titulo_GBRSN}</span></td>
        </tr>`;
      }).join('');
    }

    /* ================= TABELA DE DADOS ================= */

    configurarTabelaGBRSN() {
      this.ligarSegmentadoGBRSN('base_tabela_GBRSN', v => { this.estado_GBRSN.baseTabela_GBRSN = v; this.estado_GBRSN.pagina_GBRSN = 1; this.renderizarTabelaGBRSN(); });
      let atraso_GBRSN;
      $GBRSN('busca_tabela_GBRSN').addEventListener('input', e => {
        clearTimeout(atraso_GBRSN);
        atraso_GBRSN = setTimeout(() => { this.estado_GBRSN.busca_GBRSN = e.target.value; this.estado_GBRSN.pagina_GBRSN = 1; this.renderizarTabelaGBRSN(); }, 150);
      });
      $GBRSN('pagina_ant_GBRSN').addEventListener('click', () => { this.estado_GBRSN.pagina_GBRSN--; this.renderizarTabelaGBRSN(); });
      $GBRSN('pagina_prox_GBRSN').addEventListener('click', () => { this.estado_GBRSN.pagina_GBRSN++; this.renderizarTabelaGBRSN(); });
      $GBRSN('baixar_csv_GBRSN').addEventListener('click', () => this.baixarRecorteGBRSN());
    }

    linhasTabelaGBRSN() {
      const base_GBRSN = this.estado_GBRSN.baseTabela_GBRSN === 'mensal'
        ? this.mensal_GBRSN.filter(r => r.ano_GBRSN >= this.analisador_GBRSN.filtros_GBRSN.anoIni_GBRSN && r.ano_GBRSN <= this.analisador_GBRSN.filtros_GBRSN.anoFim_GBRSN)
        : this.analisador_GBRSN.filtrada_GBRSN;
      const termo_GBRSN = this.estado_GBRSN.busca_GBRSN.trim().toLocaleLowerCase('pt-BR');
      if (!termo_GBRSN) return base_GBRSN;
      return base_GBRSN.filter(r => Object.values(r).some(v => String(v).toLocaleLowerCase('pt-BR').includes(termo_GBRSN)));
    }

    renderizarTabelaGBRSN() {
      const linhas_GBRSN = this.linhasTabelaGBRSN();
      const colunas_GBRSN = linhas_GBRSN.length ? Object.keys(linhas_GBRSN[0])
        : Object.keys((this.estado_GBRSN.baseTabela_GBRSN === 'mensal' ? this.mensal_GBRSN : this.detalhada_GBRSN)[0]);
      const paginas_GBRSN = Math.max(1, Math.ceil(linhas_GBRSN.length / LINHAS_POR_PAGINA_GBRSN));
      this.estado_GBRSN.pagina_GBRSN = Math.max(1, Math.min(paginas_GBRSN, this.estado_GBRSN.pagina_GBRSN));
      const ini_GBRSN = (this.estado_GBRSN.pagina_GBRSN - 1) * LINHAS_POR_PAGINA_GBRSN;
      const pagina_GBRSN = linhas_GBRSN.slice(ini_GBRSN, ini_GBRSN + LINHAS_POR_PAGINA_GBRSN);
      const numericas_GBRSN = new Set(['valor_fob_GBRSN', 'quilograma_liquido_GBRSN', 'valor_fob_exp_GBRSN', 'valor_fob_imp_GBRSN', 'kg_exp_GBRSN', 'kg_imp_GBRSN', 'balanca_comercial_fob_GBRSN']);
      const tabela_GBRSN = $GBRSN('tabela_dados_GBRSN');
      tabela_GBRSN.querySelector('thead').innerHTML = `<tr>${colunas_GBRSN.map(c => `<th>${c}</th>`).join('')}</tr>`;
      tabela_GBRSN.querySelector('tbody').innerHTML = pagina_GBRSN.length
        ? pagina_GBRSN.map(r => `<tr>${colunas_GBRSN.map(c => {
          const v = r[c];
          if (numericas_GBRSN.has(c) && typeof v === 'number') return `<td class="num_GBRSN">${F_GBRSN.inteiroGBRSN(v)}</td>`;
          if (c === 'codigo_sh4_GBRSN') return `<td>${AnalisadorComexGBRSN.codigoSh4FormatadoGBRSN(v)}</td>`;
          if (c === 'codigo_sh2_GBRSN') return `<td>${AnalisadorComexGBRSN.codigoSh2FormatadoGBRSN(v)}</td>`;
          const t = escaparHtmlGBRSN(v);
          return String(v).length > 40 ? `<td class="texto_longo_GBRSN" title="${t}">${t}</td>` : `<td>${t}</td>`;
        }).join('')}</tr>`).join('')
        : `<tr><td colspan="${colunas_GBRSN.length}" class="vazio_GBRSN">Nenhum registro para o recorte/busca atual.</td></tr>`;
      $GBRSN('tabela_contagem_GBRSN').textContent = `${F_GBRSN.inteiroGBRSN(linhas_GBRSN.length)} linha(s)` +
        (this.estado_GBRSN.baseTabela_GBRSN === 'mensal' ? ' · base mensal respeita só o filtro de ano' : ' · respeita todos os filtros');
      $GBRSN('pagina_info_GBRSN').textContent = `Página ${this.estado_GBRSN.pagina_GBRSN} de ${paginas_GBRSN}`;
      $GBRSN('pagina_ant_GBRSN').disabled = this.estado_GBRSN.pagina_GBRSN <= 1;
      $GBRSN('pagina_prox_GBRSN').disabled = this.estado_GBRSN.pagina_GBRSN >= paginas_GBRSN;
    }

    baixarRecorteGBRSN() {
      const linhas_GBRSN = this.linhasTabelaGBRSN();
      if (!linhas_GBRSN.length) return;
      const colunas_GBRSN = Object.keys(linhas_GBRSN[0]);
      const esc_GBRSN = v => { const s = String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
      const csv_GBRSN = '﻿' + [colunas_GBRSN.join(';'), ...linhas_GBRSN.map(r => colunas_GBRSN.map(c => esc_GBRSN(r[c])).join(';'))].join('\n');
      const url_GBRSN = URL.createObjectURL(new Blob([csv_GBRSN], { type: 'text/csv;charset=utf-8' }));
      const a_GBRSN = document.createElement('a');
      a_GBRSN.href = url_GBRSN;
      a_GBRSN.download = `recorte_${this.estado_GBRSN.baseTabela_GBRSN}_GBRSN.csv`;
      a_GBRSN.click();
      URL.revokeObjectURL(url_GBRSN);
    }
  }

  raizGBRSN.AppComexGBRSN = AppComexGBRSN;
  document.addEventListener('DOMContentLoaded', () => {
    const app_GBRSN = new AppComexGBRSN();
    raizGBRSN.appGBRSN = app_GBRSN;
    app_GBRSN.configurarUploadGBRSN();
    app_GBRSN.carregarBasesGBRSN();
  });
})(window);
