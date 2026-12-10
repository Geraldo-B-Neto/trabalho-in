/* =====================================================================
 * leitorCsv_GBRSN.js
 * Leitura e normalização das bases CSV do projeto (GBRSN)
 *  - detecta separador ';' ou ','
 *  - respeita campos entre aspas (descrições SH4 contêm ';')
 *  - converte números com vírgula ou ponto decimal
 *  - remove BOM UTF-8
 * ===================================================================== */
(function (raizGBRSN) {
  'use strict';

  const ARQUIVO_MENSAL_GBRSN = 'base_mensal_GBRSN_final.csv';
  const ARQUIVO_DETALHADO_GBRSN = 'base_detalhada_GBRSN_final.csv';

  /* Colunas que devem permanecer texto mesmo parecendo número. */
  const COLUNAS_TEXTO_GBRSN = new Set([
    'mes_rotulo_GBRSN', 'fluxo_GBRSN', 'municipio_GBRSN', 'descricao_sh4_GBRSN',
    'descricao_sh2_GBRSN', 'codigo_secao_GBRSN', 'descricao_secao_GBRSN'
  ]);

  /** Detecta o separador olhando apenas a linha de cabeçalho. */
  function detectarSeparadorGBRSN(textoGBRSN) {
    const cabecalho_GBRSN = textoGBRSN.split(/\r?\n/, 1)[0];
    const pv_GBRSN = (cabecalho_GBRSN.match(/;/g) || []).length;
    const vg_GBRSN = (cabecalho_GBRSN.match(/,/g) || []).length;
    return pv_GBRSN >= vg_GBRSN ? ';' : ',';
  }

  /** Parser CSV RFC-4180 (aspas, aspas escapadas, quebras CR/LF/CRLF). */
  function dividirCsvGBRSN(textoGBRSN, sepGBRSN) {
    const linhas_GBRSN = [];
    let campo_GBRSN = '';
    let linha_GBRSN = [];
    let emAspas_GBRSN = false;
    for (let i = 0; i < textoGBRSN.length; i++) {
      const c = textoGBRSN[i];
      if (emAspas_GBRSN) {
        if (c === '"') {
          if (textoGBRSN[i + 1] === '"') { campo_GBRSN += '"'; i++; }
          else emAspas_GBRSN = false;
        } else campo_GBRSN += c;
      } else if (c === '"') emAspas_GBRSN = true;
      else if (c === sepGBRSN) { linha_GBRSN.push(campo_GBRSN); campo_GBRSN = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && textoGBRSN[i + 1] === '\n') i++;
        linha_GBRSN.push(campo_GBRSN); campo_GBRSN = '';
        if (linha_GBRSN.some(v => v !== '')) linhas_GBRSN.push(linha_GBRSN);
        linha_GBRSN = [];
      } else campo_GBRSN += c;
    }
    linha_GBRSN.push(campo_GBRSN);
    if (linha_GBRSN.some(v => v !== '')) linhas_GBRSN.push(linha_GBRSN);
    return linhas_GBRSN;
  }

  /**
   * Converte "1.234,56", "1234,56", "1234.56", "1,234.56" em número.
   * Retorna NaN se não for numérico.
   */
  function converterNumeroGBRSN(valorGBRSN) {
    let s_GBRSN = String(valorGBRSN).trim();
    if (s_GBRSN === '' || !/^[-+]?[\d.,]+(e[-+]?\d+)?$/i.test(s_GBRSN)) return NaN;
    const temVirgula_GBRSN = s_GBRSN.includes(',');
    const temPonto_GBRSN = s_GBRSN.includes('.');
    if (temVirgula_GBRSN && temPonto_GBRSN) {
      // o último separador é o decimal
      if (s_GBRSN.lastIndexOf(',') > s_GBRSN.lastIndexOf('.')) s_GBRSN = s_GBRSN.replace(/\./g, '').replace(',', '.');
      else s_GBRSN = s_GBRSN.replace(/,/g, '');
    } else if (temVirgula_GBRSN) {
      s_GBRSN = s_GBRSN.replace(/,/g, '.');
    }
    return Number(s_GBRSN);
  }

  /** Texto CSV → array de objetos com os nomes de coluna GBRSN. */
  function interpretarCsvGBRSN(textoGBRSN) {
    const limpo_GBRSN = textoGBRSN.replace(/^﻿/, '');
    const sep_GBRSN = detectarSeparadorGBRSN(limpo_GBRSN);
    const linhas_GBRSN = dividirCsvGBRSN(limpo_GBRSN, sep_GBRSN);
    if (linhas_GBRSN.length < 2) throw new Error('Arquivo CSV vazio ou sem linhas de dados.');
    const colunas_GBRSN = linhas_GBRSN[0].map(c => c.trim());
    const registros_GBRSN = linhas_GBRSN.slice(1).map(celulas_GBRSN => {
      const reg_GBRSN = {};
      colunas_GBRSN.forEach((col_GBRSN, i) => {
        const bruto_GBRSN = (celulas_GBRSN[i] ?? '').trim();
        if (COLUNAS_TEXTO_GBRSN.has(col_GBRSN)) { reg_GBRSN[col_GBRSN] = bruto_GBRSN; return; }
        const num_GBRSN = converterNumeroGBRSN(bruto_GBRSN);
        reg_GBRSN[col_GBRSN] = Number.isNaN(num_GBRSN) ? bruto_GBRSN : num_GBRSN;
      });
      return reg_GBRSN;
    });
    return { colunas_GBRSN, registros_GBRSN, separador_GBRSN: sep_GBRSN };
  }

  /** Identifica qual base é pelo cabeçalho (útil no upload). */
  function identificarBaseGBRSN(colunasGBRSN) {
    if (colunasGBRSN.includes('fluxo_GBRSN') && colunasGBRSN.includes('codigo_sh4_GBRSN')) return 'detalhada';
    if (colunasGBRSN.includes('valor_fob_exp_GBRSN') && colunasGBRSN.includes('qtd_produtos_sh4_GBRSN')) return 'mensal';
    return null;
  }

  async function buscarCsvGBRSN(caminhoGBRSN) {
    const resp_GBRSN = await fetch(caminhoGBRSN, { cache: 'no-store' });
    if (!resp_GBRSN.ok) throw new Error(`HTTP ${resp_GBRSN.status} ao ler ${caminhoGBRSN}`);
    return interpretarCsvGBRSN(await resp_GBRSN.text());
  }

  function lerArquivoLocalGBRSN(arquivoGBRSN) {
    return new Promise((resolver_GBRSN, rejeitar_GBRSN) => {
      const leitor_GBRSN = new FileReader();
      leitor_GBRSN.onload = () => {
        try { resolver_GBRSN(interpretarCsvGBRSN(String(leitor_GBRSN.result))); }
        catch (e) { rejeitar_GBRSN(e); }
      };
      leitor_GBRSN.onerror = () => rejeitar_GBRSN(leitor_GBRSN.error);
      leitor_GBRSN.readAsText(arquivoGBRSN, 'utf-8');
    });
  }

  raizGBRSN.LeitorCsvGBRSN = {
    ARQUIVO_MENSAL_GBRSN,
    ARQUIVO_DETALHADO_GBRSN,
    interpretarCsvGBRSN,
    converterNumeroGBRSN,
    identificarBaseGBRSN,
    buscarCsvGBRSN,
    lerArquivoLocalGBRSN
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = raizGBRSN.LeitorCsvGBRSN;
})(typeof window !== 'undefined' ? window : globalThis);
