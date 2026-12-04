import { aplicarMascaraTelefone, validarTextoObrigatorio } from './mascaras.js';
import { criarAlerta } from './alerta.js';

const $ = (id) => document.getElementById(id);
const alertaLogin = criarAlerta($('alerta-feedback'));
const alertaApp = criarAlerta($('alerta-app'));
const listaPainel = $('lista-os');
const listaOrdens = $('lista-os-completa');
const filtroStatus = $('filtro-status');
const formCliente = $('form-cliente');
const formEquipamento = $('form-equipamento');
const formOs = $('form-os');
const formLogin = $('form-login');
const selectEquipamentoCliente = $('equipamento-cliente');
const selectOsCliente = $('os-cliente');
const selectOsEquipamento = $('os-equipamento');
let clientes = [], equipamentos = [], ordens = [];

function tokenAtual() { return sessionStorage.getItem('techos_token') || ''; }
function cabecalhosAutenticados() { return { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenAtual()}` }; }
async function requisicao(url, opcoes = {}) {
  const resposta = await fetch(url, opcoes);
  const resultado = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(resultado.mensagem || `Erro na solicitação (${resposta.status}).`);
  return resultado.dados;
}
function avisar(mensagem, tipo = 'sucesso') {
  if (tokenAtual()) alertaApp.mostrar(mensagem, tipo);
  else alertaLogin.mostrar(mensagem, tipo);
}
function mostrarAplicacao() {
  $('tela-login').classList.toggle('oculto', Boolean(tokenAtual()));
  $('aplicacao').classList.toggle('oculto', !tokenAtual());
  $('nome-operador').textContent = sessionStorage.getItem('techos_usuario') || 'Operador';
}
function abrirTela(nome) {
  document.querySelectorAll('.view').forEach((view) => view.classList.toggle('oculto', view.id !== `view-${nome}`));
  document.querySelectorAll('.link-nav').forEach((link) => link.classList.toggle('ativo', link.dataset.view === nome));
  $('titulo-pagina').textContent = ({ painel: 'Dashboard', clientes: 'Clientes', equipamentos: 'Equipamentos', ordens: 'Ordens de Serviço' })[nome] || 'Dashboard';
}
document.querySelectorAll('[data-view]').forEach((botao) => botao.addEventListener('click', () => abrirTela(botao.dataset.view)));
document.querySelectorAll('[data-go]').forEach((botao) => botao.addEventListener('click', () => abrirTela(botao.dataset.go)));

function preencherSelect(select, itens, placeholder, labelFn) {
  const anterior = select.value;
  select.replaceChildren(new Option(placeholder, ''));
  for (const item of itens) select.add(new Option(labelFn(item), String(item.id)));
  if (itens.some((item) => String(item.id) === anterior)) select.value = anterior;
}
function atualizarSelects() {
  preencherSelect(selectEquipamentoCliente, clientes, 'Selecione um cliente', (c) => c.nome);
  preencherSelect(selectOsCliente, clientes, 'Selecione um cliente', (c) => c.nome);
  atualizarEquipamentosDoCliente(selectOsCliente.value);
}
function atualizarEquipamentosDoCliente(clienteId) {
  const disponiveis = equipamentos.filter((e) => String(e.cliente_id ?? e.clienteId) === String(clienteId));
  preencherSelect(selectOsEquipamento, disponiveis, clienteId ? 'Selecione um equipamento' : 'Selecione primeiro o cliente', (e) => `${e.modelo} · Série ${e.numero_serie ?? e.numeroSerie}`);
  selectOsEquipamento.disabled = !clienteId || !disponiveis.length;
}
function celula(texto) {
  const td = document.createElement('td');
  td.textContent = texto == null || texto === '' ? '—' : String(texto);
  return td;
}
function renderizarClientes() {
  const tbody = $('tabela-clientes');
  tbody.replaceChildren();
  $('total-clientes').textContent = `${clientes.length} registro(s)`;
  $('kpi-clientes').textContent = clientes.length;
  if (!clientes.length) {
    const tr = document.createElement('tr'); const td = celula('Nenhum cliente cadastrado.'); td.colSpan = 3; td.className = 'empty'; tr.append(td); tbody.append(tr); return;
  }
  clientes.forEach((c) => { const tr = document.createElement('tr'); tr.append(celula(c.id), celula(c.nome), celula(c.telefone)); tbody.append(tr); });
}
function renderizarEquipamentos() {
  const tbody = $('tabela-equipamentos');
  tbody.replaceChildren();
  $('total-equipamentos').textContent = `${equipamentos.length} registro(s)`;
  if (!equipamentos.length) {
    const tr = document.createElement('tr'); const td = celula('Nenhum equipamento cadastrado.'); td.colSpan = 4; td.className = 'empty'; tr.append(td); tbody.append(tr); return;
  }
  equipamentos.forEach((e) => {
    const cliente = clientes.find((c) => String(c.id) === String(e.cliente_id ?? e.clienteId));
    const tr = document.createElement('tr');
    tr.append(celula(e.id), celula(e.modelo), celula(e.numero_serie ?? e.numeroSerie), celula(cliente?.nome || `Cliente #${e.cliente_id ?? e.clienteId}`));
    tbody.append(tr);
  });
}
async function carregarClientes() {
  clientes = await requisicao('/api/clientes');
  atualizarSelects(); renderizarClientes(); renderizarEquipamentos();
}
async function carregarEquipamentos() {
  equipamentos = await requisicao('/api/equipamentos');
  atualizarSelects(); renderizarEquipamentos();
}
function rotuloStatus(status) {
  return ({ ABERTA: 'Aberta', EM_ANDAMENTO: 'Em andamento', CONCLUIDA: 'Concluída' })[status] || status;
}
function atualizarKpis() {
  $('kpi-abertas').textContent = ordens.filter((o) => o.status === 'ABERTA').length;
  $('kpi-andamento').textContent = ordens.filter((o) => o.status === 'EM_ANDAMENTO').length;
  $('kpi-concluidas').textContent = ordens.filter((o) => o.status === 'CONCLUIDA').length;
}
function desenharOrdens(alvo, lista) {
  alvo.replaceChildren();
  if (!lista.length) {
    const li = document.createElement('li'); li.className = 'item-os'; li.textContent = 'Nenhuma ordem de serviço encontrada.'; alvo.append(li); return;
  }
  for (const os of lista) {
    const li = document.createElement('li'); li.className = 'item-os';
    const info = document.createElement('div'); info.className = 'os-info';
    const titulo = document.createElement('strong'); titulo.textContent = `OS #${os.id} — ${os.descricaoDefeito}`;
    const cliente = clientes.find((c) => String(c.id) === String(os.clienteId));
    const equipamento = equipamentos.find((e) => String(e.id) === String(os.equipamentoId));
    const detalhe = document.createElement('span'); detalhe.textContent = `${cliente?.nome || `Cliente #${os.clienteId}`} · ${equipamento?.modelo || `Equipamento #${os.equipamentoId}`} · R$ ${Number(os.valorServico || 0).toFixed(2)}`;
    info.append(titulo, detalhe);
    const acoes = document.createElement('div'); acoes.className = 'os-acoes';
    const badge = document.createElement('span'); badge.className = `status status-${os.status}`; badge.textContent = rotuloStatus(os.status); acoes.append(badge);
    if (tokenAtual() && os.status !== 'CONCLUIDA') {
      const select = document.createElement('select'); select.setAttribute('aria-label', `Atualizar status da ordem ${os.id}`);
      const opcoes = os.status === 'ABERTA' ? ['ABERTA', 'EM_ANDAMENTO', 'CONCLUIDA'] : ['EM_ANDAMENTO', 'CONCLUIDA'];
      opcoes.forEach((v) => select.add(new Option(rotuloStatus(v), v))); select.value = os.status;
      select.addEventListener('change', async () => {
        try { await requisicao(`/api/os/${os.id}/status`, { method: 'PATCH', headers: cabecalhosAutenticados(), body: JSON.stringify({ status: select.value }) }); avisar('Status da ordem atualizado.'); await carregarOrdens(); }
        catch (e) { avisar(e.message, 'erro'); }
      });
      acoes.append(select);
    }
    li.append(info, acoes); alvo.append(li);
  }
}
async function carregarOrdens() {
  ordens = await requisicao('/api/os');
  atualizarKpis();
  const status = filtroStatus.value;
  const filtradas = status === 'TODAS' ? ordens : ordens.filter((o) => o.status === status);
  desenharOrdens(listaOrdens, filtradas);
  desenharOrdens(listaPainel, [...ordens].slice(0, 5));
}
$('btn-sair').addEventListener('click', () => {
  sessionStorage.removeItem('techos_token'); sessionStorage.removeItem('techos_usuario');
  mostrarAplicacao(); abrirTela('painel'); avisar('Sessão encerrada.');
});
formLogin.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const email = formLogin.elements.namedItem('email').value.trim();
  const senha = formLogin.elements.namedItem('senha').value;
  if (!email || !senha) return alertaLogin.mostrar('Informe e-mail e senha.', 'erro');
  try {
    const dados = await requisicao('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, senha }) });
    sessionStorage.setItem('techos_token', dados.token);
    sessionStorage.setItem('techos_usuario', dados.usuario?.nome || email);
    mostrarAplicacao(); abrirTela('painel');
    await Promise.all([carregarClientes(), carregarEquipamentos(), carregarOrdens()]);
    avisar('Login realizado com sucesso.');
  } catch (e) { alertaLogin.mostrar(e.message, 'erro'); }
});
const telefone = $('cliente-telefone');
telefone.addEventListener('input', () => { telefone.value = aplicarMascaraTelefone(telefone.value); });
formCliente.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const nome = formCliente.elements.namedItem('nome').value.trim(), numero = telefone.value.trim();
  if (!validarTextoObrigatorio(nome) || numero.replace(/\D/g, '').length < 10) return avisar('Informe nome e telefone válidos com DDD.', 'erro');
  try {
    await requisicao('/api/clientes', { method: 'POST', headers: cabecalhosAutenticados(), body: JSON.stringify({ nome, telefone: numero }) });
    formCliente.reset(); await carregarClientes(); avisar('Cliente cadastrado com sucesso.');
  } catch (e) { avisar(e.message, 'erro'); }
});
formEquipamento.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const clienteId = Number(selectEquipamentoCliente.value), modelo = formEquipamento.elements.namedItem('modelo').value.trim(), numeroSerie = formEquipamento.elements.namedItem('numeroSerie').value.trim();
  if (!clienteId || !validarTextoObrigatorio(modelo) || !validarTextoObrigatorio(numeroSerie)) return avisar('Selecione o cliente e preencha modelo e número de série.', 'erro');
  try {
    await requisicao('/api/equipamentos', { method: 'POST', headers: cabecalhosAutenticados(), body: JSON.stringify({ clienteId, modelo, numeroSerie }) });
    formEquipamento.reset(); await carregarEquipamentos(); avisar('Equipamento cadastrado com sucesso.');
  } catch (e) { avisar(e.message, 'erro'); }
});
selectOsCliente.addEventListener('change', () => atualizarEquipamentosDoCliente(selectOsCliente.value));
formOs.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const clienteId = Number(selectOsCliente.value), equipamentoId = Number(selectOsEquipamento.value);
  const descricaoDefeito = formOs.elements.namedItem('descricaoDefeito').value.trim(), valorServico = Number(formOs.elements.namedItem('valorServico').value);
  if (!clienteId || !equipamentoId || !validarTextoObrigatorio(descricaoDefeito) || descricaoDefeito.length < 3 || !Number.isFinite(valorServico) || valorServico < 0) return avisar('Selecione cliente e equipamento e preencha os dados corretamente.', 'erro');
  try {
    await requisicao('/api/os', { method: 'POST', headers: cabecalhosAutenticados(), body: JSON.stringify({ clienteId, equipamentoId, descricaoDefeito, valorServico }) });
    formOs.reset(); selectOsEquipamento.disabled = true; await carregarOrdens(); avisar('Ordem de serviço aberta com sucesso.');
  } catch (e) { avisar(e.message, 'erro'); }
});
filtroStatus.addEventListener('change', () => carregarOrdens().catch((e) => avisar(e.message, 'erro')));
mostrarAplicacao(); abrirTela('painel');
if (tokenAtual()) {
  Promise.all([carregarClientes(), carregarEquipamentos(), carregarOrdens()]).catch((e) => avisar(e.message, 'erro'));
}