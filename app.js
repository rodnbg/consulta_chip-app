// ==========================================================
// CONSULTA CHIP - busca do tecnico
//
// So aceita numero COMPLETO (sem busca por pedaco):
//  - ICCID (comeca com 89, 19 ou 20 digitos): confere o digito
//    verificador (Luhn). Se nao conferir, o numero foi digitado
//    errado e NADA e mostrado.
//  - MSISDN com DDD (com ou sem 55), ou IMEI.
// Mesma regra de src/validacao_chip.py (Gestao GSM).
// ==========================================================

let dados = [];
let ultimaAtualizacao = "";
let totalRegistros = 0;
let indice = new Map();

function somenteDigitos(texto) {
    return String(texto || "").replace(/\D/g, "");
}

function luhnOk(numero) {
    let soma = 0;
    for (let i = 0; i < numero.length; i++) {
        let d = Number(numero[numero.length - 1 - i]);
        if (i % 2 === 1) {
            d *= 2;
            if (d > 9) d -= 9;
        }
        soma += d;
    }
    return soma % 10 === 0;
}

function interpretar(texto) {
    const n = somenteDigitos(texto);

    if (!n) {
        return { erro: "Digite o ICCID ou o MSISDN completo." };
    }
    if (n.startsWith("89") && (n.length === 19 || n.length === 20)) {
        if (luhnOk(n)) return { tipo: "ICCID", valores: [n] };
        return {
            erro: `ICCID inválido: ${agrupar(n)}<br><br>` +
                  "O dígito verificador não confere: algum número foi digitado errado.<br>" +
                  "Confira o ICCID impresso no chip e digite de novo."
        };
    }
    if (n.startsWith("89") && n.length >= 17 && n.length <= 21) {
        return { erro: `O ICCID deve ter 19 ou 20 dígitos (você digitou ${n.length}).` };
    }
    if ((n.length === 15 || n.length === 16) && !n.startsWith("55")) {
        return { erro: "Parece um IMEI. Na consulta web use o ICCID ou o MSISDN do chip." };
    }
    if (n.length >= 10 && n.length <= 14) {
        const valores = [n];
        if (n.length <= 11) valores.push("55" + n);
        return { tipo: "MSISDN", valores };
    }
    return {
        erro: "Digite o número COMPLETO:<br>" +
              "• ICCID: 19 ou 20 dígitos (começa com 89)<br>" +
              "• MSISDN: com DDD (ex.: 16994790560)"
    };
}

function agrupar(n) {
    return String(n || "").replace(/(.{4})/g, "$1 ").trim();
}

function carregarBase() {
    try {
        ultimaAtualizacao = BASE_CHIPS.ultimaAtualizacao;
        totalRegistros = BASE_CHIPS.totalRegistros;
        dados = BASE_CHIPS.registros;

        indice = new Map();
        for (const item of dados) {
            for (const chave of [item.ICCID, item.MSISDN, item.IMEI]) {
                const k = somenteDigitos(chave);
                if (!k) continue;
                if (!indice.has(k)) indice.set(k, []);
                indice.get(k).push(item);
            }
        }

        document.getElementById("infoBase").innerHTML = `
            <b>Base atualizada em:</b>
            ${ultimaAtualizacao}
            <br>
            <b>Registros:</b>
            ${totalRegistros}
        `;

        console.log(`Base carregada: ${dados.length} registros`);

    } catch (erro) {
        console.error("Erro ao carregar base:", erro);
        document.getElementById("infoBase").innerHTML = "Erro ao carregar base.";
    }
}

function pesquisar() {
    const div = document.getElementById("resultado");
    const busca = interpretar(document.getElementById("busca").value);

    if (busca.erro) {
        div.innerHTML = `<b style="color:#b00020">${busca.erro}</b>`;
        return;
    }

    const encontrados = [];
    for (const v of busca.valores) {
        for (const item of (indice.get(v) || [])) {
            if (!encontrados.includes(item)) encontrados.push(item);
        }
    }

    if (!encontrados.length) {
        div.innerHTML =
            `<b>Nenhum chip com este ${busca.tipo}:</b><br>${agrupar(busca.valores[0])}<br><br>` +
            "Confira o número. Chip não localizado <b>não</b> significa INATIVO.";
        return;
    }

    div.innerHTML = encontrados.map(item => {
        const inativo = item.SituacaoOperacional === "INATIVO";
        const status = inativo
            ? `<b style="color:#b00020">INATIVO</b> desde ${item.InativoDesde || "-"}<br>` +
              "<small>Não consta mais no relatório do fornecedor.</small>"
            : (item.SituacaoOperacional || "");
        return `
            <b>ICCID</b><br>
            <span style="font-family:monospace;font-size:17px">${agrupar(item.ICCID)}</span>
            <br><small>Confira com o número impresso no chip.</small>

            <br><br>
            <b>Fornecedor</b><br>
            ${item.Fornecedor || ""}

            <br><br>
            <b>Status</b><br>
            ${status}

            <br><br>
            <b>Última Comunicação</b><br>
            ${item.UltimaComunicacao || ""}

            <br><br>
            <b>Cidade / UF</b><br>
            ${item.Cidade || "-"} /
            ${item.UF || "-"}
        `;
    }).join("<hr>");
}

document.addEventListener("DOMContentLoaded", () => {
    carregarBase();
    document.getElementById("busca").addEventListener("keypress", function (event) {
        if (event.key === "Enter") {
            pesquisar();
        }
    });
});
