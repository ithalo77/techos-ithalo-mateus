import { aplicarMascaraTelefone, validarTextoObrigatorio } from './mascaras.js';
import { criarAlerta } from './alerta.js';

const $ = (id) => document.getElementById(id);
const alerta = criarAlerta($('alerta-feedback'));
const listaOs = $('lista-os');
const filtroStatus = $('filtro-status');
const formCliente = $('form-cliente');
const formEquipamento = $('form-equipamento');
const formOs = $('form-os');
const formLogin = $('form-login');
const selectEquipamentoCliente = $('equipamento-cliente');
const selectOsCliente = $('os-cliente');
const selectOsEquipamento = $('os-equipamento');
let clientes = [];
let equipamentos = [];
let ordens = [];

function tokenAtual() { return sessionStorage.getItem('techos_token') || ''; }
function cabecalhosAutenticados() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenAtual()}` };
}
function atualizarSessao() {
  const nome = sessionStorage.getItem('techos_usuario');
  $('estado-sessao').textContent = tokenAtual() && nome ? `Sessão ativa: ${nome}` : 'Sessão: não autenticado';
  $('btn-sair').classList.toggle('oculto', !tokenAtual());
}
async function requisicao(url, opcoes = {}) {
  const resposta = await fetch(url, opcoes);
  const resultado = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(resultado.mensagem || `Erro na solicitação (${resposta.status}).`);
  return resultado.dados;
}
function preencherSelect(select, itens, placeholder, labelFn) {
  const valorAnterior = select.value;
  select.replaceChildren(new Option(placeholder, ''));
  for (const item of itens) select.add(new Option(labelFn(item), String(item.id)));
  if (itens.some((item) => String(item.id) === valorAnterior)) select.value = valorAnterior;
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
async function carregarClientes() {
  clientes = await requisicao('/api/clientes');
  atualizarSelects();
}
async function carregarEquipamentos() {
  equipamentos = await requisicao('/api/equipamentos');
  atualizarSelects();
}
function atualizarKpis(lista) {
  $('kpi-abertas').textContent = lista.filter((os) => os.status === 'ABERTA').length;
  $('kpi-andamento').textContent = lista.filter((os) => os.status === 'EM_ANDAMENTO').length;
  $('kpi-concluidas').textContent = lista.filter((os) => os.status === 'CONCLUIDA').length;
}
function rotuloStatus(status) {
  return ({ ABERTA: 'Aberta', EM_ANDAMENTO: 'Em andamento', CONCLUIDA: 'Concluída' })[status] || status;
}
function renderizarOrdens(lista) {
  listaOs.replaceChildren();
  if (!lista.length) {
    const vazio = document.createElement('li');
    vazio.className = 'item-os';
    vazio.textContent = 'Nenhuma ordem de serviço encontrada.';
    listaOs.append(vazio);
    return;
  }
  for (const os of lista) {
    const item = document.createElement('li');
    item.className = 'item-os';
    const info = document.createElement('div');
    info.className = 'os-info';
    const titulo = document.createElement('strong');
    titulo.textContent = `OS #${os.id} — ${os.descricaoDefeito}`;
    const detalhe = document.createElement('span');
    detalhe.textContent = `Cliente #${os.clienteId} · Equipamento #${os.equipamentoId} · R$ ${Number(os.valorServico || 0).toFixed(2)}`;
    info.append(titulo, detalhe);
    const acoes = document.createElement('div');
    acoes.className = 'os-acoes';
    const status = document.createElement('span');
    status.className = `status status-${os.status}`;
    status.textContent = rotuloStatus(os.status);
    acoes.append(status);
    if (tokenAtual() && os.status !== 'CONCLUIDA') {
      const select = document.createElement('select');
      select.setAttribute('aria-label', `Atualizar status da ordem ${os.id}`);
      const opcoes = os.status === 'ABERTA' ? ['ABERTA', 'EM_ANDAMENTO', 'CONCLUIDA'] : ['EM_ANDAMENTO', 'CONCLUIDA'];
      for (const valor of opcoes) select.add(new Option(rotuloStatus(valor), valor));
      select.value = os.status;
      select.addEventListener('change', async () => {
        try {
          await requisicao(`/api/os/${os.id}/status`, { method: 'PATCH', headers: cabecalhosAutenticados(), body: JSON.stringify({ status: select.value }) });
          alerta.mostrar('Status da ordem atualizado.', 'sucesso');
          await carregarOrdens();
        } catch (erro) { alerta.mostrar(erro.message, 'erro'); }
      });
      acoes.append(select);
    }
    item.append(info, acoes);
    listaOs.append(item);
  }
}
async function carregarOrdens() {
  try {
    ordens = await requisicao('/api/os');
    const status = filtroStatus.value;
    const exibidas = status === 'TODAS' ? ordens : ordens.filter((os) => os.status === status);
    renderizarOrdens(exibidas);
    atualizarKpis(ordens);
  } catch (erro) {
    listaOs.replaceChildren();
    const item = document.createElement('li');
    item.className = 'item-os';
    item.textContent = 'Não foi possível carregar as ordens. Verifique a conexão com o banco de dados.';
    listaOs.append(item);
    alerta.mostrar(erro.message, 'erro');
  }
}
$('btn-sair').addEventListener('click', () => {
  sessionStorage.removeItem('techos_token');
  sessionStorage.removeItem('techos_usuario');
  atualizarSessao();
  renderizarOrdens(ordens);
  alerta.mostrar('Sessão encerrada.', 'sucesso');
});
formLogin.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const email = formLogin.elements.namedItem('email').value.trim();
  const senha = formLogin.elements.namedItem('senha').value;
  if (!email || !senha) return alerta.mostrar('Informe e-mail e senha.', 'erro');
  try {
    const dados = await requisicao('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, senha }) });
    sessionStorage.setItem('techos_token', dados.token);
    sessionStorage.setItem('techos_usuario', dados.usuario?.nome || email);
    atualizarSessao();
    renderizarOrdens(ordens);
    alerta.mostrar('Login realizado com sucesso.', 'sucesso');
  } catch (erro) { alerta.mostrar(erro.message, 'erro'); }
});
const telefone = $('cliente-telefone');
telefone.addEventListener('input', () => { telefone.value = aplicarMascaraTelefone(telefone.value); });
formCliente.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const nome = formCliente.elements.namedItem('nome').value.trim();
  const numero = telefone.value.trim();
  if (!validarTextoObrigatorio(nome) || numero.replace(/\D/g, '').length < 10) return alerta.mostrar('Informe nome e telefone válidos com DDD.', 'erro');
  if (!tokenAtual()) return alerta.mostrar('Faça login para cadastrar clientes.', 'erro');
  try {
    await requisicao('/api/clientes', { method: 'POST', headers: cabecalhosAutenticados(), body: JSON.stringify({ nome, telefone: numero }) });
    formCliente.reset();
    await carregarClientes();
    alerta.mostrar('Cliente cadastrado com sucesso.', 'sucesso');
  } catch (erro) { alerta.mostrar(erro.message, 'erro'); }
});
formEquipamento.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const clienteId = Number(selectEquipamentoCliente.value);
  const modelo = formEquipamento.elements.namedItem('modelo').value.trim();
  const numeroSerie = formEquipamento.elements.namedItem('numeroSerie').value.trim();
  if (!clienteId || !validarTextoObrigatorio(modelo) || !validarTextoObrigatorio(numeroSerie)) return alerta.mostrar('Selecione o cliente e preencha modelo e número de série.', 'erro');
  if (!tokenAtual()) return alerta.mostrar('Faça login para cadastrar equipamentos.', 'erro');
  try {
    await requisicao('/api/equipamentos', { method: 'POST', headers: cabecalhosAutenticados(), body: JSON.stringify({ clienteId, modelo, numeroSerie }) });
    formEquipamento.reset();
    await carregarEquipamentos();
    alerta.mostrar('Equipamento cadastrado com sucesso.', 'sucesso');
  } catch (erro) { alerta.mostrar(erro.message, 'erro'); }
});
selectOsCliente.addEventListener('change', () => atualizarEquipamentosDoCliente(selectOsCliente.value));
formOs.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const clienteId = Number(selectOsCliente.value);
  const equipamentoId = Number(selectOsEquipamento.value);
  const descricaoDefeito = formOs.elements.namedItem('descricaoDefeito').value.trim();
  const valorServico = Number(formOs.elements.namedItem('valorServico').value);
  if (!clienteId || !equipamentoId || !validarTextoObrigatorio(descricaoDefeito) || descricaoDefeito.length < 3 || !Number.isFinite(valorServico) || valorServico < 0) return alerta.mostrar('Selecione cliente e equipamento e preencha os dados da ordem corretamente.', 'erro');
  if (!tokenAtual()) return alerta.mostrar('Faça login para abrir uma ordem de serviço.', 'erro');
  try {
    await requisicao('/api/os', { method: 'POST', headers: cabecalhosAutenticados(), body: JSON.stringify({ clienteId, equipamentoId, descricaoDefeito, valorServico }) });
    formOs.reset();
    selectOsEquipamento.disabled = true;
    selectOsEquipamento.replaceChildren(new Option('Selecione primeiro o cliente', ''));
    await carregarOrdens();
    alerta.mostrar('Ordem de serviço aberta com sucesso.', 'sucesso');
  } catch (erro) { alerta.mostrar(erro.message, 'erro'); }
});
filtroStatus.addEventListener('change', carregarOrdens);
atualizarSessao();
renderizarOrdens([]);
Promise.all([carregarClientes(), carregarEquipamentos(), carregarOrdens()]).catch((erro) => alerta.mostrar(erro.message, 'erro'));
